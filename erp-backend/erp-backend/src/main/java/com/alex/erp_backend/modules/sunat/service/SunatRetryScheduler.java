package com.alex.erp_backend.modules.sunat.service;

import com.alex.erp_backend.modules.sunat.model.ConfiguracionEmpresa;
import com.alex.erp_backend.modules.sunat.repository.ConfiguracionEmpresaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Programador automático para reintentar comprobantes electrónicos que hayan
 * quedado en estado EXCEPCION o PENDIENTE (Facturas, Boletas, Notas de Crédito y Guías).
 *
 * Respeta el intervalo mínimo de 15 minutos que exige SUNAT cuando un documento
 * se encuentra en proceso interno ("Existe un Documento igual en Proceso. Vuelva intentarlo en 15 minutos").
 */
@Component
public class SunatRetryScheduler {

    private static final Logger log = LoggerFactory.getLogger(SunatRetryScheduler.class);

    @Autowired
    private ConfiguracionEmpresaRepository configRepository;

    @Autowired
    private SunatService sunatService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    /**
     * Se ejecuta automáticamente cada 10 minutos (en horario de Lima).
     */
    @Scheduled(cron = "0 */10 * * * *", zone = "America/Lima")
    public void autoReintentarComprobantesSunat() {
        try {
            List<ConfiguracionEmpresa> configs = configRepository.findAll();
            if (configs.isEmpty() || !Boolean.TRUE.equals(configs.get(0).getHabilitarEnvio())) {
                return;
            }

            log.info("⏰ [SUNAT Scheduler] Iniciando revisión de comprobantes pendientes o en excepción...");
            int ventasReintentadas = reintentarVentas(false);
            int ncReintentadas = reintentarNotasCredito(false);
            int guiasReintentadas = reintentarGuias();

            if (ventasReintentadas > 0 || ncReintentadas > 0 || guiasReintentadas > 0) {
                log.info("✅ [SUNAT Scheduler] Finalizado. Ventas: {}, NC: {}, Guías: {}",
                        ventasReintentadas, ncReintentadas, guiasReintentadas);
            }
        } catch (Exception e) {
            log.error("❌ [SUNAT Scheduler] Error en tarea programada: {}", e.getMessage(), e);
        }
    }

    /**
     * Método público para ejecutar reintentos bajo demanda (manualmente desde la UI o API).
     */
    public Map<String, Object> ejecutarReintentosManuales() {
        Map<String, Object> result = new HashMap<>();
        List<ConfiguracionEmpresa> configs = configRepository.findAll();
        if (configs.isEmpty() || !Boolean.TRUE.equals(configs.get(0).getHabilitarEnvio())) {
            result.put("mensaje", "El envío a SUNAT está deshabilitado en la configuración.");
            result.put("procesados", 0);
            return result;
        }

        int ventas = reintentarVentas(true);
        int nc = reintentarNotasCredito(true);
        int guias = reintentarGuias();

        result.put("mensaje", "Reintento completado.");
        result.put("ventasReintentadas", ventas);
        result.put("notasCreditoReintentadas", nc);
        result.put("guiasReintentadas", guias);
        result.put("totalProcesados", ventas + nc + guias);
        return result;
    }

    private int reintentarVentas(boolean ignorarVentana15Min) {
        String ventanaCondicion = ignorarVentana15Min
                ? ""
                : "AND COALESCE(updated_at, created_at) <= (NOW() - INTERVAL '15 minute')";

        String sql = """
            SELECT id, numero_documento, tipo_comprobante, estado_sunat 
            FROM ventas 
            WHERE tipo_comprobante IN ('FACTURA', 'BOLETA')
              AND estado = 'EMITIDO'
              AND estado_sunat IN ('EXCEPCION', 'PENDIENTE')
              AND fecha_emision >= (NOW() - INTERVAL '3 day')
        """ + ventanaCondicion + """
            ORDER BY id ASC
            LIMIT 10
        """;

        List<Map<String, Object>> pendientes = jdbcTemplate.queryForList(sql);
        int procesadas = 0;

        for (Map<String, Object> row : pendientes) {
            Long id = ((Number) row.get("id")).longValue();
            String doc = (String) row.get("numero_documento");
            try {
                log.info("🔄 Reintentando comprobante SUNAT Venta ID {} ({})", id, doc);
                String estado = sunatService.procesarFacturacion(id);
                log.info("Resultado reintento venta {}: {}", doc, estado);
                procesadas++;
            } catch (Exception ex) {
                log.error("Error al reintentar venta ID {}: {}", id, ex.getMessage());
            }
        }
        return procesadas;
    }

    private int reintentarNotasCredito(boolean ignorarVentana15Min) {
        String ventanaCondicion = ignorarVentana15Min
                ? ""
                : "AND created_at <= (NOW() - INTERVAL '15 minute')";

        String sql = """
            SELECT id, numero_documento 
            FROM notas_credito 
            WHERE estado_sunat IN ('EXCEPCION', 'PENDIENTE')
              AND fecha_emision >= (NOW() - INTERVAL '3 day')
        """ + ventanaCondicion + """
            ORDER BY id ASC
            LIMIT 5
        """;

        List<Map<String, Object>> pendientes = jdbcTemplate.queryForList(sql);
        int procesadas = 0;

        for (Map<String, Object> row : pendientes) {
            Long id = ((Number) row.get("id")).longValue();
            String doc = (String) row.get("numero_documento");
            try {
                log.info("🔄 Reintentando Nota de Crédito ID {} ({})", id, doc);
                sunatService.procesarNotaCredito(id);
                procesadas++;
            } catch (Exception ex) {
                log.error("Error al reintentar nota de crédito ID {}: {}", id, ex.getMessage());
            }
        }
        return procesadas;
    }

    private int reintentarGuias() {
        int procesadas = 0;

        // 1. Guías con ticket pendiente de consulta (asíncronas)
        String sqlTickets = """
            SELECT id, numero_documento, ticket_sunat 
            FROM guias_remision 
            WHERE estado_sunat IN ('EN_PROCESO', 'PENDIENTE')
              AND ticket_sunat IS NOT NULL AND ticket_sunat <> ''
              AND fecha_emision >= (NOW() - INTERVAL '3 day')
            ORDER BY id ASC
            LIMIT 5
        """;
        List<Map<String, Object>> guiasTickets = jdbcTemplate.queryForList(sqlTickets);
        for (Map<String, Object> row : guiasTickets) {
            Long id = ((Number) row.get("id")).longValue();
            try {
                log.info("🔄 Consultando ticket Guía ID: {}", id);
                sunatService.consultarEstadoGuia(id);
                procesadas++;
            } catch (Exception ex) {
                log.error("Error consultando ticket guía ID {}: {}", id, ex.getMessage());
            }
        }

        // 2. Guías en excepción/pendiente que aún no tienen ticket
        String sqlGuias = """
            SELECT id, numero_documento 
            FROM guias_remision 
            WHERE estado_sunat IN ('EXCEPCION', 'PENDIENTE')
              AND (ticket_sunat IS NULL OR ticket_sunat = '')
              AND fecha_emision >= (NOW() - INTERVAL '3 day')
              AND fecha_emision <= (NOW() - INTERVAL '15 minute')
            ORDER BY id ASC
            LIMIT 5
        """;
        List<Map<String, Object>> guiasSinTicket = jdbcTemplate.queryForList(sqlGuias);
        for (Map<String, Object> row : guiasSinTicket) {
            Long id = ((Number) row.get("id")).longValue();
            try {
                log.info("🔄 Reintentando envío de Guía ID: {}", id);
                sunatService.procesarGuia(id);
                procesadas++;
            } catch (Exception ex) {
                log.error("Error al reintentar guía ID {}: {}", id, ex.getMessage());
            }
        }

        return procesadas;
    }
}
