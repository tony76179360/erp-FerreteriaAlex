package com.alex.erp_backend.modules.inventario.dto;

import com.alex.erp_backend.modules.inventario.model.MovimientoInventario.TipoMovimiento;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class AjusteInventarioDTO {
    private Long productoId;
    private TipoMovimiento tipoMovimiento; // ENTRADA o SALIDA
    private BigDecimal cantidad;
    private String justificacion;
}
