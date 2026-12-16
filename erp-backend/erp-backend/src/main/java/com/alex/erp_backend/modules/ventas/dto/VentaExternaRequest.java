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
@Builder
@NoArgsConstructor
@AllArgsConstructor
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class VentaExternaRequest {
    private Long clienteId;
    private String clienteRucDni;
    private String clienteRazonSocial;
    private String clienteDireccion;
    private String clienteTelefono;
    private String clienteCorreo;

    private String tipoComprobante; // FACTURA, BOLETA
    private String numeroComprobante; // E001-00000045
    private LocalDateTime fechaEmision;
    private LocalDateTime fechaVencimiento;
    private String moneda; // PEN, USD

    private BigDecimal subtotal;
    private BigDecimal igv;
    private BigDecimal total;
    private BigDecimal montoRetencion;
    private String observaciones;

    @Builder.Default
    private List<ItemDetalleExterna> detalles = new ArrayList<>();

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
    public static class ItemDetalleExterna {
        private Long productoId;
        private String descripcion;
        private BigDecimal cantidad;
        private BigDecimal precioUnitario;
        private BigDecimal subtotal;
        @Builder.Default
        private Boolean descontarStock = true;
    }
}
