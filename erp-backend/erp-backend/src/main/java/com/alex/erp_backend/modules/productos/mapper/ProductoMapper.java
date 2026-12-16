package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.ProductoDTO;
import com.alex.erp_backend.modules.productos.model.Categoria;
import com.alex.erp_backend.modules.productos.model.Marca;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.model.Unidad;

public interface ProductoMapper {
    ProductoDTO toDTO(Producto producto);
    Producto toEntity(ProductoDTO productoDTO, Categoria categoria, Marca marca, Unidad unidad);
}
