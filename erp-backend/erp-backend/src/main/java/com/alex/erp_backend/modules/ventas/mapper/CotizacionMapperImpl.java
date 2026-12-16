package com.alex.erp_backend.modules.ventas.mapper;

import com.alex.erp_backend.modules.ventas.dto.CotizacionDTO;
import com.alex.erp_backend.modules.ventas.dto.CotizacionDetalleDTO;
import com.alex.erp_backend.modules.ventas.model.Cotizacion;
import com.alex.erp_backend.modules.ventas.model.CotizacionDetalle;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

@Component
public class CotizacionMapperImpl implements CotizacionMapper {

    @Override
    public CotizacionDTO toDTO(Cotizacion entity) {
        if (entity == null) return null;

        CotizacionDTO dto = CotizacionDTO.builder()
                .id(entity.getId())
                .fecha(entity.getFecha())
                .numeroDocumento(entity.getNumeroDocumento())
                .plazoEntrega(entity.getPlazoEntrega())
                .formaPago(entity.getFormaPago())
                .validezOferta(entity.getValidezOferta())
                .atencion(entity.getAtencion())
                .moneda(entity.getMoneda() != null ? entity.getMoneda().name() : null)
                .porcentajeIgv(entity.getPorcentajeIgv())
                .subtotal(entity.getSubtotal())
                .descuento(entity.getDescuento())
                .aumento(entity.getAumento())
                .igv(entity.getIgv())
                .total(entity.getTotal())
                .estado(entity.getEstado() != null ? entity.getEstado().name() : null)
                .observaciones(entity.getObservaciones())
                .build();

        if (entity.getCliente() != null) {
            dto.setClienteId(entity.getCliente().getId());
            dto.setClienteDocumento(entity.getCliente().getNumeroDocumento());
            dto.setClienteNombre(entity.getCliente().getRazonSocial() != null ? entity.getCliente().getRazonSocial() : entity.getCliente().getNombres() + " " + (entity.getCliente().getApellidos() != null ? entity.getCliente().getApellidos() : ""));
            dto.setClienteTelefono(entity.getCliente().getTelefono());
            dto.setClienteCorreo(entity.getCliente().getCorreo());
        }

        if (entity.getUsuarioId() != null) {
            dto.setUsuarioId(entity.getUsuarioId());
        }

        if (entity.getDetalles() != null) {
            dto.setDetalles(entity.getDetalles().stream().map(this::toDetalleDTO).collect(Collectors.toList()));
        }

        return dto;
    }

    @Override
    public Cotizacion toEntity(CotizacionDTO dto) {
        if (dto == null) return null;

        Cotizacion entity = Cotizacion.builder()
                .id(dto.getId())
                .fecha(dto.getFecha())
                .numeroDocumento(dto.getNumeroDocumento())
                .plazoEntrega(dto.getPlazoEntrega())
                .formaPago(dto.getFormaPago())
                .validezOferta(dto.getValidezOferta())
                .atencion(dto.getAtencion())
                .moneda(dto.getMoneda() != null ? Cotizacion.Moneda.valueOf(dto.getMoneda()) : Cotizacion.Moneda.PEN)
                .porcentajeIgv(dto.getPorcentajeIgv())
                .subtotal(dto.getSubtotal())
                .descuento(dto.getDescuento())
                .aumento(dto.getAumento() != null ? dto.getAumento() : java.math.BigDecimal.ZERO)
                .igv(dto.getIgv())
                .total(dto.getTotal())
                .estado(dto.getEstado() != null ? Cotizacion.EstadoCotizacion.valueOf(dto.getEstado()) : Cotizacion.EstadoCotizacion.PENDIENTE)
                .observaciones(dto.getObservaciones())
                .build();

        // Cliente, Usuario y Detalles se asignarán en el Service

        return entity;
    }

    @Override
    public CotizacionDetalleDTO toDetalleDTO(CotizacionDetalle entity) {
        if (entity == null) return null;

        CotizacionDetalleDTO dto = CotizacionDetalleDTO.builder()
                .id(entity.getId())
                .cantidad(entity.getCantidad())
                .precioBase(entity.getPrecioBase())
                .precioUnitario(entity.getPrecioUnitario())
                .aumento(entity.getAumento())
                .subtotal(entity.getSubtotal())
                .descuento(entity.getDescuento())
                .igv(entity.getIgv())
                .total(entity.getTotal())
                .esAccesorio(entity.getEsAccesorio())
                .parentId(entity.getParentId())
                .build();

        if (entity.getProducto() != null) {
            dto.setProductoId(entity.getProducto().getId());
            dto.setProductoCodigo(entity.getProducto().getCodigo());
            dto.setProductoNombre(entity.getProducto().getNombreCorto());
            if (entity.getProducto().getUnidad() != null) {
                dto.setUnidadAbreviatura(entity.getProducto().getUnidad().getAbreviatura());
            }
        }

        return dto;
    }

    @Override
    public CotizacionDetalle toDetalleEntity(CotizacionDetalleDTO dto) {
        if (dto == null) return null;

        return CotizacionDetalle.builder()
                .id(dto.getId())
                .cantidad(dto.getCantidad())
                .precioBase(dto.getPrecioBase())
                .precioUnitario(dto.getPrecioUnitario())
                .aumento(dto.getAumento() != null ? dto.getAumento() : java.math.BigDecimal.ZERO)
                .subtotal(dto.getSubtotal())
                .descuento(dto.getDescuento() != null ? dto.getDescuento() : java.math.BigDecimal.ZERO)
                .igv(dto.getIgv())
                .total(dto.getTotal())
                .build();
    }
}
