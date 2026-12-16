package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.MarcaDTO;
import com.alex.erp_backend.modules.productos.model.Marca;
import org.springframework.stereotype.Component;

/**
 * Implementación manual del mapper entre Marca y MarcaDTO.
 */
@Component
public class MarcaMapperImpl implements MarcaMapper {

    @Override
    public MarcaDTO toDTO(Marca marca) {
        if (marca == null) {
            return null;
        }

        return MarcaDTO.builder()
                .id(marca.getId())
                .nombre(marca.getNombre())
                .activo(marca.getActivo())
                .build();
    }

    @Override
    public Marca toEntity(MarcaDTO marcaDTO) {
        if (marcaDTO == null) {
            return null;
        }

        return Marca.builder()
                .id(marcaDTO.getId())
                .nombre(marcaDTO.getNombre())
                .activo(marcaDTO.getActivo())
                .build();
    }
}
