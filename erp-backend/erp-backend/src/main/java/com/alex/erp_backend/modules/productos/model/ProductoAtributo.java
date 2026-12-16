package com.alex.erp_backend.modules.productos.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "producto_atributos")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductoAtributo {

    @EmbeddedId
    private ProductoAtributoId id;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("productoId")
    @JoinColumn(name = "producto_id")
    private Producto producto;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("atributoId")
    @JoinColumn(name = "atributo_id")
    private Atributo atributo;

    @Column(length = 255)
    private String valor;

    @Column
    private Short orden;
}
