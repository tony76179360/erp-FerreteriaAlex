package com.alex.erp_backend.modules.ventas.dto;

import lombok.Data;

@Data
public class GenerarNotaCreditoRequest {
    private Long ventaId;
    private String codigoMotivo; // ej. "07"
    private String motivoDescripcion; // ej. "Devolucion por item defectuoso"
}
