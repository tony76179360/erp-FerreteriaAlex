package com.alex.erp_backend.modules.sunat.service;

import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import com.alex.erp_backend.modules.sunat.repository.ConfiguracionEmpresaRepository;
import com.alex.erp_backend.modules.ventas.model.Venta;
import com.alex.erp_backend.modules.ventas.repository.VentaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.io.FileOutputStream;
import java.util.List;

@Service
public class SunatService {

    @Autowired
    private ConfiguracionEmpresaRepository configRepository;

    @Autowired
    private VentaRepository ventaRepository;

    @Autowired
    private com.alex.erp_backend.modules.ventas.repository.GuiaRemisionRepository guiaRemisionRepository;

    @Autowired
    private com.alex.erp_backend.modules.ventas.repository.NotaCreditoRepository notaCreditoRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @Autowired
    private SunatXMLGenerator xmlGenerator;

    @Autowired
    private SunatSigner signer;

    @Autowired
    private SunatClient client;

    @Autowired
    private com.alex.erp_backend.config.EncriptacionService encriptacionService;

    @Autowired
    private SupabaseStorageService supabaseStorageService;

    /** Desencripta los campos sensibles de la configuración antes de usarla */
    private ConfiguracionEmpresa desencriptarConfig(ConfiguracionEmpresa config) {
        config.setClaveSol(encriptacionService.desencriptar(config.getClaveSol()));
        config.setApiClientSecret(encriptacionService.desencriptar(config.getApiClientSecret()));
        config.setCertificadoPassword(encriptacionService.desencriptar(config.getCertificadoPassword()));
        config.setSmtpPassword(encriptacionService.desencriptar(config.getSmtpPassword()));
        return config;
    }

    @Transactional
    public String prepararYFirmarFactura(Long ventaId) {
        Venta venta = ventaRepository.findById(ventaId).orElse(null);

        if (venta == null || venta.getTipoComprobante() == Venta.TipoComprobante.NOTA_VENTA || venta.getTipoComprobante() == Venta.TipoComprobante.TICKET) {
            return null;
        }

        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty() || !Boolean.TRUE.equals(configs.get(0).getHabilitarEnvio())) {
            return null;
        }

        ConfiguracionEmpresa config = desencriptarConfig(configs.get(0));

        try {
            // 1. Check if TMP and update
            if (venta.getNumeroComprobante() != null && venta.getNumeroComprobante().startsWith("TMP-")) {
                String prefix = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "F001-" : "B001-";
                venta.setNumeroComprobante(prefix + String.format("%08d", venta.getId()));
                ventaRepository.save(venta);
            }

            // Si ya está firmado con XML válido en disco, reutilizar
            if (venta.getHashCpe() != null && !venta.getHashCpe().isBlank() && venta.getXmlPath() != null && new File(venta.getXmlPath()).exists()) {
                return venta.getHashCpe();
            }

            // 2. Generate XML
            byte[] xmlBytes = xmlGenerator.generarXML(venta, config);

            // 3. Sign XML
            SunatSigner.SignResult signResult = signer.firmarXML(xmlBytes, config.getCertificadoPath(), config.getCertificadoPassword());
            venta.setHashCpe(signResult.hashCpe);

            String tipoDoc = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03";
            String nombreArchivoBase = config.getRuc() + "-" + tipoDoc + "-" + venta.getNumeroComprobante();

            // Save XML to disk
            File xmlDir = new File("sunat_files/xml");
            if (!xmlDir.exists()) xmlDir.mkdirs();
            String xmlPath = xmlDir.getAbsolutePath() + File.separator + nombreArchivoBase + ".xml";
            try (FileOutputStream fos = new FileOutputStream(xmlPath)) {
                fos.write(signResult.signedXml);
            }
            venta.setXmlPath(xmlPath);

            jdbcTemplate.update("UPDATE ventas SET hash_cpe = ?, xml_path = ?, estado_sunat = COALESCE(estado_sunat, 'PENDIENTE'), updated_at = NOW() WHERE id = ?",
                    signResult.hashCpe, xmlPath, venta.getId());

            return signResult.hashCpe;
        } catch (Exception e) {
            System.err.println("⚠️ [SunatService] Error al generar/firmar XML local para venta " + ventaId + ": " + e.getMessage());
            return null;
        }
    }

    @Async
    public void enviarFacturaAsync(Long ventaId) {
        try {
            procesarFacturacion(ventaId);
        } catch (Exception e) {
            System.err.println("❌ [SunatService] Error en envío asíncrono a SUNAT para venta ID " + ventaId + ": " + e.getMessage());
        }
    }

    @Transactional
    public String procesarFacturacion(Long ventaId) {
        Venta venta = ventaRepository.findById(ventaId).orElse(null);

        if (venta == null || venta.getTipoComprobante() == Venta.TipoComprobante.NOTA_VENTA || venta.getTipoComprobante() == Venta.TipoComprobante.TICKET) {
            System.err.println("SunatService: Venta no encontrada o no es FACTURA/BOLETA. Venta: " + venta);
            return "PENDIENTE";
        }

        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty() || !Boolean.TRUE.equals(configs.get(0).getHabilitarEnvio())) {
            jdbcTemplate.update("UPDATE ventas SET estado_sunat = 'PENDIENTE', mensaje_cdr = ? WHERE id = ?",
                "Envío a SUNAT deshabilitado o no configurado.", venta.getId());
            return "PENDIENTE";
        }

        ConfiguracionEmpresa config = desencriptarConfig(configs.get(0));

        try {
            // Asegurar que el XML esté generado y firmado localmente
            byte[] signedXml = null;
            String hashCpe = venta.getHashCpe();
            String xmlPath = venta.getXmlPath();

            if (xmlPath != null && new File(xmlPath).exists()) {
                try {
                    signedXml = java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(xmlPath));
                } catch (Exception ignored) {}
            }

            if (signedXml == null || hashCpe == null || hashCpe.isBlank()) {
                // 1. Check if TMP and update
                if (venta.getNumeroComprobante() != null && venta.getNumeroComprobante().startsWith("TMP-")) {
                    String prefix = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "F001-" : "B001-";
                    venta.setNumeroComprobante(prefix + String.format("%08d", venta.getId()));
                    ventaRepository.save(venta);
                }

                // 2. Generate XML
                byte[] xmlBytes = xmlGenerator.generarXML(venta, config);

                // 3. Sign XML
                SunatSigner.SignResult signResult = signer.firmarXML(xmlBytes, config.getCertificadoPath(), config.getCertificadoPassword());
                hashCpe = signResult.hashCpe;
                signedXml = signResult.signedXml;
                venta.setHashCpe(hashCpe);

                String tipoDoc = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03";
                String nombreArchivoBase = config.getRuc() + "-" + tipoDoc + "-" + venta.getNumeroComprobante();

                // Save XML to disk
                File xmlDir = new File("sunat_files/xml");
                if (!xmlDir.exists()) xmlDir.mkdirs();
                xmlPath = xmlDir.getAbsolutePath() + File.separator + nombreArchivoBase + ".xml";
                try (FileOutputStream fos = new FileOutputStream(xmlPath)) {
                    fos.write(signedXml);
                }
                venta.setXmlPath(xmlPath);
            }

            String tipoDoc = venta.getTipoComprobante() == Venta.TipoComprobante.FACTURA ? "01" : "03";
            String nombreArchivoBase = config.getRuc() + "-" + tipoDoc + "-" + venta.getNumeroComprobante();

            // 4. Send to SUNAT (con timeouts controlados)
            SunatClient.SunatResponse sunatRes = client.enviarFactura(nombreArchivoBase, signedXml, config);
            
            venta.setEstadoSunat(Venta.EstadoSunat.valueOf(sunatRes.status));
            String msg = sunatRes.message;
            if (msg != null && msg.length() > 990) {
                msg = msg.substring(0, 990) + "...";
            }
            venta.setMensajeCdr(msg);

            // Save CDR to disk if available
            if (sunatRes.cdrZipBytes != null) {
                File cdrDir = new File("sunat_files/cdr");
                if (!cdrDir.exists()) cdrDir.mkdirs();
                String cdrPath = cdrDir.getAbsolutePath() + File.separator + "R-" + nombreArchivoBase + ".zip";
                try (FileOutputStream fos = new FileOutputStream(cdrPath)) {
                    fos.write(sunatRes.cdrZipBytes);
                }
                venta.setCdrPath(cdrPath);
            }
            
            jdbcTemplate.update("UPDATE ventas SET estado_sunat = ?, mensaje_cdr = ?, hash_cpe = ?, xml_path = ?, cdr_path = ?, updated_at = NOW() WHERE id = ?",
                sunatRes.status, msg, hashCpe, venta.getXmlPath(), venta.getCdrPath(), venta.getId());
            
            // Subida asíncrona a Supabase Storage (Portal público CPE)
            try {
                supabaseStorageService.subirXmlAsync(nombreArchivoBase, signedXml);
                if (sunatRes.cdrZipBytes != null) {
                    supabaseStorageService.subirCdrAsync(nombreArchivoBase, sunatRes.cdrZipBytes);
                }
            } catch (Exception ex) {
                System.err.println("⚠️ No se pudo sincronizar con Supabase: " + ex.getMessage());
            }

            return sunatRes.status;

        } catch (Exception e) {
            e.printStackTrace();
            jdbcTemplate.update("UPDATE ventas SET estado_sunat = 'EXCEPCION', mensaje_cdr = ?, updated_at = NOW() WHERE id = ?",
                "Error interno al procesar comprobante: " + e.getMessage(), ventaId);
            return "EXCEPCION";
        }
    }
    @Async
    @Transactional
    public void procesarGuia(Long guiaId) {
        com.alex.erp_backend.modules.ventas.model.GuiaRemision guia = null;
        for (int i = 0; i < 5; i++) {
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {}
            guia = guiaRemisionRepository.findById(guiaId).orElse(null);
            if (guia != null) break;
        }

        if (guia == null) {
            System.err.println("SunatService: Guia no encontrada.");
            return;
        }

        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty() || !configs.get(0).getHabilitarEnvio()) {
            jdbcTemplate.update("UPDATE guias_remision SET estado_sunat = 'PENDIENTE', mensaje_cdr = ? WHERE id = ?",
                "Envío a SUNAT deshabilitado o no configurado.", guia.getId());
            return;
        }

        ConfiguracionEmpresa config = desencriptarConfig(configs.get(0));

        try {
            // 1. Generate XML Guia
            byte[] xmlBytes = xmlGenerator.generarXMLGuia(guia, config);

            // 2. Sign XML
            SunatSigner.SignResult signResult = signer.firmarXML(xmlBytes, config.getCertificadoPath(), config.getCertificadoPassword());
            guia.setHashCpe(signResult.hashCpe);

            String nombreArchivoBase = config.getRuc() + "-09-" + guia.getNumeroDocumento();

            // Save XML to disk
            File xmlDir = new File("sunat_files/xml");
            if (!xmlDir.exists()) xmlDir.mkdirs();
            String xmlPath = xmlDir.getAbsolutePath() + File.separator + nombreArchivoBase + ".xml";
            try (FileOutputStream fos = new FileOutputStream(xmlPath)) {
                fos.write(signResult.signedXml);
            }
            guia.setXmlPath(xmlPath);

            // 3. Send to SUNAT (Guias)
            SunatClient.SunatResponse sunatRes = client.enviarGuia(nombreArchivoBase, signResult.signedXml, config);
            
            guia.setEstadoSunat(com.alex.erp_backend.modules.ventas.model.GuiaRemision.EstadoSunat.valueOf(sunatRes.status));
            String msg = sunatRes.message;
            if (msg != null && msg.length() > 990) msg = msg.substring(0, 990) + "...";
            guia.setMensajeCdr(msg);
            guia.setTicketSunat(sunatRes.ticket);

            if (sunatRes.cdrZipBytes != null) {
                File cdrDir = new File("sunat_files/cdr");
                if (!cdrDir.exists()) cdrDir.mkdirs();
                String cdrPath = cdrDir.getAbsolutePath() + File.separator + "R-" + nombreArchivoBase + ".zip";
                try (FileOutputStream fos = new FileOutputStream(cdrPath)) {
                    fos.write(sunatRes.cdrZipBytes);
                }
                guia.setCdrPath(cdrPath);
            }
            
            jdbcTemplate.update("UPDATE guias_remision SET estado_sunat = ?, mensaje_cdr = ?, hash_cpe = ?, xml_path = ?, cdr_path = ?, ticket_sunat = ? WHERE id = ?",
                sunatRes.status, msg, signResult.hashCpe, guia.getXmlPath(), guia.getCdrPath(), sunatRes.ticket, guia.getId());

        } catch (Exception e) {
            e.printStackTrace();
            jdbcTemplate.update("UPDATE guias_remision SET estado_sunat = 'EXCEPCION', mensaje_cdr = ? WHERE id = ?",
                "Error al enviar Guía a SUNAT: " + e.getMessage(), guiaId);
        }
    }

    public String consultarEstadoGuia(Long guiaId) {
        com.alex.erp_backend.modules.ventas.model.GuiaRemision guia = guiaRemisionRepository.findById(guiaId).orElse(null);
        if (guia == null) return "Guía no encontrada";
        if (guia.getTicketSunat() == null || guia.getTicketSunat().isEmpty()) return "La guía no tiene ticket para consultar";

        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty()) return "Configuración de empresa no encontrada";
        
        ConfiguracionEmpresa config = desencriptarConfig(configs.get(0));
        
        SunatClient.SunatResponse sunatRes = client.consultarTicketGuia(guia.getTicketSunat(), config);
        
        String nuevoEstado = sunatRes.status;
        String nuevoMensaje = sunatRes.message;
        if (nuevoMensaje != null && nuevoMensaje.length() > 990) nuevoMensaje = nuevoMensaje.substring(0, 990) + "...";
        
        try {
            guia.setEstadoSunat(com.alex.erp_backend.modules.ventas.model.GuiaRemision.EstadoSunat.valueOf(nuevoEstado));
        } catch (Exception e) {
            // In case EXCEPCION or something doesn't map, though SunatResponse status matches EstadoSunat mostly
            nuevoEstado = "EXCEPCION";
            guia.setEstadoSunat(com.alex.erp_backend.modules.ventas.model.GuiaRemision.EstadoSunat.EXCEPCION);
        }
        guia.setMensajeCdr(nuevoMensaje);

        if (sunatRes.cdrZipBytes != null) {
            File cdrDir = new File("sunat_files/cdr");
            if (!cdrDir.exists()) cdrDir.mkdirs();
            String nombreArchivoBase = config.getRuc() + "-09-" + guia.getNumeroDocumento();
            String cdrPath = cdrDir.getAbsolutePath() + File.separator + "R-" + nombreArchivoBase + ".zip";
            try (FileOutputStream fos = new FileOutputStream(cdrPath)) {
                fos.write(sunatRes.cdrZipBytes);
            } catch (Exception e) {
                e.printStackTrace();
            }
            guia.setCdrPath(cdrPath);
        }

        jdbcTemplate.update("UPDATE guias_remision SET estado_sunat = ?, mensaje_cdr = ?, cdr_path = ? WHERE id = ?",
                nuevoEstado, nuevoMensaje, guia.getCdrPath(), guia.getId());

        return nuevoEstado;
    }

    @Async
    @Transactional
    public void procesarNotaCredito(Long ncId) {
        com.alex.erp_backend.modules.ventas.model.NotaCredito nc = null;
        for (int i = 0; i < 5; i++) {
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {}
            nc = notaCreditoRepository.findById(ncId).orElse(null);
            if (nc != null) break;
        }

        if (nc == null) {
            System.err.println("SunatService: Nota de Credito no encontrada.");
            return;
        }

        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty() || !configs.get(0).getHabilitarEnvio()) {
            jdbcTemplate.update("UPDATE notas_credito SET estado_sunat = 'PENDIENTE', mensaje_cdr = ? WHERE id = ?",
                "Envío a SUNAT deshabilitado o no configurado.", nc.getId());
            return;
        }

        ConfiguracionEmpresa config = desencriptarConfig(configs.get(0));

        try {
            byte[] xmlBytes = xmlGenerator.generarXMLNotaCredito(nc, config);
            SunatSigner.SignResult signResult = signer.firmarXML(xmlBytes, config.getCertificadoPath(), config.getCertificadoPassword());

            String tipoDoc = "07"; // Nota de Crédito
            String nombreArchivoBase = config.getRuc() + "-" + tipoDoc + "-" + nc.getNumeroDocumento();

            File xmlDir = new File("sunat_files/xml");
            if (!xmlDir.exists()) xmlDir.mkdirs();
            String xmlPath = xmlDir.getAbsolutePath() + File.separator + nombreArchivoBase + ".xml";
            try (FileOutputStream fos = new FileOutputStream(xmlPath)) {
                fos.write(signResult.signedXml);
            }

            SunatClient.SunatResponse sunatRes = client.enviarFactura(nombreArchivoBase, signResult.signedXml, config);

            String cdrPath = null;
            if (sunatRes.cdrZipBytes != null) {
                File cdrDir = new File("sunat_files/cdr");
                if (!cdrDir.exists()) cdrDir.mkdirs();
                cdrPath = cdrDir.getAbsolutePath() + File.separator + "R-" + nombreArchivoBase + ".zip";
                try (FileOutputStream fos = new FileOutputStream(cdrPath)) {
                    fos.write(sunatRes.cdrZipBytes);
                }
            }
            
            String msg = sunatRes.message;
            if (msg != null && msg.length() > 990) {
                msg = msg.substring(0, 990) + "...";
            }

            jdbcTemplate.update("UPDATE notas_credito SET estado_sunat = ?, mensaje_cdr = ?, hash_cpe = ?, xml_path = ?, cdr_path = ? WHERE id = ?",
                sunatRes.status, msg, signResult.hashCpe, xmlPath, cdrPath, nc.getId());

            // Subida asíncrona a Supabase Storage (Portal público CPE)
            try {
                supabaseStorageService.subirXmlAsync(nombreArchivoBase, signResult.signedXml);
                if (sunatRes.cdrZipBytes != null) {
                    supabaseStorageService.subirCdrAsync(nombreArchivoBase, sunatRes.cdrZipBytes);
                }
            } catch (Exception ex) {
                System.err.println("⚠️ No se pudo sincronizar Nota de Crédito con Supabase: " + ex.getMessage());
            }

        } catch (Exception e) {
            e.printStackTrace();
            jdbcTemplate.update("UPDATE notas_credito SET estado_sunat = 'EXCEPCION', mensaje_cdr = ? WHERE id = ?",
                "Error al enviar Nota de Credito a SUNAT: " + e.getMessage(), nc.getId());
        }
    }
}
