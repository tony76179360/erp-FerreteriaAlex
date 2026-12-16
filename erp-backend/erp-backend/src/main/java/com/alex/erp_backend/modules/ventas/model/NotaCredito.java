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
@Table(name = "notas_credito")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NotaCredito {

    public enum EstadoDocumento { EMITIDO, ANULADO }
    public enum EstadoSunat { PENDIENTE, ACEPTADO, RECHAZADO, EXCEPCION }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "venta_id", nullable = false)
    private Venta venta; // Venta que está modificando

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    @Column(name = "numero_documento", length = 50, nullable = false)
    private String numeroDocumento; // ej. FC01-00000001 o BC01-00000001

    @Column(name = "fecha_emision", nullable = false)
    private LocalDateTime fechaEmision;

    @Column(name = "codigo_motivo", length = 2, nullable = false)
    private String codigoMotivo; // SUNAT Catálogo 09 (ej. "07" = Devolución por ítem)

    @Column(name = "motivo_descripcion", length = 500, nullable = false)
    private String motivoDescripcion;

    @Column(nullable = false)
    private BigDecimal subtotal;

    @Column(nullable = false)
    private BigDecimal igv;

    @Column(nullable = false)
    private BigDecimal total;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private EstadoDocumento estado = EstadoDocumento.EMITIDO;

    @Enumerated(EnumType.STRING)
    @Column(name = "estado_sunat")
    @Builder.Default
    private EstadoSunat estadoSunat = EstadoSunat.PENDIENTE;

    @Column(name = "mensaje_cdr", length = 1000)
    private String mensajeCdr;

    @Column(name = "hash_cpe", length = 255)
    private String hashCpe;

    @Column(name = "xml_path", length = 500)
    private String xmlPath;

    @Column(name = "cdr_path", length = 500)
    private String cdrPath;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "notaCredito", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<NotaCreditoDetalle> detalles = new ArrayList<>();
}
