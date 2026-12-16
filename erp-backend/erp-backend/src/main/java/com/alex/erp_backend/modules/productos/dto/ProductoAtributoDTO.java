package com.alex.erp_backend.modules.productos.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductoAtributoDTO {
    private Long atributoId;
    private String atributoNombre;
    private String valor;
    private Short orden;
}
