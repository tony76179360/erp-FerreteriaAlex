package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConsolidarNotasRequest {
    private Long clienteId;
    private List<Long> notaVentaIds;
    private String tipoComprobante; // FACTURA (default) o BOLETA
    private String condicionPago;   // CREDITO o CONTADO
    private String medioPago;       // EFECTIVO, TRANSFERENCIA, YAPE, PLIN, etc.
    private Integer diasCredito;    // ej. 30, 15
    private String agrupamiento;    // "AGRUPADO" (default) o "DETALLADO"
    private String observaciones;
    private String vendedor;
}

