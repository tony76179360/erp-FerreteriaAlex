package com.alex.erp_backend.modules.caja.controller;

import com.alex.erp_backend.modules.caja.dto.MovimientoCajaDTO;
import com.alex.erp_backend.modules.caja.dto.MovimientoRequest;
import com.alex.erp_backend.modules.caja.dto.SesionCajaDTO;
import com.alex.erp_backend.modules.caja.service.CajaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/caja")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CajaController {

    private final CajaService cajaService;

    @GetMapping("/abierta")
    public ResponseEntity<SesionCajaDTO> getSesionAbierta() {
        SesionCajaDTO sesion = cajaService.getSesionAbierta();
        if (sesion != null) {
            return ResponseEntity.ok(sesion);
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/abrir")
    public ResponseEntity<SesionCajaDTO> abrirCaja(@RequestParam BigDecimal saldoInicial, @RequestParam Long usuarioId) {
        return new ResponseEntity<>(cajaService.abrirCaja(saldoInicial, usuarioId), HttpStatus.CREATED);
    }

    @PostMapping("/cerrar")
    public ResponseEntity<SesionCajaDTO> cerrarCaja() {
        return ResponseEntity.ok(cajaService.cerrarCaja());
    }

    @PostMapping("/movimientos")
    public ResponseEntity<MovimientoCajaDTO> registrarMovimiento(@RequestBody MovimientoRequest request) {
        return new ResponseEntity<>(cajaService.registrarMovimiento(request), HttpStatus.CREATED);
    }

    @GetMapping("/{sesionId}/movimientos")
    public ResponseEntity<List<MovimientoCajaDTO>> getMovimientos(@PathVariable Long sesionId) {
        return ResponseEntity.ok(cajaService.getMovimientosBySesion(sesionId));
    }

    @GetMapping("/historial")
    public ResponseEntity<List<SesionCajaDTO>> getHistorial() {
        return ResponseEntity.ok(cajaService.getHistorialSesiones());
    }

    @GetMapping("/sesiones/{id}")
    public ResponseEntity<SesionCajaDTO> getSesionById(@PathVariable Long id) {
        return ResponseEntity.ok(cajaService.getSesionById(id));
    }

    @GetMapping("/ventas-huerfanas")
    public ResponseEntity<List<Map<String, Object>>> getVentasHuerfanas() {
        return ResponseEntity.ok(cajaService.getVentasHuerfanas());
    }

    @PostMapping("/sincronizar-ventas")
    public ResponseEntity<Map<String, Object>> sincronizarVentas() {
        int cantidad = cajaService.sincronizarVentasHuerfanasSesionActual();
        return ResponseEntity.ok(Map.of(
            "success", true,
            "cantidad", cantidad,
            "message", "Se sincronizaron " + cantidad + " venta(s) exitosamente con la caja actual."
        ));
    }
}
