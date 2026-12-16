package com.alex.erp_backend.modules.caja.dto;

import com.alex.erp_backend.modules.caja.model.SesionCaja;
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
public class SesionCajaDTO {
    private Long id;
    private LocalDateTime fechaApertura;
    private LocalDateTime fechaCierre;
    private BigDecimal saldoInicial;
    private BigDecimal saldoFinal;
    private SesionCaja.EstadoCaja estado;
    private Long usuarioId;
    private String usuarioNombre;
    private BigDecimal totalIngresos;
    private BigDecimal totalEgresos;
    private Integer cantidadMovimientos;
}
