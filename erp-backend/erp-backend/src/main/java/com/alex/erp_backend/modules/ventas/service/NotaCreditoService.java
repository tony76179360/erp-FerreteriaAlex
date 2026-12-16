package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.sunat.service.SunatService;
import com.alex.erp_backend.modules.ventas.dto.GenerarNotaCreditoRequest;
import com.alex.erp_backend.modules.ventas.dto.NotaCreditoDTO;
import com.alex.erp_backend.modules.ventas.dto.NotaCreditoDetalleDTO;
import com.alex.erp_backend.modules.ventas.model.NotaCredito;
import com.alex.erp_backend.modules.ventas.model.NotaCreditoDetalle;
import com.alex.erp_backend.modules.ventas.model.Venta;
import com.alex.erp_backend.modules.ventas.model.VentaDetalle;
import com.alex.erp_backend.modules.ventas.repository.NotaCreditoRepository;
import com.alex.erp_backend.modules.ventas.repository.VentaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class NotaCreditoService {

    @Autowired
    private NotaCreditoRepository notaCreditoRepository;

    @Autowired
    private VentaRepository ventaRepository;

    @Autowired
    private ProductoRepository productoRepository;

    @Autowired
    private SunatService sunatService;

    @Autowired
    private com.alex.erp_backend.modules.caja.service.CajaService cajaService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MovimientoInventarioRepository movimientoInventarioRepository;

    @Transactional
    public NotaCreditoDTO generarNotaCredito(GenerarNotaCreditoRequest request) {
        Venta venta = ventaRepository.findByIdForUpdate(request.getVentaId())
                .orElseThrow(() -> new RuntimeException("Venta no encontrada"));

        if (venta.getEstado() == Venta.EstadoDocumento.ANULADO) {
            throw new RuntimeException("La venta ya se encuentra anulada.");
        }

        NotaCredito nc = new NotaCredito();
        nc.setVenta(venta);
        nc.setCliente(venta.getCliente());
        nc.setFechaEmision(LocalDateTime.now());
        nc.setCodigoMotivo(request.getCodigoMotivo() != null ? request.getCodigoMotivo() : "07"); // 07 = Devolución por ítem
        nc.setMotivoDescripcion(request.getMotivoDescripcion() != null ? request.getMotivoDescripcion() : "Devolución de la operación");
        
        nc.setSubtotal(venta.getSubtotal());
        nc.setIgv(venta.getIgv());
        nc.setTotal(venta.getTotal());

        // Generate Number based on Venta type
        String serie = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "FC01" : "BC01";
        long count = notaCreditoRepository.count() + 1; // Basic generation, can be improved
        nc.setNumeroDocumento(String.format("%s-%08d", serie, count));

        // Map details and restock inventory
        for (VentaDetalle vd : venta.getDetalles()) {
            NotaCreditoDetalle ncd = new NotaCreditoDetalle();
            ncd.setNotaCredito(nc);
            ncd.setProducto(vd.getProducto());
            ncd.setCantidad(vd.getCantidad());
            ncd.setPrecioUnitario(vd.getPrecioUnitario());
            ncd.setSubtotal(vd.getSubtotal());
            nc.getDetalles().add(ncd);

            // Restock inventory (solo si la venta no es consolidada: las notas de venta ya descontaron el stock)
            if (!Boolean.TRUE.equals(venta.getEsConsolidada())) {
                Producto p = productoRepository.findByIdForUpdate(vd.getProducto().getId())
                        .orElseThrow(() -> new RuntimeException("Producto no encontrado"));
                if (Boolean.TRUE.equals(p.getControlStock())) {
                    java.math.BigDecimal anterior = p.getStockActual() != null
                            ? p.getStockActual() : java.math.BigDecimal.ZERO;
                    java.math.BigDecimal nuevo = anterior.add(vd.getCantidad());
                    movimientoInventarioRepository.save(MovimientoInventario.builder()
                            .producto(p).tipoMovimiento(MovimientoInventario.TipoMovimiento.ENTRADA)
                            .cantidad(vd.getCantidad()).stockAnterior(anterior).stockResultante(nuevo)
                            .costoUnitario(p.getCostoActual())
                            .referencia("Nota de crédito " + nc.getNumeroDocumento() + " (Venta " + venta.getNumeroComprobante() + ")")
                            .build());
                    p.setStockActual(nuevo);
                    productoRepository.save(p);
                }
            }
        }

        NotaCredito saved = notaCreditoRepository.save(nc);

        // Update Venta status
        venta.setEstado(Venta.EstadoDocumento.ANULADO);
        ventaRepository.save(venta);

        // Si la factura era consolidada, devolver sus notas de venta a pendientes para poder volver a facturarlas
        if (Boolean.TRUE.equals(venta.getEsConsolidada()) && venta.getNumeroComprobante() != null) {
            jdbcTemplate.update(
                    "UPDATE ventas SET estado_facturacion = 'PENDIENTE_FACTURAR', factura_consolidada_id = NULL, " +
                    "estado_pago = 'PENDIENTE', observaciones = btrim(replace(COALESCE(observaciones, ''), ?, '')) " +
                    "WHERE factura_consolidada_id = ?",
                    " [Canjeado a Factura " + venta.getNumeroComprobante() + "]", venta.getId());
            jdbcTemplate.update("DELETE FROM ventas_canje_detalle WHERE factura_id = ?", venta.getId());
        }

        // Si la venta estuvo cobrada/pagada, registrar el egreso en la caja diaria activa
        if ("PAGADO".equalsIgnoreCase(venta.getEstadoPago())) {
            try {
                if (cajaService.getSesionAbierta() != null) {
                    com.alex.erp_backend.modules.caja.dto.MovimientoRequest movReq = new com.alex.erp_backend.modules.caja.dto.MovimientoRequest();
                    movReq.setTipoMovimiento(com.alex.erp_backend.modules.caja.model.MovimientoCaja.TipoMovimiento.EGRESO);
                    movReq.setCategoria(com.alex.erp_backend.modules.caja.model.MovimientoCaja.CategoriaMovimiento.OTROS);
                    movReq.setDescripcion("Devolución Nota de Crédito " + saved.getNumeroDocumento() + " (Venta " + venta.getNumeroComprobante() + ")");
                    movReq.setMonto(venta.getTotal());
                    movReq.setReferenciaId(venta.getId());
                    cajaService.registrarMovimiento(movReq);
                }
            } catch (Exception e) {
                System.err.println("⚠️ Error registrando egreso de caja en nota de crédito: " + e.getMessage());
            }
        }

        // Send to SUNAT
        try {
            sunatService.procesarNotaCredito(saved.getId());
        } catch (Exception e) {
            System.err.println("Error procesando SUNAT para Nota Credito: " + e.getMessage());
        }

        return mapToDTO(saved);
    }

    public List<NotaCreditoDTO> listar() {
        return notaCreditoRepository.findAllByOrderByFechaEmisionDesc().stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    public NotaCreditoDTO mapToDTO(NotaCredito nc) {
        NotaCreditoDTO dto = new NotaCreditoDTO();
        dto.setId(nc.getId());
        dto.setVentaId(nc.getVenta().getId());
        dto.setDocumentoModificado(nc.getVenta().getNumeroComprobante());
        if (nc.getCliente() != null) {
            dto.setClienteId(nc.getCliente().getId());
            dto.setClienteNombre(nc.getCliente().getRazonSocial() != null ? nc.getCliente().getRazonSocial() : nc.getCliente().getNombres());
            dto.setClienteDocumento(nc.getCliente().getNumeroDocumento());
            dto.setClienteTelefono(nc.getCliente().getTelefono());
            dto.setClienteCorreo(nc.getCliente().getCorreo());
        } else {
            dto.setClienteId(null);
            dto.setClienteNombre("CLIENTES VARIOS");
            dto.setClienteDocumento("00000000");
            dto.setClienteTelefono(null);
            dto.setClienteCorreo(null);
        }
        dto.setNumeroDocumento(nc.getNumeroDocumento());
        dto.setFechaEmision(nc.getFechaEmision());
        dto.setCodigoMotivo(nc.getCodigoMotivo());
        dto.setMotivoDescripcion(nc.getMotivoDescripcion());
        dto.setSubtotal(nc.getSubtotal());
        dto.setIgv(nc.getIgv());
        dto.setTotal(nc.getTotal());
        dto.setEstado(nc.getEstado() != null ? nc.getEstado().name() : null);
        dto.setEstadoSunat(nc.getEstadoSunat() != null ? nc.getEstadoSunat().name() : null);
        dto.setHashCpe(nc.getHashCpe());
        dto.setMensajeCdr(nc.getMensajeCdr());
        dto.setXmlPath(nc.getXmlPath());
        dto.setCdrPath(nc.getCdrPath());

        if (nc.getDetalles() != null) {
            dto.setDetalles(nc.getDetalles().stream().map(d -> {
                NotaCreditoDetalleDTO dDto = new NotaCreditoDetalleDTO();
                dDto.setId(d.getId());
                dDto.setProductoId(d.getProducto() != null ? d.getProducto().getId() : null);
                if (d.getProducto() != null) {
                    dDto.setProductoCodigo(d.getProducto().getCodigo());
                    dDto.setProductoNombre(d.getProducto().getNombreCorto());
                    if (d.getProducto().getUnidad() != null) {
                        dDto.setUnidadAbreviatura(d.getProducto().getUnidad().getAbreviatura());
                        dDto.setUnidadNombre(d.getProducto().getUnidad().getNombre());
                    }
                }
                dDto.setCantidad(d.getCantidad());
                dDto.setPrecioUnitario(d.getPrecioUnitario());
                dDto.setSubtotal(d.getSubtotal());
                return dDto;
            }).collect(Collectors.toList()));
        }

        return dto;
    }
}
