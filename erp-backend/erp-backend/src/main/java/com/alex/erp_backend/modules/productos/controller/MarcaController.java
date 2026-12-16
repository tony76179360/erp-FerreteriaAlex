package com.alex.erp_backend.modules.productos.controller;

import com.alex.erp_backend.modules.productos.dto.MarcaDTO;
import com.alex.erp_backend.modules.productos.service.MarcaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/marcas")
@RequiredArgsConstructor
@CrossOrigin(origins = "*") // CORS según reglas
public class MarcaController {

    private final MarcaService marcaService;

    @GetMapping
    public ResponseEntity<List<MarcaDTO>> getAll() {
        return ResponseEntity.ok(marcaService.findAll());
    }

    @PostMapping
    public ResponseEntity<MarcaDTO> create(@RequestBody MarcaDTO marcaDTO) {
        return ResponseEntity.status(HttpStatus.CREATED).body(marcaService.create(marcaDTO));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MarcaDTO> update(@PathVariable Long id, @RequestBody MarcaDTO marcaDTO) {
        return ResponseEntity.ok(marcaService.update(id, marcaDTO));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        marcaService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
