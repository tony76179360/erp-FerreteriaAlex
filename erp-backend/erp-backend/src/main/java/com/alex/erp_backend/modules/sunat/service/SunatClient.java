package com.alex.erp_backend.modules.sunat.service;

import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.w3c.dom.Document;
import org.w3c.dom.NodeList;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

@Service
public class SunatClient {

    private static final String WS_BETA = "https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService";
    private static final String WS_PROD = "https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService";

    private final ObjectMapper objectMapper = new ObjectMapper();

    public static class SunatResponse {
        public String status;
        public String message;
        public byte[] cdrZipBytes;
        public String ticket;
    }

    private RestTemplate crearRestTemplate(int connectTimeoutMs, int readTimeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        return new RestTemplate(factory);
    }

    public SunatResponse enviarFactura(String nombreArchivoBase, byte[] xmlFirmado, ConfiguracionEmpresa config) throws Exception {
        // ... (Keep existing enviarFactura and parseSoapResponse)
        // 1. Crear el ZIP en memoria
        ByteArrayOutputStream baosZip = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baosZip)) {
            ZipEntry entry = new ZipEntry(nombreArchivoBase + ".xml");
            zos.putNextEntry(entry);
            zos.write(xmlFirmado);
            zos.closeEntry();
        }
        byte[] zipBytes = baosZip.toByteArray();
        String zipBase64 = Base64.getEncoder().encodeToString(zipBytes);

        // 2. Armar el envoltorio SOAP
        String soapXml = "<soapenv:Envelope xmlns:soapenv=\"http://schemas.xmlsoap.org/soap/envelope/\" xmlns:ser=\"http://service.sunat.gob.pe\" xmlns:wsse=\"http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd\">\n" +
                "   <soapenv:Header>\n" +
                "      <wsse:Security>\n" +
                "         <wsse:UsernameToken>\n" +
                "            <wsse:Username>" + config.getRuc() + config.getUsuarioSol() + "</wsse:Username>\n" +
                "            <wsse:Password>" + config.getClaveSol() + "</wsse:Password>\n" +
                "         </wsse:UsernameToken>\n" +
                "      </wsse:Security>\n" +
                "   </soapenv:Header>\n" +
                "   <soapenv:Body>\n" +
                "      <ser:sendBill>\n" +
                "         <fileName>" + nombreArchivoBase + ".zip</fileName>\n" +
                "         <contentFile>" + zipBase64 + "</contentFile>\n" +
                "      </ser:sendBill>\n" +
                "   </soapenv:Body>\n" +
                "</soapenv:Envelope>";

        String entorno = config.getEntorno() != null ? config.getEntorno() : "BETA";
        String wsUrl = "PRODUCCION".equalsIgnoreCase(entorno) ? WS_PROD : WS_BETA;
        
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.TEXT_XML);
        HttpEntity<String> request = new HttpEntity<>(soapXml, headers);
        RestTemplate restTemplate = crearRestTemplate(5000, 10000);
        
        String responseXml;
        try {
            responseXml = restTemplate.postForObject(wsUrl, request, String.class);
        } catch (org.springframework.web.client.HttpStatusCodeException e) {
            String responseBody = e.getResponseBodyAsString();
            if (responseBody != null && responseBody.contains("<faultstring>")) {
                try {
                    SunatResponse parsed = parseSoapResponse(responseBody);
                    if (parsed.message != null && !parsed.message.isBlank()) {
                        return parsed;
                    }
                } catch (Exception ignored) {}
            }
            SunatResponse res = new SunatResponse();
            res.status = "EXCEPCION";
            res.message = "Error de conexión con SUNAT (HTTP " + e.getStatusCode().value() + "): " + e.getStatusText();
            return res;
        } catch (ResourceAccessException e) {
            SunatResponse res = new SunatResponse();
            res.status = "EXCEPCION";
            res.message = "Tiempo de espera agotado con SUNAT (Timeout de red). Quedará en cola para reintento automático.";
            return res;
        } catch (Exception e) {
            SunatResponse res = new SunatResponse();
            res.status = "EXCEPCION";
            res.message = "Error de conexión con SUNAT: " + e.getMessage();
            return res;
        }

        return parseSoapResponse(responseXml);
    }

    private SunatResponse parseSoapResponse(String soapResponse) throws Exception {
        SunatResponse res = new SunatResponse();
        
        DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
        dbf.setNamespaceAware(true);
        Document doc = dbf.newDocumentBuilder().parse(new java.io.ByteArrayInputStream(soapResponse.getBytes(java.nio.charset.StandardCharsets.UTF_8)));

        NodeList faultNodes = doc.getElementsByTagName("faultcode");
        if (faultNodes.getLength() > 0) {
            res.status = "EXCEPCION";
            String faultMsg = doc.getElementsByTagName("faultstring").item(0).getTextContent();
            res.message = faultMsg;
            return res;
        }

        NodeList appResNodes = doc.getElementsByTagName("applicationResponse");
        if (appResNodes.getLength() > 0) {
            String base64CdrZip = appResNodes.item(0).getTextContent();
            byte[] cdrZipBytes = Base64.getDecoder().decode(base64CdrZip);
            res.cdrZipBytes = cdrZipBytes;
            
            String statusCode = "";
            String description = "";
            try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(cdrZipBytes))) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (!entry.isDirectory() && entry.getName().endsWith(".xml")) {
                        ByteArrayOutputStream xmlBaos = new ByteArrayOutputStream();
                        byte[] buffer = new byte[1024];
                        int len;
                        while ((len = zis.read(buffer)) > 0) {
                            xmlBaos.write(buffer, 0, len);
                        }
                        
                        Document cdrDoc = dbf.newDocumentBuilder().parse(new ByteArrayInputStream(xmlBaos.toByteArray()));
                        NodeList codeNodes = cdrDoc.getElementsByTagName("cbc:ResponseCode");
                        if (codeNodes.getLength() > 0) {
                            statusCode = codeNodes.item(0).getTextContent();
                        }
                        NodeList descNodes = cdrDoc.getElementsByTagName("cbc:Description");
                        if (descNodes.getLength() > 0) {
                            description = descNodes.item(0).getTextContent();
                        }
                        break;
                    }
                }
            }

            if ("0".equals(statusCode)) {
                res.status = "ACEPTADO";
            } else {
                res.status = "RECHAZADO";
            }
            res.message = description;
            return res;
        }

        res.status = "EXCEPCION";
        res.message = "Respuesta desconocida de SUNAT";
        return res;
    }

    private String byteToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    public SunatResponse enviarGuia(String nombreArchivoBase, byte[] xmlFirmado, ConfiguracionEmpresa config) throws Exception {
        SunatResponse res = new SunatResponse();
        
        if (config.getApiClientId() == null || config.getApiClientSecret() == null) {
            res.status = "EXCEPCION";
            res.message = "Faltan credenciales API (Client ID / Secret) para el envío de Guías (Nuevo sistema REST).";
            return res;
        }

        String entorno = config.getEntorno() != null ? config.getEntorno() : "BETA";
        boolean isProd = "PRODUCCION".equalsIgnoreCase(entorno);

        RestTemplate restTemplate = crearRestTemplate(5000, 10000);

        // 1. Obtener Token OAuth2
        String urlToken = "https://api-seguridad.sunat.gob.pe/v1/clientessol/" + config.getApiClientId() + "/oauth2/token/";
        
        HttpHeaders tokenHeaders = new HttpHeaders();
        tokenHeaders.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> tokenBody = new LinkedMultiValueMap<>();
        tokenBody.add("grant_type", "password");
        tokenBody.add("scope", "https://api-cpe.sunat.gob.pe");
        tokenBody.add("client_id", config.getApiClientId());
        tokenBody.add("client_secret", config.getApiClientSecret());
        tokenBody.add("username", config.getRuc() + config.getUsuarioSol());
        tokenBody.add("password", config.getClaveSol());

        HttpEntity<MultiValueMap<String, String>> tokenRequest = new HttpEntity<>(tokenBody, tokenHeaders);
        
        String accessToken;
        try {
            ResponseEntity<String> tokenResponse = restTemplate.exchange(urlToken, HttpMethod.POST, tokenRequest, String.class);
            JsonNode tokenNode = objectMapper.readTree(tokenResponse.getBody());
            accessToken = tokenNode.get("access_token").asText();
        } catch (Exception e) {
            res.status = "EXCEPCION";
            res.message = "Error al obtener Token OAuth2: " + e.getMessage();
            return res;
        }

        // 2. Preparar el archivo ZIP
        ByteArrayOutputStream baosZip = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baosZip)) {
            ZipEntry entry = new ZipEntry(nombreArchivoBase + ".xml");
            zos.putNextEntry(entry);
            zos.write(xmlFirmado);
            zos.closeEntry();
        }
        byte[] zipBytes = baosZip.toByteArray();
        String zipBase64 = Base64.getEncoder().encodeToString(zipBytes);

        // 3. Hash SHA256 del ZIP
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hashBytes = digest.digest(zipBytes);
        String hashHex = byteToHex(hashBytes);

        // 4. Preparar Payload JSON
        ObjectNode payload = objectMapper.createObjectNode();
        ObjectNode archivo = objectMapper.createObjectNode();
        archivo.put("nomArchivo", nombreArchivoBase + ".zip");
        archivo.put("arcGreZip", zipBase64);
        archivo.put("hashZip", hashHex);
        payload.set("archivo", archivo);

        // 5. Enviar a GRE API
        String urlEnvio = "https://api-cpe.sunat.gob.pe/v1/contribuyente/gem/comprobantes/" + nombreArchivoBase;

        HttpHeaders envioHeaders = new HttpHeaders();
        envioHeaders.setContentType(MediaType.APPLICATION_JSON);
        envioHeaders.setBearerAuth(accessToken);

        HttpEntity<String> envioRequest = new HttpEntity<>(objectMapper.writeValueAsString(payload), envioHeaders);

        try {
            ResponseEntity<String> envioResponse = restTemplate.exchange(urlEnvio, HttpMethod.POST, envioRequest, String.class);
            JsonNode envioNode = objectMapper.readTree(envioResponse.getBody());
            
            if (envioNode.has("numTicket")) {
                res.status = "EN_PROCESO"; 
                res.ticket = envioNode.get("numTicket").asText();
                res.message = "Guía enviada correctamente (en cola). Ticket: " + res.ticket;
            } else {
                res.status = "RECHAZADO";
                res.message = "Error desconocido de SUNAT: " + envioResponse.getBody();
            }
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            res.status = "RECHAZADO";
            try {
                JsonNode errorNode = objectMapper.readTree(e.getResponseBodyAsString());
                if (errorNode.has("errors") && errorNode.get("errors").isArray() && errorNode.get("errors").size() > 0) {
                    res.message = errorNode.get("errors").get(0).get("msg").asText();
                } else {
                    res.message = "Error de validación: " + e.getResponseBodyAsString();
                }
            } catch (Exception ex) {
                res.message = "Error de validación (Http " + e.getStatusCode().value() + "): " + e.getMessage();
            }
        } catch (ResourceAccessException e) {
            res.status = "EXCEPCION";
            res.message = "Tiempo de espera agotado al comunicar con API de Guías SUNAT (Timeout de red).";
        } catch (Exception e) {
            res.status = "EXCEPCION";
            res.message = "Error en comunicación con API GRE: " + e.getMessage();
        }

        return res;
    }

    public SunatResponse consultarTicketGuia(String ticket, ConfiguracionEmpresa config) {
        SunatResponse res = new SunatResponse();
        res.ticket = ticket;

        if (config.getApiClientId() == null || config.getApiClientSecret() == null) {
            res.status = "EXCEPCION";
            res.message = "Faltan credenciales API (Client ID / Secret) para consultar el ticket.";
            return res;
        }

        try {
            RestTemplate restTemplate = crearRestTemplate(4000, 8000);

            // 1. Obtener Token OAuth2
            String urlToken = "https://api-seguridad.sunat.gob.pe/v1/clientessol/" + config.getApiClientId() + "/oauth2/token/";
            HttpHeaders tokenHeaders = new HttpHeaders();
            tokenHeaders.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

            MultiValueMap<String, String> tokenBody = new LinkedMultiValueMap<>();
            tokenBody.add("grant_type", "password");
            tokenBody.add("scope", "https://api-cpe.sunat.gob.pe");
            tokenBody.add("client_id", config.getApiClientId());
            tokenBody.add("client_secret", config.getApiClientSecret());
            tokenBody.add("username", config.getRuc() + config.getUsuarioSol());
            tokenBody.add("password", config.getClaveSol());

            HttpEntity<MultiValueMap<String, String>> tokenRequest = new HttpEntity<>(tokenBody, tokenHeaders);
            ResponseEntity<String> tokenResponse = restTemplate.exchange(urlToken, HttpMethod.POST, tokenRequest, String.class);
            JsonNode tokenNode = objectMapper.readTree(tokenResponse.getBody());
            String accessToken = tokenNode.get("access_token").asText();

            // 2. Consultar el estado del ticket
            String urlConsulta = "https://api-cpe.sunat.gob.pe/v1/contribuyente/gem/comprobantes/envios/" + ticket;
            HttpHeaders consultaHeaders = new HttpHeaders();
            consultaHeaders.setBearerAuth(accessToken);

            HttpEntity<String> consultaRequest = new HttpEntity<>(consultaHeaders);
            ResponseEntity<String> consultaResponse = restTemplate.exchange(urlConsulta, HttpMethod.GET, consultaRequest, String.class);
            JsonNode consultaNode = objectMapper.readTree(consultaResponse.getBody());

            String codRespuesta = consultaNode.has("codRespuesta") ? consultaNode.get("codRespuesta").asText() : "";
            
            if ("0".equals(codRespuesta)) {
                res.status = "ACEPTADO";
                if (consultaNode.has("arcCdr")) {
                    res.cdrZipBytes = Base64.getDecoder().decode(consultaNode.get("arcCdr").asText());
                }
                res.message = "Guía aceptada por SUNAT. Ticket procesado.";
            } else if ("99".equals(codRespuesta)) {
                res.status = "RECHAZADO";
                if (consultaNode.has("error") && consultaNode.get("error").has("desError")) {
                    res.message = "Guía rechazada: " + consultaNode.get("error").get("desError").asText();
                } else {
                    res.message = "Guía rechazada por SUNAT (Error 99).";
                }
            } else if ("98".equals(codRespuesta)) {
                res.status = "EN_PROCESO";
                res.message = "El ticket sigue en proceso (en cola).";
            } else {
                res.status = "EXCEPCION";
                res.message = "Respuesta desconocida al consultar ticket. Código: " + codRespuesta;
            }

        } catch (org.springframework.web.client.HttpClientErrorException e) {
            res.status = "EXCEPCION";
            try {
                JsonNode errorNode = objectMapper.readTree(e.getResponseBodyAsString());
                if (errorNode.has("errors") && errorNode.get("errors").isArray() && errorNode.get("errors").size() > 0) {
                    res.message = "Error al consultar ticket: " + errorNode.get("errors").get(0).get("msg").asText();
                } else {
                    res.message = "Error al consultar ticket: " + e.getResponseBodyAsString();
                }
            } catch (Exception ex) {
                 res.message = "Error HTTP " + e.getStatusCode().value() + " al consultar ticket: " + e.getMessage();
            }
        } catch (ResourceAccessException e) {
            res.status = "EXCEPCION";
            res.message = "Tiempo de espera agotado al consultar ticket en SUNAT (Timeout de red).";
        } catch (Exception e) {
            res.status = "EXCEPCION";
            res.message = "Excepción al consultar ticket: " + e.getMessage();
        }

        return res;
    }
}
