package com.alex.erp_backend.modules.caja.dto;

import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MovimientoCajaDTO {
    private Long id;
    private Long sesionCajaId;
    private MovimientoCaja.TipoMovimiento tipoMovimiento;
    private MovimientoCaja.CategoriaMovimiento categoria;
    private String descripcion;
    private BigDecimal monto;
    private LocalDateTime fechaMovimiento;
    private Long referenciaId;
    private String clienteNombre;
    private String clienteDocumento;
    private String numeroDocumento;
    private String tipoComprobante;
}
