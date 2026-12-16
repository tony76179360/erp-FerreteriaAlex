package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProductoServiceEliminacionTest {
    private ProductoRepository repository;
    private ProductoService service;
    private Producto producto;

    @BeforeEach
    void setUp() {
        repository = mock(ProductoRepository.class);
        service = new ProductoService(repository, null, null, null, null, null, null);
        producto = Producto.builder().id(10L).nombreCorto("Tomacorriente").activo(true).build();
        when(repository.findById(10L)).thenReturn(Optional.of(producto));
    }

    @Test
    void eliminaElRegistroEnLugarDeDesactivarlo() {
        service.delete(10L);

        verify(repository).delete(producto);
        verify(repository).flush();
        verify(repository, never()).save(any());
        assertTrue(producto.getActivo());
    }

    @Test
    void informaConflictoCuandoLaBaseDeDatosConservaReferencias() {
        doThrow(new DataIntegrityViolationException("foreign key"))
                .when(repository).flush();

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.delete(10L));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        assertTrue(error.getReason().contains("registros asociados"));
        assertTrue(error.getReason().contains("desactivarlo"));
        verify(repository, never()).save(any());
    }

    @Test
    void productoInexistenteDevuelveNoEncontrado() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.delete(99L));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(repository, never()).delete(any());
    }

    @Test
    void desactivarConservaElProductoSinEliminarlo() {
        service.desactivar(10L);

        assertFalse(producto.getActivo());
        verify(repository).save(producto);
        verify(repository, never()).delete(any());
    }

    @Test
    void tambienPermiteEliminarUnProductoYaInactivo() {
        producto.setActivo(false);

        service.delete(10L);

        verify(repository).delete(producto);
        verify(repository).flush();
    }
}
