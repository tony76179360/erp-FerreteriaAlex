package com.alex.erp_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Base64;

@Converter
@Component
public class AESEncryptor implements AttributeConverter<String, String> {

    private static final String ALGORITHM = "AES";
    
    private static String encryptionKey;

    @Value("${app.security.encryption.key}")
    public void setEncryptionKey(String key) {
        if (key == null || key.isBlank()) {
            throw new IllegalStateException("app.security.encryption.key es obligatoria");
        }
        if (key.getBytes(StandardCharsets.UTF_8).length != 32) {
            throw new IllegalStateException("app.security.encryption.key debe tener exactamente 32 bytes");
        }
        AESEncryptor.encryptionKey = key;
    }

    private static byte[] getKeyBytes() {
        if (encryptionKey == null) {
            throw new IllegalStateException("app.security.encryption.key no fue inicializada");
        }
        return encryptionKey.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public String convertToDatabaseColumn(String attribute) {
        if (attribute == null || attribute.trim().isEmpty()) {
            return attribute;
        }
        try {
            Key key = new SecretKeySpec(getKeyBytes(), ALGORITHM);
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, key);
            return Base64.getEncoder().encodeToString(cipher.doFinal(attribute.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new RuntimeException("Error al encriptar campo de DB", e);
        }
    }

    @Override
    public String convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.trim().isEmpty()) {
            return dbData;
        }
        try {
            Key key = new SecretKeySpec(getKeyBytes(), ALGORITHM);
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, key);
            return new String(cipher.doFinal(Base64.getDecoder().decode(dbData)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            // Retorna el dato sin desencriptar si falla (ej. si ya estaba en texto plano en la BD)
            // Esto permite una migración progresiva.
            return dbData;
        }
    }
}
