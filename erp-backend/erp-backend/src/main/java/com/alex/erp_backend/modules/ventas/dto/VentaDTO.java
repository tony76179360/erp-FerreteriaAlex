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
public class VentaDTO {
    private Long id;
    private Long clienteId;
    private String clienteNombre; // Para listar fácil
    private String clienteDocumento;
    private String clienteTipoDocumento;
    private String clienteDireccion;
    private String clienteTelefono;
    private String clienteCorreo;
    private String tipoComprobante;
    private String numeroComprobante;
    private LocalDateTime fecha;
    private LocalDateTime fechaVencimiento;
    private String vendedor;
    private String observaciones;
    private String numeroGuia;
    private String ordenCompra;
    private String medioPago;
    private BigDecimal subtotal;
    private BigDecimal descuentoTotal;
    private BigDecimal igv;
    private BigDecimal total;
    private BigDecimal montoRetencion;
    private String estado;
    private String estadoPago;
    private LocalDateTime fechaPago;
    
    private String estadoSunat;
    private String hashCpe;
    private String xmlPath;
    private String cdrPath;
    private String mensajeCdr;
    private String notaCreditoNumero;
    private String estadoFacturacion;
    private Long facturaConsolidadaId;
    private Boolean esConsolidada;

    @Builder.Default
    private List<String> notasVentaConsolidadas = new ArrayList<>();

    @Builder.Default
    private List<NotaVentaConsolidadaDTO> notasVentaConsolidadasDetalle = new ArrayList<>();
    
    @Builder.Default
    private List<VentaDetalleDTO> detalles = new ArrayList<>();
    
    @Builder.Default
    private List<VentaPagoDTO> pagos = new ArrayList<>();
}
