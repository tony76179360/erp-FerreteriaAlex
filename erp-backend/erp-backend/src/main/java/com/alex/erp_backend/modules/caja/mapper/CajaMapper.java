package com.alex.erp_backend.modules.caja.mapper;

import com.alex.erp_backend.modules.caja.dto.MovimientoCajaDTO;
import com.alex.erp_backend.modules.caja.dto.SesionCajaDTO;
import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import com.alex.erp_backend.modules.caja.model.SesionCaja;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface CajaMapper {

    @Mapping(source = "usuario.id", target = "usuarioId")
    @Mapping(source = "usuario.nombres", target = "usuarioNombre")
    SesionCajaDTO toDto(SesionCaja sesionCaja);

    @Mapping(source = "sesionCaja.id", target = "sesionCajaId")
    @Mapping(target = "clienteNombre", ignore = true)
    @Mapping(target = "clienteDocumento", ignore = true)
    @Mapping(target = "numeroDocumento", ignore = true)
    @Mapping(target = "tipoComprobante", ignore = true)
    MovimientoCajaDTO toDto(MovimientoCaja movimientoCaja);
}
