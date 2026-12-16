package com.alex.erp_backend.modules.inventario.controller;

import com.alex.erp_backend.modules.inventario.dto.AjusteInventarioDTO;
import com.alex.erp_backend.modules.inventario.service.InventarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/inventario")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class InventarioController {

    private final InventarioService inventarioService;

    @PostMapping("/ajuste")
    public ResponseEntity<Void> registrarAjuste(@RequestBody AjusteInventarioDTO dto) {
        if (dto.getJustificacion() == null || dto.getJustificacion().trim().isEmpty()) {
            throw new IllegalArgumentException("La justificación (motivo) es obligatoria para el ajuste.");
        }
        inventarioService.registrarAjusteManual(dto);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/conteo-rapido")
    public ResponseEntity<Void> registrarConteoRapido(@RequestBody com.alex.erp_backend.modules.inventario.dto.ConteoRapidoDTO dto) {
        inventarioService.registrarConteoFisico(dto.getProductoId(), dto.getStockFisico(), dto.getMotivo());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/conteo-masivo")
    public ResponseEntity<Void> registrarConteoMasivo(@RequestBody com.alex.erp_backend.modules.inventario.dto.ConteoMasivoDTO dto) {
        inventarioService.registrarConteoMasivo(dto);
        return ResponseEntity.ok().build();
    }
}
