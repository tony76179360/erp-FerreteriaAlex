package com.alex.erp_backend.modules.inventario.service;

import com.alex.erp_backend.modules.inventario.dto.AjusteInventarioDTO;
import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class InventarioService {

    private final MovimientoInventarioRepository movimientoRepository;
    private final ProductoRepository productoRepository;

    @Transactional
    public void registrarSalidaPorVenta(Long productoId, BigDecimal cantidad, String referencia) {
        Producto producto = productoRepository.findById(productoId)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

        if (Boolean.TRUE.equals(producto.getControlStock())) {
            BigDecimal stockActual = producto.getStockActual() != null ? producto.getStockActual() : BigDecimal.ZERO;
            
            if (stockActual.compareTo(cantidad) < 0) {
                throw new RuntimeException("Stock insuficiente para el producto: " + producto.getNombreCorto());
            }

            BigDecimal nuevoStock = stockActual.subtract(cantidad);
            
            MovimientoInventario mov = MovimientoInventario.builder()
                    .producto(producto)
                    .tipoMovimiento(MovimientoInventario.TipoMovimiento.SALIDA)
                    .cantidad(cantidad)
                    .stockAnterior(stockActual)
                    .stockResultante(nuevoStock)
                    .costoUnitario(producto.getCostoActual())
                    .referencia(referencia)
                    .build();

            movimientoRepository.save(mov);
            
            producto.setStockActual(nuevoStock);
            productoRepository.save(producto);
        }
    }

    @Transactional
    public void registrarAjusteManual(AjusteInventarioDTO dto) {
        Producto producto = productoRepository.findById(dto.getProductoId())
                .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

        if (!Boolean.TRUE.equals(producto.getControlStock())) {
            throw new RuntimeException("El producto seleccionado no maneja control de stock");
        }

        if (dto.getCantidad().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("La cantidad debe ser mayor a cero");
        }

        BigDecimal stockActual = producto.getStockActual() != null ? producto.getStockActual() : BigDecimal.ZERO;
        BigDecimal nuevoStock;

        if (dto.getTipoMovimiento() == MovimientoInventario.TipoMovimiento.SALIDA) {
            if (stockActual.compareTo(dto.getCantidad()) < 0) {
                throw new RuntimeException("Stock insuficiente para realizar el ajuste de salida");
            }
            nuevoStock = stockActual.subtract(dto.getCantidad());
        } else {
            nuevoStock = stockActual.add(dto.getCantidad());
        }

        MovimientoInventario mov = MovimientoInventario.builder()
                .producto(producto)
                .tipoMovimiento(dto.getTipoMovimiento())
                .cantidad(dto.getCantidad())
                .stockAnterior(stockActual)
                .stockResultante(nuevoStock)
                .costoUnitario(producto.getCostoActual()) // Se usa el costo actual según aprobación
                .referencia("Ajuste Manual: " + dto.getJustificacion())
                .build();

        movimientoRepository.save(mov);
        
        producto.setStockActual(nuevoStock);
        productoRepository.save(producto);
    }

    @Transactional
    public void registrarConteoFisico(Long productoId, BigDecimal stockFisico, String motivo) {
        if (productoId == null) {
            throw new IllegalArgumentException("El ID de producto es requerido");
        }
        if (stockFisico == null || stockFisico.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("El stock físico no puede ser negativo");
        }

        Producto producto = productoRepository.findById(productoId)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con ID: " + productoId));

        if (!Boolean.TRUE.equals(producto.getControlStock())) {
            producto.setControlStock(true);
        }

        BigDecimal stockActual = producto.getStockActual() != null ? producto.getStockActual() : BigDecimal.ZERO;
        BigDecimal diferencia = stockFisico.subtract(stockActual);

        if (diferencia.compareTo(BigDecimal.ZERO) != 0) {
            MovimientoInventario.TipoMovimiento tipo = diferencia.compareTo(BigDecimal.ZERO) > 0
                    ? MovimientoInventario.TipoMovimiento.ENTRADA
                    : MovimientoInventario.TipoMovimiento.SALIDA;

            String ref = (motivo != null && !motivo.trim().isEmpty())
                    ? motivo.trim()
                    : "Conteo Físico General (Stock previo: " + stockActual + " -> Nuevo: " + stockFisico + ")";

            MovimientoInventario mov = MovimientoInventario.builder()
                    .producto(producto)
                    .tipoMovimiento(tipo)
                    .cantidad(diferencia.abs())
                    .stockAnterior(stockActual)
                    .stockResultante(stockFisico)
                    .costoUnitario(producto.getCostoActual() != null ? producto.getCostoActual() : BigDecimal.ZERO)
                    .referencia(ref)
                    .build();

            movimientoRepository.save(mov);
        }

        producto.setStockActual(stockFisico);
        productoRepository.save(producto);
    }

    @Transactional
    public void registrarConteoMasivo(com.alex.erp_backend.modules.inventario.dto.ConteoMasivoDTO dto) {
        if (dto == null || dto.getItems() == null || dto.getItems().isEmpty()) {
            return;
        }

        String motivo = dto.getMotivo() != null && !dto.getMotivo().trim().isEmpty() 
                ? dto.getMotivo() 
                : "Toma de Inventario Masivo";

        for (com.alex.erp_backend.modules.inventario.dto.ConteoMasivoDTO.ItemConteo item : dto.getItems()) {
            if (item.getProductoId() != null && item.getStockFisico() != null) {
                registrarConteoFisico(item.getProductoId(), item.getStockFisico(), motivo);
            }
        }
    }
}
