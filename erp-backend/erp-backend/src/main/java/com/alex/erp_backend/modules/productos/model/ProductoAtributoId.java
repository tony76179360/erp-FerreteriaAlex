package com.alex.erp_backend.modules.productos.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.*;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductoAtributoId implements Serializable {

    @Column(name = "producto_id")
    private Long productoId;

    @Column(name = "atributo_id")
    private Long atributoId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ProductoAtributoId that = (ProductoAtributoId) o;
        return Objects.equals(productoId, that.productoId) &&
                Objects.equals(atributoId, that.atributoId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(productoId, atributoId);
    }
}
