package com.alex.erp_backend.modules.socios.service;

import com.alex.erp_backend.modules.socios.dto.SocioNegocioDTO;
import com.alex.erp_backend.modules.socios.mapper.SocioNegocioMapper;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SocioNegocioService {

    private final SocioNegocioRepository repository;
    private final SocioNegocioMapper mapper;

    @Transactional(readOnly = true)
    public List<SocioNegocioDTO> findAll() {
        return repository.findByActivoTrue().stream()
                .map(mapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<SocioNegocioDTO> findProveedores() {
        return repository.findByEsProveedorTrue().stream()
                .map(mapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<SocioNegocioDTO> findClientes() {
        return repository.findByEsClienteTrue().stream()
                .map(mapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public SocioNegocioDTO findById(Long id) {
        SocioNegocio entity = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Socio de negocio no encontrado con ID: " + id));
        return mapper.toDTO(entity);
    }

    @Transactional
    public SocioNegocioDTO create(SocioNegocioDTO dto) {
        SocioNegocio entity = mapper.toEntity(dto);

        // Check if the socio already exists by numeroDocumento first (if valid and not generic)
        java.util.Optional<SocioNegocio> existingOpt = java.util.Optional.empty();
        String numDoc = entity.getNumeroDocumento() != null ? entity.getNumeroDocumento().trim() : "";
        if (!numDoc.isEmpty() && !"0".equals(numDoc) && !"00000000".equals(numDoc)) {
            existingOpt = repository.findByNumeroDocumento(numDoc);
        }

        // If not found by numeroDocumento, check by codigo (if provided and not empty)
        String codigo = entity.getCodigo() != null ? entity.getCodigo().trim() : "";
        if (existingOpt.isEmpty() && !codigo.isEmpty()) {
            existingOpt = repository.findByCodigo(codigo);
        }

        if (existingOpt.isPresent()) {
            SocioNegocio existing = existingOpt.get();
            // Update fields that might have changed (like address or name from SUNAT, telefono, correo)
            if (entity.getNombres() != null && !entity.getNombres().trim().isEmpty()) existing.setNombres(entity.getNombres().trim());
            if (entity.getApellidos() != null && !entity.getApellidos().trim().isEmpty()) existing.setApellidos(entity.getApellidos().trim());
            if (entity.getRazonSocial() != null && !entity.getRazonSocial().trim().isEmpty()) existing.setRazonSocial(entity.getRazonSocial().trim());
            if (entity.getDireccion() != null && !entity.getDireccion().trim().isEmpty()) existing.setDireccion(entity.getDireccion().trim());
            if (entity.getTelefono() != null && !entity.getTelefono().trim().isEmpty()) existing.setTelefono(entity.getTelefono().trim());
            if (entity.getCorreo() != null && !entity.getCorreo().trim().isEmpty()) existing.setCorreo(entity.getCorreo().trim());
            if (entity.getContacto() != null && !entity.getContacto().trim().isEmpty()) existing.setContacto(entity.getContacto().trim());
            if (entity.getTipoPersona() != null) existing.setTipoPersona(entity.getTipoPersona());
            if (entity.getTipoDocumento() != null) existing.setTipoDocumento(entity.getTipoDocumento());
            if (entity.getEsAgenteRetencion() != null) existing.setEsAgenteRetencion(entity.getEsAgenteRetencion());

            // If creating client or proveedor, ensure the appropriate flag is set
            if (Boolean.TRUE.equals(entity.getEsCliente())) existing.setEsCliente(true);
            if (Boolean.TRUE.equals(entity.getEsProveedor())) existing.setEsProveedor(true);

            // Re-activate client! (Fixes issue where inactive client stays inactive when re-added)
            existing.setActivo(true);

            SocioNegocio saved = repository.save(existing);
            return mapper.toDTO(saved);
        }

        // Ensure codigo is not empty (schema has nullable = false, unique = true)
        if (entity.getCodigo() == null || entity.getCodigo().trim().isEmpty()) {
            if (!numDoc.isEmpty() && !"0".equals(numDoc) && !"00000000".equals(numDoc) && repository.findByCodigo(numDoc).isEmpty()) {
                entity.setCodigo(numDoc);
            } else {
                entity.setCodigo("CLI-" + (System.currentTimeMillis() % 10000000));
            }
        }

        if (entity.getActivo() == null) entity.setActivo(true);
        if (entity.getEsCliente() == null) entity.setEsCliente(true);
        if (entity.getEsProveedor() == null) entity.setEsProveedor(false);
        if (entity.getEsAgenteRetencion() == null) entity.setEsAgenteRetencion(false);
        
        if (entity.getLimiteCredito() == null) entity.setLimiteCredito(java.math.BigDecimal.ZERO);
        if (entity.getSaldoActual() == null) entity.setSaldoActual(java.math.BigDecimal.ZERO);
        
        // Limpiar campos vacíos para evitar problemas
        if (entity.getNombres() != null && entity.getNombres().trim().isEmpty()) entity.setNombres(null);
        if (entity.getApellidos() != null && entity.getApellidos().trim().isEmpty()) entity.setApellidos(null);
        if (entity.getRazonSocial() != null && entity.getRazonSocial().trim().isEmpty()) entity.setRazonSocial(null);
        if (entity.getCorreo() != null && entity.getCorreo().trim().isEmpty()) entity.setCorreo(null);

        SocioNegocio saved = repository.save(entity);
        return mapper.toDTO(saved);
    }

    @Transactional
    public SocioNegocioDTO update(Long id, SocioNegocioDTO dto) {
        SocioNegocio existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Socio de negocio no encontrado con ID: " + id));

        existing.setCodigo(dto.getCodigo());
        existing.setTipoPersona(dto.getTipoPersona() != null ? SocioNegocio.TipoPersona.valueOf(dto.getTipoPersona()) : existing.getTipoPersona());
        existing.setTipoDocumento(dto.getTipoDocumento() != null ? SocioNegocio.TipoDocumento.valueOf(dto.getTipoDocumento()) : existing.getTipoDocumento());
        existing.setNumeroDocumento(dto.getNumeroDocumento());
        
        // Limpiar campos vacíos
        existing.setNombres(dto.getNombres() != null && dto.getNombres().trim().isEmpty() ? null : dto.getNombres());
        existing.setApellidos(dto.getApellidos() != null && dto.getApellidos().trim().isEmpty() ? null : dto.getApellidos());
        existing.setRazonSocial(dto.getRazonSocial() != null && dto.getRazonSocial().trim().isEmpty() ? null : dto.getRazonSocial());
        existing.setCorreo(dto.getCorreo() != null && dto.getCorreo().trim().isEmpty() ? null : dto.getCorreo());
        
        existing.setDireccion(dto.getDireccion());
        existing.setTelefono(dto.getTelefono());
        existing.setContacto(dto.getContacto());
        if (dto.getLimiteCredito() != null) existing.setLimiteCredito(dto.getLimiteCredito());
        if (dto.getEsCliente() != null) existing.setEsCliente(dto.getEsCliente());
        if (dto.getEsProveedor() != null) existing.setEsProveedor(dto.getEsProveedor());
        if (dto.getEsAgenteRetencion() != null) existing.setEsAgenteRetencion(dto.getEsAgenteRetencion());
        if (dto.getActivo() != null) existing.setActivo(dto.getActivo());

        SocioNegocio updated = repository.save(existing);
        return mapper.toDTO(updated);
    }

    @Transactional
    public void delete(Long id) {
        SocioNegocio existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Socio de negocio no encontrado con ID: " + id));
        // Borrado lógico
        existing.setActivo(false);
        repository.save(existing);
    }
}
