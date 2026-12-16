package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.*;
import com.alex.erp_backend.modules.productos.model.*;
import com.alex.erp_backend.modules.productos.repository.*;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TablaCosteoFacturaTest {
    private TablaCosteoRepository tablas;
    private FacturaCosteoRepository facturas;
    private ProductoRepository productos;
    private TablaCosteoService service;
    private TablaCosteo tabla;

    @BeforeEach
    void setup() {
        tablas = mock(TablaCosteoRepository.class);
        facturas = mock(FacturaCosteoRepository.class);
        productos = mock(ProductoRepository.class);
        service = new TablaCosteoService(tablas, mock(TablaCosteoItemRepository.class), productos,
                mock(CategoriaRepository.class), mock(MarcaRepository.class), mock(UnidadRepository.class),
                mock(SocioNegocioRepository.class), facturas);
        tabla = new TablaCosteo();
        tabla.setId(1L);
        tabla.setNombre("PROVEEDOR");
        when(tablas.findById(1L)).thenReturn(Optional.of(tabla));
        when(productos.findByActivoTrue()).thenReturn(List.of());
    }

    private ImportarFacturaCosteoRequest request() {
        ImportarFacturaCosteoRequest req = new ImportarFacturaCosteoRequest();
        req.setTablaId(1L);
        req.setProveedorRuc("20123456789");
        req.setProveedorNombre("PROVEEDOR SAC");
        req.setNumero("f001-1");
        req.setFecha(LocalDate.of(2026, 12, 3));
        req.setMoneda("USD");
        req.setTipoCambio(new BigDecimal("3.75"));
        req.setItems(List.of(TablaCosteoItemDTO.builder().cantidad(new BigDecimal("2"))
                .descripcionProveedor("PINTURA AZUL").precioLote(new BigDecimal("20"))
                .factorIgvFactura(new BigDecimal("1.18")).build()));
        return req;
    }

    @Test
    void agregaFilasSinReemplazarHistorialYConservaTipoCambio() {
        TablaCosteoItem anterior = TablaCosteoItem.builder().tablaCosteo(tabla)
                .descripcionProveedor("PINTURA AZUL").precioLote(new BigDecimal("15"))
                .cantidad(BigDecimal.ONE).build();
        tabla.getItems().add(anterior);
        service.importarFactura(request());
        assertEquals(2, tabla.getItems().size());
        assertSame(anterior, tabla.getItems().get(0));
        assertEquals(new BigDecimal("15"), anterior.getPrecioLote());
        TablaCosteoItem nuevo = tabla.getItems().get(1);
        assertEquals("F001-00000001", nuevo.getFactura().getNumero());
        assertEquals(new BigDecimal("44.2500"), nuevo.getCostoUnitarioSoles());
        tabla.setTipoCambio(new BigDecimal("4.50"));
        tabla.setFactorIgv(new BigDecimal("1.50"));
        service.recalcularItem(tabla, nuevo);
        assertEquals(new BigDecimal("44.2500"), nuevo.getCostoUnitarioSoles());
    }

    @Test
    void impideDuplicarMismaFacturaAunqueElCorrelativoTengaOtroRelleno() {
        when(facturas.existsByProveedorRucAndNumero("20123456789", "F001-00000001")).thenReturn(true);
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.importarFactura(request()));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(facturas, never()).saveAndFlush(any());
        assertTrue(tabla.getItems().isEmpty());
    }

    @Test
    void conservaVinculoConProductoSeleccionado() {
        Producto producto = Producto.builder().id(8L).codigo("PIN001").nombreCorto("PINTURA AZUL").build();
        when(productos.findById(8L)).thenReturn(Optional.of(producto));
        ImportarFacturaCosteoRequest req = request();
        req.getItems().get(0).setProductoId(8L);
        TablaCosteoDTO result = service.importarFactura(req);
        assertSame(producto, tabla.getItems().get(0).getProducto());
        assertEquals(8L, result.getItems().get(0).getProductoId());
    }

    @Test
    void respetaLineasExoneradasYSolesAunqueTablaEsteEnDolares() {
        tabla.setMoneda("USD");
        tabla.setTipoCambio(new BigDecimal("3.75"));
        ImportarFacturaCosteoRequest req = request();
        req.setMoneda("PEN");
        req.getItems().get(0).setFactorIgvFactura(BigDecimal.ONE);
        service.importarFactura(req);
        assertEquals(new BigDecimal("10.0000"), tabla.getItems().get(0).getCostoUnitarioSoles());
    }

    @Test
    void rechazaCantidadesInvalidas() {
        ImportarFacturaCosteoRequest req = request();
        req.getItems().get(0).setCantidad(BigDecimal.ZERO);
        assertThrows(ResponseStatusException.class, () -> service.importarFactura(req));
        verify(tablas, never()).saveAndFlush(any());
    }

    @Test
    void usaImporteTotalExactoYAplicaFactorSinSumarIgvOtraVez() {
        ImportarFacturaCosteoRequest req = request();
        req.setMoneda("PEN");
        TablaCosteoItemDTO fila = req.getItems().get(0);
        fila.setCantidad(new BigDecimal("4"));
        fila.setPrecioLote(new BigDecimal("30.52"));
        fila.setFactorIgvFactura(new BigDecimal("1.17988204"));
        fila.setImporteTotalFactura(new BigDecimal("36.01"));
        fila.setFactorGananciaCustom(new BigDecimal("1.4"));
        TablaCosteoDTO result = service.importarFactura(req);
        TablaCosteoItemDTO guardado = result.getItems().get(0);
        assertEquals(new BigDecimal("36.0100"), guardado.getImporteTotalFactura());
        assertEquals(new BigDecimal("9.0025"), guardado.getCostoUnitarioSoles());
        assertEquals(new BigDecimal("12.60350"), guardado.getPrecioCalculado());
        assertEquals(new BigDecimal("13.00"), guardado.getPrecioRedondeado());
        assertEquals(BigDecimal.ONE, tabla.getItems().get(0).getFactorIgvFactura());
        tabla.setFactorGanancia(new BigDecimal("2"));
        service.recalcularItem(tabla, tabla.getItems().get(0));
        assertEquals(new BigDecimal("12.60350"), tabla.getItems().get(0).getPrecioCalculado());
    }

    @Test
    void aplicaFactoresDeTruperAlImporteNetoYReproduceAmbasBrocasDelExcel() {
        tabla.setNombre("TRUPER");
        tabla.setFactorIgv(new BigDecimal("1.18"));
        tabla.setFactorGanancia(new BigDecimal("1.45"));
        ImportarFacturaCosteoRequest req = request();
        req.setMoneda("PEN");
        req.setUsarFactoresTabla(true);
        req.setFactorGanancia(new BigDecimal("1.4"));
        req.setItems(List.of(
                TablaCosteoItemDTO.builder().cantidad(new BigDecimal("4"))
                        .descripcionProveedor("Broca SDS Plus 3/8 x 12")
                        .precioLote(new BigDecimal("30.52"))
                        .importeTotalFactura(new BigDecimal("36.01"))
                        .factorIgvFactura(new BigDecimal("1.17988204"))
                        .factorGananciaCustom(new BigDecimal("1.4")).build(),
                TablaCosteoItemDTO.builder().cantidad(BigDecimal.ONE)
                        .descripcionProveedor("Broca SDS Plus 3/4 x 18")
                        .precioLote(new BigDecimal("23.31"))
                        .importeTotalFactura(new BigDecimal("27.51"))
                        .factorIgvFactura(new BigDecimal("1.18018018")).build()));
        List<TablaCosteoItemDTO> items = service.importarFactura(req).getItems();
        assertEquals(new BigDecimal("30.5200"), items.get(0).getPrecioLote());
        assertEquals(new BigDecimal("13.05493"), items.get(0).getPrecioCalculado());
        assertEquals(new BigDecimal("14.00"), items.get(0).getPrecioRedondeado());
        assertEquals(new BigDecimal("39.88341"), items.get(1).getPrecioCalculado());
        assertEquals(new BigDecimal("40.00"), items.get(1).getPrecioRedondeado());
        assertEquals(new BigDecimal("1.45"), items.get(0).getFactorGananciaCustom());
        assertEquals(new BigDecimal("1.18"), items.get(0).getFactorIgvFactura());
    }
}
