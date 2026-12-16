package com.alex.erp_backend.modules.ventas.controller;

import com.alex.erp_backend.modules.ventas.dto.CotizacionDTO;
import com.alex.erp_backend.modules.ventas.service.CotizacionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cotizaciones")
@CrossOrigin(origins = "*")
public class CotizacionController {

    @Autowired
    private CotizacionService cotizacionService;

    @GetMapping
    public ResponseEntity<List<CotizacionDTO>> getAll() {
        return ResponseEntity.ok(cotizacionService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<CotizacionDTO> getById(@PathVariable Long id) {
        return ResponseEntity.ok(cotizacionService.findById(id));
    }

    @PostMapping
    public ResponseEntity<CotizacionDTO> create(@RequestBody CotizacionDTO dto) {
        CotizacionDTO created = cotizacionService.create(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<CotizacionDTO> update(@PathVariable Long id, @RequestBody CotizacionDTO dto) {
        CotizacionDTO updated = cotizacionService.update(id, dto);
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<CotizacionDTO> cambiarEstado(
            @PathVariable Long id,
            @RequestParam(required = false) String estado,
            @RequestBody(required = false) java.util.Map<String, String> body) {
        String estadoFinal = (estado != null && !estado.trim().isEmpty())
                ? estado.trim()
                : (body != null ? body.get("estado") : null);
        return ResponseEntity.ok(cotizacionService.cambiarEstado(id, estadoFinal));
    }

    @PutMapping("/{id}/estado")
    public ResponseEntity<CotizacionDTO> cambiarEstadoPut(
            @PathVariable Long id,
            @RequestParam(required = false) String estado,
            @RequestBody(required = false) java.util.Map<String, String> body) {
        String estadoFinal = (estado != null && !estado.trim().isEmpty())
                ? estado.trim()
                : (body != null ? body.get("estado") : null);
        return ResponseEntity.ok(cotizacionService.cambiarEstado(id, estadoFinal));
    }
}
