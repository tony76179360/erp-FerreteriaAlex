package com.alex.erp_backend.modules.compras.service;

import com.alex.erp_backend.modules.compras.dto.*;
import com.alex.erp_backend.modules.compras.mapper.CompraMapper;
import com.alex.erp_backend.modules.compras.model.*;
import com.alex.erp_backend.modules.compras.repository.CompraRepository;
import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import java.math.BigDecimal;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CompraKardexTest {
    CompraRepository compras = mock(CompraRepository.class);
    ProductoRepository productos = mock(ProductoRepository.class);
    SocioNegocioRepository socios = mock(SocioNegocioRepository.class);
    MovimientoInventarioRepository movimientos = mock(MovimientoInventarioRepository.class);
    CompraService service = new CompraService(compras, productos, socios, mock(CompraMapper.class), movimientos);
    Producto producto;

    @BeforeEach
    void setup() {
        producto = Producto.builder().id(4379L).controlStock(true)
                .stockActual(new BigDecimal("6")).costoActual(new BigDecimal("9")).build();
        when(productos.findByIdForUpdate(4379L)).thenReturn(Optional.of(producto));
        when(socios.findById(7L)).thenReturn(Optional.of(new SocioNegocio()));
        when(compras.saveAndFlush(any())).thenAnswer(invocation -> {
            Compra compra = invocation.getArgument(0);
            compra.setId(17L);
            compra.getDetalles().get(0).setId(33L);
            return compra;
        });
    }

    CompraDTO request() {
        return CompraDTO.builder().proveedorId(7L).numeroDocumento("FF01-00000001")
                .detalles(List.of(CompraDetalleDTO.builder().productoId(4379L)
                        .cantidad(new BigDecimal("4")).cantidadBase(new BigDecimal("4"))
                        .factorConversion(BigDecimal.ONE).costoUnitario(new BigDecimal("9")).build())).build();
    }

    @Test
    void compraGeneraEntradaConDocumentoYSaldosExactos() {
        service.create(request());
        ArgumentCaptor<MovimientoInventario> cap = ArgumentCaptor.forClass(MovimientoInventario.class);
        verify(movimientos).save(cap.capture());
        MovimientoInventario mov = cap.getValue();
        assertEquals(MovimientoInventario.TipoMovimiento.ENTRADA, mov.getTipoMovimiento());
        assertEquals(new BigDecimal("6"), mov.getStockAnterior());
        assertEquals(new BigDecimal("10"), mov.getStockResultante());
        assertEquals(new BigDecimal("10"), producto.getStockActual());
        assertEquals(33L, mov.getCompraDetalleId());
        assertTrue(mov.getReferencia().contains("FF01-00000001"));
    }

    @Test
    void anulacionGeneraSalidaYNoPermiteAnularDosVeces() {
        Compra compra = Compra.builder().id(17L).numeroDocumento("FF01-00000001").build();
        compra.getDetalles().add(CompraDetalle.builder().id(33L).producto(producto)
                .cantidadBase(new BigDecimal("4")).costoUnitario(new BigDecimal("9")).build());
        when(compras.findByIdForUpdate(17L)).thenReturn(Optional.of(compra));
        service.anular(17L);
        ArgumentCaptor<MovimientoInventario> cap = ArgumentCaptor.forClass(MovimientoInventario.class);
        verify(movimientos).save(cap.capture());
        assertEquals(MovimientoInventario.TipoMovimiento.SALIDA, cap.getValue().getTipoMovimiento());
        assertEquals(new BigDecimal("2"), producto.getStockActual());
        assertThrows(RuntimeException.class, () -> service.anular(17L));
        verify(movimientos, times(1)).save(any());
    }

    @Test
    void productosSinControlDeStockNoGeneranMovimientosNiCambianExistencias() {
        producto.setControlStock(false);
        service.create(request());
        verifyNoInteractions(movimientos);
        assertEquals(new BigDecimal("6"), producto.getStockActual());
    }

    @Test
    void falloDelMovimientoInterrumpeElIngreso() {
        when(movimientos.save(any())).thenThrow(new IllegalStateException("error de persistencia"));
        assertThrows(IllegalStateException.class, () -> service.create(request()));
        assertEquals(new BigDecimal("6"), producto.getStockActual());
        verify(productos, never()).save(any());
    }
}
