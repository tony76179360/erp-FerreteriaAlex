package com.alex.erp_backend.modules.productos.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AtributoDTO {
    private Long id;
    private String nombre;
    private Boolean activo;
}
