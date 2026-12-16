package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.ventas.dto.VentaDTO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.data.domain.Page;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;
import org.junit.jupiter.api.AfterEach;

import static org.junit.jupiter.api.Assertions.assertEquals;

class VentaServiceBusquedaTest {

    private EmbeddedDatabase database;
    private VentaService ventaService;

    @BeforeEach
    void setUp() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true)
                .setType(EmbeddedDatabaseType.H2).build();
        JdbcTemplate jdbc = new JdbcTemplate(database);
        ventaService = new VentaService(jdbc, null, null, null);
        jdbc.execute("""
                CREATE TABLE socios_negocio (
                    id BIGINT PRIMARY KEY, numero_documento VARCHAR(20), tipo_documento VARCHAR(10),
                    razon_social VARCHAR(100), nombres VARCHAR(100), apellidos VARCHAR(100),
                    direccion VARCHAR(100), telefono VARCHAR(20), correo VARCHAR(100)
                )
                """);
        jdbc.execute("""
                CREATE TABLE ventas (
                    id BIGINT PRIMARY KEY, cliente_id BIGINT, tipo_comprobante VARCHAR(20),
                    numero_documento VARCHAR(30), fecha_emision TIMESTAMP, fecha_vencimiento TIMESTAMP,
                    fecha_pago TIMESTAMP, subtotal DECIMAL(12,2), descuento DECIMAL(12,2),
                    igv DECIMAL(12,2), total DECIMAL(12,2), monto_retencion DECIMAL(12,2),
                    estado VARCHAR(20), medio_pago VARCHAR(20), estado_pago VARCHAR(20),
                    estado_sunat VARCHAR(20), hash_cpe VARCHAR(100), xml_path VARCHAR(100),
                    cdr_path VARCHAR(100), mensaje_cdr VARCHAR(100), observaciones VARCHAR(100),
                    numero_guia VARCHAR(30), orden_compra VARCHAR(30), estado_facturacion VARCHAR(30),
                    factura_consolidada_id BIGINT, es_consolidada BOOLEAN
                )
                """);
        jdbc.execute("CREATE TABLE notas_credito (venta_id BIGINT, numero_documento VARCHAR(30))");
        jdbc.update("INSERT INTO socios_negocio (id, numero_documento, razon_social) VALUES (1, '20000000003', 'Empresa Prueba')");
        jdbc.update("INSERT INTO socios_negocio (id, numero_documento, nombres) VALUES (2, '01234567', 'Ana')");
        jdbc.update("""
                INSERT INTO ventas (id, cliente_id, tipo_comprobante, numero_documento) VALUES
                (1, 1, 'FACTURA', 'F001-00000001'),
                (2, 1, 'FACTURA', 'F001-00000002'),
                (3, 2, 'BOLETA', 'B001-00000003'),
                (4, NULL, 'BOLETA', 'B001-00000004')
                """);
    }

    @AfterEach
    void tearDown() {
        database.shutdown();
    }

    @ParameterizedTest
    @CsvSource({
            "20000000003, 2, 2",
            "01234567, 1, 3",
            "000000003, 2, 2",
            "empresa prueba, 2, 2",
            "ANA, 1, 3",
            "F001-00000001, 1, 1",
            "B001-00000004, 1, 4"
    })
    void buscaPorDocumentoClienteNombreOComprobante(String search, long total, long primerId) {
        Page<VentaDTO> resultado = buscar(0, 20, "  " + search + "  ", null);

        assertEquals(total, resultado.getTotalElements());
        assertEquals(total, resultado.getContent().size());
        assertEquals(primerId, resultado.getContent().get(0).getId());
    }

    @Test
    void mantieneConteoYPaginacionAlBuscarPorRuc() {
        Page<VentaDTO> primera = buscar(0, 1, "20000000003", null);
        Page<VentaDTO> segunda = buscar(1, 1, "20000000003", null);

        assertEquals(2, primera.getTotalElements());
        assertEquals(2, primera.getTotalPages());
        assertEquals(2L, primera.getContent().get(0).getId());
        assertEquals(2, segunda.getTotalElements());
        assertEquals(1L, segunda.getContent().get(0).getId());
    }

    @Test
    void combinaDocumentoClienteConFiltrosAvanzados() {
        Page<VentaDTO> resultado = buscar(0, 20, "20000000003", "BOLETA");

        assertEquals(0, resultado.getTotalElements());
        assertEquals(0, resultado.getContent().size());
    }

    private Page<VentaDTO> buscar(int page, int size, String search, String tipo) {
        return ventaService.findPaged(page, size, search, null, null, tipo, null, null);
    }
}
