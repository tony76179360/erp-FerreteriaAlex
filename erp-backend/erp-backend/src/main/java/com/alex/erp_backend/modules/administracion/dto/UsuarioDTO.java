package com.alex.erp_backend.modules.administracion.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UsuarioDTO {
    private Long id;
    private String username;
    private String password; // Solo para input (crear/cambiar clave)
    private String nombres;
    private String apellidos;
    private String rol;
    private Boolean activo;
}
