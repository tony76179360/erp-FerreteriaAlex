package com.alex.erp_backend.modules.sunat.controller;

import com.alex.erp_backend.config.EncriptacionService;
import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import com.alex.erp_backend.modules.sunat.repository.ConfiguracionEmpresaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

@RestController
@RequestMapping("/api/sunat/config")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ConfiguracionController {

    private final ConfiguracionEmpresaRepository repository;
    private final EncriptacionService encriptacionService;

    @GetMapping
    public ResponseEntity<ConfiguracionEmpresa> getConfig() {
        List<ConfiguracionEmpresa> all = repository.findAll();
        if (all.isEmpty()) {
            return ResponseEntity.ok(new ConfiguracionEmpresa());
        }
        ConfiguracionEmpresa config = all.get(0);
        // Desencriptar campos sensibles antes de enviar al frontend
        config.setClaveSol(encriptacionService.desencriptar(config.getClaveSol()));
        config.setApiClientSecret(encriptacionService.desencriptar(config.getApiClientSecret()));
        config.setCertificadoPassword(encriptacionService.desencriptar(config.getCertificadoPassword()));
        config.setSmtpPassword(encriptacionService.desencriptar(config.getSmtpPassword()));
        return ResponseEntity.ok(config);
    }

    @PostMapping
    public ResponseEntity<ConfiguracionEmpresa> saveConfig(@RequestBody ConfiguracionEmpresa config) {
        // Encriptar campos sensibles antes de guardar en BD
        String claveSolEncriptada = encriptacionService.encriptar(config.getClaveSol());
        String apiSecretEncriptado = encriptacionService.encriptar(config.getApiClientSecret());
        String certPassEncriptado = encriptacionService.encriptar(config.getCertificadoPassword());
        String smtpPassEncriptado = encriptacionService.encriptar(config.getSmtpPassword());

        List<ConfiguracionEmpresa> all = repository.findAll();
        if (!all.isEmpty()) {
            ConfiguracionEmpresa existing = all.get(0);
            existing.setRuc(config.getRuc());
            existing.setRazonSocial(config.getRazonSocial());
            existing.setDireccion(config.getDireccion());
            existing.setUsuarioSol(config.getUsuarioSol());
            existing.setClaveSol(claveSolEncriptada);
            existing.setEntorno(config.getEntorno());
            existing.setHabilitarEnvio(config.getHabilitarEnvio());
            existing.setCertificadoPassword(certPassEncriptado);
            existing.setApiClientId(config.getApiClientId());
            existing.setApiClientSecret(apiSecretEncriptado);
            existing.setSmtpHost(config.getSmtpHost());
            existing.setSmtpPort(config.getSmtpPort());
            existing.setSmtpUsername(config.getSmtpUsername());
            existing.setSmtpPassword(smtpPassEncriptado);

            ConfiguracionEmpresa guardada = repository.save(existing);
            // Devolver desencriptado al frontend
            guardada.setClaveSol(encriptacionService.desencriptar(guardada.getClaveSol()));
            guardada.setApiClientSecret(encriptacionService.desencriptar(guardada.getApiClientSecret()));
            guardada.setCertificadoPassword(encriptacionService.desencriptar(guardada.getCertificadoPassword()));
            guardada.setSmtpPassword(encriptacionService.desencriptar(guardada.getSmtpPassword()));
            return ResponseEntity.ok(guardada);
        }

        config.setClaveSol(claveSolEncriptada);
        config.setApiClientSecret(apiSecretEncriptado);
        config.setCertificadoPassword(certPassEncriptado);
        config.setSmtpPassword(smtpPassEncriptado);

        ConfiguracionEmpresa guardada = repository.save(config);
        guardada.setClaveSol(encriptacionService.desencriptar(guardada.getClaveSol()));
        guardada.setApiClientSecret(encriptacionService.desencriptar(guardada.getApiClientSecret()));
        guardada.setCertificadoPassword(encriptacionService.desencriptar(guardada.getCertificadoPassword()));
        guardada.setSmtpPassword(encriptacionService.desencriptar(guardada.getSmtpPassword()));
        return ResponseEntity.ok(guardada);
    }

    @PostMapping("/certificado")
    public ResponseEntity<String> uploadCertificado(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body("Archivo vacío");
        }
        try {
            File dir = new File("sunat_files/certs");
            if (!dir.exists()) dir.mkdirs();

            Path path = Paths.get("sunat_files/certs/" + file.getOriginalFilename());
            Files.write(path, file.getBytes());

            List<ConfiguracionEmpresa> all = repository.findAll();
            if (!all.isEmpty()) {
                ConfiguracionEmpresa configEntity = all.get(0);
                configEntity.setCertificadoPath(path.toAbsolutePath().toString());
                repository.save(configEntity);
            }

            return ResponseEntity.ok("Certificado subido correctamente");
        } catch (IOException e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Error al subir archivo");
        }
    }
}
