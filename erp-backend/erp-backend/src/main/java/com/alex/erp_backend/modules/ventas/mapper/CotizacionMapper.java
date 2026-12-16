package com.alex.erp_backend.modules.ventas.mapper;

import com.alex.erp_backend.modules.ventas.dto.CotizacionDTO;
import com.alex.erp_backend.modules.ventas.dto.CotizacionDetalleDTO;
import com.alex.erp_backend.modules.ventas.model.Cotizacion;
import com.alex.erp_backend.modules.ventas.model.CotizacionDetalle;

public interface CotizacionMapper {
    CotizacionDTO toDTO(Cotizacion entity);
    Cotizacion toEntity(CotizacionDTO dto);
    
    CotizacionDetalleDTO toDetalleDTO(CotizacionDetalle entity);
    CotizacionDetalle toDetalleEntity(CotizacionDetalleDTO dto);
}
