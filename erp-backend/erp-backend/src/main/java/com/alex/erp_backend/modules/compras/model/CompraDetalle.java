package com.alex.erp_backend.modules.compras.model;

import com.alex.erp_backend.modules.productos.model.Producto;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "compras_detalle")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CompraDetalle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compra_id", nullable = false)
    private Compra compra;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", nullable = false)
    private Producto producto;

    @Column(name = "presentacion_id", nullable = false)
    private Long presentacionId;

    @Column(precision = 14, scale = 3, nullable = false)
    private BigDecimal cantidad;

    @Column(name = "factor_conversion", precision = 14, scale = 3, nullable = false)
    private BigDecimal factorConversion;

    @Column(name = "cantidad_base", precision = 14, scale = 3, nullable = false)
    private BigDecimal cantidadBase;

    @Column(name = "costo_unitario", precision = 14, scale = 2, nullable = false)
    private BigDecimal costoUnitario;

    @Column(precision = 14, scale = 2, nullable = false)
    private BigDecimal subtotal;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal descuento = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    private BigDecimal igv;

    @Column(precision = 14, scale = 2, nullable = false)
    private BigDecimal total;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
