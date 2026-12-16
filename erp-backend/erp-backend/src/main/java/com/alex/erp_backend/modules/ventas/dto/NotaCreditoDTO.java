package com.alex.erp_backend.modules.ventas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class NotaCreditoDTO {
    private Long id;
    private Long ventaId;
    private String documentoModificado; // ej. "F001-00000001"
    private Long clienteId;
    private String clienteNombre;
    private String clienteDocumento;
    private String clienteTelefono;
    private String clienteCorreo;
    private String numeroDocumento; // ej. "FC01-00000001"
    private LocalDateTime fechaEmision;
    private String codigoMotivo;
    private String motivoDescripcion;
    private BigDecimal subtotal;
    private BigDecimal igv;
    private BigDecimal total;
    private String estado;
    private String estadoSunat;
    private String hashCpe;
    private String mensajeCdr;
    private String xmlPath;
    private String cdrPath;

    @Builder.Default
    private List<NotaCreditoDetalleDTO> detalles = new ArrayList<>();
}
