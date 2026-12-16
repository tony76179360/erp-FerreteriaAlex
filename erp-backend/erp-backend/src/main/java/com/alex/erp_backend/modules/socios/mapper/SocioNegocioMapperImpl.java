package com.alex.erp_backend.modules.socios.mapper;

import com.alex.erp_backend.modules.socios.dto.SocioNegocioDTO;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import org.springframework.stereotype.Component;

@Component
public class SocioNegocioMapperImpl implements SocioNegocioMapper {

    @Override
    public SocioNegocioDTO toDTO(SocioNegocio entity) {
        if (entity == null) return null;

        return SocioNegocioDTO.builder()
                .id(entity.getId())
                .codigo(entity.getCodigo())
                .tipoPersona(entity.getTipoPersona() != null ? entity.getTipoPersona().name() : null)
                .tipoDocumento(entity.getTipoDocumento() != null ? entity.getTipoDocumento().name() : null)
                .numeroDocumento(entity.getNumeroDocumento())
                .nombres(entity.getNombres())
                .apellidos(entity.getApellidos())
                .razonSocial(entity.getRazonSocial())
                .direccion(entity.getDireccion())
                .telefono(entity.getTelefono())
                .correo(entity.getCorreo())
                .contacto(entity.getContacto())
                .limiteCredito(entity.getLimiteCredito())
                .saldoActual(entity.getSaldoActual())
                .ultimaCompra(entity.getUltimaCompra())
                .ultimaVenta(entity.getUltimaVenta())
                .esCliente(entity.getEsCliente())
                .esProveedor(entity.getEsProveedor())
                .esAgenteRetencion(entity.getEsAgenteRetencion())
                .activo(entity.getActivo())
                .build();
    }

    @Override
    public SocioNegocio toEntity(SocioNegocioDTO dto) {
        if (dto == null) return null;

        return SocioNegocio.builder()
                .id(dto.getId())
                .codigo(dto.getCodigo())
                .tipoPersona(dto.getTipoPersona() != null ? SocioNegocio.TipoPersona.valueOf(dto.getTipoPersona()) : null)
                .tipoDocumento(dto.getTipoDocumento() != null ? SocioNegocio.TipoDocumento.valueOf(dto.getTipoDocumento()) : null)
                .numeroDocumento(dto.getNumeroDocumento())
                .nombres(dto.getNombres())
                .apellidos(dto.getApellidos())
                .razonSocial(dto.getRazonSocial())
                .direccion(dto.getDireccion())
                .telefono(dto.getTelefono())
                .correo(dto.getCorreo())
                .contacto(dto.getContacto())
                .limiteCredito(dto.getLimiteCredito())
                .saldoActual(dto.getSaldoActual())
                .ultimaCompra(dto.getUltimaCompra())
                .ultimaVenta(dto.getUltimaVenta())
                .esCliente(dto.getEsCliente())
                .esProveedor(dto.getEsProveedor())
                .esAgenteRetencion(dto.getEsAgenteRetencion())
                .activo(dto.getActivo())
                .build();
    }
}
