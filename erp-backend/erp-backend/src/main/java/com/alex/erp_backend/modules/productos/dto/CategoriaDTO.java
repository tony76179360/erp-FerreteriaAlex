package com.alex.erp_backend.modules.productos.dto;

import lombok.Data;

@Data
public class CategoriaDTO {
    private Long id;
    private String nombre;
    private String descripcion;
    private Boolean activo;
    
    // NO incluimos las fechas de createdAt y updatedAt, 
    // porque el cliente (React) no necesita enviarlas ni manipularlas.
}
