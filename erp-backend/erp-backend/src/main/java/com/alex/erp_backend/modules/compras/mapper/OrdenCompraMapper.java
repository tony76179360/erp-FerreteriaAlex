package com.alex.erp_backend.modules.compras.mapper;

import com.alex.erp_backend.modules.compras.dto.OrdenCompraDTO;
import com.alex.erp_backend.modules.compras.dto.OrdenCompraDetalleDTO;
import com.alex.erp_backend.modules.compras.model.OrdenCompra;
import com.alex.erp_backend.modules.compras.model.OrdenCompraDetalle;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

@Component
public class OrdenCompraMapper {

    public OrdenCompraDTO toDTO(OrdenCompra ordenCompra) {
        if (ordenCompra == null) return null;

        SocioNegocio proveedor = ordenCompra.getProveedor();
        String proveedorNombre = "";
        String proveedorDocumento = "";
        if (proveedor != null) {
            proveedorDocumento = proveedor.getNumeroDocumento();
            if (proveedor.getRazonSocial() != null && !proveedor.getRazonSocial().isBlank()) {
                proveedorNombre = proveedor.getRazonSocial();
            } else {
                proveedorNombre = (proveedor.getNombres() != null ? proveedor.getNombres() : "") +
                        " " + (proveedor.getApellidos() != null ? proveedor.getApellidos() : "");
                proveedorNombre = proveedorNombre.trim();
            }
        }

        return OrdenCompraDTO.builder()
                .id(ordenCompra.getId())
                .proveedorId(proveedor != null ? proveedor.getId() : null)
                .proveedorNombre(proveedorNombre)
                .proveedorDocumento(proveedorDocumento)
                .usuarioId(ordenCompra.getUsuarioId())
                .fechaEmision(ordenCompra.getFechaEmision())
                .fechaEsperada(ordenCompra.getFechaEsperada())
                .createdAt(ordenCompra.getCreatedAt())
                .numeroDocumento(ordenCompra.getNumeroDocumento())
                .moneda(ordenCompra.getMoneda() != null ? ordenCompra.getMoneda().name() : null)
                .porcentajeIgv(ordenCompra.getPorcentajeIgv())
                .subtotal(ordenCompra.getSubtotal())
                .descuento(ordenCompra.getDescuento())
                .igv(ordenCompra.getIgv())
                .total(ordenCompra.getTotal())
                .estado(ordenCompra.getEstado() != null ? ordenCompra.getEstado().name() : null)
                .observaciones(ordenCompra.getObservaciones())
                .referencia(ordenCompra.getReferencia())
                .detalles(ordenCompra.getDetalles() != null ?
                        ordenCompra.getDetalles().stream().map(this::toDetalleDTO).collect(Collectors.toList()) : null)
                .build();
    }

    public OrdenCompraDetalleDTO toDetalleDTO(OrdenCompraDetalle detalle) {
        if (detalle == null) return null;

        String codigo = detalle.getCodigoProducto();
        if (codigo == null || codigo.isBlank()) {
            codigo = detalle.getProducto() != null ? detalle.getProducto().getCodigo() : null;
        }

        return OrdenCompraDetalleDTO.builder()
                .id(detalle.getId())
                .productoId(detalle.getProducto() != null ? detalle.getProducto().getId() : null)
                .productoCodigo(codigo)
                .productoNombre(detalle.getProducto() != null ? detalle.getProducto().getNombreCorto() : null)
                .presentacionId(detalle.getPresentacionId())
                // .presentacionNombre could be set if needed
                .cantidad(detalle.getCantidad())
                .factorConversion(detalle.getFactorConversion())
                .cantidadBase(detalle.getCantidadBase())
                .costoUnitario(detalle.getCostoUnitario())
                .subtotal(detalle.getSubtotal())
                .descuento(detalle.getDescuento())
                .igv(detalle.getIgv())
                .total(detalle.getTotal())
                .estadoDisponibilidad(detalle.getEstadoDisponibilidad() != null ? detalle.getEstadoDisponibilidad() : "PENDIENTE")
                .notaDisponibilidad(detalle.getNotaDisponibilidad())
                .build();
    }
}
