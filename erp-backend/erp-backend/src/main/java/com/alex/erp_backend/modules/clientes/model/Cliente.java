package com.alex.erp_backend.modules.clientes.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "socios_negocio")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Cliente {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 20)
    private String codigo;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo_persona")
    private TipoPersona tipoPersona;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo_documento")
    private TipoDocumento tipoDocumento;

    @Column(name = "numero_documento", length = 20, unique = true)
    private String numeroDocumento;

    @Column(length = 100)
    private String nombres;

    @Column(length = 100)
    private String apellidos;

    @Column(name = "razon_social", length = 200)
    private String razonSocial;

    @Column(length = 250)
    private String direccion;

    @Column(length = 100)
    private String telefono;

    @Column(length = 500)
    private String correo;

    @Column(length = 100)
    private String contacto;

    @Column(name = "limite_credito")
    private BigDecimal limiteCredito;

    @Column(name = "saldo_actual")
    private BigDecimal saldoActual;

    @Column(name = "ultima_compra")
    private LocalDate ultimaCompra;

    @Column(name = "ultima_venta")
    private LocalDate ultimaVenta;

    @Column(name = "es_cliente")
    @Builder.Default
    private Boolean esCliente = true;

    @Column(name = "es_proveedor")
    @Builder.Default
    private Boolean esProveedor = false;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;

    @Column(name = "es_agente_retencion", nullable = false, columnDefinition = "boolean default false")
    @Builder.Default
    private Boolean esAgenteRetencion = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public enum TipoPersona {
        PN,
        PJ
    }

    public enum TipoDocumento {
        DNI,
        RUC,
        CE,
        PAS,
        SIN_DOC
    }
}
