package com.alex.erp_backend.modules.reportes.service;

import com.alex.erp_backend.modules.reportes.dto.ReporteInventarioDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteMasVendidosDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteKardexDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteStockBajoDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteResumenTransaccionesDTO;
import com.alex.erp_backend.modules.reportes.dto.ReporteRendimientoDTO;
import com.alex.erp_backend.modules.reportes.dto.RendimientoPuntoDTO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class ReporteService {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    public ReporteInventarioDTO getResumenInventario() {
        String sql = "SELECT " +
                "(SELECT COUNT(*) FROM productos WHERE activo = true) as total_productos, " +
                "(SELECT COUNT(*) FROM categorias WHERE activo = true) as total_categorias, " +
                "(SELECT COUNT(*) FROM marcas WHERE activo = true) as total_marcas, " +
                "(SELECT COALESCE(SUM(stock_actual * costo_actual), 0) FROM productos WHERE activo = true) as valor_total, " +
                "(SELECT COUNT(*) FROM productos WHERE activo = true AND stock_actual <= stock_minimo) as stock_bajo";
                
        return jdbcTemplate.queryForObject(sql, (rs, rowNum) -> 
            ReporteInventarioDTO.builder()
                .totalProductos(rs.getLong("total_productos"))
                .totalCategorias(rs.getLong("total_categorias"))
                .totalMarcas(rs.getLong("total_marcas"))
                .valorTotalInventario(rs.getBigDecimal("valor_total"))
                .productosStockBajo(rs.getLong("stock_bajo"))
                .build()
        );
    }

    public List<ReporteMasVendidosDTO> getMasVendidos(String fechaInicio, String fechaFin, int limit) {
        String sql = "SELECT p.id, p.codigo, p.nombre_corto, c.nombre as categoria, " +
                     "COUNT(DISTINCT v.id) as veces_vendido, " +
                     "SUM(vd.cantidad) as cantidad_vendida, " +
                     "SUM(vd.subtotal) as monto_generado " +
                     "FROM ventas_detalle vd " +
                     "JOIN ventas v ON vd.venta_id = v.id " +
                     "JOIN productos p ON vd.producto_id = p.id " +
                     "LEFT JOIN categorias c ON p.categoria_id = c.id " +
                     "WHERE v.estado != 'ANULADO' " +
                     (fechaInicio != null ? "AND DATE(v.fecha_emision) >= ? " : "") +
                     (fechaFin != null ? "AND DATE(v.fecha_emision) <= ? " : "") +
                     "GROUP BY p.id, p.codigo, p.nombre_corto, c.nombre " +
                     "ORDER BY veces_vendido DESC, cantidad_vendida DESC " +
                     "LIMIT ?";

        Object[] params;
        if (fechaInicio != null && fechaFin != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaInicio), java.sql.Date.valueOf(fechaFin), limit };
        } else if (fechaInicio != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaInicio), limit };
        } else if (fechaFin != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaFin), limit };
        } else {
            params = new Object[]{ limit };
        }

        return jdbcTemplate.query(sql, (rs, rowNum) -> 
            ReporteMasVendidosDTO.builder()
                .productoId(rs.getLong("id"))
                .codigo(rs.getString("codigo"))
                .nombre(rs.getString("nombre_corto"))
                .categoria(rs.getString("categoria"))
                .vecesVendido(rs.getLong("veces_vendido"))
                .cantidadVendida(rs.getBigDecimal("cantidad_vendida"))
                .montoTotalGenerado(rs.getBigDecimal("monto_generado"))
                .build()
        , params);
    }

    public List<ReporteKardexDTO> getKardex(Long productoId, String fechaInicio, String fechaFin) {
        return getKardex(productoId, fechaInicio, fechaFin, null, null, 1000);
    }

    public List<ReporteKardexDTO> getKardex(Long productoId, String fechaInicio, String fechaFin, String tipoMovimiento, String search, Integer limit) {
        StringBuilder sql = new StringBuilder(
            "SELECT m.id, m.created_at, m.tipo_movimiento, m.cantidad, m.stock_anterior, " +
            "m.stock_nuevo, m.costo_unitario, COALESCE(NULLIF(m.referencia, ''), m.observacion) AS referencia, m.producto_id, " +
            "p.codigo as producto_codigo, p.nombre_corto as producto_nombre " +
            "FROM movimientos_inventario m " +
            "JOIN productos p ON m.producto_id = p.id " +
            "WHERE 1=1 "
        );

        List<Object> params = new ArrayList<>();

        if (productoId != null) {
            sql.append("AND m.producto_id = ? ");
            params.add(productoId);
        }

        if (fechaInicio != null && !fechaInicio.trim().isEmpty()) {
            sql.append("AND DATE(m.created_at) >= ? ");
            params.add(java.sql.Date.valueOf(fechaInicio.trim()));
        }

        if (fechaFin != null && !fechaFin.trim().isEmpty()) {
            sql.append("AND DATE(m.created_at) <= ? ");
            params.add(java.sql.Date.valueOf(fechaFin.trim()));
        }

        if (tipoMovimiento != null && !tipoMovimiento.trim().isEmpty() && !tipoMovimiento.equalsIgnoreCase("TODOS")) {
            sql.append("AND m.tipo_movimiento::text = ? ");
            params.add(tipoMovimiento.trim().toUpperCase());
        }

        if (search != null && !search.trim().isEmpty()) {
            String term = "%" + search.trim().toLowerCase() + "%";
            sql.append("AND (LOWER(p.codigo) LIKE ? OR LOWER(p.nombre_corto) LIKE ? OR LOWER(COALESCE(NULLIF(m.referencia, ''), m.observacion, '')) LIKE ?) ");
            params.add(term);
            params.add(term);
            params.add(term);
        }

        sql.append("ORDER BY m.created_at DESC, m.id DESC ");

        int maxRows = (limit != null && limit > 0) ? limit : 1000;
        sql.append("LIMIT ?");
        params.add(maxRows);

        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> 
            ReporteKardexDTO.builder()
                .id(rs.getLong("id"))
                .fecha(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null)
                .tipoMovimiento(rs.getString("tipo_movimiento"))
                .cantidad(rs.getBigDecimal("cantidad"))
                .stockAnterior(rs.getBigDecimal("stock_anterior"))
                .stockResultante(rs.getBigDecimal("stock_nuevo"))
                .costoUnitario(rs.getBigDecimal("costo_unitario"))
                .referencia(rs.getString("referencia"))
                .productoId(rs.getLong("producto_id"))
                .productoCodigo(rs.getString("producto_codigo"))
                .productoNombre(rs.getString("producto_nombre"))
                .build()
        , params.toArray());
    }

    public List<ReporteStockBajoDTO> getStockBajo() {
        return getStockBajo(30);
    }

    public List<ReporteStockBajoDTO> getStockBajo(Integer dias) {
        int diasAnalisis = (dias != null && dias > 0) ? dias : 30;
        Timestamp fechaDesde = Timestamp.valueOf(LocalDateTime.now().minusDays(diasAnalisis));

        String sql = "SELECT p.id, p.codigo, p.nombre_corto, c.nombre as categoria, m.nombre as marca, " +
                     "COALESCE(u.abreviatura, u.nombre, 'UND') as unidad, p.ubicacion, " +
                     "p.stock_actual, p.stock_minimo, p.stock_maximo, p.costo_actual, p.precio_venta, " +
                     "COALESCE(vr.cantidad_reciente, 0) as cantidad_vendida_periodo, " +
                     "COALESCE(vt.cantidad_total, 0) as cantidad_vendida_total, " +
                     "COALESCE(vt.veces_vendido, 0) as veces_vendido, " +
                     "vt.ultima_venta " +
                     "FROM productos p " +
                     "LEFT JOIN categorias c ON p.categoria_id = c.id " +
                     "LEFT JOIN marcas m ON p.marca_id = m.id " +
                     "LEFT JOIN unidades u ON p.unidad_id = u.id " +
                     "LEFT JOIN ( " +
                     "    SELECT vd.producto_id, SUM(vd.cantidad) as cantidad_reciente " +
                     "    FROM ventas_detalle vd " +
                     "    JOIN ventas v ON vd.venta_id = v.id " +
                     "    WHERE v.estado != 'ANULADO' AND v.fecha_emision >= ? " +
                     "    GROUP BY vd.producto_id " +
                     ") vr ON vr.producto_id = p.id " +
                     "LEFT JOIN ( " +
                     "    SELECT vd.producto_id, SUM(vd.cantidad) as cantidad_total, " +
                     "           COUNT(DISTINCT v.id) as veces_vendido, MAX(v.fecha_emision) as ultima_venta " +
                     "    FROM ventas_detalle vd " +
                     "    JOIN ventas v ON vd.venta_id = v.id " +
                     "    WHERE v.estado != 'ANULADO' " +
                     "    GROUP BY vd.producto_id " +
                     ") vt ON vt.producto_id = p.id " +
                     "WHERE p.activo = true AND p.stock_actual <= p.stock_minimo " +
                     "ORDER BY COALESCE(vr.cantidad_reciente, 0) DESC, (p.stock_minimo - p.stock_actual) DESC, p.stock_actual ASC";

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            BigDecimal stockActual = rs.getBigDecimal("stock_actual") != null ? rs.getBigDecimal("stock_actual") : BigDecimal.ZERO;
            BigDecimal stockMinimo = rs.getBigDecimal("stock_minimo") != null ? rs.getBigDecimal("stock_minimo") : BigDecimal.ZERO;
            BigDecimal stockMaximo = rs.getBigDecimal("stock_maximo") != null ? rs.getBigDecimal("stock_maximo") : BigDecimal.ZERO;
            BigDecimal costoActual = rs.getBigDecimal("costo_actual") != null ? rs.getBigDecimal("costo_actual") : BigDecimal.ZERO;
            BigDecimal precioVenta = rs.getBigDecimal("precio_venta") != null ? rs.getBigDecimal("precio_venta") : BigDecimal.ZERO;
            BigDecimal cantidadVendidaPeriodo = rs.getBigDecimal("cantidad_vendida_periodo") != null ? rs.getBigDecimal("cantidad_vendida_periodo") : BigDecimal.ZERO;
            BigDecimal cantidadVendidaTotal = rs.getBigDecimal("cantidad_vendida_total") != null ? rs.getBigDecimal("cantidad_vendida_total") : BigDecimal.ZERO;
            long vecesVendido = rs.getLong("veces_vendido");
            Timestamp ultimaVentaTs = rs.getTimestamp("ultima_venta");
            LocalDateTime ultimaVenta = ultimaVentaTs != null ? ultimaVentaTs.toLocalDateTime() : null;

            BigDecimal deficit = stockMinimo.subtract(stockActual);
            if (deficit.compareTo(BigDecimal.ZERO) < 0) {
                deficit = BigDecimal.ZERO;
            }
            BigDecimal costoReposicion = deficit.multiply(costoActual);

            // Clasificación de rotación:
            // ALTA: Vendido más de 10 unidades en el período o vendido al menos 4 veces
            // MEDIA: Vendido al menos 1 unidad en el período o vendido alguna vez
            // BAJA: Sin ventas recientes ni históricas significativas
            String nivelRotacion;
            if (cantidadVendidaPeriodo.compareTo(BigDecimal.valueOf(10)) >= 0 || vecesVendido >= 4) {
                nivelRotacion = "ALTA";
            } else if (cantidadVendidaPeriodo.compareTo(BigDecimal.ZERO) > 0 || vecesVendido > 0) {
                nivelRotacion = "MEDIA";
            } else {
                nivelRotacion = "BAJA";
            }

            return ReporteStockBajoDTO.builder()
                .productoId(rs.getLong("id"))
                .codigo(rs.getString("codigo"))
                .nombre(rs.getString("nombre_corto"))
                .categoria(rs.getString("categoria"))
                .marca(rs.getString("marca"))
                .unidad(rs.getString("unidad"))
                .ubicacion(rs.getString("ubicacion"))
                .stockActual(stockActual)
                .stockMinimo(stockMinimo)
                .stockMaximo(stockMaximo)
                .costoActual(costoActual)
                .precioVenta(precioVenta)
                .deficit(deficit)
                .cantidadVendidaPeriodo(cantidadVendidaPeriodo)
                .cantidadVendidaTotal(cantidadVendidaTotal)
                .vecesVendido(vecesVendido)
                .ultimaVenta(ultimaVenta)
                .nivelRotacion(nivelRotacion)
                .costoReposicion(costoReposicion)
                .build();
        }, fechaDesde);
    }

    public ReporteResumenTransaccionesDTO getResumenVentas(String fechaInicio, String fechaFin) {
        String subqueryPagado = "SELECT COALESCE(SUM(v2.total), 0) FROM ventas v2 WHERE v2.estado != 'ANULADO' AND v2.estado_pago = 'PAGADO' " +
                (fechaInicio != null ? "AND DATE(v2.fecha_pago) >= ? " : "") +
                (fechaFin != null ? "AND DATE(v2.fecha_pago) <= ? " : "");

        String sql = "SELECT COUNT(*) as cantidad, " +
                     "COALESCE(SUM(total), 0) as monto_total, " +
                     "(" + subqueryPagado + ") as monto_pagado, " +
                     "COALESCE(SUM(CASE WHEN estado_pago = 'PENDIENTE' THEN total ELSE 0 END), 0) as monto_pendiente " +
                     "FROM ventas WHERE estado != 'ANULADO' " +
                     (fechaInicio != null ? "AND DATE(fecha_emision) >= ? " : "") +
                     (fechaFin != null ? "AND DATE(fecha_emision) <= ? " : "");

        List<Object> params = new ArrayList<>();
        if (fechaInicio != null) params.add(java.sql.Date.valueOf(fechaInicio));
        if (fechaFin != null) params.add(java.sql.Date.valueOf(fechaFin));
        if (fechaInicio != null) params.add(java.sql.Date.valueOf(fechaInicio));
        if (fechaFin != null) params.add(java.sql.Date.valueOf(fechaFin));

        return jdbcTemplate.queryForObject(sql, (rs, rowNum) -> 
            ReporteResumenTransaccionesDTO.builder()
                .cantidadTransacciones(rs.getLong("cantidad"))
                .montoTotal(rs.getBigDecimal("monto_total"))
                .montoPagado(rs.getBigDecimal("monto_pagado"))
                .montoPendiente(rs.getBigDecimal("monto_pendiente"))
                .build()
        , params.toArray());
    }

    public ReporteResumenTransaccionesDTO getResumenCompras(String fechaInicio, String fechaFin) {
        String sql = "SELECT COUNT(*) as cantidad, " +
                     "COALESCE(SUM(total), 0) as monto_total, " +
                     "0 as monto_pagado, " +
                     "COALESCE(SUM(total), 0) as monto_pendiente " +
                     "FROM compras WHERE estado != 'ANULADO' " +
                     (fechaInicio != null ? "AND DATE(fecha_emision) >= ? " : "") +
                     (fechaFin != null ? "AND DATE(fecha_emision) <= ? " : "");

        Object[] params;
        if (fechaInicio != null && fechaFin != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaInicio), java.sql.Date.valueOf(fechaFin) };
        } else if (fechaInicio != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaInicio) };
        } else if (fechaFin != null) {
            params = new Object[]{ java.sql.Date.valueOf(fechaFin) };
        } else {
            params = new Object[]{};
        }

        return jdbcTemplate.queryForObject(sql, (rs, rowNum) -> 
            ReporteResumenTransaccionesDTO.builder()
                .cantidadTransacciones(rs.getLong("cantidad"))
                .montoTotal(rs.getBigDecimal("monto_total"))
                .montoPagado(rs.getBigDecimal("monto_pagado"))
                .montoPendiente(rs.getBigDecimal("monto_pendiente"))
                .build()
        , params);
    }

    public ReporteRendimientoDTO getRendimientoVentas() {
        String sqlSemana = "SELECT " +
                "d.fecha_dia, " +
                "EXTRACT(ISODOW FROM d.fecha_dia) as day_of_week, " +
                "COALESCE(SUM(v.total), 0) as total_ventas " +
                "FROM ( " +
                "    SELECT current_date - i as fecha_dia " +
                "    FROM generate_series(6, 0, -1) as i " +
                ") d " +
                "LEFT JOIN ventas v ON DATE(v.fecha_pago) = d.fecha_dia AND v.estado != 'ANULADO' AND v.estado_pago = 'PAGADO' " +
                "GROUP BY d.fecha_dia, day_of_week " +
                "ORDER BY d.fecha_dia ASC";

        String[] diasNombres = {"", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"};

        List<RendimientoPuntoDTO> semana = jdbcTemplate.query(sqlSemana, (rs, rowNum) -> 
            RendimientoPuntoDTO.builder()
                .name(diasNombres[rs.getInt("day_of_week")])
                .ventas(rs.getBigDecimal("total_ventas"))
                .build()
        );

        String sqlMes = "SELECT " +
                "w.week_num, " +
                "COALESCE(SUM(v.total), 0) as total_ventas " +
                "FROM ( " +
                "    SELECT generate_series(1, CEIL(EXTRACT(DAY FROM current_date) / 7.0)::int) as week_num " +
                ") w " +
                "LEFT JOIN ventas v ON CEIL(EXTRACT(DAY FROM v.fecha_pago) / 7.0)::int = w.week_num " +
                "                   AND DATE_TRUNC('month', v.fecha_pago) = DATE_TRUNC('month', current_date) " +
                "                   AND DATE(v.fecha_pago) <= current_date " +
                "                   AND v.estado != 'ANULADO' " +
                "                   AND v.estado_pago = 'PAGADO' " +
                "GROUP BY w.week_num " +
                "ORDER BY w.week_num ASC";

        List<RendimientoPuntoDTO> mes = jdbcTemplate.query(sqlMes, (rs, rowNum) -> 
            RendimientoPuntoDTO.builder()
                .name("Sem " + rs.getInt("week_num"))
                .ventas(rs.getBigDecimal("total_ventas"))
                .build()
        );

        return ReporteRendimientoDTO.builder()
                .semana(semana)
                .mes(mes)
                .build();
    }
}
