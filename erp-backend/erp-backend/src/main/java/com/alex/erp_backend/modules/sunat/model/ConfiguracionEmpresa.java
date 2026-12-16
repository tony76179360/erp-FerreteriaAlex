package com.alex.erp_backend.modules.sunat.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "configuracion_empresa")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConfiguracionEmpresa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ruc", length = 11, nullable = false)
    private String ruc;

    @Column(name = "razon_social", length = 255, nullable = false)
    private String razonSocial;

    @Column(name = "direccion", length = 500)
    private String direccion;

    @Column(name = "usuario_sol", length = 50)
    private String usuarioSol;

    @Column(name = "clave_sol", length = 500)
    private String claveSol;

    @Column(name = "entorno", length = 20)
    @Builder.Default
    private String entorno = "BETA";

    @Column(name = "api_client_id")
    private String apiClientId;

    @Column(name = "api_client_secret", length = 500)
    private String apiClientSecret;

    @Column(name = "certificado_path", length = 500)
    private String certificadoPath;

    @Column(name = "certificado_password", length = 500)
    private String certificadoPassword;

    @Column(name = "habilitar_envio")
    @Builder.Default
    private Boolean habilitarEnvio = false;

    // SMTP Configuration
    @Column(name = "smtp_host", length = 100)
    private String smtpHost;

    @Column(name = "smtp_port")
    private Integer smtpPort;

    @Column(name = "smtp_username", length = 100)
    private String smtpUsername;

    @Column(name = "smtp_password", length = 500)
    private String smtpPassword;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
