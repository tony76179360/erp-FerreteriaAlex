package com.alex.erp_backend.modules.productos.controller;

import com.alex.erp_backend.modules.productos.dto.TablaCosteoDTO;
import com.alex.erp_backend.modules.productos.dto.TablaCosteoItemDTO;
import com.alex.erp_backend.modules.productos.dto.ImportarFacturaCosteoRequest;
import com.alex.erp_backend.modules.productos.service.TablaCosteoService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tablas-costeo")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TablaCosteoController {

    private final TablaCosteoService tablaCosteoService;

    @GetMapping
    public ResponseEntity<List<TablaCosteoDTO>> listarTablas() {
        return ResponseEntity.ok(tablaCosteoService.findAllSummaries());
    }

    @GetMapping("/{id}")
    public ResponseEntity<TablaCosteoDTO> obtenerTabla(@PathVariable Long id) {
        return ResponseEntity.ok(tablaCosteoService.findById(id));
    }

    @GetMapping("/por-producto/{productoId}")
    public ResponseEntity<List<TablaCosteoItemDTO>> obtenerItemsPorProducto(@PathVariable Long productoId) {
        return ResponseEntity.ok(tablaCosteoService.findItemsByProductoId(productoId));
    }

    @PostMapping
    public ResponseEntity<TablaCosteoDTO> crearTabla(@RequestBody TablaCosteoDTO dto) {
        return new ResponseEntity<>(tablaCosteoService.createOrUpdateTabla(dto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TablaCosteoDTO> actualizarTabla(@PathVariable Long id, @RequestBody TablaCosteoDTO dto) {
        dto.setId(id);
        return ResponseEntity.ok(tablaCosteoService.createOrUpdateTabla(dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarTabla(@PathVariable Long id) {
        tablaCosteoService.deleteTabla(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{tablaId}/items")
    public ResponseEntity<TablaCosteoItemDTO> guardarItem(
            @PathVariable Long tablaId,
            @RequestBody TablaCosteoItemDTO itemDto) {
        return ResponseEntity.ok(tablaCosteoService.saveItem(tablaId, itemDto));
    }

    @PutMapping("/{tablaId}/items/{itemId}")
    public ResponseEntity<TablaCosteoItemDTO> actualizarItem(
            @PathVariable Long tablaId,
            @PathVariable Long itemId,
            @RequestBody TablaCosteoItemDTO itemDto) {
        itemDto.setId(itemId);
        return ResponseEntity.ok(tablaCosteoService.saveItem(tablaId, itemDto));
    }

    @DeleteMapping("/items/{itemId}")
    public ResponseEntity<Void> eliminarItem(@PathVariable Long itemId) {
        tablaCosteoService.deleteItem(itemId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/items/{itemId}/vincular")
    public ResponseEntity<TablaCosteoItemDTO> vincularProducto(
            @PathVariable Long itemId,
            @RequestParam(required = false) Long productoId) {
        return ResponseEntity.ok(tablaCosteoService.vincularProducto(itemId, productoId));
    }

    @PostMapping("/items/{itemId}/crear-producto")
    public ResponseEntity<TablaCosteoItemDTO> crearProductoDesdeItem(
            @PathVariable Long itemId,
            @RequestParam(required = false) Long categoriaId,
            @RequestParam(required = false) Long marcaId,
            @RequestParam(required = false) Long unidadId) {
        return ResponseEntity.ok(tablaCosteoService.crearProductoDesdeItem(itemId, categoriaId, marcaId, unidadId));
    }

    @PostMapping("/{tablaId}/sincronizar")
    public ResponseEntity<Map<String, Object>> sincronizarYAutoVincular(
            @PathVariable Long tablaId,
            @RequestParam(defaultValue = "false") boolean crearNoEncontrados) {
        return ResponseEntity.ok(tablaCosteoService.autoVincularYCrearEnTabla(tablaId, crearNoEncontrados));
    }

    @PostMapping("/importar-excel")
    public ResponseEntity<List<TablaCosteoDTO>> importarExcel(@RequestBody ImportarExcelRequest request) {
        return ResponseEntity.ok(tablaCosteoService.importarTablasExcel(
                request.getTablas(),
                request.isAutoVincular(),
                request.isCrearFaltantes()
        ));
    }

    @PostMapping("/importar-factura")
    public ResponseEntity<TablaCosteoDTO> importarFactura(@RequestBody ImportarFacturaCosteoRequest request) {
        return ResponseEntity.ok(tablaCosteoService.importarFactura(request));
    }

    @Data
    public static class ImportarExcelRequest {
        private List<TablaCosteoDTO> tablas;
        private boolean autoVincular = true;
        private boolean crearFaltantes = false;
    }
}
