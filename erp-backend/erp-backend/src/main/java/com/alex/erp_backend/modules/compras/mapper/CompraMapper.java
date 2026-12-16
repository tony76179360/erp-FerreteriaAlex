package com.alex.erp_backend.modules.compras.mapper;

import com.alex.erp_backend.modules.compras.dto.CompraDTO;
import com.alex.erp_backend.modules.compras.dto.CompraDetalleDTO;
import com.alex.erp_backend.modules.compras.model.Compra;
import com.alex.erp_backend.modules.compras.model.CompraDetalle;

public interface CompraMapper {
    CompraDTO toDTO(Compra compra);
    CompraDetalleDTO toDetalleDTO(CompraDetalle detalle);
}
