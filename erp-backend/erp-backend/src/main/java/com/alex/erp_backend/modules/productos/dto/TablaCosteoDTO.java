package com.alex.erp_backend.modules.productos.dto;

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
public class TablaCosteoDTO {
    private Long id;
    private String nombre;
    private Long proveedorId;
    private String proveedorNombre;
    private String moneda;
    private BigDecimal factorIgv;
    private BigDecimal tipoCambio;
    private BigDecimal factorGanancia;
    private String tipoRedondeo;
    private Boolean costoIncluyeIgv;
    private Boolean autoSincronizar;
    private Integer orden;
    private Boolean activo;
    private Integer totalItems;
    private Integer itemsVinculados;
    private LocalDateTime updatedAt;

    @Builder.Default
    private List<TablaCosteoItemDTO> items = new ArrayList<>();
}

