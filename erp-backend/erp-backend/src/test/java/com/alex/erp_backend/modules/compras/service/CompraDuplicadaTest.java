package com.alex.erp_backend.modules.compras.service;

import com.alex.erp_backend.modules.compras.dto.CompraDTO;
import com.alex.erp_backend.modules.compras.mapper.CompraMapper;
import com.alex.erp_backend.modules.compras.model.Compra;
import com.alex.erp_backend.modules.compras.repository.CompraRepository;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CompraDuplicadaTest {
    @Test
    void informaCompraExistenteAntesDeModificarStockOCostos() {
        CompraRepository compras = mock(CompraRepository.class);
        ProductoRepository productos = mock(ProductoRepository.class);
        SocioNegocioRepository socios = mock(SocioNegocioRepository.class);
        CompraService service = new CompraService(compras, productos, socios, mock(CompraMapper.class),
                mock(com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository.class));
        Compra existente = Compra.builder().id(17L).numeroDocumento("FF01-00000001")
                .estado(Compra.EstadoDocumento.EMITIDO).build();
        when(compras.findFirstByProveedorIdAndTipoComprobanteAndNumeroDocumentoIgnoreCase(
                7L, Compra.TipoComprobante.FACTURA, "FF01-00000001")).thenReturn(Optional.of(existente));
        CompraDTO request = CompraDTO.builder().proveedorId(7L).tipoComprobante("FACTURA")
                .numeroDocumento(" FF01-00000001 ").build();
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.create(request));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        assertTrue(error.getReason().contains("17"));
        assertTrue(error.getReason().contains("ya está registrado"));
        verifyNoInteractions(productos, socios);
        verify(compras, never()).save(any());
    }
}
