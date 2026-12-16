package com.alex.erp_backend.modules.compras.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CompraDTO {
    private Long id;
    private Long proveedorId;
    private String proveedorNombre;
    private String proveedorDocumento;
    private Long usuarioId;
    private LocalDate fechaEmision;
    private LocalDateTime fechaRegistro;
    private LocalDate fechaVencimiento;
    private String tipoComprobante;
    private String numeroDocumento;
    private String moneda;
    private BigDecimal porcentajeIgv;
    private BigDecimal subtotal;
    private BigDecimal descuento;
    private BigDecimal igv;
    private BigDecimal total;
    private String estado;
    private String observaciones;
    private String referencia;
    private List<CompraDetalleDTO> detalles;
}
