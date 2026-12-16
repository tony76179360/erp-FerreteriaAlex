package com.alex.erp_backend.modules.ventas.dto;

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
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class GuiaRemisionDTO {
    private Long id;
    private Long ventaId;
    private Long clienteId;
    private String clienteNombre;
    private String clienteDocumento;
    private String clienteTelefono;
    private String clienteCorreo;
    
    private String numeroDocumento;
    private LocalDateTime fechaEmision;
    private LocalDateTime fechaTraslado;
    
    private String motivoTraslado;
    private String direccionPartida;
    private String direccionLlegada;
    private String vehiculoPlaca;
    private String conductorDni;
    
    private String modalidadTraslado;
    private String transportistaRuc;
    private String transportistaNombre;
    
    private BigDecimal pesoTotal;
    private String estado;
    
    private String estadoSunat;
    private String mensajeCdr;
    private String hashCpe;
    private String xmlPath;
    private String cdrPath;
    private String ticketSunat;

    @Builder.Default
    private List<GuiaRemisionDetalleDTO> detalles = new ArrayList<>();
}
