package com.alex.erp_backend.modules.caja.dto;

import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class MovimientoRequest {
    private MovimientoCaja.TipoMovimiento tipoMovimiento;
    private MovimientoCaja.CategoriaMovimiento categoria;
    private String descripcion;
    private BigDecimal monto;
    private Long referenciaId;
}
