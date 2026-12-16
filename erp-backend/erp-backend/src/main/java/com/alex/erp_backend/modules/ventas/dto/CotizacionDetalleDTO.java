package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CotizacionDetalleDTO {
    private Long id;
    private Long productoId;
    private String productoCodigo;
    private String productoNombre;
    private String unidadAbreviatura;
    private BigDecimal cantidad;
    private BigDecimal precioBase;
    private BigDecimal precioUnitario;
    private BigDecimal aumento;
    private BigDecimal subtotal;
    private BigDecimal descuento;
    private BigDecimal igv;
    private BigDecimal total;
    private Boolean esAccesorio;
    private Long parentId;
    private java.util.List<CotizacionDetalleDTO> accesorios;
}
