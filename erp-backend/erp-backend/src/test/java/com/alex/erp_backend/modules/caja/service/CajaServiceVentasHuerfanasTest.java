package com.alex.erp_backend.modules.caja.service;

import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import com.alex.erp_backend.modules.caja.model.SesionCaja;
import com.alex.erp_backend.modules.caja.repository.MovimientoCajaRepository;
import com.alex.erp_backend.modules.caja.repository.SesionCajaRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class CajaServiceVentasHuerfanasTest {
    private EmbeddedDatabase database;
    private JdbcTemplate jdbc;
    private CajaService service;
    private MovimientoCajaRepository movimientos;
    private SesionCajaRepository sesiones;

    @BeforeEach
    void setUp() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true)
                .setType(EmbeddedDatabaseType.H2).build();
        jdbc = new JdbcTemplate(database);
        jdbc.execute("""
                CREATE TABLE ventas (id BIGINT PRIMARY KEY, tipo_comprobante VARCHAR,
                    numero_documento VARCHAR, total DECIMAL(12,2), medio_pago VARCHAR,
                    created_at TIMESTAMP, estado VARCHAR, estado_pago VARCHAR,
                    estado_facturacion VARCHAR, factura_consolidada_id BIGINT)
                """);
        jdbc.execute("CREATE TABLE movimientos_caja (id BIGINT, referencia_id BIGINT, categoria VARCHAR)");
        movimientos = mock(MovimientoCajaRepository.class);
        sesiones = mock(SesionCajaRepository.class);
        service = new CajaService(sesiones, movimientos, null, null, jdbc);
    }

    @AfterEach
    void tearDown() {
        database.shutdown();
    }

    private void venta(long id, String estado, String pago, String facturacion, Long facturaId) {
        jdbc.update("INSERT INTO ventas VALUES (?, 'NOTA_VENTA', ?, 550.80, 'TRANSFERENCIA', CURRENT_TIMESTAMP, ?, ?, ?, ?)",
                id, "V001-" + id, estado, pago, facturacion, facturaId);
    }

    @Test
    void soloListaCobrosRealesSinMovimientoDeCaja() {
        venta(1, "EMITIDO", "PAGADO", null, null);
        venta(2, "EMITIDO", "PAGADO", "FACTURADO", 435L);
        venta(3, "EMITIDO", "PAGADO", "FACTURADO", null);
        venta(4, "EMITIDO", "PAGADO", null, 435L);
        venta(5, "EMITIDO", "PENDIENTE", null, null);
        venta(6, "ANULADO", "PAGADO", null, null);
        venta(7, "EMITIDO", "PAGADO", "PENDIENTE_FACTURAR", null);
        jdbc.update("INSERT INTO movimientos_caja VALUES (1, 7, 'VENTA')");

        var resultado = service.getVentasHuerfanas();

        assertEquals(1, resultado.size());
        assertEquals(1L, ((Number) resultado.get(0).get("id")).longValue());
    }

    @Test
    void sincronizacionNoIngresaNotasConsolidadasNiFacturaACredito() {
        venta(32, "EMITIDO", "PAGADO", "FACTURADO", 435L);
        venta(38, "EMITIDO", "PAGADO", "FACTURADO", 435L);
        venta(435, "EMITIDO", "PENDIENTE", null, null);
        var sesion = SesionCaja.builder().id(1L).build();
        when(sesiones.findSesionAbierta()).thenReturn(Optional.of(sesion));

        assertEquals(0, service.sincronizarVentasHuerfanas(sesion));
        assertEquals(0, service.sincronizarVentasHuerfanasSesionActual());
        verifyNoInteractions(movimientos);

        jdbc.update("UPDATE ventas SET estado_pago = 'PAGADO' WHERE id = 435");
        assertEquals(1, service.sincronizarVentasHuerfanasSesionActual());
        verify(movimientos).save(argThat((MovimientoCaja mov) ->
                mov.getReferenciaId().equals(435L)
                        && mov.getMonto().compareTo(new BigDecimal("550.80")) == 0
                        && mov.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.INGRESO));
        verifyNoMoreInteractions(movimientos);
    }
}
