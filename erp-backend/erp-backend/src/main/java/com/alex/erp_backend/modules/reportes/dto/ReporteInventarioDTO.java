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
public class ReporteInventarioDTO {
    private Long totalProductos;
    private Long totalCategorias;
    private Long totalMarcas;
    private BigDecimal valorTotalInventario;
    private Long productosStockBajo;
}
