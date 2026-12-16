package com.alex.erp_backend.modules.compras.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrdenCompraDetalleDTO {
    private Long id;
    private Long productoId;
    private String productoCodigo;
    private String productoNombre;
    private Long presentacionId;
    private String presentacionNombre;
    private BigDecimal cantidad;
    private BigDecimal factorConversion;
    private BigDecimal cantidadBase;
    private BigDecimal costoUnitario;
    private BigDecimal subtotal;
    private BigDecimal descuento;
    private BigDecimal igv;
    private BigDecimal total;
    private String estadoDisponibilidad;
    private String notaDisponibilidad;
}
