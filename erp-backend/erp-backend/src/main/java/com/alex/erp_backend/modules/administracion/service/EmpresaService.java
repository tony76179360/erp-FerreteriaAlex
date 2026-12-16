package com.alex.erp_backend.modules.administracion.service;

import com.alex.erp_backend.modules.administracion.dto.EmpresaDTO;
import com.alex.erp_backend.modules.administracion.mapper.EmpresaMapper;
import com.alex.erp_backend.modules.administracion.model.Empresa;
import com.alex.erp_backend.modules.administracion.repository.EmpresaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class EmpresaService {

    private final EmpresaRepository empresaRepository;
    private final EmpresaMapper empresaMapper;

    @Transactional
    public EmpresaDTO getEmpresa() {
        Empresa empresa = empresaRepository.findById(1L).orElse(null);
        if (empresa == null) {
            empresa = Empresa.builder()
                    .razonSocial("Mi Empresa S.A.C.")
                    .ruc("20000000000")
                    .porcentajeIgv(new BigDecimal("18.00"))
                    .monedaPrincipal("PEN")
                    .build();
            empresa = empresaRepository.save(empresa);
        }
        return empresaMapper.toDTO(empresa);
    }

    @Transactional
    public EmpresaDTO updateEmpresa(EmpresaDTO dto) {
        Empresa empresa = empresaRepository.findById(1L).orElse(null);
        if (empresa == null) {
            empresa = new Empresa();
        }
        
        empresa.setRuc(dto.getRuc());
        empresa.setRazonSocial(dto.getRazonSocial());
        empresa.setNombreComercial(dto.getNombreComercial());
        empresa.setDireccion(dto.getDireccion());
        empresa.setTelefono(dto.getTelefono());
        empresa.setEmail(dto.getEmail());
        
        if (dto.getPorcentajeIgv() != null) {
            empresa.setPorcentajeIgv(dto.getPorcentajeIgv());
        }
        if (dto.getMonedaPrincipal() != null) {
            empresa.setMonedaPrincipal(dto.getMonedaPrincipal());
        }
        
        empresa.setLogoUrl(dto.getLogoUrl());
        
        Empresa updated = empresaRepository.save(empresa);
        return empresaMapper.toDTO(updated);
    }
}
