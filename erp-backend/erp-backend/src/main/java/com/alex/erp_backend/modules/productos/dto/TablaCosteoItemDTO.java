package com.alex.erp_backend.modules.productos.dto;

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
public class TablaCosteoItemDTO {
    private Long id;
    private Long tablaCosteoId;
    private String tablaCosteoNombre;

    private Long productoId;
    private String productoCodigo;
    private String productoNombreCorto;
    private BigDecimal productoPrecioVentaActual;
    private BigDecimal productoCostoActual;
    private BigDecimal productoStockActual;

    private String fechaCompra;
    private BigDecimal cantidad;
    private String descripcionProveedor;
    private String codigoProveedor;
    private String numeroFactura;
    private String proveedorRuc;
    private String proveedorNombre;
    private String monedaFactura;
    private BigDecimal tipoCambioFactura;
    private BigDecimal factorIgvFactura;
    private String archivoOrigen;
    private BigDecimal precioLote;
    private BigDecimal importeTotalFactura;
    private BigDecimal factorGananciaCustom;
    private BigDecimal costoUnitarioSoles;
    private BigDecimal precioCalculado;
    private BigDecimal precioRedondeado;
    private BigDecimal precioManual;
    private Integer orden;
    private LocalDateTime updatedAt;
}
