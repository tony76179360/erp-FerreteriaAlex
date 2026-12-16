package com.alex.erp_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Servicio de encriptación simétrica AES-256-GCM para proteger
 * datos sensibles en la base de datos (claves SOL, contraseñas SMTP, etc.).
 */
@Component
public class EncriptacionService {

    private static final String ALGORITMO = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH = 128;
    private static final String PREFIJO_ENCRIPTADO = "ENC:";

    private final SecretKeySpec claveSecreta;

    public EncriptacionService(
            @Value("${app.encryption.key}") String clave) {
        // La clave debe ser exactamente de 32 bytes para AES-256
        if (clave == null || clave.isBlank()) {
            throw new IllegalStateException("app.encryption.key es obligatoria");
        }
        byte[] claveBytes = clave.getBytes(StandardCharsets.UTF_8);
        if (claveBytes.length != 32) {
            throw new IllegalStateException("app.encryption.key debe tener exactamente 32 bytes");
        }
        this.claveSecreta = new SecretKeySpec(claveBytes, "AES");
    }

    /**
     * Encripta un texto plano. Retorna el texto encriptado con prefijo "ENC:".
     * Si el valor ya está encriptado o es nulo/vacío, lo retorna sin cambios.
     */
    public String encriptar(String textoPlano) {
        if (textoPlano == null || textoPlano.trim().isEmpty()) {
            return textoPlano;
        }
        if (textoPlano.startsWith(PREFIJO_ENCRIPTADO)) {
            return textoPlano; // Ya está encriptado
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            new SecureRandom().nextBytes(iv);

            Cipher cipher = Cipher.getInstance(ALGORITMO);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
            cipher.init(Cipher.ENCRYPT_MODE, claveSecreta, spec);

            byte[] encriptado = cipher.doFinal(textoPlano.getBytes(StandardCharsets.UTF_8));

            // Combinar IV + datos encriptados
            byte[] combinado = new byte[iv.length + encriptado.length];
            System.arraycopy(iv, 0, combinado, 0, iv.length);
            System.arraycopy(encriptado, 0, combinado, iv.length, encriptado.length);

            return PREFIJO_ENCRIPTADO + Base64.getEncoder().encodeToString(combinado);
        } catch (Exception e) {
            throw new RuntimeException("Error al encriptar: " + e.getMessage(), e);
        }
    }

    /**
     * Desencripta un texto previamente encriptado con el prefijo "ENC:".
     * Si el valor no tiene el prefijo (texto plano), lo retorna tal cual.
     */
    public String desencriptar(String textoEncriptado) {
        if (textoEncriptado == null || textoEncriptado.trim().isEmpty()) {
            return textoEncriptado;
        }
        if (!textoEncriptado.startsWith(PREFIJO_ENCRIPTADO)) {
            return textoEncriptado; // Es texto plano, retornar sin cambios
        }
        try {
            byte[] combinado = Base64.getDecoder().decode(
                    textoEncriptado.substring(PREFIJO_ENCRIPTADO.length()));

            byte[] iv = new byte[GCM_IV_LENGTH];
            System.arraycopy(combinado, 0, iv, 0, iv.length);

            byte[] encriptado = new byte[combinado.length - iv.length];
            System.arraycopy(combinado, iv.length, encriptado, 0, encriptado.length);

            Cipher cipher = Cipher.getInstance(ALGORITMO);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
            cipher.init(Cipher.DECRYPT_MODE, claveSecreta, spec);

            return new String(cipher.doFinal(encriptado), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new RuntimeException("Error al desencriptar: " + e.getMessage(), e);
        }
    }
}
