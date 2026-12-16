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
@Table(name = "ventas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Venta {
    public enum TipoComprobante { FACTURA, BOLETA, NOTA_VENTA, TICKET }
    public enum EstadoDocumento { BORRADOR, EMITIDO, ANULADO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    @Enumerated(EnumType.STRING)
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.NAMED_ENUM)
    @Column(name = "tipo_comprobante", nullable = false)
    private TipoComprobante tipoComprobante;

    @Column(name = "numero_documento", length = 50)
    private String numeroComprobante;

    @Column(name = "fecha_emision", nullable = false)
    private LocalDateTime fecha;

    @Column(name = "fecha_vencimiento")
    private LocalDateTime fechaVencimiento;

    @Column(length = 100)
    private String vendedor;

    @Column(length = 500)
    private String observaciones;

    @Column(name = "numero_guia", length = 50)
    private String numeroGuia;

    @Column(name = "orden_compra", length = 50)
    private String ordenCompra;

    @Column(nullable = false)
    private BigDecimal subtotal;

    @Column(name = "descuento", nullable = false)
    private BigDecimal descuentoTotal;

    @Column(nullable = false)
    private BigDecimal igv;

    @Column(nullable = false)
    private BigDecimal total;

    @Column(name = "monto_retencion", precision = 10, scale = 2, nullable = false, columnDefinition = "numeric(10,2) default 0.00")
    @Builder.Default
    private BigDecimal montoRetencion = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.NAMED_ENUM)
    @Column(nullable = false)
    @Builder.Default
    private EstadoDocumento estado = EstadoDocumento.EMITIDO;

    @Column(name = "estado_pago", length = 50)
    private String estadoPago;

    @Column(name = "fecha_pago")
    private LocalDateTime fechaPago;

    @Column(name = "medio_pago", length = 50)
    private String medioPago;

    // SUNAT Fields
    public enum EstadoSunat { PENDIENTE, ACEPTADO, RECHAZADO, EXCEPCION }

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

    @Column(name = "estado_facturacion", length = 30)
    private String estadoFacturacion;

    @Column(name = "factura_consolidada_id")
    private Long facturaConsolidadaId;

    @Column(name = "es_consolidada")
    @Builder.Default
    private Boolean esConsolidada = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "venta", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<VentaDetalle> detalles = new ArrayList<>();

    @OneToMany(mappedBy = "venta", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<VentaPago> pagos = new ArrayList<>();
}
