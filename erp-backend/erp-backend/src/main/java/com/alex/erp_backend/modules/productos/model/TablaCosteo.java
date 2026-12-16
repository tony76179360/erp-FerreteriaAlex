package com.alex.erp_backend.modules.productos.model;

import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "tablas_costeo")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TablaCosteo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 100, nullable = false)
    private String nombre;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "proveedor_id")
    private SocioNegocio proveedor;

    @Column(length = 10, nullable = false)
    @Builder.Default
    private String moneda = "PEN";

    @Column(name = "factor_igv", precision = 8, scale = 4, nullable = false)
    @Builder.Default
    private BigDecimal factorIgv = new BigDecimal("1.1800");

    @Column(name = "tipo_cambio", precision = 8, scale = 4, nullable = false)
    @Builder.Default
    private BigDecimal tipoCambio = new BigDecimal("1.0000");

    @Column(name = "factor_ganancia", precision = 8, scale = 4, nullable = false)
    @Builder.Default
    private BigDecimal factorGanancia = new BigDecimal("1.4000");

    @Column(name = "tipo_redondeo", length = 30, nullable = false)
    @Builder.Default
    private String tipoRedondeo = "ENTERO_SUPERIOR";

    @Column(name = "costo_incluye_igv", nullable = false)
    @Builder.Default
    private Boolean costoIncluyeIgv = true;

    @Column(name = "auto_sincronizar", nullable = false)
    @Builder.Default
    private Boolean autoSincronizar = true;

    @Column(nullable = false)
    @Builder.Default
    private Integer orden = 0;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;

    @OneToMany(mappedBy = "tablaCosteo", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    @Builder.Default
    private List<TablaCosteoItem> items = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}

