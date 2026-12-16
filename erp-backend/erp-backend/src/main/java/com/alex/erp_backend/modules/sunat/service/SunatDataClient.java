package com.alex.erp_backend.modules.sunat.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class SunatDataClient {

    @Value("${sunat.api.token:}")
    private String apiToken;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    private final RestTemplate restTemplate;

    public SunatDataClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(5000);
        this.restTemplate = new RestTemplate(factory);
    }

    /**
     * Consulta de DNI usando el servicio oficial de Decolecta (RENIEC).
     */
    public Map<String, Object> consultarDni(String dni) {
        if (apiToken == null || apiToken.isBlank()) {
            return servicioExternoNoConfigurado();
        }
        try {
            String url = "https://api.decolecta.com/v1/reniec/dni?numero=" + dni;
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + apiToken);
            headers.set("Accept", "application/json");
            HttpEntity<String> entity = new HttpEntity<>(headers);
            
            ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, entity, Map.class);
            Map body = response.getBody();
            if (body != null) {
                Map<String, Object> result = new HashMap<>();
                result.put("dni", body.get("document_number") != null ? body.get("document_number") : dni);
                result.put("numeroDocumento", result.get("dni"));
                result.put("nombres", body.get("first_name"));
                result.put("apellidoPaterno", body.get("first_last_name"));
                result.put("apellidoMaterno", body.get("second_last_name"));
                result.put("nombreCompleto", body.get("full_name"));
                return result;
            }
            throw new RuntimeException("Respuesta vacía del servicio RENIEC");
        } catch (Exception e) {
            System.err.println("Aviso consultando DNI: " + e.getMessage());
            Map<String, Object> error = new HashMap<>();
            error.put("error", true);
            error.put("message", "El servicio de RENIEC no está disponible temporalmente. Por favor ingrese los nombres manualmente.");
            return error;
        }
    }

    /**
     * Consulta de RUC con arquitectura híbrida inteligente:
     * 1. Consulta primero en el padrón local de PostgreSQL (0.0001s, 100% offline, 0 caídas).
     * 2. Si no existe localmente (RUC muy nuevo), acude como respaldo a Decolecta API.
     */
    public Map<String, Object> consultarRuc(String ruc) {
        // 1. Búsqueda en el Padrón Local de SUNAT
        if (jdbcTemplate != null) {
            try {
                String sql = "SELECT ruc, razon_social, estado, condicion, ubigeo, direccion FROM sunat_padron WHERE ruc = ? LIMIT 1";
                List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, ruc);
                if (!rows.isEmpty()) {
                    Map<String, Object> row = rows.get(0);
                    Map<String, Object> result = new HashMap<>();
                    result.put("ruc", row.get("ruc"));
                    result.put("numeroDocumento", row.get("ruc"));
                    result.put("razonSocial", row.get("razon_social"));
                    result.put("nombre", row.get("razon_social"));
                    result.put("estado", row.get("estado"));
                    result.put("condicion", row.get("condicion"));
                    result.put("ubigeo", row.get("ubigeo"));
                    result.put("direccion", row.get("direccion") != null ? row.get("direccion") : "");
                    result.put("origen", "LOCAL_PADRON_SUNAT");
                    return result;
                }
            } catch (Exception e) {
                System.err.println("Aviso buscando en padrón local: " + e.getMessage());
            }
        }

        // 2. Fallback a Decolecta API si no está en el padrón local
        if (apiToken == null || apiToken.isBlank()) {
            return servicioExternoNoConfigurado();
        }
        try {
            String url = "https://api.decolecta.com/v1/sunat/ruc?numero=" + ruc;
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + apiToken);
            headers.set("Accept", "application/json");
            HttpEntity<String> entity = new HttpEntity<>(headers);
            
            ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, entity, Map.class);
            Map body = response.getBody();
            if (body != null) {
                Map<String, Object> result = new HashMap<>();
                result.put("ruc", body.get("numero_documento") != null ? body.get("numero_documento") : body.get("ruc"));
                result.put("numeroDocumento", result.get("ruc"));
                result.put("razonSocial", body.get("razon_social") != null ? body.get("razon_social") : body.get("nombre"));
                result.put("nombre", result.get("razonSocial"));
                result.put("estado", body.get("estado"));
                result.put("condicion", body.get("condicion"));
                result.put("direccion", body.get("direccion") != null ? body.get("direccion") : "");
                result.put("ubigeo", body.get("ubigeo"));
                result.put("origen", "DECOLECTA_API");
                return result;
            }
            throw new RuntimeException("Respuesta vacía del servicio SUNAT");
        } catch (Exception e) {
            System.err.println("Aviso consultando RUC en Decolecta: " + e.getMessage());
            Map<String, Object> error = new HashMap<>();
            error.put("error", true);
            error.put("message", "El RUC no fue encontrado en el padrón local y el servicio externo de SUNAT no responde. Por favor ingrese los datos manualmente.");
            return error;
        }
    }

    private Map<String, Object> servicioExternoNoConfigurado() {
        Map<String, Object> error = new HashMap<>();
        error.put("error", true);
        error.put("message", "La consulta externa de DNI/RUC está deshabilitada. Ingrese los datos manualmente.");
        return error;
    }
}
