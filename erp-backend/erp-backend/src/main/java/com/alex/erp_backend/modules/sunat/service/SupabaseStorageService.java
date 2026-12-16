package com.alex.erp_backend.modules.sunat.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

@Service
@Slf4j
public class SupabaseStorageService {

    @Value("${supabase.url:}")
    private String supabaseUrl;

    @Value("${supabase.key:}")
    private String supabaseKey;

    @Value("${supabase.bucket:comprobantes}")
    private String bucketName;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    /**
     * Sube de forma asíncrona el archivo XML firmado a Supabase Storage
     */
    @Async
    public void subirXmlAsync(String nombreArchivoBase, byte[] xmlBytes) {
        if (xmlBytes == null || xmlBytes.length == 0) return;
        String fileName = nombreArchivoBase + ".xml";
        subirArchivo(fileName, xmlBytes, "application/xml");
    }

    /**
     * Sube de forma asíncrona el archivo CDR (ZIP) a Supabase Storage
     */
    @Async
    public void subirCdrAsync(String nombreArchivoBase, byte[] cdrZipBytes) {
        if (cdrZipBytes == null || cdrZipBytes.length == 0) return;
        String fileName = "R-" + nombreArchivoBase + ".zip";
        subirArchivo(fileName, cdrZipBytes, "application/zip");
    }

    /**
     * Método genérico para subir un archivo binario a Supabase Storage REST API
     */
    public boolean subirArchivo(String fileName, byte[] content, String contentType) {
        if (supabaseUrl == null || supabaseUrl.isBlank() || supabaseKey == null || supabaseKey.isBlank()) {
            log.debug("[Supabase Storage] Integración no configurada; se omite la subida de {}", fileName);
            return false;
        }
        try {
            String uploadUrl = supabaseUrl.replaceAll("/+$", "") + "/storage/v1/object/" + bucketName + "/" + fileName;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(uploadUrl))
                    .header("Authorization", "Bearer " + supabaseKey)
                    .header("apikey", supabaseKey)
                    .header("Content-Type", contentType)
                    .header("x-upsert", "true")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(content))
                    .timeout(Duration.ofSeconds(15))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("☁️ [Supabase Storage] Archivo subido exitosamente: {}", fileName);
                return true;
            } else {
                log.warn("⚠️ [Supabase Storage] Respuesta no exitosa ({}) al subir {}: {}", 
                        response.statusCode(), fileName, response.body());
                return false;
            }
        } catch (Exception e) {
            log.error("❌ [Supabase Storage] Error al subir {} a la nube: {}", fileName, e.getMessage());
            return false;
        }
    }
}
