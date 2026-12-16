package com.alex.erp_backend.modules.clientes.service;

import com.alex.erp_backend.modules.clientes.dto.ClienteDTO;
import com.alex.erp_backend.modules.clientes.mapper.ClienteMapper;
import com.alex.erp_backend.modules.clientes.model.Cliente;
import com.alex.erp_backend.modules.clientes.repository.ClienteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ClienteService {
    
    private final ClienteRepository clienteRepository;
    private final ClienteMapper clienteMapper;

    @Transactional(readOnly = true)
    public List<ClienteDTO> findAll() {
        return clienteMapper.toDTOs(clienteRepository.findByActivoTrue());
    }

    @Transactional(readOnly = true)
    public ClienteDTO findById(Long id) {
        return clienteRepository.findById(id)
                .map(clienteMapper::toDTO)
                .orElse(null);
    }

    @Transactional
    public ClienteDTO save(ClienteDTO dto) {
        if (dto.getActivo() == null) {
            dto.setActivo(true);
        }
        Cliente cliente = clienteMapper.toEntity(dto);
        cliente = clienteRepository.save(cliente);
        return clienteMapper.toDTO(cliente);
    }

    @Transactional
    public ClienteDTO update(Long id, ClienteDTO dto) {
        return clienteRepository.findById(id).map(existing -> {
            clienteMapper.updateEntityFromDTO(dto, existing);
            existing = clienteRepository.save(existing);
            return clienteMapper.toDTO(existing);
        }).orElse(null);
    }

    @Transactional(readOnly = true)
    public ClienteDTO findByNumeroDocumento(String numeroDocumento) {
        if (numeroDocumento == null || numeroDocumento.trim().isEmpty()) {
            return null;
        }
        return clienteRepository.findByNumeroDocumento(numeroDocumento.trim())
                .map(clienteMapper::toDTO)
                .orElse(null);
    }

    @Transactional
    public ClienteDTO actualizarContacto(Long id, String telefono, String correo, Boolean sobrescribir) {
        return clienteRepository.findById(id).map(cliente -> {
            actualizarContactoInterno(cliente, telefono, correo, sobrescribir);
            cliente = clienteRepository.save(cliente);
            return clienteMapper.toDTO(cliente);
        }).orElse(null);
    }

    @Transactional
    public ClienteDTO actualizarContactoPorDocumento(String numeroDocumento, String telefono, String correo, Boolean sobrescribir) {
        if (numeroDocumento == null || numeroDocumento.trim().equals("00000000") || numeroDocumento.trim().length() < 8) {
            return null;
        }
        return clienteRepository.findByNumeroDocumento(numeroDocumento.trim()).map(cliente -> {
            actualizarContactoInterno(cliente, telefono, correo, sobrescribir);
            cliente = clienteRepository.save(cliente);
            return clienteMapper.toDTO(cliente);
        }).orElse(null);
    }

    private void actualizarContactoInterno(Cliente cliente, String telefono, String correo, Boolean sobrescribir) {
        boolean overwrite = Boolean.TRUE.equals(sobrescribir);
        if (telefono != null && !telefono.trim().isEmpty()) {
            cliente.setTelefono(formatearContacto(cliente.getTelefono(), telefono.trim(), overwrite, 100));
        }
        if (correo != null && !correo.trim().isEmpty()) {
            cliente.setCorreo(formatearContacto(cliente.getCorreo(), correo.trim(), overwrite, 500));
        }
    }

    private String formatearContacto(String actual, String nuevo, boolean sobrescribir, int maxLength) {
        if (sobrescribir || actual == null || actual.trim().isEmpty()) {
            return nuevo.length() > maxLength ? nuevo.substring(0, maxLength) : nuevo;
        }
        
        java.util.LinkedHashSet<String> set = new java.util.LinkedHashSet<>();
        
        // Agregar nuevos primero para que queden como más recientes
        for (String n : nuevo.split("[,;\\|/]+")) {
            String limpio = n.trim();
            if (!limpio.isEmpty()) set.add(limpio);
        }
        // Luego agregar los existentes que no estén repetidos
        for (String e : actual.split("[,;\\|/]+")) {
            String limpio = e.trim();
            if (!limpio.isEmpty()) set.add(limpio);
        }
        
        StringBuilder sb = new StringBuilder();
        for (String item : set) {
            if (sb.length() == 0) {
                if (item.length() <= maxLength) sb.append(item);
            } else {
                if (sb.length() + 2 + item.length() <= maxLength) {
                    sb.append(", ").append(item);
                }
            }
        }
        return sb.toString();
    }

    @Transactional
    public void delete(Long id) {
        clienteRepository.findById(id).ifPresent(cliente -> {
            cliente.setActivo(false);
            clienteRepository.save(cliente);
        });
    }
}
