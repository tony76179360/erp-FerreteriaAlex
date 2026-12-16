package com.alex.erp_backend.modules.productos.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductoDTO {
    
    private Long id;
    
    // IDs y nombres de las relaciones para el frontend
    private Long categoriaId;
    private String categoriaNombre;
    
    private Long marcaId;
    private String marcaNombre;
    
    private Long unidadId;
    private String unidadNombre;
    private String unidadAbreviatura;
    
    private String codigo;
    private String codigoBarras;
    private String nombreCorto;
    private String descripcion;
    
    private BigDecimal costoActual;
    private BigDecimal precioVenta;
    private BigDecimal precioMayorista;
    private BigDecimal precioDistribuidor;
    
    @Builder.Default
    private List<ProductoAtributoDTO> atributos = new ArrayList<>();
    
    private BigDecimal stockActual;
    private BigDecimal stockMinimo;
    private BigDecimal stockMaximo;
    
    private String ubicacion;
    private Boolean controlStock;
    private Boolean permiteDecimal;
    private Boolean afectoIgv;
    private String imagen;
    
    private Boolean activo;
}
