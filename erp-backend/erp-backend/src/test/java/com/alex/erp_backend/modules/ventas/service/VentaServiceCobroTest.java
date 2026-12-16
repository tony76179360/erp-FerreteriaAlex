package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.caja.service.CajaService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VentaServiceCobroTest {

    @Mock
    private JdbcTemplate jdbcTemplate;

    @Mock
    private CajaService cajaService;

    @InjectMocks
    private VentaService ventaService;

    @ParameterizedTest
    @ValueSource(strings = {"ANULADO", "ANULADA"})
    void rechazaCobroAnuladoSinModificarPagoNiCaja(String estado) {
        when(jdbcTemplate.queryForList("SELECT estado FROM ventas WHERE id = ? FOR UPDATE", 431L))
                .thenReturn(List.of(Map.of("estado", estado)));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> ventaService.registrarCobro(431L, "TRANSFERENCIA"));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(jdbcTemplate).queryForList("SELECT estado FROM ventas WHERE id = ? FOR UPDATE", 431L);
        verifyNoMoreInteractions(jdbcTemplate);
        verifyNoInteractions(cajaService);
    }

    @Test
    void rechazaCobroDeVentaInexistente() {
        when(jdbcTemplate.queryForList("SELECT estado FROM ventas WHERE id = ? FOR UPDATE", 999L))
                .thenReturn(List.of());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> ventaService.registrarCobro(999L));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(jdbcTemplate).queryForList("SELECT estado FROM ventas WHERE id = ? FOR UPDATE", 999L);
        verifyNoMoreInteractions(jdbcTemplate);
        verifyNoInteractions(cajaService);
    }
}
