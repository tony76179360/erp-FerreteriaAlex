package com.alex.erp_backend.modules.productos.model;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "facturas_costeo", uniqueConstraints = @UniqueConstraint(
        name = "uk_factura_costeo_proveedor_numero", columnNames = {"proveedor_ruc", "numero"}))
@Getter
@Setter
@NoArgsConstructor
public class FacturaCosteo {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tabla_costeo_id", nullable = false)
    private TablaCosteo tablaCosteo;
    @Column(name = "proveedor_ruc", length = 11, nullable = false)
    private String proveedorRuc;
    @Column(name = "proveedor_nombre", length = 200, nullable = false)
    private String proveedorNombre;
    @Column(length = 30, nullable = false)
    private String numero;
    @Column(nullable = false)
    private LocalDate fecha;
    @Column(length = 3, nullable = false)
    private String moneda;
    @Column(name = "tipo_cambio", precision = 12, scale = 6, nullable = false)
    private BigDecimal tipoCambio;
    @Column(name = "archivo_origen", length = 255)
    private String archivoOrigen;
    @CreationTimestamp
    private LocalDateTime createdAt;
}
