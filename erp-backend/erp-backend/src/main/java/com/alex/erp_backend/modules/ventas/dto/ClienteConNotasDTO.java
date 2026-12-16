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
public class ClienteConNotasDTO {
    private Long id;
    private String nombre;
    private String numeroDocumento;
    private String tipoDocumento;
    private String direccion;
    private String telefono;
    private Long cantidadNotas;
    private BigDecimal totalAcumulado;
}

