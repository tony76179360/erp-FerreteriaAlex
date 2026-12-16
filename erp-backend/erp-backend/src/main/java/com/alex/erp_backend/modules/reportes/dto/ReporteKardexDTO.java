package com.alex.erp_backend.modules.reportes.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReporteKardexDTO {
    private Long id;
    private LocalDateTime fecha;
    private String tipoMovimiento; // ENTRADA, SALIDA, AJUSTE
    private BigDecimal cantidad;
    private BigDecimal stockAnterior;
    private BigDecimal stockResultante;
    private BigDecimal costoUnitario;
    private String referencia;
    private Long productoId;
    private String productoCodigo;
    private String productoNombre;
}
