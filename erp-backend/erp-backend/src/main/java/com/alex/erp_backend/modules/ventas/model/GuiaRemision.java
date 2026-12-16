package com.alex.erp_backend.modules.ventas.model;

import com.alex.erp_backend.modules.clientes.model.Cliente;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "guias_remision")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GuiaRemision {
    
    public enum EstadoDocumento { BORRADOR, EMITIDO, ANULADO }
    public enum EstadoSunat { PENDIENTE, EN_PROCESO, ACEPTADO, RECHAZADO, EXCEPCION }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "venta_id", nullable = true)
    private Venta venta;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;

    @Column(name = "numero_documento", length = 50, nullable = false)
    private String numeroDocumento; // e.g. T001-00000001

    @Column(name = "fecha_emision", nullable = false)
    private LocalDateTime fechaEmision;

    @Column(name = "fecha_traslado", nullable = false)
    private LocalDateTime fechaTraslado;

    @Column(name = "motivo_traslado", length = 100)
    private String motivoTraslado; // e.g. "01" (Venta)

    @Column(name = "direccion_partida", length = 500)
    private String direccionPartida;

    @Column(name = "direccion_llegada", length = 500)
    private String direccionLlegada;

    @Column(name = "vehiculo_placa", length = 20)
    private String vehiculoPlaca;

    @Column(name = "conductor_dni", length = 20)
    private String conductorDni;
    
    @Column(name = "modalidad_traslado", length = 2)
    private String modalidadTraslado; // 01 = Publico, 02 = Privado
    
    @Column(name = "transportista_ruc", length = 11)
    private String transportistaRuc;
    
    @Column(name = "transportista_nombre", length = 255)
    private String transportistaNombre;

    @Column(name = "peso_total")
    private BigDecimal pesoTotal;

    @Enumerated(EnumType.STRING)
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.NAMED_ENUM)
    @Column(nullable = false)
    @Builder.Default
    private EstadoDocumento estado = EstadoDocumento.EMITIDO;

    // SUNAT Fields
    @Enumerated(EnumType.STRING)
    @Column(name = "estado_sunat")
    private EstadoSunat estadoSunat;

    @Column(name = "mensaje_cdr", length = 1000)
    private String mensajeCdr;

    @Column(name = "hash_cpe", length = 255)
    private String hashCpe;

    @Column(name = "xml_path", length = 500)
    private String xmlPath;

    @Column(name = "cdr_path", length = 500)
    private String cdrPath;

    @Column(name = "ticket_sunat", length = 50)
    private String ticketSunat;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "guiaRemision", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<GuiaRemisionDetalle> detalles = new ArrayList<>();
}
