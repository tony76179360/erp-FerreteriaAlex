package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.AtributoDTO;
import com.alex.erp_backend.modules.productos.mapper.AtributoMapper;
import com.alex.erp_backend.modules.productos.model.Atributo;
import com.alex.erp_backend.modules.productos.repository.AtributoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AtributoService {

    private final AtributoRepository atributoRepository;
    private final AtributoMapper atributoMapper;

    @Transactional(readOnly = true)
    public List<AtributoDTO> findAll() {
        return atributoRepository.findAll().stream()
                .map(atributoMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<AtributoDTO> findActivos() {
        return atributoRepository.findByActivoTrue().stream()
                .map(atributoMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional
    public AtributoDTO save(AtributoDTO dto) {
        Atributo entity = atributoMapper.toEntity(dto);
        if (entity.getActivo() == null) {
            entity.setActivo(true);
        }
        Atributo saved = atributoRepository.save(entity);
        return atributoMapper.toDTO(saved);
    }

    @Transactional
    public AtributoDTO update(Long id, AtributoDTO dto) {
        Atributo existing = atributoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Atributo no encontrado"));
        
        existing.setNombre(dto.getNombre());
        if (dto.getActivo() != null) {
            existing.setActivo(dto.getActivo());
        }
        
        Atributo updated = atributoRepository.save(existing);
        return atributoMapper.toDTO(updated);
    }

    @Transactional
    public void delete(Long id) {
        Atributo existing = atributoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Atributo no encontrado"));
        existing.setActivo(false);
        atributoRepository.save(existing);
    }
}
