package com.alex.erp_backend.modules.productos.controller;

import com.alex.erp_backend.modules.productos.dto.UnidadDTO;
import com.alex.erp_backend.modules.productos.service.UnidadService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/unidades")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class UnidadController {

    private final UnidadService unidadService;

    @GetMapping
    public ResponseEntity<List<UnidadDTO>> getAllUnidades() {
        return ResponseEntity.ok(unidadService.findAll());
    }

    @GetMapping("/activas")
    public ResponseEntity<List<UnidadDTO>> getUnidadesActivas() {
        return ResponseEntity.ok(unidadService.findActivas());
    }

    @PostMapping
    public ResponseEntity<UnidadDTO> createUnidad(@RequestBody UnidadDTO unidadDTO) {
        UnidadDTO saved = unidadService.save(unidadDTO);
        return new ResponseEntity<>(saved, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<UnidadDTO> updateUnidad(@PathVariable Long id, @RequestBody UnidadDTO unidadDTO) {
        UnidadDTO updated = unidadService.update(id, unidadDTO);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUnidad(@PathVariable Long id) {
        unidadService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
