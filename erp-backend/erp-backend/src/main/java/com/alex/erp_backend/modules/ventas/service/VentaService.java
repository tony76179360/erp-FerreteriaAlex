package com.alex.erp_backend.modules.ventas.service;

import com.alex.erp_backend.modules.ventas.dto.VentaDTO;
import com.alex.erp_backend.modules.ventas.dto.ConsolidarNotasRequest;
import com.alex.erp_backend.modules.ventas.dto.ClienteConNotasDTO;
import java.util.Collections;
import java.util.LinkedHashMap;
import com.alex.erp_backend.modules.ventas.dto.VentaDetalleDTO;
import com.alex.erp_backend.modules.ventas.dto.VentaPagoDTO;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.alex.erp_backend.modules.sunat.service.SunatService;
import com.alex.erp_backend.modules.caja.service.CajaService;
import com.alex.erp_backend.modules.caja.dto.MovimientoRequest;
import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import com.alex.erp_backend.modules.ventas.dto.VentaExternaRequest;
import com.alex.erp_backend.modules.clientes.service.ClienteService;
import com.alex.erp_backend.modules.clientes.dto.ClienteDTO;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
@RequiredArgsConstructor
public class VentaService {

    private final JdbcTemplate jdbcTemplate;
    private final SunatService sunatService;
    private final CajaService cajaService;
    private final ClienteService clienteService;

    @Transactional(readOnly = true)
    public List<VentaDTO> findAll() {
        String sql = "SELECT v.id, v.cliente_id, v.tipo_comprobante, v.numero_documento, " +
                     "v.fecha_emision, v.fecha_vencimiento, v.fecha_pago, v.subtotal, v.descuento, v.igv, v.total, v.monto_retencion, v.estado, v.medio_pago, v.estado_pago, " +
                     "v.estado_sunat, v.hash_cpe, v.xml_path, v.cdr_path, v.mensaje_cdr, " +
                     "v.observaciones, v.numero_guia, v.orden_compra, v.estado_facturacion, v.factura_consolidada_id, v.es_consolidada, " +
                     "COALESCE(sn.razon_social, CONCAT(sn.nombres, ' ', sn.apellidos)) AS cliente_nombre, " +
                     "sn.numero_documento AS cliente_documento, sn.razon_social AS cliente_razon_social, sn.nombres AS cliente_nombres, sn.direccion AS cliente_direccion, " +
                     "sn.telefono AS cliente_telefono, sn.correo AS cliente_correo, " +
                     "nc.numero_documento AS nc_numero " +
                     "FROM ventas v LEFT JOIN socios_negocio sn ON v.cliente_id = sn.id " +
                     "LEFT JOIN notas_credito nc ON nc.venta_id = v.id " +
                     "ORDER BY v.id DESC";
        
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql);
        List<VentaDTO> result = new ArrayList<>();
        
        for (Map<String, Object> row : rows) {
            try {
                result.add(mapRowToVentaDTO(row));
            } catch (Exception e) {
                System.err.println("⚠️ Error mapeando venta row: " + e.getMessage());
            }
        }
        return result;
    }

    private VentaDTO mapRowToVentaDTO(Map<String, Object> row) {
        return VentaDTO.builder()
                .id(((Number) row.get("id")).longValue())
                .clienteId(row.get("cliente_id") != null ? ((Number) row.get("cliente_id")).longValue() : null)
                .clienteNombre(row.get("cliente_id") != null ? (row.get("cliente_razon_social") != null ? row.get("cliente_razon_social").toString() : row.get("cliente_nombres").toString()) : null)
                .clienteDocumento(row.get("cliente_documento") != null ? row.get("cliente_documento").toString() : null)
                .clienteTipoDocumento(row.get("cliente_tipo_documento") != null ? row.get("cliente_tipo_documento").toString() : null)
                .clienteDireccion(row.get("cliente_direccion") != null ? row.get("cliente_direccion").toString() : null)
                .clienteTelefono(row.get("cliente_telefono") != null ? row.get("cliente_telefono").toString() : null)
                .clienteCorreo(row.get("cliente_correo") != null ? row.get("cliente_correo").toString() : null)
                .tipoComprobante(row.get("tipo_comprobante") != null ? row.get("tipo_comprobante").toString() : null)
                .numeroComprobante(row.get("numero_documento") != null ? row.get("numero_documento").toString() : null)
                .fecha(row.get("fecha_emision") != null ? ((Timestamp) row.get("fecha_emision")).toLocalDateTime() : null)
                .fechaVencimiento(row.get("fecha_vencimiento") != null ? ((Timestamp) row.get("fecha_vencimiento")).toLocalDateTime() : null)
                .fechaPago(row.get("fecha_pago") != null ? ((Timestamp) row.get("fecha_pago")).toLocalDateTime() : null)
                .observaciones(row.get("observaciones") != null ? row.get("observaciones").toString() : null)
                .numeroGuia(row.get("numero_guia") != null ? row.get("numero_guia").toString() : null)
                .ordenCompra(row.get("orden_compra") != null ? row.get("orden_compra").toString() : null)
                .subtotal(row.get("subtotal") != null ? (BigDecimal) row.get("subtotal") : BigDecimal.ZERO)
                .descuentoTotal(row.get("descuento") != null ? (BigDecimal) row.get("descuento") : BigDecimal.ZERO)
                .igv(row.get("igv") != null ? (BigDecimal) row.get("igv") : BigDecimal.ZERO)
                .total(row.get("total") != null ? (BigDecimal) row.get("total") : BigDecimal.ZERO)
                .montoRetencion(row.get("monto_retencion") != null ? (BigDecimal) row.get("monto_retencion") : BigDecimal.ZERO)
                .estado(row.get("estado") != null ? row.get("estado").toString() : null)
                .estadoPago(row.get("estado_pago") != null ? row.get("estado_pago").toString() : null)
                .medioPago(row.get("medio_pago") != null ? row.get("medio_pago").toString() : null)
                .estadoSunat(row.get("estado_sunat") != null ? row.get("estado_sunat").toString() : null)
                .hashCpe(row.get("hash_cpe") != null ? row.get("hash_cpe").toString() : null)
                .xmlPath(row.get("xml_path") != null ? row.get("xml_path").toString() : null)
                .cdrPath(row.get("cdr_path") != null ? row.get("cdr_path").toString() : null)
                .mensajeCdr(row.get("mensaje_cdr") != null ? row.get("mensaje_cdr").toString() : null)
                .notaCreditoNumero(row.get("nc_numero") != null ? row.get("nc_numero").toString() : null)
                .estadoFacturacion(row.get("estado_facturacion") != null ? row.get("estado_facturacion").toString() : null)
                .facturaConsolidadaId(row.get("factura_consolidada_id") != null ? ((Number) row.get("factura_consolidada_id")).longValue() : null)
                .esConsolidada(row.get("es_consolidada") != null ? (Boolean) row.get("es_consolidada") : false)
                .build();
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<VentaDTO> findPaged(
            int page, int size, String search, String fechaDesde, String fechaHasta,
            String tipoComprobante, String medioPago, String condicionPago) {

        StringBuilder sql = new StringBuilder(
                "SELECT v.id, v.cliente_id, v.tipo_comprobante, v.numero_documento, " +
                "v.fecha_emision, v.fecha_vencimiento, v.fecha_pago, v.subtotal, v.descuento, v.igv, v.total, v.monto_retencion, v.estado, v.medio_pago, v.estado_pago, " +
                "v.estado_sunat, v.hash_cpe, v.xml_path, v.cdr_path, v.mensaje_cdr, " +
                "v.observaciones, v.numero_guia, v.orden_compra, v.estado_facturacion, v.factura_consolidada_id, v.es_consolidada, " +
                "COALESCE(sn.razon_social, CONCAT(sn.nombres, ' ', sn.apellidos)) AS cliente_nombre, " +
                "sn.numero_documento AS cliente_documento, CAST(sn.tipo_documento AS TEXT) AS cliente_tipo_documento, sn.razon_social AS cliente_razon_social, sn.nombres AS cliente_nombres, sn.direccion AS cliente_direccion, " +
                "sn.telefono AS cliente_telefono, sn.correo AS cliente_correo, " +
                "nc.numero_documento AS nc_numero " +
                "FROM ventas v LEFT JOIN socios_negocio sn ON v.cliente_id = sn.id " +
                "LEFT JOIN notas_credito nc ON nc.venta_id = v.id " +
                "WHERE 1=1 "
        );
        StringBuilder countSql = new StringBuilder("SELECT COUNT(*) FROM ventas v LEFT JOIN socios_negocio sn ON v.cliente_id = sn.id LEFT JOIN notas_credito nc ON nc.venta_id = v.id WHERE 1=1 ");
        
        List<Object> params = new ArrayList<>();
        
        if (search != null && !search.trim().isEmpty()) {
            String searchPattern = "%" + search.trim().toLowerCase() + "%";
            String searchCond = " AND (LOWER(v.numero_documento) LIKE ? OR LOWER(COALESCE(sn.razon_social, sn.nombres)) LIKE ? OR sn.numero_documento LIKE ?) ";
            sql.append(searchCond);
            countSql.append(searchCond);
            params.add(searchPattern);
            params.add(searchPattern);
            params.add(searchPattern);
        }
        
        if (fechaDesde != null && !fechaDesde.isEmpty()) {
            String cond = " AND DATE(v.fecha_emision) >= ? ";
            sql.append(cond);
            countSql.append(cond);
            params.add(java.sql.Date.valueOf(fechaDesde));
        }
        if (fechaHasta != null && !fechaHasta.isEmpty()) {
            String cond = " AND DATE(v.fecha_emision) <= ? ";
            sql.append(cond);
            countSql.append(cond);
            params.add(java.sql.Date.valueOf(fechaHasta));
        }
        if (tipoComprobante != null && !tipoComprobante.isEmpty()) {
            String cond = " AND CAST(v.tipo_comprobante AS TEXT) = ? ";
            sql.append(cond);
            countSql.append(cond);
            params.add(tipoComprobante);
        }
        if (medioPago != null && !medioPago.isEmpty()) {
            String cond = " AND CAST(v.medio_pago AS TEXT) = ? ";
            sql.append(cond);
            countSql.append(cond);
            params.add(medioPago);
        }
        if (condicionPago != null && !condicionPago.isEmpty()) {
            String cond;
            if ("CREDITO".equals(condicionPago)) {
                cond = " AND CAST(v.estado_pago AS TEXT) IN ('PENDIENTE', 'PARCIAL') ";
            } else {
                cond = " AND (CAST(v.estado_pago AS TEXT) NOT IN ('PENDIENTE', 'PARCIAL') OR v.estado_pago IS NULL) ";
            }
            sql.append(cond);
            countSql.append(cond);
        }

        Long totalElements = jdbcTemplate.queryForObject(countSql.toString(), Long.class, params.toArray());
        
        sql.append(" ORDER BY v.id DESC LIMIT ? OFFSET ? ");
        params.add(size);
        params.add(page * size);

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql.toString(), params.toArray());
        List<VentaDTO> content = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            try {
                content.add(mapRowToVentaDTO(row));
            } catch (Exception e) {
                System.err.println("⚠️ Error mapeando venta row (paged): " + e.getMessage());
            }
        }

        return new org.springframework.data.domain.PageImpl<>(content, 
                   org.springframework.data.domain.PageRequest.of(page, size), 
                   totalElements != null ? totalElements : 0);
    }

    @Transactional(readOnly = true)
    public VentaDTO findById(Long id) {
        List<VentaDTO> all = findAll();
        VentaDTO venta = all.stream().filter(v -> v.getId().equals(id)).findFirst().orElse(null);
        if (venta != null) {
            if (Boolean.TRUE.equals(venta.getEsConsolidada())) {
                List<Map<String, Object>> notasRows = jdbcTemplate.queryForList(
                        "SELECT nv.id, nv.numero_documento FROM ventas nv " +
                        "WHERE nv.factura_consolidada_id = ? OR nv.id IN " +
                        "(SELECT nota_venta_id FROM ventas_canje_detalle WHERE factura_id = ?) " +
                        "ORDER BY nv.fecha_emision, nv.id",
                        id, id);
                venta.setNotasVentaConsolidadas(notasRows.stream()
                        .map(r -> r.get("numero_documento"))
                        .filter(java.util.Objects::nonNull)
                        .map(Object::toString)
                        .toList());
                venta.setNotasVentaConsolidadasDetalle(notasRows.stream()
                        .filter(r -> r.get("id") != null)
                        .map(r -> com.alex.erp_backend.modules.ventas.dto.NotaVentaConsolidadaDTO.builder()
                                .id(((Number) r.get("id")).longValue())
                                .numeroComprobante(r.get("numero_documento") != null ? r.get("numero_documento").toString() : null)
                                .build())
                        .toList());
            }
            String sqlDet = "SELECT vd.id, vd.producto_id, p.codigo, p.nombre_corto, vd.cantidad, vd.precio_unitario, vd.descuento, vd.subtotal, " +
                            "COALESCE(u.abreviatura, 'UND') AS unidad_abreviatura, COALESCE(u.nombre, 'Unidad') AS unidad_nombre " +
                            "FROM ventas_detalle vd JOIN productos p ON vd.producto_id = p.id " +
                            "LEFT JOIN unidades u ON p.unidad_id = u.id " +
                            "WHERE vd.venta_id = ? AND vd.es_accesorio = false";
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(sqlDet, id);
            List<VentaDetalleDTO> detalles = new ArrayList<>();
            for (Map<String, Object> r : rows) {
                VentaDetalleDTO det = VentaDetalleDTO.builder()
                        .id(((Number) r.get("id")).longValue())
                        .productoId(((Number) r.get("producto_id")).longValue())
                        .productoCodigo(r.get("codigo") != null ? r.get("codigo").toString() : null)
                        .productoNombre(r.get("nombre_corto") != null ? r.get("nombre_corto").toString() : null)
                        .unidadAbreviatura(r.get("unidad_abreviatura") != null ? r.get("unidad_abreviatura").toString() : "UND")
                        .unidadNombre(r.get("unidad_nombre") != null ? r.get("unidad_nombre").toString() : "Unidad")
                        .cantidad((BigDecimal) r.get("cantidad"))
                        .precioUnitario((BigDecimal) r.get("precio_unitario"))
                        .descuento((BigDecimal) r.get("descuento"))
                        .subtotal((BigDecimal) r.get("subtotal"))
                        .build();
                        
                // Fetch accessories
                String sqlAcc = "SELECT vd.id, vd.producto_id, p.codigo, p.nombre_corto, vd.cantidad, " +
                                "COALESCE(u.abreviatura, 'UND') AS unidad_abreviatura, COALESCE(u.nombre, 'Unidad') AS unidad_nombre " +
                                "FROM ventas_detalle vd JOIN productos p ON vd.producto_id = p.id " +
                                "LEFT JOIN unidades u ON p.unidad_id = u.id " +
                                "WHERE vd.venta_id = ? AND vd.parent_id = ?";
                List<Map<String, Object>> accRows = jdbcTemplate.queryForList(sqlAcc, id, det.getId());
                List<VentaDetalleDTO> accesorios = new ArrayList<>();
                for (Map<String, Object> ar : accRows) {
                    accesorios.add(VentaDetalleDTO.builder()
                            .id(((Number) ar.get("id")).longValue())
                            .productoId(((Number) ar.get("producto_id")).longValue())
                            .productoCodigo(ar.get("codigo") != null ? ar.get("codigo").toString() : null)
                            .productoNombre(ar.get("nombre_corto") != null ? ar.get("nombre_corto").toString() : null)
                            .unidadAbreviatura(ar.get("unidad_abreviatura") != null ? ar.get("unidad_abreviatura").toString() : "UND")
                            .unidadNombre(ar.get("unidad_nombre") != null ? ar.get("unidad_nombre").toString() : "Unidad")
                            .cantidad((BigDecimal) ar.get("cantidad"))
                            .build());
                }
                if (!accesorios.isEmpty()) {
                    det.setAccesorios(accesorios);
                    det.setProductoNombre(buildComboName(det.getProductoNombre(), accesorios));
                }
                
                detalles.add(det);
            }
            venta.setDetalles(detalles);
        }
        return venta;
    }

    private String buildComboName(String baseNombre, List<VentaDetalleDTO> accesorios) {
        if (accesorios == null || accesorios.isEmpty()) return baseNombre;
        
        String base = (baseNombre != null ? baseNombre : "").trim();
        boolean esPerno = base.toLowerCase().contains("perno");
        
        if (esPerno) {
            boolean tieneTuerca = false;
            boolean tienePlano = false;
            boolean tienePresion = false;
            
            for (VentaDetalleDTO ar : accesorios) {
                String n = (ar.getProductoNombre() != null ? ar.getProductoNombre() : "").toLowerCase();
                BigDecimal cant = ar.getCantidad() != null ? ar.getCantidad() : BigDecimal.ZERO;
                if (cant.compareTo(BigDecimal.ZERO) > 0) {
                    if (n.contains("tuerca")) tieneTuerca = true;
                    if (n.contains("plano") || n.contains("plana")) tienePlano = true;
                    if (n.contains("presion") || n.contains("presión") || n.contains("grower")) tienePresion = true;
                }
            }
            
            if (tieneTuerca && tienePlano && tienePresion) {
                if (base.toUpperCase().endsWith("COMPLETO")) return base;
                return base + " COMPLETO";
            }
        }
        
        String accStr = accesorios.stream()
                .map(VentaDetalleDTO::getProductoNombre)
                .filter(s -> s != null && !s.isEmpty())
                .reduce((a, b) -> a + ", " + b)
                .orElse("");
        if (accStr.isEmpty()) return base;
        return base + " + " + accStr;
    }

    private String generarNumeroComprobante(String tipoComprobante) {
        String serie = "";
        if ("FACTURA".equals(tipoComprobante)) {
            serie = "F001";
        } else if ("BOLETA".equals(tipoComprobante)) {
            serie = "B001";
        } else if ("TICKET".equals(tipoComprobante)) {
            serie = "T001";
        } else {
            serie = "V001";
        }
        
        String sql = "SELECT MAX(CAST(split_part(numero_documento, '-', 2) AS INTEGER)) FROM ventas WHERE tipo_comprobante = ?::tipo_comprobante_enum AND numero_documento LIKE ?";
        Integer maxNum = null;
        try {
            maxNum = jdbcTemplate.queryForObject(sql, Integer.class, tipoComprobante, serie + "-%");
        } catch (Exception e) {}
        
        int nextNum = 1;
        if (maxNum != null) {
            nextNum = maxNum + 1;
        }
        
        return String.format("%s-%08d", serie, nextNum);
    }

    @Transactional
    public VentaDTO registrarVenta(VentaDTO dto) {
        LocalDateTime ahora = LocalDateTime.now();
        String tipoComp = dto.getTipoComprobante() != null ? dto.getTipoComprobante() : "BOLETA";
        
        String tempNumDoc = dto.getNumeroComprobante();
        if (tempNumDoc == null || tempNumDoc.trim().isEmpty() || tempNumDoc.startsWith("TMP-")) {
            tempNumDoc = generarNumeroComprobante(tipoComp);
        }
        final String numDoc = tempNumDoc;
        
        BigDecimal subtotal = dto.getSubtotal() != null ? dto.getSubtotal() : BigDecimal.ZERO;
        BigDecimal descuento = dto.getDescuentoTotal() != null ? dto.getDescuentoTotal() : BigDecimal.ZERO;
        BigDecimal igv = dto.getIgv() != null ? dto.getIgv() : BigDecimal.ZERO;
        BigDecimal total = dto.getTotal() != null ? dto.getTotal() : BigDecimal.ZERO;
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            if (subtotal.compareTo(BigDecimal.ZERO) > 0 || igv.compareTo(BigDecimal.ZERO) > 0) {
                total = subtotal.add(igv);
            } else if (dto.getDetalles() != null && !dto.getDetalles().isEmpty()) {
                total = dto.getDetalles().stream()
                        .map(d -> d.getSubtotal() != null ? d.getSubtotal() : (d.getCantidad() != null && d.getPrecioUnitario() != null ? d.getCantidad().multiply(d.getPrecioUnitario()) : BigDecimal.ZERO))
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                subtotal = total.divide(new BigDecimal("1.18"), 2, java.math.RoundingMode.HALF_UP);
                igv = total.subtract(subtotal);
            }
        }
        String medioPago = (dto.getMedioPago() != null && !dto.getMedioPago().isBlank())
                ? dto.getMedioPago().trim().toUpperCase()
                : ((dto.getPagos() != null && !dto.getPagos().isEmpty()) ? dto.getPagos().get(0).getMetodoPago() : "EFECTIVO");
        String estadoPago = dto.getEstadoPago() != null ? dto.getEstadoPago() : "PAGADO";

        // Calcular retención si aplica (Factura > 700 y cliente es agente)
        BigDecimal montoRetencion = BigDecimal.ZERO;
        if ("FACTURA".equals(tipoComp) && total.compareTo(new BigDecimal("700")) > 0 && dto.getClienteId() != null) {
            try {
                Boolean esAgente = jdbcTemplate.queryForObject("SELECT es_agente_retencion FROM socios_negocio WHERE id = ?", Boolean.class, dto.getClienteId());
                if (esAgente != null && esAgente) {
                    montoRetencion = total.multiply(new BigDecimal("0.03"));
                }
            } catch (Exception e) { /* ignore */ }
        }

        // 1. Insertar la venta con SQL nativo
        String insertVenta = "INSERT INTO ventas (cliente_id, tipo_comprobante, numero_documento, " +
                "fecha_emision, fecha_vencimiento, subtotal, descuento, igv, total, estado, estado_pago, porcentaje_igv, moneda, medio_pago, estado_sunat, monto_retencion, fecha_pago, observaciones, numero_guia, orden_compra, es_consolidada, estado_facturacion) " +
                "VALUES (?, ?::tipo_comprobante_enum, ?, ?, ?, ?, ?, ?, ?, 'EMITIDO'::estado_documento_enum, " +
                "?::estado_pago_enum, 18.00, 'PEN'::moneda_enum, ?, 'PENDIENTE', ?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        final BigDecimal finalMontoRetencion = montoRetencion;
        final BigDecimal finalSubtotal = subtotal;
        final BigDecimal finalIgv = igv;
        final BigDecimal finalTotal = total;
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(insertVenta, new String[]{"id"});
            if (dto.getClienteId() != null) {
                ps.setLong(1, dto.getClienteId());
            } else {
                ps.setNull(1, java.sql.Types.BIGINT);
            }
            ps.setString(2, tipoComp);
            ps.setString(3, numDoc);
            ps.setTimestamp(4, Timestamp.valueOf(ahora));
            if (dto.getFechaVencimiento() != null) {
                ps.setTimestamp(5, Timestamp.valueOf(dto.getFechaVencimiento()));
            } else {
                ps.setNull(5, java.sql.Types.TIMESTAMP);
            }
            ps.setBigDecimal(6, finalSubtotal);
            ps.setBigDecimal(7, descuento);
            ps.setBigDecimal(8, finalIgv);
            ps.setBigDecimal(9, finalTotal);
            ps.setString(10, estadoPago);
            ps.setString(11, medioPago);
            ps.setBigDecimal(12, finalMontoRetencion);
            if ("PAGADO".equals(estadoPago)) {
                ps.setTimestamp(13, Timestamp.valueOf(ahora));
            } else {
                ps.setNull(13, java.sql.Types.TIMESTAMP);
            }
            ps.setString(14, dto.getObservaciones());
            ps.setString(15, dto.getNumeroGuia() != null ? dto.getNumeroGuia().trim().toUpperCase() : null);
            ps.setString(16, dto.getOrdenCompra() != null ? dto.getOrdenCompra().trim().toUpperCase() : null);
            ps.setBoolean(17, Boolean.TRUE.equals(dto.getEsConsolidada()));
            ps.setString(18, Boolean.TRUE.equals(dto.getEsConsolidada()) ? "NO_APLICA" : ("NOTA_VENTA".equals(tipoComp) ? "PENDIENTE_FACTURAR" : "NO_APLICA"));
            return ps;
        }, keyHolder);

        Long ventaId = keyHolder.getKey().longValue();

        // 2. Insertar detalles
        if (dto.getDetalles() != null) {
            for (VentaDetalleDTO det : dto.getDetalles()) {
                BigDecimal cantidad = det.getCantidad() != null ? det.getCantidad() : BigDecimal.ONE;
                BigDecimal precioUnit = det.getPrecioUnitario() != null ? det.getPrecioUnitario() : BigDecimal.ZERO;
                BigDecimal detDescuento = det.getDescuento() != null ? det.getDescuento() : BigDecimal.ZERO;
                BigDecimal detSubtotal = det.getSubtotal() != null ? det.getSubtotal() : cantidad.multiply(precioUnit);
                BigDecimal detIgv = detSubtotal.multiply(new BigDecimal("0.18"));
                BigDecimal detTotal = detSubtotal.add(detIgv);

                // Obtener costo actual del producto
                BigDecimal costoActual = BigDecimal.ZERO;
                try {
                    costoActual = jdbcTemplate.queryForObject(
                            "SELECT COALESCE(costo_actual, 0) FROM productos WHERE id = ?",
                            BigDecimal.class, det.getProductoId());
                } catch (Exception e) { /* ignore */ }

                // Obtener presentacion principal del producto
                Long presentacionId = null;
                try {
                    presentacionId = jdbcTemplate.queryForObject(
                            "SELECT id FROM presentaciones_producto WHERE producto_id = ? AND es_principal = true LIMIT 1",
                            Long.class, det.getProductoId());
                } catch (Exception e) { /* no principal presentation */ }

                String insertDetalle = "INSERT INTO ventas_detalle (venta_id, producto_id, " +
                        "cantidad, precio_unitario, subtotal, descuento, es_accesorio) " +
                        "VALUES (?, ?, ?, ?, ?, ?, false)";

                KeyHolder detKeyHolder = new GeneratedKeyHolder();
                jdbcTemplate.update(connection -> {
                    java.sql.PreparedStatement ps = connection.prepareStatement(insertDetalle, new String[]{"id"});
                    ps.setLong(1, ventaId);
                    ps.setLong(2, det.getProductoId());
                    ps.setBigDecimal(3, cantidad);
                    ps.setBigDecimal(4, precioUnit);
                    ps.setBigDecimal(5, detSubtotal);
                    ps.setBigDecimal(6, detDescuento);
                    return ps;
                }, detKeyHolder);

                Long parentId = detKeyHolder.getKey().longValue();

                // 3. Descontar stock del producto principal si control_stock está habilitado Y no es venta consolidada
                if (!Boolean.TRUE.equals(dto.getEsConsolidada())) {
                    Boolean controlStock = jdbcTemplate.queryForObject(
                            "SELECT COALESCE(control_stock, true) FROM productos WHERE id = ?",
                            Boolean.class, det.getProductoId());

                    if (Boolean.TRUE.equals(controlStock)) {
                        BigDecimal currentStock = jdbcTemplate.queryForObject(
                                "SELECT COALESCE(stock_actual, 0) FROM productos WHERE id = ? FOR UPDATE",
                                BigDecimal.class, det.getProductoId());
                        if (currentStock.compareTo(cantidad) < 0) {
                            String nombreProducto = jdbcTemplate.queryForObject(
                                    "SELECT nombre_corto FROM productos WHERE id = ?",
                                    String.class, det.getProductoId());
                            throw new org.springframework.web.server.ResponseStatusException(
                                    org.springframework.http.HttpStatus.BAD_REQUEST,
                                    "Stock insuficiente para el producto: " + nombreProducto + ". Stock actual: " + currentStock + ", Cantidad solicitada: " + cantidad);
                        }

                        jdbcTemplate.update(
                                "UPDATE productos SET stock_actual = stock_actual - ? WHERE id = ?",
                                cantidad, det.getProductoId());

                        // 4. Registrar movimiento de inventario del principal
                        {
                            BigDecimal stockAnterior = jdbcTemplate.queryForObject(
                                    "SELECT COALESCE(stock_actual, 0) + ? FROM productos WHERE id = ?",
                                    BigDecimal.class, cantidad, det.getProductoId());
                            BigDecimal stockNuevo = stockAnterior.subtract(cantidad);

                            String insertMov = "INSERT INTO movimientos_inventario (producto_id, tipo_movimiento, " +
                                    "fecha, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion) " +
                                    "VALUES (?, 'SALIDA', ?, ?, ?, ?, ?, ?)";
                            jdbcTemplate.update(insertMov,
                                    det.getProductoId(),
                                    java.sql.Timestamp.valueOf(ahora),
                                    cantidad,
                                    stockAnterior,
                                    stockNuevo,
                                    costoActual,
                                    "Venta " + numDoc);
                        }
                    }
                }

                // 5. Procesar Accesorios
                if (det.getAccesorios() != null) {
                    for (VentaDetalleDTO acc : det.getAccesorios()) {
                        BigDecimal accCantidad = acc.getCantidad() != null ? acc.getCantidad() : BigDecimal.ONE;
                        
                        String insertAcc = "INSERT INTO ventas_detalle (venta_id, producto_id, " +
                                "cantidad, precio_unitario, subtotal, descuento, es_accesorio, parent_id) " +
                                "VALUES (?, ?, ?, 0, 0, 0, true, ?)";
                        jdbcTemplate.update(insertAcc, ventaId, acc.getProductoId(), accCantidad, parentId);
                        
                        // Descontar stock del accesorio si control_stock está habilitado Y no es venta consolidada
                        if (!Boolean.TRUE.equals(dto.getEsConsolidada())) {
                            Boolean accControlStock = jdbcTemplate.queryForObject(
                                    "SELECT COALESCE(control_stock, true) FROM productos WHERE id = ?",
                                    Boolean.class, acc.getProductoId());

                            if (Boolean.TRUE.equals(accControlStock)) {
                                BigDecimal accCurrentStock = jdbcTemplate.queryForObject(
                                        "SELECT COALESCE(stock_actual, 0) FROM productos WHERE id = ? FOR UPDATE",
                                        BigDecimal.class, acc.getProductoId());
                                if (accCurrentStock.compareTo(accCantidad) < 0) {
                                    String nombreAcc = jdbcTemplate.queryForObject(
                                            "SELECT nombre_corto FROM productos WHERE id = ?",
                                            String.class, acc.getProductoId());
                                    throw new org.springframework.web.server.ResponseStatusException(
                                            org.springframework.http.HttpStatus.BAD_REQUEST,
                                            "Stock insuficiente para el accesorio: " + nombreAcc + ". Stock actual: " + accCurrentStock + ", Cantidad solicitada: " + accCantidad);
                                }

                                jdbcTemplate.update(
                                        "UPDATE productos SET stock_actual = stock_actual - ? WHERE id = ?",
                                        accCantidad, acc.getProductoId());
                                        
                                // Movimiento de inventario del accesorio
                                {
                                    BigDecimal accStockAnterior = jdbcTemplate.queryForObject(
                                            "SELECT COALESCE(stock_actual, 0) + ? FROM productos WHERE id = ?",
                                            BigDecimal.class, accCantidad, acc.getProductoId());
                                    BigDecimal accStockNuevo = accStockAnterior.subtract(accCantidad);
                                    jdbcTemplate.update("INSERT INTO movimientos_inventario (producto_id, tipo_movimiento, " +
                                            "fecha, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion) " +
                                            "VALUES (?, 'SALIDA', ?, ?, ?, ?, 0, ?)",
                                            acc.getProductoId(), java.sql.Timestamp.valueOf(ahora), accCantidad, accStockAnterior, accStockNuevo, "Accesorio Venta " + numDoc);
                                }
                            }
                        }
                    }
                }
            }
        }

        String estadoSunatFinal = "PENDIENTE";

        // Preparar XML y firmar digitalmente en local (obtiene hash_cpe de inmediato para el QR en ~20ms)
        if ("FACTURA".equals(tipoComp) || "BOLETA".equals(tipoComp)) {
            try {
                sunatService.prepararYFirmarFactura(ventaId);
            } catch (Exception e) {
                System.err.println("⚠️ Error al preparar firma local SUNAT: " + e.getMessage());
            }

            // Despachar envío a SUNAT de forma asíncrona inmediatamente después del commit en BD
            if (TransactionSynchronizationManager.isActualTransactionActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        sunatService.enviarFacturaAsync(ventaId);
                    }
                });
            } else {
                sunatService.enviarFacturaAsync(ventaId);
            }
        }

        // Registrar ingreso en caja si la venta está pagada
        if ("PAGADO".equals(estadoPago)) {
            try {
                if (cajaService.getSesionAbierta() != null) {
                    MovimientoRequest movReq = new MovimientoRequest();
                    movReq.setTipoMovimiento(MovimientoCaja.TipoMovimiento.INGRESO);
                    movReq.setCategoria(MovimientoCaja.CategoriaMovimiento.VENTA);
                    movReq.setDescripcion("Venta " + numDoc + " (" + medioPago + ")");
                    movReq.setMonto(total);
                    movReq.setReferenciaId(ventaId);
                    cajaService.registrarMovimiento(movReq);
                } else {
                    System.out.println("ℹ️ [Caja] Venta " + numDoc + " pagada sin caja abierta. Quedará registrada como huérfana para auto-sincronización.");
                }
            } catch (Exception e) {
                System.err.println("Error registrando movimiento de caja: " + e.getMessage());
            }
        }

        // Retornar la venta creada completa con sus detalles y datos de cliente
        try {
            VentaDTO ventaCompleta = findById(ventaId);
            if (ventaCompleta != null) {
                return ventaCompleta;
            }
        } catch (Exception e) {
            System.err.println("Error obteniendo venta completa post-registro: " + e.getMessage());
        }

        VentaDTO result = VentaDTO.builder()
                .id(ventaId)
                .clienteId(dto.getClienteId())
                .tipoComprobante(tipoComp)
                .numeroComprobante(numDoc)
                .fecha(ahora)
                .subtotal(subtotal)
                .descuentoTotal(descuento)
                .igv(igv)
                .total(total)
                .montoRetencion(finalMontoRetencion)
                .estado("EMITIDO")
                .estadoSunat(estadoSunatFinal)
                .estadoPago(estadoPago)
                .medioPago(medioPago)
                .build();
        return result;
    }

    @Transactional
    public void registrarCobro(Long ventaId) {
        registrarCobro(ventaId, null);
    }

    @Transactional
    public void registrarCobro(Long ventaId, String medioPago) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT estado FROM ventas WHERE id = ? FOR UPDATE", ventaId);
        if (rows.isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "La venta no existe.");
        }
        String estado = String.valueOf(rows.get(0).get("estado"));
        if ("ANULADO".equalsIgnoreCase(estado) || "ANULADA".equalsIgnoreCase(estado)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "No se puede cobrar una venta anulada.");
        }

        LocalDateTime ahora = LocalDateTime.now();
        String finalMedio = (medioPago != null && !medioPago.trim().isEmpty()) ? medioPago.trim().toUpperCase() : null;

        if (finalMedio != null) {
            jdbcTemplate.update("UPDATE ventas SET estado_pago = 'PAGADO'::estado_pago_enum, medio_pago = ?, fecha_pago = ?, updated_at = ? WHERE id = ?", 
                finalMedio, Timestamp.valueOf(ahora), Timestamp.valueOf(ahora), ventaId);
        } else {
            jdbcTemplate.update("UPDATE ventas SET estado_pago = 'PAGADO'::estado_pago_enum, fecha_pago = ?, updated_at = ? WHERE id = ?", 
                Timestamp.valueOf(ahora), Timestamp.valueOf(ahora), ventaId);
        }
            
        try {
            // Obtener datos de la venta para el registro en caja
            Map<String, Object> venta = jdbcTemplate.queryForMap(
                "SELECT numero_documento, total, medio_pago FROM ventas WHERE id = ?", ventaId);
            
            String medioUtilizado = venta.get("medio_pago") != null ? venta.get("medio_pago").toString() : "EFECTIVO";
            if (cajaService.getSesionAbierta() != null) {
                MovimientoRequest movReq = new MovimientoRequest();
                movReq.setTipoMovimiento(MovimientoCaja.TipoMovimiento.INGRESO);
                movReq.setCategoria(MovimientoCaja.CategoriaMovimiento.VENTA);
                movReq.setDescripcion("Cobro Crédito Venta " + venta.get("numero_documento") + " (" + medioUtilizado + ")");
                movReq.setMonto((BigDecimal) venta.get("total"));
                movReq.setReferenciaId(ventaId);
                cajaService.registrarMovimiento(movReq);
            }
        } catch (Exception e) {
            System.err.println("Error registrando ingreso de caja al cobrar: " + e.getMessage());
        }
    }

    @Transactional
    public VentaDTO anularNotaVenta(Long ventaId, String motivo) {
        // 1. Obtener la venta
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, tipo_comprobante, numero_documento, total, estado, estado_pago, observaciones FROM ventas WHERE id = ?", ventaId);
        if (rows.isEmpty()) {
            throw new RuntimeException("La venta con ID " + ventaId + " no existe.");
        }
        Map<String, Object> venta = rows.get(0);
        String estadoActual = venta.get("estado") != null ? venta.get("estado").toString() : "";
        if ("ANULADO".equalsIgnoreCase(estadoActual) || "ANULADA".equalsIgnoreCase(estadoActual)) {
            throw new RuntimeException("La venta ya se encuentra anulada.");
        }

        String tipoComp = venta.get("tipo_comprobante") != null ? venta.get("tipo_comprobante").toString() : "";
        if ("FACTURA".equalsIgnoreCase(tipoComp) || "BOLETA".equalsIgnoreCase(tipoComp)) {
            throw new RuntimeException("Para comprobantes SUNAT (Factura / Boleta) debe emitirse una Nota de Crédito.");
        }

        String numDoc = venta.get("numero_documento") != null ? venta.get("numero_documento").toString() : "Venta #" + ventaId;
        BigDecimal total = (BigDecimal) venta.get("total");
        String estadoPago = venta.get("estado_pago") != null ? venta.get("estado_pago").toString() : "";
        LocalDateTime ahora = LocalDateTime.now();
        String motivoLimpio = (motivo != null && !motivo.trim().isEmpty()) ? motivo.trim() : "Anulación / Devolución";

        // 2. Reincorporar stock de los productos y accesorios vendidos
        String sqlDetalles = "SELECT vd.producto_id, vd.cantidad FROM ventas_detalle vd WHERE vd.venta_id = ?";
        List<Map<String, Object>> detalles = jdbcTemplate.queryForList(sqlDetalles, ventaId);
        for (Map<String, Object> det : detalles) {
            Long productoId = ((Number) det.get("producto_id")).longValue();
            BigDecimal cantidad = (BigDecimal) det.get("cantidad");
            if (!Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                    "SELECT COALESCE(control_stock, true) FROM productos WHERE id = ?", Boolean.class, productoId))) continue;

            // Devolver stock al producto
            jdbcTemplate.update("UPDATE productos SET stock_actual = COALESCE(stock_actual, 0) + ? WHERE id = ?", cantidad, productoId);

            // Registrar movimiento de inventario (Kardex de Entrada por Devolución)
            {
                BigDecimal stockNuevo = jdbcTemplate.queryForObject(
                        "SELECT stock_actual FROM productos WHERE id = ?", BigDecimal.class, productoId);
                BigDecimal stockAnterior = stockNuevo != null ? stockNuevo.subtract(cantidad) : BigDecimal.ZERO;
                jdbcTemplate.update("INSERT INTO movimientos_inventario (producto_id, tipo_movimiento, fecha, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion) " +
                                "VALUES (?, 'ENTRADA', ?, ?, ?, ?, 0, ?)",
                        productoId, Timestamp.valueOf(ahora), cantidad, stockAnterior, stockNuevo,
                        "Devolución Anulación " + numDoc + " (" + motivoLimpio + ")");
            }
        }

        // 3. Cambiar estado de la venta a ANULADO
        String nuevasObservaciones = (venta.get("observaciones") != null ? venta.get("observaciones").toString() + " | " : "") +
                "[ANULADA el " + ahora.toLocalDate() + ": " + motivoLimpio + "]";
        jdbcTemplate.update("UPDATE ventas SET estado = 'ANULADO'::estado_documento_enum, observaciones = ?, updated_at = ? WHERE id = ?",
                nuevasObservaciones, Timestamp.valueOf(ahora), ventaId);

        // 4. Si la venta estuvo cobrada/pagada, asentar el EGRESO en la caja diaria abierta actual para cuadre perfecto
        if ("PAGADO".equalsIgnoreCase(estadoPago)) {
            try {
                if (cajaService.getSesionAbierta() != null) {
                    MovimientoRequest movReq = new MovimientoRequest();
                    movReq.setTipoMovimiento(MovimientoCaja.TipoMovimiento.EGRESO);
                    movReq.setCategoria(MovimientoCaja.CategoriaMovimiento.OTROS);
                    movReq.setDescripcion("Devolución Anulación " + numDoc + " (" + motivoLimpio + ")");
                    movReq.setMonto(total);
                    movReq.setReferenciaId(ventaId);
                    cajaService.registrarMovimiento(movReq);
                }
            } catch (Exception e) {
                System.err.println("⚠️ Error registrando egreso de caja en anulación: " + e.getMessage());
            }
        }

        return findById(ventaId);
    }

    @Transactional
    public VentaDTO anularComprobanteExcepcion(Long ventaId, String motivo) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, tipo_comprobante, numero_documento, total, estado, estado_pago, estado_sunat, cdr_path, observaciones, mensaje_cdr, es_consolidada FROM ventas WHERE id = ? FOR UPDATE", ventaId);
        if (rows.isEmpty()) {
            throw new RuntimeException("La venta con ID " + ventaId + " no existe.");
        }
        Map<String, Object> venta = rows.get(0);
        String estadoActual = venta.get("estado") != null ? venta.get("estado").toString() : "";
        if ("ANULADO".equalsIgnoreCase(estadoActual) || "ANULADA".equalsIgnoreCase(estadoActual)) {
            throw new RuntimeException("La venta ya se encuentra anulada.");
        }

        String tipoComp = venta.get("tipo_comprobante") != null ? venta.get("tipo_comprobante").toString() : "";
        if (!"FACTURA".equalsIgnoreCase(tipoComp) && !"BOLETA".equalsIgnoreCase(tipoComp)) {
            throw new RuntimeException("Este método solo aplica a Facturas y Boletas.");
        }

        String estadoSunat = venta.get("estado_sunat") != null ? venta.get("estado_sunat").toString() : "";
        Object cdrPath = venta.get("cdr_path");
        if (cdrPath != null && !cdrPath.toString().isBlank()) {
            throw new RuntimeException("El comprobante ya tiene CDR. Para anularlo debe emitirse una Nota de Crédito.");
        }
        if (!"EXCEPCION".equalsIgnoreCase(estadoSunat) && !"PENDIENTE".equalsIgnoreCase(estadoSunat)) {
            throw new RuntimeException("Solo se pueden anular localmente comprobantes en estado SUNAT EXCEPCION o PENDIENTE.");
        }

        String numDoc = venta.get("numero_documento") != null ? venta.get("numero_documento").toString() : "Venta #" + ventaId;
        BigDecimal total = (BigDecimal) venta.get("total");
        String estadoPago = venta.get("estado_pago") != null ? venta.get("estado_pago").toString() : "";
        LocalDateTime ahora = LocalDateTime.now();
        String motivoLimpio = (motivo != null && !motivo.trim().isEmpty()) ? motivo.trim() : "Anulación local por excepción SUNAT";

        List<Map<String, Object>> detalles = jdbcTemplate.queryForList(
                "SELECT vd.producto_id, vd.cantidad FROM ventas_detalle vd WHERE vd.venta_id = ?", ventaId);
        for (Map<String, Object> det : detalles) {
            if (Boolean.TRUE.equals(venta.get("es_consolidada"))) continue;
            if (det.get("producto_id") == null) continue;
            Long productoId = ((Number) det.get("producto_id")).longValue();
            BigDecimal cantidad = (BigDecimal) det.get("cantidad");
            if (!Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                    "SELECT COALESCE(control_stock, true) FROM productos WHERE id = ?", Boolean.class, productoId))) continue;

            jdbcTemplate.update("UPDATE productos SET stock_actual = COALESCE(stock_actual, 0) + ? WHERE id = ?", cantidad, productoId);

            {
                BigDecimal stockNuevo = jdbcTemplate.queryForObject(
                        "SELECT stock_actual FROM productos WHERE id = ?", BigDecimal.class, productoId);
                BigDecimal stockAnterior = stockNuevo != null ? stockNuevo.subtract(cantidad) : BigDecimal.ZERO;
                jdbcTemplate.update("INSERT INTO movimientos_inventario (producto_id, tipo_movimiento, fecha, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion) " +
                                "VALUES (?, 'ENTRADA', ?, ?, ?, ?, 0, ?)",
                        productoId, Timestamp.valueOf(ahora), cantidad, stockAnterior, stockNuevo,
                        "Devolución Anulación " + numDoc + " (" + motivoLimpio + ")");
            }
        }

        String nuevasObservaciones = (venta.get("observaciones") != null ? venta.get("observaciones").toString() + " | " : "") +
                "[ANULADA LOCALMENTE el " + ahora.toLocalDate() + ": " + motivoLimpio + "]";
        String mensajeOriginal = venta.get("mensaje_cdr") != null ? venta.get("mensaje_cdr").toString() : "";
        String nuevoMensaje = "ANULADA LOCALMENTE: " + motivoLimpio +
                (mensajeOriginal.isBlank() ? "" : " | " + mensajeOriginal);
        jdbcTemplate.update("UPDATE ventas SET estado = 'ANULADO'::estado_documento_enum, estado_sunat = 'RECHAZADO', observaciones = ?, mensaje_cdr = ?, updated_at = ? WHERE id = ?",
                nuevasObservaciones, nuevoMensaje, Timestamp.valueOf(ahora), ventaId);

        if ("PAGADO".equalsIgnoreCase(estadoPago)) {
            try {
                if (cajaService.getSesionAbierta() != null) {
                    MovimientoRequest movReq = new MovimientoRequest();
                    movReq.setTipoMovimiento(MovimientoCaja.TipoMovimiento.EGRESO);
                    movReq.setCategoria(MovimientoCaja.CategoriaMovimiento.OTROS);
                    movReq.setDescripcion("Devolución Anulación " + numDoc + " (" + motivoLimpio + ")");
                    movReq.setMonto(total);
                    movReq.setReferenciaId(ventaId);
                    cajaService.registrarMovimiento(movReq);
                }
            } catch (Exception e) {
                System.err.println("⚠️ Error registrando egreso de caja en anulación por excepción: " + e.getMessage());
            }
        }

        return findById(ventaId);
    }

    public Map<String, Object> reenviarSunat(Long ventaId) {
        VentaDTO venta = findById(ventaId);
        if (venta == null) {
            throw new RuntimeException("Venta no encontrada con ID: " + ventaId);
        }

        if (!"FACTURA".equalsIgnoreCase(venta.getTipoComprobante()) && !"BOLETA".equalsIgnoreCase(venta.getTipoComprobante())) {
            throw new RuntimeException("Solo se pueden enviar a SUNAT Facturas y Boletas.");
        }

        // Si el comprobante fue RECHAZADO, se descarta el XML anterior para regenerarlo
        // con los importes correctos (evita reenviar indefinidamente un XML inválido).
        if ("RECHAZADO".equalsIgnoreCase(venta.getEstadoSunat())) {
            if (venta.getXmlPath() != null && !venta.getXmlPath().isBlank()) {
                try {
                    java.nio.file.Files.deleteIfExists(java.nio.file.Paths.get(venta.getXmlPath()));
                } catch (Exception ignored) {}
            }
            jdbcTemplate.update("UPDATE ventas SET hash_cpe = NULL, xml_path = NULL WHERE id = ?", ventaId);
        }

        String estadoSunatFinal = sunatService.procesarFacturacion(ventaId);
        VentaDTO ventaActualizada = findById(ventaId);

        return Map.of(
            "status", estadoSunatFinal,
            "estadoSunat", estadoSunatFinal,
            "mensajeCdr", ventaActualizada.getMensajeCdr() != null ? ventaActualizada.getMensajeCdr() : "",
            "hashCpe", ventaActualizada.getHashCpe() != null ? ventaActualizada.getHashCpe() : ""
        );
    }

    @Transactional(readOnly = true)
    public boolean validarComprobanteExistente(String tipoComprobante, String numeroDocumento) {
        if (numeroDocumento == null || numeroDocumento.trim().isEmpty()) return false;
        String tipo = (tipoComprobante != null && !tipoComprobante.trim().isEmpty())
                ? tipoComprobante.trim().toUpperCase() : "FACTURA";
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM ventas WHERE numero_documento = ? AND tipo_comprobante = ?::tipo_comprobante_enum",
                Integer.class, numeroDocumento.trim(), tipo);
        return count != null && count > 0;
    }

    @Transactional
    public VentaDTO registrarVentaExterna(VentaExternaRequest req, MultipartFile file) {
        if (req.getNumeroComprobante() == null || req.getNumeroComprobante().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El número de comprobante es obligatorio.");
        }

        String numDoc = req.getNumeroComprobante().trim().toUpperCase();
        String tipoComp = (req.getTipoComprobante() != null && !req.getTipoComprobante().trim().isEmpty())
                ? req.getTipoComprobante().trim().toUpperCase() : "FACTURA";

        // 1. Validar que no exista
        if (validarComprobanteExistente(tipoComp, numDoc)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El comprobante " + tipoComp + " " + numDoc + " ya se encuentra registrado en el sistema.");
        }

        // 2. Resolver Cliente
        Long clienteId = req.getClienteId();
        if (clienteId == null && req.getClienteRucDni() != null && !req.getClienteRucDni().trim().isEmpty()) {
            String docCliente = req.getClienteRucDni().trim();
            ClienteDTO existing = clienteService.findByNumeroDocumento(docCliente);
            if (existing != null) {
                clienteId = existing.getId();
            } else {
                String tipoDoc = docCliente.length() == 11 ? "RUC" : "DNI";
                String razonSocial = (req.getClienteRazonSocial() != null && !req.getClienteRazonSocial().trim().isEmpty())
                        ? req.getClienteRazonSocial().trim() : ("CLIENTE " + docCliente);
                ClienteDTO nuevoCliente = ClienteDTO.builder()
                        .tipoDocumento(tipoDoc)
                        .numeroDocumento(docCliente)
                        .nombreRazonSocial(razonSocial)
                        .direccion(req.getClienteDireccion())
                        .telefono(req.getClienteTelefono())
                        .correo(req.getClienteCorreo())
                        .activo(true)
                        .build();
                ClienteDTO saved = clienteService.save(nuevoCliente);
                if (saved != null) {
                    clienteId = saved.getId();
                }
            }
        }

        LocalDateTime ahora = LocalDateTime.now();
        LocalDateTime fechaEmision = req.getFechaEmision() != null ? req.getFechaEmision() : ahora;
        LocalDateTime fechaVencimiento = req.getFechaVencimiento() != null ? req.getFechaVencimiento() : fechaEmision.plusDays(30);

        BigDecimal subtotal = req.getSubtotal() != null ? req.getSubtotal() : BigDecimal.ZERO;
        BigDecimal igv = req.getIgv() != null ? req.getIgv() : BigDecimal.ZERO;
        BigDecimal total = req.getTotal() != null ? req.getTotal() : BigDecimal.ZERO;
        BigDecimal retencion = req.getMontoRetencion() != null ? req.getMontoRetencion() : BigDecimal.ZERO;

        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            total = subtotal.add(igv);
        }
        if (subtotal.compareTo(BigDecimal.ZERO) <= 0 && total.compareTo(BigDecimal.ZERO) > 0) {
            subtotal = total.divide(new BigDecimal("1.18"), 2, java.math.RoundingMode.HALF_UP);
            igv = total.subtract(subtotal);
        }

        // 3. Guardar archivo adjunto original si existe
        String savedFilePath = null;
        if (file != null && !file.isEmpty()) {
            try {
                java.io.File dir = new java.io.File("sunat_files/externos");
                if (!dir.exists()) {
                    dir.mkdirs();
                }
                String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : (numDoc + ".xml");
                String safeName = numDoc.replace("/", "_").replace(" ", "_") + "_" + originalName;
                java.nio.file.Path target = java.nio.file.Paths.get("sunat_files/externos", safeName);
                java.nio.file.Files.copy(file.getInputStream(), target, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                savedFilePath = target.toString().replace("\\", "/");
            } catch (Exception e) {
                System.err.println("⚠️ Error guardando archivo adjunto externo: " + e.getMessage());
            }
        }

        // 4. Insertar cabecera de la venta externa
        String insertVenta = "INSERT INTO ventas (cliente_id, tipo_comprobante, numero_documento, " +
                "fecha_emision, fecha_vencimiento, subtotal, descuento, igv, total, estado, estado_pago, porcentaje_igv, moneda, medio_pago, estado_sunat, monto_retencion, observaciones, mensaje_cdr, xml_path) " +
                "VALUES (?, ?::tipo_comprobante_enum, ?, ?, ?, ?, 0.00, ?, ?, 'EMITIDO'::estado_documento_enum, " +
                "'PENDIENTE'::estado_pago_enum, 18.00, 'PEN'::moneda_enum, 'CREDITO', 'ACEPTADO', ?, ?, 'Emitido vía Portal SUNAT (Factura Externa)', ?)";

        org.springframework.jdbc.support.KeyHolder keyHolder = new GeneratedKeyHolder();
        final Long fClienteId = clienteId;
        final BigDecimal fSubtotal = subtotal;
        final BigDecimal fIgv = igv;
        final BigDecimal fTotal = total;
        final BigDecimal fRetencion = retencion;
        final String fXmlPath = savedFilePath;
        final String fObs = (req.getObservaciones() != null && !req.getObservaciones().trim().isEmpty())
                ? req.getObservaciones().trim() : "Factura externa registrada en Cuentas por Cobrar";

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(insertVenta, new String[]{"id"});
            if (fClienteId != null) ps.setLong(1, fClienteId);
            else ps.setNull(1, java.sql.Types.BIGINT);
            ps.setString(2, tipoComp);
            ps.setString(3, numDoc);
            ps.setTimestamp(4, Timestamp.valueOf(fechaEmision));
            ps.setTimestamp(5, Timestamp.valueOf(fechaVencimiento));
            ps.setBigDecimal(6, fSubtotal);
            ps.setBigDecimal(7, fIgv);
            ps.setBigDecimal(8, fTotal);
            ps.setBigDecimal(9, fRetencion);
            ps.setString(10, fObs);
            ps.setString(11, fXmlPath);
            return ps;
        }, keyHolder);

        Long ventaId = keyHolder.getKey().longValue();

        // 5. Procesar ítems y descontar inventario
        if (req.getDetalles() != null && !req.getDetalles().isEmpty()) {
            for (VentaExternaRequest.ItemDetalleExterna item : req.getDetalles()) {
                if (item.getProductoId() != null) {
                    BigDecimal cantidad = item.getCantidad() != null ? item.getCantidad() : BigDecimal.ONE;
                    BigDecimal precioUnit = item.getPrecioUnitario() != null ? item.getPrecioUnitario() : BigDecimal.ZERO;
                    BigDecimal itemSubtotal = item.getSubtotal() != null ? item.getSubtotal() : cantidad.multiply(precioUnit);

                    // Insertar en ventas_detalle
                    String insertDet = "INSERT INTO ventas_detalle (venta_id, producto_id, cantidad, precio_unitario, subtotal, descuento, es_accesorio) " +
                            "VALUES (?, ?, ?, ?, ?, 0.00, false)";
                    jdbcTemplate.update(insertDet, ventaId, item.getProductoId(), cantidad, precioUnit, itemSubtotal);

                    // Descontar inventario si descontarStock está activo
                    if (Boolean.TRUE.equals(item.getDescontarStock())) {
                        {
                            Boolean controlStock = jdbcTemplate.queryForObject(
                                    "SELECT COALESCE(control_stock, true) FROM productos WHERE id = ?",
                                    Boolean.class, item.getProductoId());

                            if (Boolean.TRUE.equals(controlStock)) {
                                BigDecimal stockActual = jdbcTemplate.queryForObject(
                                        "SELECT COALESCE(stock_actual, 0) FROM productos WHERE id = ? FOR UPDATE",
                                        BigDecimal.class, item.getProductoId());

                                jdbcTemplate.update("UPDATE productos SET stock_actual = stock_actual - ? WHERE id = ?",
                                        cantidad, item.getProductoId());

                                BigDecimal stockNuevo = stockActual.subtract(cantidad);
                                BigDecimal costoActual = BigDecimal.ZERO;
                                try {
                                    costoActual = jdbcTemplate.queryForObject(
                                            "SELECT COALESCE(costo_actual, 0) FROM productos WHERE id = ?",
                                            BigDecimal.class, item.getProductoId());
                                } catch (Exception e) {}

                                String insertMov = "INSERT INTO movimientos_inventario (producto_id, tipo_movimiento, fecha, cantidad, stock_anterior, stock_nuevo, costo_unitario, observacion) " +
                                        "VALUES (?, 'SALIDA', ?, ?, ?, ?, ?, ?)";
                                jdbcTemplate.update(insertMov,
                                        item.getProductoId(),
                                        Timestamp.valueOf(ahora),
                                        cantidad,
                                        stockActual,
                                        stockNuevo,
                                        costoActual,
                                        "Venta Externa SUNAT " + numDoc);
                            }
                        }
                    }
                }
            }
        }

        return findById(ventaId);
    }

    @Transactional(readOnly = true)
    public List<ClienteConNotasDTO> obtenerClientesConNotasPendientes() {
        String sql = "SELECT sn.id, sn.numero_documento, " +
                "COALESCE(sn.razon_social, CONCAT(sn.nombres, ' ', sn.apellidos)) AS nombre, " +
                "sn.tipo_documento, sn.direccion, sn.telefono, " +
                "COUNT(v.id) AS cantidad_notas, " +
                "COALESCE(SUM(v.total), 0) AS total_acumulado " +
                "FROM ventas v " +
                "JOIN socios_negocio sn ON v.cliente_id = sn.id " +
                "WHERE v.tipo_comprobante::text = 'NOTA_VENTA' " +
                "  AND (v.estado::text != 'ANULADO' AND v.estado::text != 'ANULADA') " +
                "  AND (v.estado_facturacion = 'PENDIENTE_FACTURAR' OR v.estado_facturacion IS NULL) " +
                "  AND v.estado_pago::text IN ('PENDIENTE', 'PARCIAL') " +
                "GROUP BY sn.id, sn.numero_documento, sn.razon_social, sn.nombres, sn.apellidos, sn.tipo_documento, sn.direccion, sn.telefono " +
                "ORDER BY total_acumulado DESC";

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql);
        List<ClienteConNotasDTO> list = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            list.add(ClienteConNotasDTO.builder()
                    .id(((Number) r.get("id")).longValue())
                    .nombre((String) r.get("nombre"))
                    .numeroDocumento((String) r.get("numero_documento"))
                    .tipoDocumento((String) r.get("tipo_documento"))
                    .direccion(r.get("direccion") != null ? r.get("direccion").toString() : "")
                    .telefono(r.get("telefono") != null ? r.get("telefono").toString() : "")
                    .cantidadNotas(((Number) r.get("cantidad_notas")).longValue())
                    .totalAcumulado((BigDecimal) r.get("total_acumulado"))
                    .build());
        }
        return list;
    }

    @Transactional(readOnly = true)
    public List<VentaDTO> obtenerNotasPendientesPorCliente(Long clienteId) {
        String sql = "SELECT v.id FROM ventas v " +
                "WHERE v.cliente_id = ? " +
                "  AND v.tipo_comprobante::text = 'NOTA_VENTA' " +
                "  AND (v.estado::text != 'ANULADO' AND v.estado::text != 'ANULADA') " +
                "  AND (v.estado_facturacion = 'PENDIENTE_FACTURAR' OR v.estado_facturacion IS NULL) " +
                "  AND v.estado_pago::text IN ('PENDIENTE', 'PARCIAL') " +
                "ORDER BY v.fecha_emision ASC";
        List<Long> ids = jdbcTemplate.queryForList(sql, Long.class, clienteId);
        List<VentaDTO> result = new ArrayList<>();
        for (Long id : ids) {
            VentaDTO v = findById(id);
            if (v != null) result.add(v);
        }
        return result;
    }

    @Transactional
    public VentaDTO consolidarNotasVenta(ConsolidarNotasRequest req) {
        if (req.getClienteId() == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Debe especificar el cliente a facturar.");
        }
        if (req.getNotaVentaIds() == null || req.getNotaVentaIds().isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Debe seleccionar al menos una Nota de Venta.");
        }

        // 1. Obtener datos del cliente
        Map<String, Object> cliente;
        try {
            cliente = jdbcTemplate.queryForMap(
                "SELECT id, tipo_documento, numero_documento, razon_social, nombres, apellidos, direccion FROM socios_negocio WHERE id = ?",
                req.getClienteId()
            );
        } catch (Exception e) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Cliente no encontrado.");
        }

        String tipoDocCliente = cliente.get("tipo_documento") != null ? cliente.get("tipo_documento").toString() : "";
        String tipoComp = (req.getTipoComprobante() != null && !req.getTipoComprobante().isBlank()) 
                ? req.getTipoComprobante().toUpperCase() : "FACTURA";

        if ("FACTURA".equalsIgnoreCase(tipoComp) && !"RUC".equalsIgnoreCase(tipoDocCliente)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Para emitir FACTURA el cliente debe tener RUC (11 dígitos).");
        }

        // 2. Cargar y validar las Notas de Venta seleccionadas
        String inSql = String.join(",", Collections.nCopies(req.getNotaVentaIds().size(), "?"));
        String sqlNotas = "SELECT id, numero_documento, total, subtotal, igv, estado, estado_facturacion, cliente_id, estado_pago " +
                          "FROM ventas WHERE id IN (" + inSql + ") AND tipo_comprobante::text = 'NOTA_VENTA'";
        
        List<Map<String, Object>> notas = jdbcTemplate.queryForList(sqlNotas, req.getNotaVentaIds().toArray());
        
        if (notas.size() != req.getNotaVentaIds().size()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Una o más Notas de Venta no existen o no son válidas.");
        }

        List<String> numerosNotas = new ArrayList<>();
        for (Map<String, Object> n : notas) {
            String num = (String) n.get("numero_documento");
            numerosNotas.add(num);
            String estado = (String) n.get("estado");
            if ("ANULADO".equalsIgnoreCase(estado) || "ANULADA".equalsIgnoreCase(estado)) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "La Nota de Venta " + num + " está anulada y no puede facturarse.");
            }
            String estadoFact = (String) n.get("estado_facturacion");
            if ("FACTURADO".equalsIgnoreCase(estadoFact)) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "La Nota de Venta " + num + " ya fue facturada anteriormente.");
            }
            String estadoPagoNota = n.get("estado_pago") != null ? n.get("estado_pago").toString() : "";
            if ("PAGADO".equalsIgnoreCase(estadoPagoNota)) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "La Nota de Venta " + num + " ya fue pagada al contado y no puede ser consolidada.");
            }
        }

        // 3. Obtener los detalles de todas las notas de venta seleccionadas
        String sqlDetalles = "SELECT vd.producto_id, p.codigo, p.nombre_corto, " +
                "COALESCE(u.abreviatura, 'UND') AS unidad_abreviatura, COALESCE(u.nombre, 'Unidad') AS unidad_nombre, " +
                "vd.cantidad, vd.precio_unitario, vd.subtotal, vd.descuento, v.numero_documento " +
                "FROM ventas_detalle vd " +
                "JOIN productos p ON vd.producto_id = p.id " +
                "LEFT JOIN unidades u ON p.unidad_id = u.id " +
                "JOIN ventas v ON vd.venta_id = v.id " +
                "WHERE vd.venta_id IN (" + inSql + ") AND vd.es_accesorio = false " +
                "ORDER BY p.nombre_corto ASC";

        List<Map<String, Object>> detRows = jdbcTemplate.queryForList(sqlDetalles, req.getNotaVentaIds().toArray());
        if (detRows.isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Las Notas de Venta seleccionadas no contienen productos.");
        }

        List<VentaDetalleDTO> detallesConsolidados = new ArrayList<>();
        String modoAgrupamiento = (req.getAgrupamiento() != null && !req.getAgrupamiento().isBlank()) 
                ? req.getAgrupamiento().toUpperCase() : "AGRUPADO";

        if ("DETALLADO".equals(modoAgrupamiento)) {
            for (Map<String, Object> r : detRows) {
                String numDocNota = (String) r.get("numero_documento");
                String nombreProd = (String) r.get("nombre_corto");
                detallesConsolidados.add(VentaDetalleDTO.builder()
                        .productoId(((Number) r.get("producto_id")).longValue())
                        .productoCodigo(r.get("codigo") != null ? r.get("codigo").toString() : null)
                        .productoNombre(nombreProd + " (NV: " + numDocNota + ")")
                        .unidadAbreviatura(r.get("unidad_abreviatura").toString())
                        .unidadNombre(r.get("unidad_nombre").toString())
                        .cantidad((BigDecimal) r.get("cantidad"))
                        .precioUnitario((BigDecimal) r.get("precio_unitario"))
                        .descuento((BigDecimal) r.get("descuento"))
                        .subtotal((BigDecimal) r.get("subtotal"))
                        .build());
            }
        } else {
            // Modo AGRUPADO: Sumar cantidades y subtotales por producto_id
            Map<Long, VentaDetalleDTO> mapPorProducto = new LinkedHashMap<>();
            for (Map<String, Object> r : detRows) {
                Long prodId = ((Number) r.get("producto_id")).longValue();
                BigDecimal cant = (BigDecimal) r.get("cantidad");
                BigDecimal sub = (BigDecimal) r.get("subtotal");
                BigDecimal desc = (BigDecimal) r.get("descuento");
                BigDecimal precio = (BigDecimal) r.get("precio_unitario");

                if (!mapPorProducto.containsKey(prodId)) {
                    mapPorProducto.put(prodId, VentaDetalleDTO.builder()
                            .productoId(prodId)
                            .productoCodigo(r.get("codigo") != null ? r.get("codigo").toString() : null)
                            .productoNombre(r.get("nombre_corto") != null ? r.get("nombre_corto").toString() : null)
                            .unidadAbreviatura(r.get("unidad_abreviatura").toString())
                            .unidadNombre(r.get("unidad_nombre").toString())
                            .cantidad(cant)
                            .precioUnitario(precio)
                            .descuento(desc)
                            .subtotal(sub)
                            .build());
                } else {
                    VentaDetalleDTO existente = mapPorProducto.get(prodId);
                    BigDecimal nuevaCant = existente.getCantidad().add(cant);
                    BigDecimal nuevoSub = existente.getSubtotal().add(sub);
                    BigDecimal nuevoDesc = (existente.getDescuento() != null ? existente.getDescuento() : BigDecimal.ZERO).add(desc != null ? desc : BigDecimal.ZERO);
                    existente.setCantidad(nuevaCant);
                    existente.setSubtotal(nuevoSub);
                    existente.setDescuento(nuevoDesc);
                    if (nuevaCant.compareTo(BigDecimal.ZERO) > 0) {
                        existente.setPrecioUnitario(nuevoSub.divide(nuevaCant, 4, java.math.RoundingMode.HALF_UP));
                    }
                }
            }
            detallesConsolidados.addAll(mapPorProducto.values());
        }

        // Calcular Subtotal, IGV y Total.
        // OJO: el subtotal almacenado en ventas_detalle es el importe CON IGV (precio de venta).
        // Por eso se obtiene el valor de venta dividiendo entre 1.18 y NO se vuelve a sumar IGV.
        BigDecimal subtotalTotal = BigDecimal.ZERO;
        BigDecimal igvTotal = BigDecimal.ZERO;
        BigDecimal totalFinal = BigDecimal.ZERO;
        for (VentaDetalleDTO det : detallesConsolidados) {
            BigDecimal importeConIgv = det.getSubtotal() != null ? det.getSubtotal() : BigDecimal.ZERO;
            BigDecimal valorVenta = importeConIgv.divide(new BigDecimal("1.18"), 2, java.math.RoundingMode.HALF_UP);
            BigDecimal igvLinea = importeConIgv.subtract(valorVenta).setScale(2, java.math.RoundingMode.HALF_UP);
            subtotalTotal = subtotalTotal.add(valorVenta);
            igvTotal = igvTotal.add(igvLinea);
            totalFinal = totalFinal.add(importeConIgv);
        }
        subtotalTotal = subtotalTotal.setScale(2, java.math.RoundingMode.HALF_UP);
        igvTotal = igvTotal.setScale(2, java.math.RoundingMode.HALF_UP);
        totalFinal = totalFinal.setScale(2, java.math.RoundingMode.HALF_UP);

        // Preparar glosa de observaciones (solo datos para el cliente; el detalle del canje se guarda en ventas_canje_detalle)
        String obs = req.getObservaciones() != null ? req.getObservaciones().trim() : null;
        if (obs != null && obs.isBlank()) {
            obs = null;
        }

        // Configurar condición y medio de pago (son independientes)
        String condicion = req.getCondicionPago() != null ? req.getCondicionPago().trim().toUpperCase() : "";
        if (condicion.isBlank()) {
            // Compatibilidad: antes el medio de pago indicaba la condición
            condicion = "CREDITO".equalsIgnoreCase(req.getMedioPago()) ? "CREDITO" : "CONTADO";
        }
        String medio = req.getMedioPago() != null ? req.getMedioPago().trim().toUpperCase() : "EFECTIVO";
        if ("CREDITO".equals(medio) || "CONTADO".equals(medio)) {
            medio = "EFECTIVO";
        }
        String estadoPago = "CREDITO".equals(condicion) ? "PENDIENTE" : "PAGADO";
        LocalDateTime fechaVenc = null;
        if ("CREDITO".equals(condicion) && req.getDiasCredito() != null && req.getDiasCredito() > 0) {
            fechaVenc = LocalDateTime.now().plusDays(req.getDiasCredito());
        }

        VentaDTO facturaDto = VentaDTO.builder()
                .clienteId(req.getClienteId())
                .tipoComprobante(tipoComp)
                .subtotal(subtotalTotal)
                .descuentoTotal(BigDecimal.ZERO)
                .igv(igvTotal)
                .total(totalFinal)
                .medioPago(medio)
                .estadoPago(estadoPago)
                .fechaVencimiento(fechaVenc)
                .observaciones(obs)
                .vendedor(req.getVendedor() != null ? req.getVendedor() : "SISTEMA")
                .esConsolidada(true) // NO descontará stock nuevamente
                .detalles(detallesConsolidados)
                .build();

        // 4. Registrar la nueva factura
        VentaDTO facturaCreada = registrarVenta(facturaDto);
        Long facturaId = facturaCreada.getId();

        // 5. Actualizar las Notas de Venta a FACTURADO y registrar en la tabla de canje
        for (Long nvId : req.getNotaVentaIds()) {
            jdbcTemplate.update(
                "UPDATE ventas SET estado_facturacion = 'FACTURADO', factura_consolidada_id = ?, estado_pago = 'PAGADO'::estado_pago_enum, observaciones = COALESCE(observaciones, '') || ' [Canjeado a Factura ' || ? || ']' WHERE id = ?",
                facturaId, (facturaCreada.getNumeroComprobante() != null ? facturaCreada.getNumeroComprobante() : ("#" + facturaId)), nvId
            );
            jdbcTemplate.update(
                "INSERT INTO ventas_canje_detalle (factura_id, nota_venta_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                facturaId, nvId
            );
        }

        return facturaCreada;
    }
}
