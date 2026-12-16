package com.alex.erp_backend.modules.reportes.dto;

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
public class ReporteStockBajoDTO {
    private Long productoId;
    private String codigo;
    private String nombre;
    private String categoria;
    private String marca;
    private String unidad;
    private String ubicacion;
    private BigDecimal stockActual;
    private BigDecimal stockMinimo;
    private BigDecimal stockMaximo;
    private BigDecimal costoActual;
    private BigDecimal precioVenta;
    private BigDecimal deficit;
    private BigDecimal cantidadVendidaPeriodo;
    private BigDecimal cantidadVendidaTotal;
    private Long vecesVendido;
    private LocalDateTime ultimaVenta;
    private String nivelRotacion; // ALTA, MEDIA, BAJA
    private BigDecimal costoReposicion;
}

