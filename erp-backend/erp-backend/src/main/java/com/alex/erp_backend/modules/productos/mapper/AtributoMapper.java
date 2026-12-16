package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.AtributoDTO;
import com.alex.erp_backend.modules.productos.model.Atributo;
import org.springframework.stereotype.Component;

@Component
public class AtributoMapper {

    public AtributoDTO toDTO(Atributo atributo) {
        if (atributo == null) return null;
        return AtributoDTO.builder()
                .id(atributo.getId())
                .nombre(atributo.getNombre())
                .activo(atributo.getActivo())
                .build();
    }

    public Atributo toEntity(AtributoDTO dto) {
        if (dto == null) return null;
        return Atributo.builder()
                .id(dto.getId())
                .nombre(dto.getNombre())
                .activo(dto.getActivo())
                .build();
    }
}
