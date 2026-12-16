package com.alex.erp_backend.modules.compras.controller;

import com.alex.erp_backend.modules.compras.dto.OrdenCompraDTO;
import com.alex.erp_backend.modules.compras.service.OrdenCompraService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ordenes-compra")
@RequiredArgsConstructor
@CrossOrigin(origins = "*") // Para desarrollo
public class OrdenCompraController {

    private final OrdenCompraService ordenCompraService;

    @GetMapping
    public ResponseEntity<List<OrdenCompraDTO>> getAll() {
        return ResponseEntity.ok(ordenCompraService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrdenCompraDTO> getById(@PathVariable Long id) {
        return ResponseEntity.ok(ordenCompraService.findById(id));
    }

    @PostMapping
    public ResponseEntity<OrdenCompraDTO> create(@RequestBody OrdenCompraDTO dto) {
        return new ResponseEntity<>(ordenCompraService.create(dto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<OrdenCompraDTO> update(@PathVariable Long id, @RequestBody OrdenCompraDTO dto) {
        return ResponseEntity.ok(ordenCompraService.update(id, dto));
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<OrdenCompraDTO> updateEstado(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String estado = body.get("estado");
        return ResponseEntity.ok(ordenCompraService.cambiarEstado(id, estado));
    }

    @PatchMapping("/{id}/verificacion")
    public ResponseEntity<OrdenCompraDTO> actualizarVerificacion(
            @PathVariable Long id,
            @RequestBody List<Map<String, Object>> items) {
        return ResponseEntity.ok(ordenCompraService.actualizarVerificacion(id, items));
    }

    @GetMapping("/siguiente-numero")
    public ResponseEntity<Map<String, String>> getSiguienteNumero() {
        return ResponseEntity.ok(Map.of("siguienteNumero", ordenCompraService.obtenerSiguienteNumero()));
    }
}
