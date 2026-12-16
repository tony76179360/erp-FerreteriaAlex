package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.UnidadDTO;
import com.alex.erp_backend.modules.productos.mapper.UnidadMapper;
import com.alex.erp_backend.modules.productos.model.Unidad;
import com.alex.erp_backend.modules.productos.repository.UnidadRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UnidadService {

    private final UnidadRepository unidadRepository;
    private final UnidadMapper unidadMapper;

    @Transactional(readOnly = true)
    public List<UnidadDTO> findAll() {
        return unidadRepository.findAllByOrderByNombreAsc().stream()
                .map(unidadMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UnidadDTO> findActivas() {
        return unidadRepository.findByActivoTrueOrderByNombreAsc().stream()
                .map(unidadMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional
    public UnidadDTO save(UnidadDTO unidadDTO) {
        Unidad unidad = unidadMapper.toEntity(unidadDTO);
        if (unidad.getActivo() == null) {
            unidad.setActivo(true);
        }
        Unidad saved = unidadRepository.save(unidad);
        return unidadMapper.toDTO(saved);
    }

    @Transactional
    public UnidadDTO update(Long id, UnidadDTO unidadDTO) {
        Unidad existingUnidad = unidadRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Unidad no encontrada"));

        existingUnidad.setNombre(unidadDTO.getNombre());
        existingUnidad.setAbreviatura(unidadDTO.getAbreviatura());
        
        if (unidadDTO.getActivo() != null) {
            existingUnidad.setActivo(unidadDTO.getActivo());
        }

        Unidad updated = unidadRepository.save(existingUnidad);
        return unidadMapper.toDTO(updated);
    }

    @Transactional
    public void delete(Long id) {
        Unidad existingUnidad = unidadRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Unidad no encontrada"));
        
        existingUnidad.setActivo(false);
        unidadRepository.save(existingUnidad);
    }
}
