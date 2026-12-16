package com.alex.erp_backend.modules.reportes.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReporteMasVendidosDTO {
    private Long productoId;
    private String codigo;
    private String nombre;
    private String categoria;
    private Long vecesVendido;
    private BigDecimal cantidadVendida;
    private BigDecimal montoTotalGenerado;
}
