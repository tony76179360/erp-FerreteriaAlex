package com.alex.erp_backend.modules.comunicaciones.service;

import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import com.alex.erp_backend.modules.sunat.repository.ConfiguracionEmpresaRepository;
import com.alex.erp_backend.modules.ventas.repository.GuiaRemisionRepository;
import com.alex.erp_backend.modules.ventas.repository.NotaCreditoRepository;
import com.alex.erp_backend.modules.ventas.repository.VentaRepository;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.util.Properties;
import java.util.List;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final ConfiguracionEmpresaRepository configuracionEmpresaRepository;
    private final com.alex.erp_backend.config.EncriptacionService encriptacionService;
    private final VentaRepository ventaRepository;
    private final GuiaRemisionRepository guiaRemisionRepository;
    private final NotaCreditoRepository notaCreditoRepository;

    public void enviarCorreoComprobante(String destinatario, String asunto, String mensaje, MultipartFile pdf, MultipartFile xml) throws Exception {
        enviarCorreoComprobante(destinatario, asunto, mensaje, pdf, xml, null, null);
    }

    public void enviarCorreoComprobante(String destinatario, String asunto, String mensaje, 
                                        MultipartFile pdf, MultipartFile xml, 
                                        Long documentoId, String tipoComprobante) throws Exception {
        List<ConfiguracionEmpresa> configs = configuracionEmpresaRepository.findAll();
        if (configs.isEmpty()) {
            throw new RuntimeException("La configuración de la empresa no existe.");
        }
        ConfiguracionEmpresa config = configs.get(0);

        if (config.getSmtpHost() == null || config.getSmtpUsername() == null || config.getSmtpPassword() == null) {
            throw new RuntimeException("La configuración SMTP está incompleta. Configure el servidor de correo en Ajustes.");
        }

        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        mailSender.setHost(config.getSmtpHost());
        if (config.getSmtpPort() != null) {
            mailSender.setPort(config.getSmtpPort());
        } else {
            mailSender.setPort(587); // Default
        }
        mailSender.setUsername(config.getSmtpUsername());
        mailSender.setPassword(encriptacionService.desencriptar(config.getSmtpPassword()));

        Properties props = mailSender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", "true");
        props.put("mail.smtp.starttls.required", "true");
        props.put("mail.smtp.ssl.protocols", "TLSv1.2");
        props.put("mail.debug", "true");

        MimeMessage mimeMessage = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");

        helper.setFrom(config.getSmtpUsername(), config.getRazonSocial());
        if (destinatario != null && !destinatario.trim().isEmpty()) {
            String[] destinatarios = java.util.Arrays.stream(destinatario.split("[,;]+"))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toArray(String[]::new);
            if (destinatarios.length > 0) {
                helper.setTo(destinatarios);
            }
        }
        helper.setSubject(asunto);
        helper.setText(mensaje, false); // isHtml = false

        if (pdf != null && !pdf.isEmpty()) {
            String nombrePdf = (pdf.getOriginalFilename() != null && !pdf.getOriginalFilename().trim().isEmpty())
                    ? pdf.getOriginalFilename() : "Comprobante.pdf";
            helper.addAttachment(nombrePdf, new ByteArrayResource(pdf.getBytes()));
        }

        boolean xmlAdjunto = false;
        if (xml != null && !xml.isEmpty()) {
            String nombreXml = (xml.getOriginalFilename() != null && !xml.getOriginalFilename().trim().isEmpty())
                    ? xml.getOriginalFilename() : "Comprobante.xml";
            helper.addAttachment(nombreXml, new ByteArrayResource(xml.getBytes()));
            xmlAdjunto = true;
        }

        // Si no se adjuntó XML directamente como archivo multipart, intentar resolverlo desde disco mediante documentoId y tipoComprobante
        if (!xmlAdjunto && documentoId != null) {
            String xmlPath = null;
            if (tipoComprobante != null && (tipoComprobante.equalsIgnoreCase("GUIA") || tipoComprobante.equalsIgnoreCase("GUIA_REMISION"))) {
                xmlPath = guiaRemisionRepository.findById(documentoId).map(g -> g.getXmlPath()).orElse(null);
            } else if (tipoComprobante != null && (tipoComprobante.equalsIgnoreCase("NOTA_CREDITO") || tipoComprobante.equalsIgnoreCase("NC"))) {
                xmlPath = notaCreditoRepository.findById(documentoId).map(nc -> nc.getXmlPath()).orElse(null);
            } else if (tipoComprobante == null || !tipoComprobante.equalsIgnoreCase("NOTA_VENTA")) {
                xmlPath = ventaRepository.findById(documentoId).map(v -> v.getXmlPath()).orElse(null);
            }

            if (xmlPath != null) {
                File xmlFile = new File(xmlPath);
                if (xmlFile.exists() && xmlFile.isFile()) {
                    helper.addAttachment(xmlFile.getName(), new FileSystemResource(xmlFile));
                }
            }
        }

        mailSender.send(mimeMessage);
    }
}
