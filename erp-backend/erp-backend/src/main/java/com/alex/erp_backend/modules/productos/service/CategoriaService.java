package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.CategoriaDTO;
import com.alex.erp_backend.modules.productos.mapper.CategoriaMapper;
import com.alex.erp_backend.modules.productos.model.Categoria;
import com.alex.erp_backend.modules.productos.repository.CategoriaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CategoriaService {

    private final CategoriaRepository categoriaRepository;
    private final CategoriaMapper categoriaMapper;

    // Método para listar solo las categorías activas
    @Transactional(readOnly = true)
    public List<CategoriaDTO> listarCategoriasActivas() {
        return categoriaRepository.findAllByActivoTrueOrderByNombreAsc().stream()
                .map(categoriaMapper::toDto)
                .collect(Collectors.toList());
    }

    // Método para crear una nueva categoría -- el sistema asigna el estado por defecto automáticamente.
    @Transactional
    public CategoriaDTO crearCategoria(CategoriaDTO categoriaDTO) {
        Categoria categoria = categoriaMapper.toEntity(categoriaDTO);

        // Regla de Negocio: Asignación por Defecto
        if (categoria.getActivo() == null) {
            categoria.setActivo(true);
        }

        Categoria categoriaGuardada = categoriaRepository.save(categoria);
        return categoriaMapper.toDto(categoriaGuardada);
    }

    @Transactional
    public CategoriaDTO actualizarCategoria(Long id, CategoriaDTO categoriaDTO) {
        Categoria categoriaExistente = categoriaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Categoría no encontrada con ID: " + id));

        categoriaExistente.setNombre(categoriaDTO.getNombre());
        categoriaExistente.setDescripcion(categoriaDTO.getDescripcion());
        if (categoriaDTO.getActivo() != null) {
            categoriaExistente.setActivo(categoriaDTO.getActivo());
        }

        Categoria categoriaActualizada = categoriaRepository.save(categoriaExistente);
        return categoriaMapper.toDto(categoriaActualizada);
    }

    @Transactional
    public void eliminarCategoria(Long id) {
        Categoria categoriaExistente = categoriaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Categoría no encontrada con ID: " + id));

        // Regla de negocio: Borrado lógico
        categoriaExistente.setActivo(false);
        categoriaRepository.save(categoriaExistente);
    }
}