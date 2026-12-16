package com.alex.erp_backend.modules.ventas.mapper;

import com.alex.erp_backend.modules.ventas.dto.VentaDTO;
import com.alex.erp_backend.modules.ventas.dto.VentaDetalleDTO;
import com.alex.erp_backend.modules.ventas.dto.VentaPagoDTO;
import com.alex.erp_backend.modules.ventas.model.Venta;
import com.alex.erp_backend.modules.ventas.model.VentaDetalle;
import com.alex.erp_backend.modules.ventas.model.VentaPago;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

@Component
public class VentaMapper {

    public VentaDTO toDTO(Venta venta) {
        if (venta == null) return null;
        VentaDTO dto = VentaDTO.builder()
                .id(venta.getId())
                .tipoComprobante(venta.getTipoComprobante() != null ? venta.getTipoComprobante().name() : null)
                .numeroComprobante(venta.getNumeroComprobante())
                .fecha(venta.getFecha())
                .vendedor(venta.getVendedor())
                .observaciones(venta.getObservaciones())
                .numeroGuia(venta.getNumeroGuia())
                .ordenCompra(venta.getOrdenCompra())
                .subtotal(venta.getSubtotal())
                .descuentoTotal(venta.getDescuentoTotal())
                .igv(venta.getIgv())
                .total(venta.getTotal())
                .estado(venta.getEstado() != null ? venta.getEstado().name() : null)
                .estadoSunat(venta.getEstadoSunat() != null ? venta.getEstadoSunat().name() : null)
                .mensajeCdr(venta.getMensajeCdr())
                .hashCpe(venta.getHashCpe())
                .xmlPath(venta.getXmlPath())
                .cdrPath(venta.getCdrPath())
                .build();
                
        if (venta.getCliente() != null) {
            dto.setClienteId(venta.getCliente().getId());
            dto.setClienteNombre(venta.getCliente().getRazonSocial() != null ? venta.getCliente().getRazonSocial() : venta.getCliente().getNombres());
            dto.setClienteDocumento(venta.getCliente().getNumeroDocumento());
            if (venta.getCliente().getTipoDocumento() != null) {
                dto.setClienteTipoDocumento(venta.getCliente().getTipoDocumento().name());
            }
            dto.setClienteDireccion(venta.getCliente().getDireccion());
            dto.setClienteTelefono(venta.getCliente().getTelefono());
            dto.setClienteCorreo(venta.getCliente().getCorreo());
        }
        
        if (venta.getDetalles() != null) {
            dto.setDetalles(venta.getDetalles().stream().map(this::toDTO).collect(Collectors.toList()));
        }
        
        if (venta.getPagos() != null) {
            dto.setPagos(venta.getPagos().stream().map(this::toDTO).collect(Collectors.toList()));
        }
        
        return dto;
    }
    
    public List<VentaDTO> toDTOs(List<Venta> ventas) {
        if (ventas == null) return null;
        return ventas.stream().map(this::toDTO).collect(Collectors.toList());
    }

    public VentaDetalleDTO toDTO(VentaDetalle detalle) {
        if (detalle == null) return null;
        VentaDetalleDTO dto = VentaDetalleDTO.builder()
                .id(detalle.getId())
                .cantidad(detalle.getCantidad())
                .precioUnitario(detalle.getPrecioUnitario())
                .descuento(detalle.getDescuento())
                .subtotal(detalle.getSubtotal())
                .build();
                
        if (detalle.getProducto() != null) {
            dto.setProductoId(detalle.getProducto().getId());
            dto.setProductoCodigo(detalle.getProducto().getCodigo());
            dto.setProductoNombre(detalle.getProducto().getNombreCorto());
            if (detalle.getProducto().getUnidad() != null) {
                dto.setUnidadAbreviatura(detalle.getProducto().getUnidad().getAbreviatura());
                dto.setUnidadNombre(detalle.getProducto().getUnidad().getNombre());
            }
        }
        
        return dto;
    }

    public VentaPagoDTO toDTO(VentaPago pago) {
        if (pago == null) return null;
        return VentaPagoDTO.builder()
                .id(pago.getId())
                .metodoPago(pago.getMetodoPago())
                .monto(pago.getMonto())
                .build();
    }
}
