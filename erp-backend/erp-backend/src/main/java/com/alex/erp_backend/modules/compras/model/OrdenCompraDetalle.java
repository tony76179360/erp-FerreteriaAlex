package com.alex.erp_backend.modules.compras.model;

import com.alex.erp_backend.modules.productos.model.Producto;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "ordenes_compra_detalle")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrdenCompraDetalle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "orden_compra_id", nullable = false)
    private OrdenCompra ordenCompra;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", nullable = false)
    private Producto producto;

    @Column(name = "codigo_producto", length = 100)
    private String codigoProducto;

    @Column(name = "presentacion_id", nullable = false)
    private Long presentacionId;

    @Column(precision = 10, scale = 2, nullable = false)
    private BigDecimal cantidad;

    @Column(name = "factor_conversion", precision = 10, scale = 4, nullable = false)
    @Builder.Default
    private BigDecimal factorConversion = BigDecimal.ONE;

    @Column(name = "cantidad_base", precision = 10, scale = 2, nullable = false)
    private BigDecimal cantidadBase;

    @Column(name = "costo_unitario", precision = 14, scale = 4, nullable = false)
    private BigDecimal costoUnitario;

    @Column(precision = 14, scale = 2, nullable = false)
    private BigDecimal subtotal;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal descuento = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal igv = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    private BigDecimal total;

    @Column(name = "estado_disponibilidad", length = 20)
    @Builder.Default
    private String estadoDisponibilidad = "PENDIENTE";

    @Column(name = "nota_disponibilidad", length = 255)
    private String notaDisponibilidad;
}
