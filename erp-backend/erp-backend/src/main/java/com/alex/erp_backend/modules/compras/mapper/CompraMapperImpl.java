package com.alex.erp_backend.modules.compras.mapper;

import com.alex.erp_backend.modules.compras.dto.CompraDTO;
import com.alex.erp_backend.modules.compras.dto.CompraDetalleDTO;
import com.alex.erp_backend.modules.compras.model.Compra;
import com.alex.erp_backend.modules.compras.model.CompraDetalle;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

@Component
public class CompraMapperImpl implements CompraMapper {

    @Override
    public CompraDTO toDTO(Compra compra) {
        if (compra == null) return null;

        SocioNegocio proveedor = compra.getProveedor();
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

        return CompraDTO.builder()
                .id(compra.getId())
                .proveedorId(proveedor != null ? proveedor.getId() : null)
                .proveedorNombre(proveedorNombre)
                .proveedorDocumento(proveedorDocumento)
                .usuarioId(compra.getUsuarioId())
                .fechaEmision(compra.getFechaEmision())
                .fechaRegistro(compra.getFechaRegistro())
                .fechaVencimiento(compra.getFechaVencimiento())
                .tipoComprobante(compra.getTipoComprobante() != null ? compra.getTipoComprobante().name() : null)
                .numeroDocumento(compra.getNumeroDocumento())
                .moneda(compra.getMoneda() != null ? compra.getMoneda().name() : null)
                .porcentajeIgv(compra.getPorcentajeIgv())
                .subtotal(compra.getSubtotal())
                .descuento(compra.getDescuento())
                .igv(compra.getIgv())
                .total(compra.getTotal())
                .estado(compra.getEstado() != null ? compra.getEstado().name() : null)
                .observaciones(compra.getObservaciones())
                .referencia(compra.getReferencia())
                .detalles(compra.getDetalles() != null
                        ? compra.getDetalles().stream().map(this::toDetalleDTO).collect(Collectors.toList())
                        : null)
                .build();
    }

    @Override
    public CompraDetalleDTO toDetalleDTO(CompraDetalle detalle) {
        if (detalle == null) return null;

        return CompraDetalleDTO.builder()
                .id(detalle.getId())
                .productoId(detalle.getProducto() != null ? detalle.getProducto().getId() : null)
                .productoNombre(detalle.getProducto() != null ? detalle.getProducto().getNombreCorto() : null)
                .productoCodigo(detalle.getProducto() != null ? detalle.getProducto().getCodigo() : null)
                .presentacionId(detalle.getPresentacionId())
                .cantidad(detalle.getCantidad())
                .factorConversion(detalle.getFactorConversion())
                .cantidadBase(detalle.getCantidadBase())
                .costoUnitario(detalle.getCostoUnitario())
                .subtotal(detalle.getSubtotal())
                .descuento(detalle.getDescuento())
                .igv(detalle.getIgv())
                .total(detalle.getTotal())
                .build();
    }
}
