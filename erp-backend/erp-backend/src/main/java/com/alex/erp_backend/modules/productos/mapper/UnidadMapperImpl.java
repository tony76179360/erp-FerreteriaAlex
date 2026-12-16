package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.UnidadDTO;
import com.alex.erp_backend.modules.productos.model.Unidad;
import org.springframework.stereotype.Component;

@Component
public class UnidadMapperImpl implements UnidadMapper {

    @Override
    public UnidadDTO toDTO(Unidad unidad) {
        if (unidad == null) {
            return null;
        }

        return UnidadDTO.builder()
                .id(unidad.getId())
                .nombre(unidad.getNombre())
                .abreviatura(unidad.getAbreviatura())
                .activo(unidad.getActivo())
                .build();
    }

    @Override
    public Unidad toEntity(UnidadDTO unidadDTO) {
        if (unidadDTO == null) {
            return null;
        }

        return Unidad.builder()
                .id(unidadDTO.getId())
                .nombre(unidadDTO.getNombre())
                .abreviatura(unidadDTO.getAbreviatura())
                .activo(unidadDTO.getActivo())
                .build();
    }
}
