package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.UnidadDTO;
import com.alex.erp_backend.modules.productos.model.Unidad;

public interface UnidadMapper {
    UnidadDTO toDTO(Unidad unidad);
    Unidad toEntity(UnidadDTO unidadDTO);
}
