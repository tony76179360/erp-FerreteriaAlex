package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CotizacionDTO {
    private Long id;
    private Long clienteId;
    private String clienteNombre;
    private String clienteDocumento;
    private String clienteTelefono;
    private String clienteCorreo;
    private Long usuarioId;
    private LocalDateTime fecha;
    private String numeroDocumento;
    private String plazoEntrega;
    private String formaPago;
    private String validezOferta;
    private String atencion;
    private String moneda;
    private BigDecimal porcentajeIgv;
    private BigDecimal subtotal;
    private BigDecimal descuento;
    private BigDecimal aumento;
    private BigDecimal igv;
    private BigDecimal total;
    private String estado;
    private String observaciones;
    @Builder.Default
    private List<CotizacionDetalleDTO> detalles = new ArrayList<>();
}
