package com.alex.erp_backend.modules.ventas.controller;

import com.alex.erp_backend.modules.ventas.dto.GenerarNotaCreditoRequest;
import com.alex.erp_backend.modules.ventas.dto.NotaCreditoDTO;
import com.alex.erp_backend.modules.ventas.service.NotaCreditoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notas-credito")
@CrossOrigin(origins = "*")
public class NotaCreditoController {

    @Autowired
    private NotaCreditoService notaCreditoService;

    @Autowired
    private com.alex.erp_backend.modules.ventas.repository.NotaCreditoRepository notaCreditoRepository;

    @GetMapping
    public ResponseEntity<List<NotaCreditoDTO>> listar() {
        return ResponseEntity.ok(notaCreditoService.listar());
    }

    @PostMapping("/generar")
    public ResponseEntity<?> generarNotaCredito(@RequestBody GenerarNotaCreditoRequest request) {
        try {
            NotaCreditoDTO dto = notaCreditoService.generarNotaCredito(request);
            return ResponseEntity.ok(dto);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Error al generar nota de crédito: " + e.getMessage());
        }
    }

    @GetMapping("/{id}/xml")
    public ResponseEntity<org.springframework.core.io.Resource> downloadXml(@PathVariable Long id) {
        com.alex.erp_backend.modules.ventas.model.NotaCredito nc = notaCreditoRepository.findById(id).orElse(null);
        if (nc == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path targetPath = null;
            if (nc.getXmlPath() != null) {
                java.nio.file.Path p = java.nio.file.Paths.get(nc.getXmlPath());
                if (java.nio.file.Files.exists(p)) {
                    targetPath = p;
                } else {
                    String fname = p.getFileName().toString();
                    java.nio.file.Path p2 = java.nio.file.Paths.get("sunat_files/xml", fname);
                    if (java.nio.file.Files.exists(p2)) targetPath = p2;
                }
            }
            if (targetPath == null && nc.getNumeroDocumento() != null) {
                String doc = nc.getNumeroDocumento();
                for (String dirStr : new String[]{"sunat_files/xml"}) {
                    java.io.File dir = new java.io.File(dirStr);
                    if (dir.exists() && dir.isDirectory()) {
                        java.io.File[] matches = dir.listFiles((d, name) -> name.endsWith("-" + doc + ".xml"));
                        if (matches != null && matches.length > 0) {
                            targetPath = matches[0].toPath();
                            break;
                        }
                    }
                }
            }
            if (targetPath != null) {
                org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(targetPath.toUri());
                if (resource.exists() || resource.isReadable()) {
                    return ResponseEntity.ok()
                            .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + targetPath.getFileName().toString() + "\"")
                            .contentType(org.springframework.http.MediaType.APPLICATION_XML)
                            .body(resource);
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/{id}/cdr")
    public ResponseEntity<org.springframework.core.io.Resource> downloadCdr(@PathVariable Long id) {
        com.alex.erp_backend.modules.ventas.model.NotaCredito nc = notaCreditoRepository.findById(id).orElse(null);
        if (nc == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path targetPath = null;
            if (nc.getCdrPath() != null) {
                java.nio.file.Path p = java.nio.file.Paths.get(nc.getCdrPath());
                if (java.nio.file.Files.exists(p)) {
                    targetPath = p;
                } else {
                    String fname = p.getFileName().toString();
                    java.nio.file.Path p2 = java.nio.file.Paths.get("sunat_files/cdr", fname);
                    if (java.nio.file.Files.exists(p2)) targetPath = p2;
                }
            }
            if (targetPath == null && nc.getNumeroDocumento() != null) {
                String doc = nc.getNumeroDocumento();
                for (String dirStr : new String[]{"sunat_files/cdr"}) {
                    java.io.File dir = new java.io.File(dirStr);
                    if (dir.exists() && dir.isDirectory()) {
                        java.io.File[] matches = dir.listFiles((d, name) -> name.endsWith("-" + doc + ".zip"));
                        if (matches != null && matches.length > 0) {
                            targetPath = matches[0].toPath();
                            break;
                        }
                    }
                }
            }
            if (targetPath != null) {
                org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(targetPath.toUri());
                if (resource.exists() || resource.isReadable()) {
                    return ResponseEntity.ok()
                            .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + targetPath.getFileName().toString() + "\"")
                            .contentType(org.springframework.http.MediaType.valueOf("application/zip"))
                            .body(resource);
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return ResponseEntity.notFound().build();
    }
}
