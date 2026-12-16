package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.MarcaDTO;
import com.alex.erp_backend.modules.productos.model.Marca;

/**
 * Interfaz que define los métodos de conversión entre Marca y MarcaDTO.
 */
public interface MarcaMapper {

    MarcaDTO toDTO(Marca marca);

    Marca toEntity(MarcaDTO marcaDTO);
}
