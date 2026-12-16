package com.alex.erp_backend.modules.clientes.mapper;

import com.alex.erp_backend.modules.clientes.dto.ClienteDTO;
import com.alex.erp_backend.modules.clientes.model.Cliente;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

@Component
public class ClienteMapper {
    
    public ClienteDTO toDTO(Cliente cliente) {
        if (cliente == null) return null;
        
        String nombreRs = cliente.getRazonSocial() != null && !cliente.getRazonSocial().isEmpty() 
            ? cliente.getRazonSocial() 
            : (cliente.getNombres() != null ? cliente.getNombres() + " " + (cliente.getApellidos() != null ? cliente.getApellidos() : "") : "");
            
        return ClienteDTO.builder()
                .id(cliente.getId())
                .tipoDocumento(cliente.getTipoDocumento() != null ? cliente.getTipoDocumento().name() : null)
                .numeroDocumento(cliente.getNumeroDocumento())
                .nombreRazonSocial(nombreRs.trim())
                .direccion(cliente.getDireccion())
                .telefono(cliente.getTelefono())
                .correo(cliente.getCorreo())
                .esAgenteRetencion(cliente.getEsAgenteRetencion())
                .activo(cliente.getActivo())
                .build();
    }
    
    public Cliente toEntity(ClienteDTO dto) {
        if (dto == null) return null;
        
        Cliente.TipoDocumento tipoDoc = null;
        if (dto.getTipoDocumento() != null) {
            try {
                tipoDoc = Cliente.TipoDocumento.valueOf(dto.getTipoDocumento());
            } catch (IllegalArgumentException e) {
                // Ignore or handle
            }
        }
        
        Cliente.TipoPersona tipoPer = (tipoDoc == Cliente.TipoDocumento.RUC) ? Cliente.TipoPersona.PJ : Cliente.TipoPersona.PN;
        
        return Cliente.builder()
                .id(dto.getId())
                .tipoDocumento(tipoDoc)
                .tipoPersona(tipoPer)
                .numeroDocumento(dto.getNumeroDocumento())
                .razonSocial(dto.getNombreRazonSocial())
                .nombres(tipoPer == Cliente.TipoPersona.PN ? dto.getNombreRazonSocial() : null)
                .direccion(dto.getDireccion())
                .telefono(dto.getTelefono())
                .correo(dto.getCorreo())
                .esAgenteRetencion(dto.getEsAgenteRetencion() != null ? dto.getEsAgenteRetencion() : false)
                .activo(dto.getActivo() != null ? dto.getActivo() : true)
                .esCliente(true)
                .build();
    }
    
    public List<ClienteDTO> toDTOs(List<Cliente> clientes) {
        if (clientes == null) return null;
        return clientes.stream().map(this::toDTO).collect(Collectors.toList());
    }
    
    public void updateEntityFromDTO(ClienteDTO dto, Cliente cliente) {
        if (dto == null || cliente == null) return;
        
        if (dto.getTipoDocumento() != null) {
            try {
                Cliente.TipoDocumento tipoDoc = Cliente.TipoDocumento.valueOf(dto.getTipoDocumento());
                cliente.setTipoDocumento(tipoDoc);
                cliente.setTipoPersona(tipoDoc == Cliente.TipoDocumento.RUC ? Cliente.TipoPersona.PJ : Cliente.TipoPersona.PN);
            } catch (IllegalArgumentException e) {
                // Ignore
            }
        }
        
        if (dto.getNumeroDocumento() != null) cliente.setNumeroDocumento(dto.getNumeroDocumento());
        if (dto.getNombreRazonSocial() != null) {
            cliente.setRazonSocial(dto.getNombreRazonSocial());
            if (cliente.getTipoPersona() == Cliente.TipoPersona.PN) {
                cliente.setNombres(dto.getNombreRazonSocial());
            }
        }
        if (dto.getDireccion() != null) cliente.setDireccion(dto.getDireccion());
        if (dto.getTelefono() != null) cliente.setTelefono(dto.getTelefono());
        if (dto.getCorreo() != null) cliente.setCorreo(dto.getCorreo());
        if (dto.getEsAgenteRetencion() != null) cliente.setEsAgenteRetencion(dto.getEsAgenteRetencion());
        if (dto.getActivo() != null) cliente.setActivo(dto.getActivo());
    }
}
