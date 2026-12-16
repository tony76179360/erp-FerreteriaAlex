package com.alex.erp_backend.modules.reportes.controller;

import com.alex.erp_backend.modules.reportes.dto.ReporteInventarioDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteMasVendidosDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteKardexDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteStockBajoDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteResumenTransaccionesDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteRendimientoDTO;
import com.alex.erp_backend.modules.reportes.service.ReporteService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reportes")
@CrossOrigin(origins = "*")
public class ReporteController {

    @Autowired
    private ReporteService reporteService;

    @GetMapping("/inventario/resumen")
    public ResponseEntity<ReporteInventarioDTO> getResumenInventario() {
        return ResponseEntity.ok(reporteService.getResumenInventario());
    }

    @GetMapping("/mas-vendidos")
    public ResponseEntity<List<ReporteMasVendidosDTO>> getMasVendidos(
            @RequestParam(required = false) String fechaInicio,
            @RequestParam(required = false) String fechaFin,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(reporteService.getMasVendidos(fechaInicio, fechaFin, limit));
    }

    @GetMapping("/kardex")
    public ResponseEntity<List<ReporteKardexDTO>> getKardex(
            @RequestParam(required = false) Long productoId,
            @RequestParam(required = false) String fechaInicio,
            @RequestParam(required = false) String fechaFin,
            @RequestParam(required = false) String tipoMovimiento,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "1000") int limit) {
        return ResponseEntity.ok(reporteService.getKardex(productoId, fechaInicio, fechaFin, tipoMovimiento, search, limit));
    }

    @GetMapping("/stock-bajo")
    public ResponseEntity<List<ReporteStockBajoDTO>> getStockBajo(
            @RequestParam(required = false, defaultValue = "30") Integer dias) {
        return ResponseEntity.ok(reporteService.getStockBajo(dias));
    }

    @GetMapping("/ventas/resumen")
    public ResponseEntity<ReporteResumenTransaccionesDTO> getResumenVentas(
            @RequestParam(required = false) String fechaInicio,
            @RequestParam(required = false) String fechaFin) {
        return ResponseEntity.ok(reporteService.getResumenVentas(fechaInicio, fechaFin));
    }

    @GetMapping("/compras/resumen")
    public ResponseEntity<ReporteResumenTransaccionesDTO> getResumenCompras(
            @RequestParam(required = false) String fechaInicio,
            @RequestParam(required = false) String fechaFin) {
        return ResponseEntity.ok(reporteService.getResumenCompras(fechaInicio, fechaFin));
    }

    @GetMapping("/ventas/rendimiento")
    public ResponseEntity<ReporteRendimientoDTO> getRendimientoVentas() {
        return ResponseEntity.ok(reporteService.getRendimientoVentas());
    }
}
