package com.alex.erp_backend.modules.compras.model;

import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ordenes_compra")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrdenCompra {

    public enum Moneda { PEN, USD }
    public enum EstadoOrden { PENDIENTE, COMPLETADA, CANCELADA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "proveedor_id")
    private SocioNegocio proveedor;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "fecha_emision", nullable = false)
    private LocalDate fechaEmision;

    @Column(name = "fecha_esperada")
    private LocalDate fechaEsperada;

    @Column(name = "numero_documento", length = 30, nullable = false)
    private String numeroDocumento;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private Moneda moneda = Moneda.PEN;

    @Column(name = "porcentaje_igv", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal porcentajeIgv = new BigDecimal("18.00");

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal descuento = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal igv = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal total = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private EstadoOrden estado = EstadoOrden.PENDIENTE;

    @Column(length = 300)
    private String observaciones;

    @Column(length = 50)
    private String referencia;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "ordenCompra", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<OrdenCompraDetalle> detalles = new ArrayList<>();
}
