package com.alex.erp_backend.modules.productos.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "productos")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Producto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "categoria_id")
    private Categoria categoria;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "marca_id")
    private Marca marca;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unidad_id")
    private Unidad unidad;

    @Column(length = 30, unique = true)
    private String codigo;

    @Column(name = "codigo_barras", length = 60, unique = true)
    private String codigoBarras;

    @Column(name = "nombre_corto", length = 120, nullable = false)
    private String nombreCorto;

    @Column(length = 300)
    private String descripcion;

    @Column(name = "costo_actual", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal costoActual = BigDecimal.ZERO;

    @Column(name = "precio_venta", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal precioVenta = BigDecimal.ZERO;

    @Column(name = "precio_mayorista", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal precioMayorista = BigDecimal.ZERO;

    @Column(name = "precio_distribuidor", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal precioDistribuidor = BigDecimal.ZERO;

    @OneToMany(mappedBy = "producto", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<ProductoAtributo> atributos = new ArrayList<>();

    @Column(name = "stock_actual", precision = 14, scale = 3)
    @Builder.Default
    private BigDecimal stockActual = BigDecimal.ZERO;

    @Column(name = "stock_minimo", precision = 14, scale = 3)
    @Builder.Default
    private BigDecimal stockMinimo = BigDecimal.ZERO;

    @Column(name = "stock_maximo", precision = 14, scale = 3)
    @Builder.Default
    private BigDecimal stockMaximo = BigDecimal.ZERO;

    @Column(length = 30)
    private String ubicacion;

    @Column(name = "control_stock")
    @Builder.Default
    private Boolean controlStock = true;

    @Column(name = "permite_decimal")
    @Builder.Default
    private Boolean permiteDecimal = false;

    @Column(name = "afecto_igv")
    @Builder.Default
    private Boolean afectoIgv = true;

    @Column(length = 255)
    private String imagen;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
