package com.alex.erp_backend.modules.inventario.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConteoMasivoDTO {
    private String motivo;
    private List<ItemConteo> items;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ItemConteo {
        private Long productoId;
        private BigDecimal stockFisico;
    }
}
