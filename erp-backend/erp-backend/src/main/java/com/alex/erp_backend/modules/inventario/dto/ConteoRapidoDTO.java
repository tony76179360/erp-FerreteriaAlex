package com.alex.erp_backend.modules.inventario.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConteoRapidoDTO {
    private Long productoId;
    private BigDecimal stockFisico;
    private String motivo;
}
