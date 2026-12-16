package com.alex.erp_backend.modules.productos.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
public class ImportarFacturaCosteoRequest {
    private Long tablaId;
    private String nombreTabla;
    private String proveedorRuc;
    private String proveedorNombre;
    private String numero;
    private LocalDate fecha;
    private String moneda;
    private BigDecimal tipoCambio;
    private BigDecimal factorGanancia;
    private BigDecimal factorIgv;
    private boolean usarFactoresTabla;
    private String archivoOrigen;
    private List<TablaCosteoItemDTO> items;
}
