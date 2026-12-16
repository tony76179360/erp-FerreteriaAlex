package com.alex.erp_backend.modules.comunicaciones.controller;

import com.alex.erp_backend.modules.comunicaciones.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/comunicaciones")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ComunicacionesController {

    private final EmailService emailService;

    @PostMapping("/enviar-correo")
    public ResponseEntity<?> enviarCorreo(
            @RequestParam("destinatario") String destinatario,
            @RequestParam("asunto") String asunto,
            @RequestParam("mensaje") String mensaje,
            @RequestParam(value = "pdf", required = false) MultipartFile pdf,
            @RequestParam(value = "xml", required = false) MultipartFile xml,
            @RequestParam(value = "documentoId", required = false) Long documentoId,
            @RequestParam(value = "tipoComprobante", required = false) String tipoComprobante) {
        try {
            emailService.enviarCorreoComprobante(destinatario, asunto, mensaje, pdf, xml, documentoId, tipoComprobante);
            return ResponseEntity.ok().body(Map.of("message", "Correo enviado exitosamente"));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.badRequest().body(Map.of("message", "Error al enviar correo: " + e.getMessage()));
        }
    }
}
