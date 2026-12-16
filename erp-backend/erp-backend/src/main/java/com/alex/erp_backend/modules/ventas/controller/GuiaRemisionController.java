package com.alex.erp_backend.modules.ventas.controller;

import com.alex.erp_backend.modules.ventas.dto.DatosTransporteDTO;
import com.alex.erp_backend.modules.ventas.dto.GuiaRemisionDTO;
import com.alex.erp_backend.modules.ventas.service.GuiaRemisionService;
import com.alex.erp_backend.modules.sunat.service.SunatService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/guias-remision")
@CrossOrigin(origins = "*")
public class GuiaRemisionController {

    @Autowired
    private GuiaRemisionService guiaRemisionService;

    @Autowired
    private SunatService sunatService;

    @GetMapping
    public ResponseEntity<List<GuiaRemisionDTO>> getAll() {
        return ResponseEntity.ok(guiaRemisionService.listar());
    }

    @GetMapping("/paged")
    public ResponseEntity<org.springframework.data.domain.Page<GuiaRemisionDTO>> getPaged(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(guiaRemisionService.findPaged(page, size, search));
    }

    @PostMapping("/desde-venta/{ventaId}")
    public ResponseEntity<GuiaRemisionDTO> createFromVenta(@PathVariable Long ventaId, @RequestBody DatosTransporteDTO transporte) {
        GuiaRemisionDTO guia = guiaRemisionService.generarDesdeVenta(ventaId, transporte);
        return ResponseEntity.ok(guia);
    }

    @PostMapping("/{id}/consultar-ticket")
    public ResponseEntity<String> consultarTicket(@PathVariable Long id) {
        String resultado = sunatService.consultarEstadoGuia(id);
        return ResponseEntity.ok(resultado);
    }

    @Autowired
    private com.alex.erp_backend.modules.ventas.repository.GuiaRemisionRepository guiaRemisionRepository;

    @PostMapping("/{id}/enviar-sunat")
    public ResponseEntity<String> enviarSunat(@PathVariable Long id) {
        sunatService.procesarGuia(id);
        return ResponseEntity.ok("Enviado a SUNAT en segundo plano");
    }

    @GetMapping("/{id}/xml")
    public ResponseEntity<org.springframework.core.io.Resource> downloadXml(@PathVariable Long id) {
        com.alex.erp_backend.modules.ventas.model.GuiaRemision g = guiaRemisionRepository.findById(id).orElse(null);
        if (g == null || g.getXmlPath() == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path path = java.nio.file.Paths.get(g.getXmlPath());
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(path.toUri());
            if (resource.exists() || resource.isReadable()) {
                return ResponseEntity.ok()
                        .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + path.getFileName().toString() + "\"")
                        .contentType(org.springframework.http.MediaType.APPLICATION_XML)
                        .body(resource);
            }
        } catch (Exception e) {}
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/{id}/cdr")
    public ResponseEntity<org.springframework.core.io.Resource> downloadCdr(@PathVariable Long id) {
        com.alex.erp_backend.modules.ventas.model.GuiaRemision g = guiaRemisionRepository.findById(id).orElse(null);
        if (g == null || g.getCdrPath() == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path path = java.nio.file.Paths.get(g.getCdrPath());
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(path.toUri());
            if (resource.exists() || resource.isReadable()) {
                return ResponseEntity.ok()
                        .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + path.getFileName().toString() + "\"")
                        .contentType(org.springframework.http.MediaType.valueOf("application/zip"))
                        .body(resource);
            }
        } catch (Exception e) {}
        return ResponseEntity.notFound().build();
    }
}
