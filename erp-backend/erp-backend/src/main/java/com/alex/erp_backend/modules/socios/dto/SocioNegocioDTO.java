package com.alex.erp_backend.modules.socios.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SocioNegocioDTO {
    private Long id;
    private String codigo;
    private String tipoPersona;
    private String tipoDocumento;
    private String numeroDocumento;
    private String nombres;
    private String apellidos;
    private String razonSocial;
    private String direccion;
    private String telefono;
    private String correo;
    private String contacto;
    private BigDecimal limiteCredito;
    private BigDecimal saldoActual;
    private LocalDate ultimaCompra;
    private LocalDate ultimaVenta;
    private Boolean esCliente;
    private Boolean esProveedor;
    private Boolean esAgenteRetencion;
    private Boolean activo;
}
