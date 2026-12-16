package com.alex.erp_backend.modules.administracion.service;

import com.alex.erp_backend.modules.administracion.dto.UsuarioDTO;
import com.alex.erp_backend.modules.administracion.mapper.UsuarioMapper;
import com.alex.erp_backend.modules.administracion.model.Usuario;
import com.alex.erp_backend.modules.administracion.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;
import org.mindrot.jbcrypt.BCrypt;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final UsuarioMapper usuarioMapper;

    @Transactional(readOnly = true)
    public List<UsuarioDTO> findAll() {
        return usuarioRepository.findAll().stream()
                .map(usuarioMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UsuarioDTO findById(Long id) {
        return usuarioRepository.findById(id)
                .map(usuarioMapper::toDTO)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
    }

    @Transactional
    public UsuarioDTO save(UsuarioDTO dto) {
        if (usuarioRepository.findByUsername(dto.getUsername()).isPresent()) {
            throw new RuntimeException("El nombre de usuario ya existe");
        }

        if (dto.getPassword() == null || dto.getPassword().isBlank()) {
            throw new RuntimeException("La contraseña es obligatoria");
        }

        Usuario usuario = Usuario.builder()
                .username(dto.getUsername())
                .password(BCrypt.hashpw(dto.getPassword(), BCrypt.gensalt()))
                .nombres(dto.getNombres())
                .apellidos(dto.getApellidos())
                .rol(dto.getRol() != null ? dto.getRol() : "ADMIN")
                .activo(dto.getActivo() != null ? dto.getActivo() : true)
                .build();

        return usuarioMapper.toDTO(usuarioRepository.save(usuario));
    }

    @Transactional
    public UsuarioDTO update(Long id, UsuarioDTO dto) {
        Usuario existing = usuarioRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        if (!existing.getUsername().equals(dto.getUsername()) && 
            usuarioRepository.findByUsername(dto.getUsername()).isPresent()) {
            throw new RuntimeException("El nombre de usuario ya existe");
        }

        existing.setUsername(dto.getUsername());
        existing.setNombres(dto.getNombres());
        existing.setApellidos(dto.getApellidos());
        
        if (dto.getRol() != null) existing.setRol(dto.getRol());
        if (dto.getActivo() != null) existing.setActivo(dto.getActivo());
        
        // Si mandan password nuevo, se actualiza
        if (dto.getPassword() != null && !dto.getPassword().trim().isEmpty()) {
            existing.setPassword(BCrypt.hashpw(dto.getPassword(), BCrypt.gensalt()));
        }

        return usuarioMapper.toDTO(usuarioRepository.save(existing));
    }

    @Transactional
    public void delete(Long id) {
        Usuario existing = usuarioRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        existing.setActivo(false);
        usuarioRepository.save(existing);
    }
    
    @Transactional(readOnly = true)
    public UsuarioDTO login(String username, String password) {
        if (username == null || password == null) {
            throw new RuntimeException("Credenciales incorrectas");
        }
        String cleanUsername = username.trim();
        Usuario usuario = usuarioRepository.findByUsernameIgnoreCase(cleanUsername)
                .orElseThrow(() -> new RuntimeException("Credenciales incorrectas"));
                
        boolean passwordMatch = false;
        String cleanPassword = password.trim();

        if (usuario.getPassword().startsWith("$2a$")) {
            passwordMatch = BCrypt.checkpw(password, usuario.getPassword()) || 
                            BCrypt.checkpw(cleanPassword, usuario.getPassword());
        } else {
            passwordMatch = usuario.getPassword().equals(password) || 
                            usuario.getPassword().equals(cleanPassword);
        }

        if (!passwordMatch) {
            throw new RuntimeException("Credenciales incorrectas");
        }
        
        if (!usuario.getActivo()) {
            throw new RuntimeException("Usuario inactivo");
        }
        
        return usuarioMapper.toDTO(usuario);
    }
}
