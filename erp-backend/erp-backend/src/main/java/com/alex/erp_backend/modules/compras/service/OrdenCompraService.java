package com.alex.erp_backend.modules.compras.service;

import com.alex.erp_backend.modules.compras.dto.OrdenCompraDTO;
import com.alex.erp_backend.modules.compras.dto.OrdenCompraDetalleDTO;
import com.alex.erp_backend.modules.compras.mapper.OrdenCompraMapper;
import com.alex.erp_backend.modules.compras.model.OrdenCompra;
import com.alex.erp_backend.modules.compras.model.OrdenCompraDetalle;
import com.alex.erp_backend.modules.compras.repository.OrdenCompraRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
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
public class OrdenCompraService {

    private final OrdenCompraRepository ordenCompraRepository;
    private final ProductoRepository productoRepository;
    private final SocioNegocioRepository socioNegocioRepository;
    private final OrdenCompraMapper ordenCompraMapper;

    @Transactional(readOnly = true)
    public List<OrdenCompraDTO> findAll() {
        return ordenCompraRepository.findAllByOrderByFechaEmisionDesc().stream()
                .map(ordenCompraMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public OrdenCompraDTO findById(Long id) {
        OrdenCompra orden = ordenCompraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Orden de compra no encontrada con ID: " + id));
        return ordenCompraMapper.toDTO(orden);
    }

    @Transactional
    public OrdenCompraDTO create(OrdenCompraDTO dto) {
        SocioNegocio proveedor = null;
        if (dto.getProveedorId() != null) {
            proveedor = socioNegocioRepository.findById(dto.getProveedorId()).orElse(null);
        }

        OrdenCompra orden = OrdenCompra.builder()
                .proveedor(proveedor)
                .usuarioId(dto.getUsuarioId() != null ? dto.getUsuarioId() : 1L)
                .fechaEmision(dto.getFechaEmision() != null ? dto.getFechaEmision() : LocalDate.now())
                .fechaEsperada(dto.getFechaEsperada())
                .numeroDocumento(dto.getNumeroDocumento())
                .moneda(dto.getMoneda() != null ? OrdenCompra.Moneda.valueOf(dto.getMoneda()) : OrdenCompra.Moneda.PEN)
                .porcentajeIgv(dto.getPorcentajeIgv())
                .subtotal(dto.getSubtotal())
                .descuento(dto.getDescuento())
                .igv(dto.getIgv())
                .total(dto.getTotal())
                .estado(OrdenCompra.EstadoOrden.PENDIENTE)
                .observaciones(dto.getObservaciones())
                .referencia(dto.getReferencia())
                .build();

        if (dto.getDetalles() != null && !dto.getDetalles().isEmpty()) {
            for (OrdenCompraDetalleDTO detDTO : dto.getDetalles()) {
                Producto producto = productoRepository.findById(detDTO.getProductoId())
                        .orElseThrow(() -> new RuntimeException("Producto no encontrado: " + detDTO.getProductoId()));

                OrdenCompraDetalle detalle = OrdenCompraDetalle.builder()
                        .ordenCompra(orden)
                        .producto(producto)
                        .codigoProducto(detDTO.getProductoCodigo() != null && !detDTO.getProductoCodigo().isBlank()
                                ? detDTO.getProductoCodigo().trim()
                                : (producto != null ? producto.getCodigo() : null))
                        .presentacionId(detDTO.getPresentacionId() != null ? detDTO.getPresentacionId() : 1L)
                        .cantidad(detDTO.getCantidad())
                        .factorConversion(detDTO.getFactorConversion())
                        .cantidadBase(detDTO.getCantidadBase())
                        .costoUnitario(detDTO.getCostoUnitario())
                        .subtotal(detDTO.getSubtotal())
                        .descuento(detDTO.getDescuento())
                        .igv(detDTO.getIgv())
                        .total(detDTO.getTotal())
                        .estadoDisponibilidad(detDTO.getEstadoDisponibilidad() != null ? detDTO.getEstadoDisponibilidad() : "PENDIENTE")
                        .notaDisponibilidad(detDTO.getNotaDisponibilidad())
                        .build();

                orden.getDetalles().add(detalle);
            }
        }

        OrdenCompra saved = ordenCompraRepository.save(orden);
        return ordenCompraMapper.toDTO(saved);
    }

    @Transactional
    public OrdenCompraDTO update(Long id, OrdenCompraDTO dto) {
        OrdenCompra orden = ordenCompraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Orden de compra no encontrada con ID: " + id));

        if (orden.getEstado() != OrdenCompra.EstadoOrden.PENDIENTE) {
            throw new RuntimeException("Solo se pueden modificar órdenes de compra en estado PENDIENTE.");
        }

        SocioNegocio proveedor = null;
        if (dto.getProveedorId() != null) {
            proveedor = socioNegocioRepository.findById(dto.getProveedorId()).orElse(null);
        }

        orden.setProveedor(proveedor);
        if (dto.getFechaEsperada() != null) {
            orden.setFechaEsperada(dto.getFechaEsperada());
        }
        if (dto.getMoneda() != null) {
            orden.setMoneda(OrdenCompra.Moneda.valueOf(dto.getMoneda()));
        }
        orden.setPorcentajeIgv(dto.getPorcentajeIgv());
        orden.setSubtotal(dto.getSubtotal());
        orden.setDescuento(dto.getDescuento());
        orden.setIgv(dto.getIgv());
        orden.setTotal(dto.getTotal());
        orden.setObservaciones(dto.getObservaciones());
        orden.setReferencia(dto.getReferencia());

        // Limpiar detalles anteriores (orphanRemoval = true los elimina de la BD)
        orden.getDetalles().clear();
        ordenCompraRepository.saveAndFlush(orden);

        if (dto.getDetalles() != null && !dto.getDetalles().isEmpty()) {
            for (OrdenCompraDetalleDTO detDTO : dto.getDetalles()) {
                Producto producto = productoRepository.findById(detDTO.getProductoId())
                        .orElseThrow(() -> new RuntimeException("Producto no encontrado: " + detDTO.getProductoId()));

                OrdenCompraDetalle detalle = OrdenCompraDetalle.builder()
                        .ordenCompra(orden)
                        .producto(producto)
                        .codigoProducto(detDTO.getProductoCodigo() != null && !detDTO.getProductoCodigo().isBlank()
                                ? detDTO.getProductoCodigo().trim()
                                : (producto != null ? producto.getCodigo() : null))
                        .presentacionId(detDTO.getPresentacionId() != null ? detDTO.getPresentacionId() : 1L)
                        .cantidad(detDTO.getCantidad())
                        .factorConversion(detDTO.getFactorConversion())
                        .cantidadBase(detDTO.getCantidadBase())
                        .costoUnitario(detDTO.getCostoUnitario())
                        .subtotal(detDTO.getSubtotal())
                        .descuento(detDTO.getDescuento())
                        .igv(detDTO.getIgv())
                        .total(detDTO.getTotal())
                        .estadoDisponibilidad(detDTO.getEstadoDisponibilidad() != null ? detDTO.getEstadoDisponibilidad() : "PENDIENTE")
                        .notaDisponibilidad(detDTO.getNotaDisponibilidad())
                        .build();

                orden.getDetalles().add(detalle);
            }
        }

        OrdenCompra saved = ordenCompraRepository.save(orden);
        return ordenCompraMapper.toDTO(saved);
    }

    @Transactional
    public OrdenCompraDTO actualizarVerificacion(Long id, java.util.List<java.util.Map<String, Object>> items) {
        OrdenCompra orden = ordenCompraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Orden de compra no encontrada con ID: " + id));

        if (items != null) {
            for (java.util.Map<String, Object> item : items) {
                Long detalleId = item.get("id") != null ? Long.valueOf(item.get("id").toString()) : null;
                Long productoId = item.get("productoId") != null ? Long.valueOf(item.get("productoId").toString()) : null;
                String estado = (String) item.get("estadoDisponibilidad");
                String nota = (String) item.get("notaDisponibilidad");

                for (OrdenCompraDetalle det : orden.getDetalles()) {
                    boolean match = (detalleId != null && detalleId.equals(det.getId()))
                            || (productoId != null && det.getProducto() != null && productoId.equals(det.getProducto().getId()));
                    if (match) {
                        if (estado != null) {
                            det.setEstadoDisponibilidad(estado);
                        }
                        if (item.containsKey("notaDisponibilidad")) {
                            det.setNotaDisponibilidad(nota);
                        }
                        break;
                    }
                }
            }
        }

        OrdenCompra saved = ordenCompraRepository.save(orden);
        return ordenCompraMapper.toDTO(saved);
    }

    @Transactional
    public OrdenCompraDTO cambiarEstado(Long id, String estado) {
        OrdenCompra orden = ordenCompraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Orden de compra no encontrada con ID: " + id));

        orden.setEstado(OrdenCompra.EstadoOrden.valueOf(estado));
        OrdenCompra saved = ordenCompraRepository.save(orden);
        return ordenCompraMapper.toDTO(saved);
    }

    @Transactional(readOnly = true)
    public String obtenerSiguienteNumero() {
        OrdenCompra ultima = ordenCompraRepository.findTopByOrderByIdDesc();
        if (ultima == null || ultima.getNumeroDocumento() == null || !ultima.getNumeroDocumento().startsWith("OC-")) {
            return "OC-00001";
        }
        
        try {
            String[] parts = ultima.getNumeroDocumento().split("-");
            int numero = Integer.parseInt(parts[1]);
            return String.format("OC-%05d", numero + 1);
        } catch (Exception e) {
            return "OC-00001";
        }
    }
}
