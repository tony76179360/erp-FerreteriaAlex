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
public class GuiaRemisionDetalleDTO {
    private Long id;
    private Long productoId;
    private String productoCodigo;
    private String productoNombre;
    private BigDecimal cantidad;
    private BigDecimal peso;
}
