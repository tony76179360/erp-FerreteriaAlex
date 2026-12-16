package com.alex.erp_backend.modules.administracion.mapper;

import com.alex.erp_backend.modules.administracion.dto.EmpresaDTO;
import com.alex.erp_backend.modules.administracion.model.Empresa;
import org.springframework.stereotype.Component;

@Component
public class EmpresaMapper {
    
    public EmpresaDTO toDTO(Empresa empresa) {
        if (empresa == null) return null;
        return EmpresaDTO.builder()
                .id(empresa.getId())
                .ruc(empresa.getRuc())
                .razonSocial(empresa.getRazonSocial())
                .nombreComercial(empresa.getNombreComercial())
                .direccion(empresa.getDireccion())
                .telefono(empresa.getTelefono())
                .email(empresa.getEmail())
                .porcentajeIgv(empresa.getPorcentajeIgv())
                .monedaPrincipal(empresa.getMonedaPrincipal())
                .logoUrl(empresa.getLogoUrl())
                .build();
    }
}
