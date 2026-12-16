package com.alex.erp_backend.modules.reportes.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReporteRendimientoDTO {
    private List<RendimientoPuntoDTO> semana;
    private List<RendimientoPuntoDTO> mes;
}
