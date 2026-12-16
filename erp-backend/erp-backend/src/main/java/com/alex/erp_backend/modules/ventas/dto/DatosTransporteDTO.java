package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class DatosTransporteDTO {
    private String motivoTraslado;
    private LocalDateTime fechaTraslado;
    private String vehiculoPlaca;
    private String conductorDni;
    
    private String modalidadTraslado;
    private String transportistaRuc;
    private String transportistaNombre;
    
    private String direccionPartida;
    private String direccionLlegada;
    private Double pesoTotal;
}
