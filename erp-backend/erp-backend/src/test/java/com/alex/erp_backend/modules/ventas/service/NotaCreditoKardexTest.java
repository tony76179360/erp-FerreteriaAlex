package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.sunat.service.SunatService;
import com.alex.erp_backend.modules.ventas.dto.GenerarNotaCreditoRequest;
import com.alex.erp_backend.modules.ventas.model.*;
import com.alex.erp_backend.modules.ventas.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import java.math.BigDecimal;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NotaCreditoKardexTest {
    NotaCreditoService service = new NotaCreditoService();
    VentaRepository ventas = mock(VentaRepository.class);
    ProductoRepository productos = mock(ProductoRepository.class);
    NotaCreditoRepository notas = mock(NotaCreditoRepository.class);
    MovimientoInventarioRepository movimientos = mock(MovimientoInventarioRepository.class);
    Producto producto;
    Venta venta;

    @BeforeEach
    void setup() {
        ReflectionTestUtils.setField(service, "ventaRepository", ventas);
        ReflectionTestUtils.setField(service, "productoRepository", productos);
        ReflectionTestUtils.setField(service, "notaCreditoRepository", notas);
        ReflectionTestUtils.setField(service, "movimientoInventarioRepository", movimientos);
        ReflectionTestUtils.setField(service, "sunatService", mock(SunatService.class));
        ReflectionTestUtils.setField(service, "jdbcTemplate", mock(JdbcTemplate.class));
        producto = Producto.builder().id(1L).controlStock(true).stockActual(new BigDecimal("6")).build();
        venta = new Venta();
        venta.setId(1L);
        venta.setNumeroComprobante("F001-00000001");
        venta.setTipoComprobante(Venta.TipoComprobante.FACTURA);
        venta.setEstado(Venta.EstadoDocumento.EMITIDO);
        venta.setDetalles(new ArrayList<>(List.of(VentaDetalle.builder()
                .producto(producto).cantidad(new BigDecimal("4")).build())));
        when(ventas.findByIdForUpdate(1L)).thenReturn(Optional.of(venta));
        when(productos.findByIdForUpdate(1L)).thenReturn(Optional.of(producto));
        when(notas.save(any())).thenAnswer(invocation -> { NotaCredito nc = invocation.getArgument(0); nc.setId(1L); return nc; });
    }

    void emitir() {
        GenerarNotaCreditoRequest request = new GenerarNotaCreditoRequest();
        request.setVentaId(1L);
        service.generarNotaCredito(request);
    }

    @Test
    void devolucionSumaStockYGeneraEntradaDocumentada() {
        emitir();
        ArgumentCaptor<MovimientoInventario> cap = ArgumentCaptor.forClass(MovimientoInventario.class);
        verify(movimientos).save(cap.capture());
        assertEquals(MovimientoInventario.TipoMovimiento.ENTRADA, cap.getValue().getTipoMovimiento());
        assertEquals(new BigDecimal("6"), cap.getValue().getStockAnterior());
        assertEquals(new BigDecimal("10"), cap.getValue().getStockResultante());
        assertEquals(new BigDecimal("10"), producto.getStockActual());
        assertTrue(cap.getValue().getReferencia().contains("FC01-00000001"));
        assertThrows(RuntimeException.class, this::emitir);
        verify(movimientos, times(1)).save(any());
    }

    @Test
    void consolidadaNoDevuelveStockPorSegundaVez() {
        venta.setEsConsolidada(true);
        emitir();
        verifyNoInteractions(movimientos);
        assertEquals(new BigDecimal("6"), producto.getStockActual());
    }

    @Test
    void noDevuelveStockParaProductosSinControl() {
        producto.setControlStock(false);
        emitir();
        verifyNoInteractions(movimientos);
        assertEquals(new BigDecimal("6"), producto.getStockActual());
    }
}
