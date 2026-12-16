package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class VentaDetalleDTO {
    private Long id;
    private Long productoId;
    private String productoCodigo;
    private String productoNombre;
    private String unidadAbreviatura;
    private String unidadNombre;
    private BigDecimal cantidad;
    private BigDecimal precioUnitario;
    private BigDecimal descuento;
    private BigDecimal subtotal;
    private java.util.List<VentaDetalleDTO> accesorios;
}
