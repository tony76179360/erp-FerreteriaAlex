package com.alex.erp_backend.modules.compras.controller;

import com.alex.erp_backend.modules.compras.dto.CompraDTO;
import com.alex.erp_backend.modules.compras.service.CompraService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/compras")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CompraController {

    private final CompraService compraService;

    @GetMapping
    public ResponseEntity<List<CompraDTO>> getAll() {
        return ResponseEntity.ok(compraService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<CompraDTO> getById(@PathVariable Long id) {
        return ResponseEntity.ok(compraService.findById(id));
    }

    @PostMapping
    public ResponseEntity<CompraDTO> create(@RequestBody CompraDTO compraDTO) {
        return ResponseEntity.status(HttpStatus.CREATED).body(compraService.create(compraDTO));
    }

    @PutMapping("/{id}/anular")
    public ResponseEntity<CompraDTO> anular(@PathVariable Long id) {
        return ResponseEntity.ok(compraService.anular(id));
    }
}
