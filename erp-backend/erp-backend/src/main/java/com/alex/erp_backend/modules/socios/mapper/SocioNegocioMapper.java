package com.alex.erp_backend.modules.socios.mapper;

import com.alex.erp_backend.modules.socios.dto.SocioNegocioDTO;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;

public interface SocioNegocioMapper {
    SocioNegocioDTO toDTO(SocioNegocio entity);
    SocioNegocio toEntity(SocioNegocioDTO dto);
}
