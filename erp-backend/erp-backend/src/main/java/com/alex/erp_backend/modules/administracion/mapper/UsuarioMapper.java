package com.alex.erp_backend.modules.administracion.mapper;

import com.alex.erp_backend.modules.administracion.dto.UsuarioDTO;
import com.alex.erp_backend.modules.administracion.model.Usuario;
import org.springframework.stereotype.Component;

@Component
public class UsuarioMapper {
    
    public UsuarioDTO toDTO(Usuario usuario) {
        if (usuario == null) return null;
        return UsuarioDTO.builder()
                .id(usuario.getId())
                .username(usuario.getUsername())
                .nombres(usuario.getNombres())
                .apellidos(usuario.getApellidos())
                .rol(usuario.getRol())
                .activo(usuario.getActivo())
                // No devolvemos el password por seguridad
                .build();
    }
}
