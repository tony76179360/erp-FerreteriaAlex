package com.alex.erp_backend.modules.productos.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnidadDTO {
    private Long id;
    private String nombre;
    private String abreviatura;
    private Boolean activo;
}
