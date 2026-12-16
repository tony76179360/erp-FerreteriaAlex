package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.MarcaDTO;
import com.alex.erp_backend.modules.productos.mapper.MarcaMapper;
import com.alex.erp_backend.modules.productos.model.Marca;
import com.alex.erp_backend.modules.productos.repository.MarcaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MarcaService {

    private final MarcaRepository marcaRepository;
    private final MarcaMapper marcaMapper;

    @Transactional(readOnly = true)
    public List<MarcaDTO> findAll() {
        return marcaRepository.findAllByOrderByNombreAsc().stream()
                .map(marcaMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional
    public MarcaDTO create(MarcaDTO marcaDTO) {
        Marca marca = marcaMapper.toEntity(marcaDTO);
        
        // Regla de Negocio: Asignación por Defecto
        if (marca.getActivo() == null) {
            marca.setActivo(true);
        }
        
        Marca savedMarca = marcaRepository.save(marca);
        return marcaMapper.toDTO(savedMarca);
    }

    @Transactional
    public MarcaDTO update(Long id, MarcaDTO marcaDTO) {
        Marca existingMarca = marcaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Marca no encontrada con ID: " + id));

        existingMarca.setNombre(marcaDTO.getNombre());
        if (marcaDTO.getActivo() != null) {
            existingMarca.setActivo(marcaDTO.getActivo());
        }

        Marca updatedMarca = marcaRepository.save(existingMarca);
        return marcaMapper.toDTO(updatedMarca);
    }

    @Transactional
    public void delete(Long id) {
        Marca existingMarca = marcaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Marca no encontrada con ID: " + id));
        
        // Regla de Negocio: Borrado Lógico
        existingMarca.setActivo(false);
        marcaRepository.save(existingMarca);
    }
}
