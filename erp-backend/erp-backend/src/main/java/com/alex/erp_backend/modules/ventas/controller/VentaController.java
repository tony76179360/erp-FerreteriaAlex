package com.alex.erp_backend.modules.ventas.controller;

import com.alex.erp_backend.modules.ventas.dto.VentaDTO;
import com.alex.erp_backend.modules.ventas.dto.ConsolidarNotasRequest;
import com.alex.erp_backend.modules.ventas.dto.ClienteConNotasDTO;
import com.alex.erp_backend.modules.ventas.service.VentaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ventas")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class VentaController {

    private final VentaService ventaService;
    private final com.alex.erp_backend.modules.ventas.repository.VentaRepository ventaRepository;
    private final com.alex.erp_backend.modules.sunat.service.SunatRetryScheduler sunatRetryScheduler;

    @GetMapping("/testjpa/{id}")
    public ResponseEntity<?> testJpa(@PathVariable Long id) {
        try {
            com.alex.erp_backend.modules.ventas.model.Venta v = ventaRepository.findById(49L).orElse(null);
            if (v != null) {
                v.setEstadoSunat(com.alex.erp_backend.modules.ventas.model.Venta.EstadoSunat.ACEPTADO);
                v.setMensajeCdr("Test update from testJpa");
                ventaRepository.save(v);
                return ResponseEntity.ok(v);
            }
            return ResponseEntity.ok("No found 49");
        } catch (Exception e) {
            return ResponseEntity.status(500).body("EXCEPTION: " + e.getMessage());
        }
    }

    @GetMapping
    public ResponseEntity<List<VentaDTO>> getAll() {
        return ResponseEntity.ok(ventaService.findAll());
    }

    @GetMapping("/paged")
    public ResponseEntity<org.springframework.data.domain.Page<VentaDTO>> getPaged(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String fechaDesde,
            @RequestParam(required = false) String fechaHasta,
            @RequestParam(required = false) String tipoComprobante,
            @RequestParam(required = false) String medioPago,
            @RequestParam(required = false) String condicionPago) {
        return ResponseEntity.ok(ventaService.findPaged(page, size, search, fechaDesde, fechaHasta, tipoComprobante, medioPago, condicionPago));
    }

    @GetMapping("/{id}")
    public ResponseEntity<VentaDTO> getById(@PathVariable Long id) {
        VentaDTO dto = ventaService.findById(id);
        return dto != null ? ResponseEntity.ok(dto) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<VentaDTO> create(@RequestBody VentaDTO dto) {
        return new ResponseEntity<>(ventaService.registrarVenta(dto), HttpStatus.CREATED);
    }

    @GetMapping("/clientes-con-notas-pendientes")
    public ResponseEntity<List<ClienteConNotasDTO>> getClientesConNotasPendientes() {
        return ResponseEntity.ok(ventaService.obtenerClientesConNotasPendientes());
    }

    @GetMapping("/notas-pendientes/{clienteId}")
    public ResponseEntity<List<VentaDTO>> getNotasPendientes(@PathVariable Long clienteId) {
        return ResponseEntity.ok(ventaService.obtenerNotasPendientesPorCliente(clienteId));
    }

    @PostMapping("/consolidar-notas")
    public ResponseEntity<VentaDTO> consolidarNotas(@RequestBody ConsolidarNotasRequest req) {
        return new ResponseEntity<>(ventaService.consolidarNotasVenta(req), HttpStatus.CREATED);
    }

    @GetMapping("/validar-externa")
    public ResponseEntity<java.util.Map<String, Object>> validarExterna(
            @RequestParam String tipoComprobante,
            @RequestParam String numeroDocumento) {
        boolean existe = ventaService.validarComprobanteExistente(tipoComprobante, numeroDocumento);
        return ResponseEntity.ok(java.util.Map.of("existe", existe));
    }

    @PostMapping(value = "/externa", consumes = {"multipart/form-data"})
    public ResponseEntity<VentaDTO> registrarExterna(
            @RequestPart("datos") String datosJson,
            @RequestPart(value = "file", required = false) org.springframework.web.multipart.MultipartFile file) throws Exception {
        com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules();
        com.alex.erp_backend.modules.ventas.dto.VentaExternaRequest req = 
                mapper.readValue(datosJson, com.alex.erp_backend.modules.ventas.dto.VentaExternaRequest.class);
        return new ResponseEntity<>(ventaService.registrarVentaExterna(req, file), HttpStatus.CREATED);
    }

    @PostMapping(value = "/externa-json")
    public ResponseEntity<VentaDTO> registrarExternaJson(
            @RequestBody com.alex.erp_backend.modules.ventas.dto.VentaExternaRequest req) {
        return new ResponseEntity<>(ventaService.registrarVentaExterna(req, null), HttpStatus.CREATED);
    }

    @PutMapping("/{id}/cobrar")
    public ResponseEntity<Void> cobrar(
            @PathVariable Long id,
            @RequestParam(required = false) String medioPago) {
        ventaService.registrarCobro(id, medioPago);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}/anular-nota-venta")
    public ResponseEntity<VentaDTO> anularNotaVenta(
            @PathVariable Long id,
            @RequestParam(required = false) String motivo) {
        return ResponseEntity.ok(ventaService.anularNotaVenta(id, motivo));
    }

    @PutMapping("/{id}/anular-excepcion")
    public ResponseEntity<VentaDTO> anularExcepcion(
            @PathVariable Long id,
            @RequestParam(required = false) String motivo) {
        return ResponseEntity.ok(ventaService.anularComprobanteExcepcion(id, motivo));
    }

    @GetMapping("/{id}/xml")
    public ResponseEntity<org.springframework.core.io.Resource> downloadXml(@PathVariable Long id) {
        com.alex.erp_backend.modules.ventas.model.Venta v = ventaRepository.findById(id).orElse(null);
        if (v == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path targetPath = null;
            if (v.getXmlPath() != null) {
                java.nio.file.Path p = java.nio.file.Paths.get(v.getXmlPath());
                if (java.nio.file.Files.exists(p)) {
                    targetPath = p;
                } else {
                    String fname = p.getFileName().toString();
                    java.nio.file.Path p2 = java.nio.file.Paths.get("sunat_files/xml", fname);
                    if (java.nio.file.Files.exists(p2)) targetPath = p2;
                }
            }
            if (targetPath == null && v.getNumeroComprobante() != null) {
                String doc = v.getNumeroComprobante();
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
        com.alex.erp_backend.modules.ventas.model.Venta v = ventaRepository.findById(id).orElse(null);
        if (v == null) return ResponseEntity.notFound().build();
        try {
            java.nio.file.Path targetPath = null;
            if (v.getCdrPath() != null) {
                java.nio.file.Path p = java.nio.file.Paths.get(v.getCdrPath());
                if (java.nio.file.Files.exists(p)) {
                    targetPath = p;
                } else {
                    String fname = p.getFileName().toString();
                    java.nio.file.Path p2 = java.nio.file.Paths.get("sunat_files/cdr", fname);
                    if (java.nio.file.Files.exists(p2)) targetPath = p2;
                }
            }
            if (targetPath == null && v.getNumeroComprobante() != null) {
                String doc = v.getNumeroComprobante();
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

    @PostMapping("/{id}/reenviar-sunat")
    public ResponseEntity<?> reenviarSunat(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(ventaService.reenviarSunat(id));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/reintentar-sunat-pendientes")
    public ResponseEntity<?> reintentarSunatPendientes() {
        try {
            return ResponseEntity.ok(sunatRetryScheduler.ejecutarReintentosManuales());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }
}
