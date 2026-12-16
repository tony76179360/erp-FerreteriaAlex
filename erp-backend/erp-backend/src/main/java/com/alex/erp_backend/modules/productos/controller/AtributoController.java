package com.alex.erp_backend.modules.productos.controller;

import com.alex.erp_backend.modules.productos.dto.AtributoDTO;
import com.alex.erp_backend.modules.productos.service.AtributoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/atributos")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AtributoController {

    private final AtributoService atributoService;

    @GetMapping
    public ResponseEntity<List<AtributoDTO>> getAll() {
        return ResponseEntity.ok(atributoService.findAll());
    }

    @GetMapping("/activos")
    public ResponseEntity<List<AtributoDTO>> getActivos() {
        return ResponseEntity.ok(atributoService.findActivos());
    }

    @PostMapping
    public ResponseEntity<AtributoDTO> create(@RequestBody AtributoDTO dto) {
        return new ResponseEntity<>(atributoService.save(dto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<AtributoDTO> update(@PathVariable Long id, @RequestBody AtributoDTO dto) {
        return ResponseEntity.ok(atributoService.update(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        atributoService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
