package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.CategoriaDTO;
import com.alex.erp_backend.modules.productos.model.Categoria;

/**
 * Interfaz que define los métodos de conversión entre Categoria y CategoriaDTO.
 */
public interface CategoriaMapper {

    // Convierte de Base de Datos (Model) hacia React (DTO)
    CategoriaDTO toDto(Categoria categoria);

    // Convierte de React (DTO) hacia Base de Datos (Model)
    Categoria toEntity(CategoriaDTO categoriaDTO);
}