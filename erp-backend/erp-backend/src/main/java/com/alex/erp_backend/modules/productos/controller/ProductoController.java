package com.alex.erp_backend.modules.productos.controller;

import com.alex.erp_backend.modules.productos.dto.ProductoDTO;
import com.alex.erp_backend.modules.productos.service.ProductoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/productos")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ProductoController {

    private final ProductoService productoService;

    @GetMapping
    public ResponseEntity<List<ProductoDTO>> getAllProductos() {
        return ResponseEntity.ok(productoService.findAll());
    }

    @GetMapping("/paged")
    public ResponseEntity<org.springframework.data.domain.Page<ProductoDTO>> getProductosPaged(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long categoriaId,
            @RequestParam(required = false) Long marcaId,
            @RequestParam(required = false) Boolean activo) {
        return ResponseEntity.ok(productoService.findPaged(page, size, search, categoriaId, marcaId, activo));
    }

    @GetMapping("/activos")
    public ResponseEntity<List<ProductoDTO>> getProductosActivos() {
        return ResponseEntity.ok(productoService.findActivos());
    }

    @GetMapping("/{id}/compatibles")
    public ResponseEntity<List<ProductoDTO>> getProductosCompatibles(@PathVariable Long id) {
        return ResponseEntity.ok(productoService.findCompatibles(id));
    }

    @PostMapping
    public ResponseEntity<ProductoDTO> createProducto(@RequestBody ProductoDTO dto) {
        ProductoDTO saved = productoService.save(dto);
        return new ResponseEntity<>(saved, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProductoDTO> updateProducto(@PathVariable Long id, @RequestBody ProductoDTO dto) {
        ProductoDTO updated = productoService.update(id, dto);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProducto(@PathVariable Long id) {
        productoService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/desactivar")
    public ResponseEntity<Void> desactivarProducto(@PathVariable Long id) {
        productoService.desactivar(id);
        return ResponseEntity.noContent().build();
    }
}
