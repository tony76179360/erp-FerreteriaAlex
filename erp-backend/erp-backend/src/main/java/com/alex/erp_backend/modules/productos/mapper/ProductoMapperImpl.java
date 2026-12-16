package com.alex.erp_backend.modules.productos.mapper;

import com.alex.erp_backend.modules.productos.dto.ProductoDTO;
import com.alex.erp_backend.modules.productos.model.Categoria;
import com.alex.erp_backend.modules.productos.model.Marca;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.model.Unidad;
import org.springframework.stereotype.Component;

@Component
public class ProductoMapperImpl implements ProductoMapper {

    @Override
    public ProductoDTO toDTO(Producto producto) {
        if (producto == null) {
            return null;
        }

        ProductoDTO dto = new ProductoDTO();
        dto.setId(producto.getId());
        
        if (producto.getCategoria() != null) {
            dto.setCategoriaId(producto.getCategoria().getId());
            dto.setCategoriaNombre(producto.getCategoria().getNombre());
        }
        
        if (producto.getMarca() != null) {
            dto.setMarcaId(producto.getMarca().getId());
            dto.setMarcaNombre(producto.getMarca().getNombre());
        }
        
        if (producto.getUnidad() != null) {
            dto.setUnidadId(producto.getUnidad().getId());
            dto.setUnidadNombre(producto.getUnidad().getNombre());
            dto.setUnidadAbreviatura(producto.getUnidad().getAbreviatura());
        }
        
        dto.setCodigo(producto.getCodigo());
        dto.setCodigoBarras(producto.getCodigoBarras());
        dto.setNombreCorto(producto.getNombreCorto());
        dto.setDescripcion(producto.getDescripcion());
        dto.setCostoActual(producto.getCostoActual());
        dto.setPrecioVenta(producto.getPrecioVenta());
        dto.setPrecioMayorista(producto.getPrecioMayorista());
        dto.setPrecioDistribuidor(producto.getPrecioDistribuidor());
        
        if (producto.getAtributos() != null) {
            dto.setAtributos(producto.getAtributos().stream().map(pa -> {
                com.alex.erp_backend.modules.productos.dto.ProductoAtributoDTO paDto = new com.alex.erp_backend.modules.productos.dto.ProductoAtributoDTO();
                paDto.setAtributoId(pa.getAtributo().getId());
                paDto.setAtributoNombre(pa.getAtributo().getNombre());
                paDto.setValor(pa.getValor());
                paDto.setOrden(pa.getOrden());
                return paDto;
            }).collect(java.util.stream.Collectors.toList()));
        }

        dto.setStockActual(producto.getStockActual());
        dto.setStockMinimo(producto.getStockMinimo());
        dto.setStockMaximo(producto.getStockMaximo());
        dto.setUbicacion(producto.getUbicacion());
        dto.setControlStock(producto.getControlStock());
        dto.setPermiteDecimal(producto.getPermiteDecimal());
        dto.setAfectoIgv(producto.getAfectoIgv());
        dto.setImagen(producto.getImagen());
        dto.setActivo(producto.getActivo());

        return dto;
    }

    @Override
    public Producto toEntity(ProductoDTO dto, Categoria categoria, Marca marca, Unidad unidad) {
        if (dto == null) {
            return null;
        }

        Producto p = Producto.builder()
                .id(dto.getId())
                .categoria(categoria)
                .marca(marca)
                .unidad(unidad)
                .codigo(dto.getCodigo() != null && !dto.getCodigo().trim().isEmpty() ? dto.getCodigo() : null)
                .codigoBarras(dto.getCodigoBarras() != null && !dto.getCodigoBarras().trim().isEmpty() ? dto.getCodigoBarras() : null)
                .nombreCorto(dto.getNombreCorto())
                .descripcion(dto.getDescripcion())
                .costoActual(dto.getCostoActual() != null ? dto.getCostoActual() : java.math.BigDecimal.ZERO)
                .precioVenta(dto.getPrecioVenta() != null ? dto.getPrecioVenta() : java.math.BigDecimal.ZERO)
                .precioMayorista(dto.getPrecioMayorista() != null ? dto.getPrecioMayorista() : java.math.BigDecimal.ZERO)
                .precioDistribuidor(dto.getPrecioDistribuidor() != null ? dto.getPrecioDistribuidor() : java.math.BigDecimal.ZERO)
                .stockActual(dto.getStockActual() != null ? dto.getStockActual() : java.math.BigDecimal.ZERO)
                .stockMinimo(dto.getStockMinimo() != null ? dto.getStockMinimo() : java.math.BigDecimal.ZERO)
                .stockMaximo(dto.getStockMaximo() != null ? dto.getStockMaximo() : java.math.BigDecimal.ZERO)
                .ubicacion(dto.getUbicacion())
                .controlStock(dto.getControlStock())
                .permiteDecimal(dto.getPermiteDecimal())
                .afectoIgv(dto.getAfectoIgv())
                .imagen(dto.getImagen())
                .activo(dto.getActivo())
                .build();
                
        // Los atributos se deben settear despues, desde el Service.
        
        return p;
    }
}
