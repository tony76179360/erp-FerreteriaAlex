package com.alex.erp_backend.modules.compras.service;

import com.alex.erp_backend.modules.compras.dto.CompraDTO;
import com.alex.erp_backend.modules.compras.dto.CompraDetalleDTO;
import com.alex.erp_backend.modules.compras.mapper.CompraMapper;
import com.alex.erp_backend.modules.compras.model.Compra;
import com.alex.erp_backend.modules.compras.model.CompraDetalle;
import com.alex.erp_backend.modules.compras.repository.CompraRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CompraService {

    private final CompraRepository compraRepository;
    private final ProductoRepository productoRepository;
    private final SocioNegocioRepository socioNegocioRepository;
    private final CompraMapper compraMapper;
    private final MovimientoInventarioRepository movimientoInventarioRepository;

    @Transactional(readOnly = true)
    public List<CompraDTO> findAll() {
        return compraRepository.findAllByOrderByFechaEmisionDesc().stream()
                .map(compraMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CompraDTO findById(Long id) {
        Compra compra = compraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Compra no encontrada con ID: " + id));
        return compraMapper.toDTO(compra);
    }

    @Transactional
    public CompraDTO create(CompraDTO compraDTO) {
        String numeroDocumento = compraDTO.getNumeroDocumento() != null
                ? compraDTO.getNumeroDocumento().trim().toUpperCase(java.util.Locale.ROOT) : "";
        Compra.TipoComprobante tipoComprobante = compraDTO.getTipoComprobante() != null
                ? Compra.TipoComprobante.valueOf(compraDTO.getTipoComprobante()) : Compra.TipoComprobante.FACTURA;
        if (numeroDocumento.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Ingresa el número del comprobante de compra.");
        }
        // Comprobar antes de modificar existencias o costos de cualquiera de los productos.
        compraRepository.findFirstByProveedorIdAndTipoComprobanteAndNumeroDocumentoIgnoreCase(
                compraDTO.getProveedorId(), tipoComprobante, numeroDocumento).ifPresent(existente -> {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "El comprobante " + existente.getNumeroDocumento()
                            + " ya está registrado para este proveedor como compra N.º " + existente.getId()
                            + ". Estado: " + existente.getEstado()
                            + ". Revisa el historial de compras; no se ha ingresado stock nuevamente.");
        });
        SocioNegocio proveedor = socioNegocioRepository.findById(compraDTO.getProveedorId())
                .orElseThrow(() -> new RuntimeException("Proveedor no encontrado"));

        Compra compra = Compra.builder()
                .proveedor(proveedor)
                .usuarioId(compraDTO.getUsuarioId() != null ? compraDTO.getUsuarioId() : 1L) // Hardcoded for now
                .fechaEmision(compraDTO.getFechaEmision() != null ? compraDTO.getFechaEmision() : LocalDate.now())
                .fechaVencimiento(compraDTO.getFechaVencimiento())
                .tipoComprobante(tipoComprobante)
                .numeroDocumento(numeroDocumento)
                .moneda(compraDTO.getMoneda() != null ? Compra.Moneda.valueOf(compraDTO.getMoneda()) : Compra.Moneda.PEN)
                .porcentajeIgv(compraDTO.getPorcentajeIgv())
                .subtotal(compraDTO.getSubtotal())
                .descuento(compraDTO.getDescuento())
                .igv(compraDTO.getIgv())
                .total(compraDTO.getTotal())
                .estado(Compra.EstadoDocumento.EMITIDO)
                .observaciones(compraDTO.getObservaciones())
                .referencia(compraDTO.getReferencia())
                .build();

        if (compraDTO.getDetalles() != null && !compraDTO.getDetalles().isEmpty()) {
            for (CompraDetalleDTO detDTO : compraDTO.getDetalles()) {
                Producto producto = productoRepository.findByIdForUpdate(detDTO.getProductoId())
                        .orElseThrow(() -> new RuntimeException("Producto no encontrado: " + detDTO.getProductoId()));

                CompraDetalle detalle = CompraDetalle.builder()
                        .compra(compra)
                        .producto(producto)
                        .presentacionId(detDTO.getPresentacionId() != null ? detDTO.getPresentacionId() : 1L)
                        .cantidad(detDTO.getCantidad())
                        .factorConversion(detDTO.getFactorConversion())
                        .cantidadBase(detDTO.getCantidadBase())
                        .costoUnitario(detDTO.getCostoUnitario())
                        .subtotal(detDTO.getSubtotal())
                        .descuento(detDTO.getDescuento())
                        .igv(detDTO.getIgv())
                        .total(detDTO.getTotal())
                        .build();

                compra.getDetalles().add(detalle);

            }
        }

        Compra savedCompra = compraRepository.saveAndFlush(compra);
        for (CompraDetalle detalle : savedCompra.getDetalles()) {
            Producto producto = productoRepository.findByIdForUpdate(detalle.getProducto().getId())
                    .orElseThrow(() -> new RuntimeException("Producto no encontrado"));
            if (detalle.getCantidadBase() == null || detalle.getCantidadBase().signum() <= 0) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "La cantidad de ingreso debe ser mayor a cero.");
            }
            if (Boolean.TRUE.equals(producto.getControlStock())) {
                java.math.BigDecimal anterior = producto.getStockActual() != null
                        ? producto.getStockActual() : java.math.BigDecimal.ZERO;
                java.math.BigDecimal nuevo = anterior.add(detalle.getCantidadBase());
                movimientoInventarioRepository.save(MovimientoInventario.builder()
                        .producto(producto).compraDetalleId(detalle.getId())
                        .tipoMovimiento(MovimientoInventario.TipoMovimiento.ENTRADA)
                        .cantidad(detalle.getCantidadBase()).stockAnterior(anterior).stockResultante(nuevo)
                        .costoUnitario(detalle.getCostoUnitario())
                        .referencia("Compra " + savedCompra.getNumeroDocumento() + " (#" + savedCompra.getId() + ")")
                        .build());
                producto.setStockActual(nuevo);
            }
            if (detalle.getCostoUnitario() != null) producto.setCostoActual(detalle.getCostoUnitario());
            productoRepository.save(producto);
        }
        
        // Update provider last purchase date
        proveedor.setUltimaCompra(savedCompra.getFechaEmision());
        socioNegocioRepository.save(proveedor);

        return compraMapper.toDTO(savedCompra);
    }

    @Transactional
    public CompraDTO anular(Long id) {
        Compra compra = compraRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new RuntimeException("Compra no encontrada con ID: " + id));

        if (compra.getEstado() == Compra.EstadoDocumento.ANULADO) {
            throw new RuntimeException("La compra ya está anulada");
        }

        compra.setEstado(Compra.EstadoDocumento.ANULADO);

        // Revert product stock
        for (CompraDetalle detalle : compra.getDetalles()) {
            Producto producto = productoRepository.findByIdForUpdate(detalle.getProducto().getId())
                    .orElseThrow(() -> new RuntimeException("Producto no encontrado"));
            if (producto != null && producto.getControlStock() != null && producto.getControlStock()) {
                java.math.BigDecimal currentStock = producto.getStockActual() != null ? producto.getStockActual() : java.math.BigDecimal.ZERO;
                java.math.BigDecimal nuevoStock = currentStock.subtract(detalle.getCantidadBase());
                movimientoInventarioRepository.save(MovimientoInventario.builder()
                        .producto(producto).compraDetalleId(detalle.getId())
                        .tipoMovimiento(MovimientoInventario.TipoMovimiento.SALIDA)
                        .cantidad(detalle.getCantidadBase()).stockAnterior(currentStock).stockResultante(nuevoStock)
                        .costoUnitario(detalle.getCostoUnitario())
                        .referencia("Anulación Compra " + compra.getNumeroDocumento() + " (#" + compra.getId() + ")")
                        .build());
                producto.setStockActual(nuevoStock);
                productoRepository.save(producto);
            }
        }

        Compra savedCompra = compraRepository.save(compra);
        return compraMapper.toDTO(savedCompra);
    }
}
