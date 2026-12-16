package com.alex.erp_backend.modules.productos.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "tablas_costeo_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TablaCosteoItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tabla_costeo_id", nullable = false)
    private TablaCosteo tablaCosteo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id")
    private Producto producto;

    @Column(name = "fecha_compra", length = 40)
    private String fechaCompra;

    @Column(precision = 14, scale = 3, nullable = false)
    @Builder.Default
    private BigDecimal cantidad = BigDecimal.ONE;

    @Column(name = "descripcion_proveedor", length = 300, nullable = false)
    private String descripcionProveedor;

    @Column(name = "codigo_proveedor", length = 60)
    private String codigoProveedor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "factura_costeo_id")
    private FacturaCosteo factura;

    @Column(name = "factor_igv_factura", precision = 14, scale = 8)
    private BigDecimal factorIgvFactura;

    @Column(name = "precio_lote", precision = 14, scale = 4, nullable = false)
    @Builder.Default
    private BigDecimal precioLote = BigDecimal.ZERO;

    @Column(name = "factor_ganancia_custom", precision = 8, scale = 4)
    private BigDecimal factorGananciaCustom;

    @Column(name = "costo_unitario_soles", precision = 14, scale = 4)
    @Builder.Default
    private BigDecimal costoUnitarioSoles = BigDecimal.ZERO;

    @Column(name = "precio_calculado", precision = 14, scale = 5)
    @Builder.Default
    private BigDecimal precioCalculado = BigDecimal.ZERO;

    @Column(name = "precio_redondeado", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal precioRedondeado = BigDecimal.ZERO;

    @Column(name = "precio_manual", precision = 14, scale = 2)
    private BigDecimal precioManual;

    @Column(nullable = false)
    @Builder.Default
    private Integer orden = 0;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
