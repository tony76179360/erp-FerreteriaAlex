package com.alex.erp_backend.modules.caja.service;

import com.alex.erp_backend.modules.administracion.model.Usuario;
import com.alex.erp_backend.modules.administracion.repository.UsuarioRepository;
import com.alex.erp_backend.modules.caja.dto.MovimientoCajaDTO;
import com.alex.erp_backend.modules.caja.dto.MovimientoRequest;
import com.alex.erp_backend.modules.caja.dto.SesionCajaDTO;
import com.alex.erp_backend.modules.caja.mapper.CajaMapper;
import com.alex.erp_backend.modules.caja.model.MovimientoCaja;
import com.alex.erp_backend.modules.caja.model.SesionCaja;
import com.alex.erp_backend.modules.caja.repository.MovimientoCajaRepository;
import com.alex.erp_backend.modules.caja.repository.SesionCajaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.context.event.EventListener;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.jdbc.core.JdbcTemplate;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CajaService {

    private final SesionCajaRepository sesionCajaRepository;
    private final MovimientoCajaRepository movimientoCajaRepository;
    private final UsuarioRepository usuarioRepository;
    private final CajaMapper cajaMapper;
    private final JdbcTemplate jdbcTemplate;

    /**
     * Auto-cierre de caja: se ejecuta al iniciar la aplicación (por si la PC se apagó a las 6pm)
     * y de forma programada cada 10 minutos (para cerrar automáticamente al pasar las 8:00 PM).
     */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 */10 * * * *", zone = "America/Lima")
    @Transactional
    public void verificarYAutoCerrarCajas() {
        try {
            List<SesionCaja> abiertas = sesionCajaRepository.findAllByEstado(SesionCaja.EstadoCaja.ABIERTA);
            if (abiertas == null || abiertas.isEmpty()) return;

            LocalDate hoy = LocalDate.now();
            LocalTime ahora = LocalTime.now();

            for (SesionCaja sesion : abiertas) {
                if (sesion.getFechaApertura() == null) continue;
                LocalDate fechaApertura = sesion.getFechaApertura().toLocalDate();
                boolean esDeDiaAnterior = fechaApertura.isBefore(hoy);
                boolean esDeHoyPasadasLas20 = fechaApertura.isEqual(hoy) && !ahora.isBefore(LocalTime.of(20, 0));

                if (esDeDiaAnterior || esDeHoyPasadasLas20) {
                    cerrarSesionEspecifica(sesion, esDeDiaAnterior);
                }
            }
        } catch (Exception e) {
            System.err.println("⚠️ [CajaService] Error en verificarYAutoCerrarCajas: " + e.getMessage());
        }
    }

    private void cerrarSesionEspecifica(SesionCaja sesion, boolean esDeDiaAnterior) {
        List<MovimientoCaja> movs = movimientoCajaRepository.findBySesionCajaIdOrderByFechaMovimientoDesc(sesion.getId());

        BigDecimal totalIngresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.INGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalEgresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.EGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal saldoFinalCalculado = sesion.getSaldoInicial()
                .add(totalIngresos)
                .subtract(totalEgresos);

        sesion.setEstado(SesionCaja.EstadoCaja.CERRADA);
        sesion.setSaldoFinal(saldoFinalCalculado);

        if (esDeDiaAnterior) {
            LocalDateTime fechaCierreCorte = LocalDateTime.of(sesion.getFechaApertura().toLocalDate(), LocalTime.of(20, 0, 0));
            if (!movs.isEmpty()) {
                LocalDateTime ultimoMov = movs.get(0).getFechaMovimiento();
                if (ultimoMov != null && ultimoMov.isAfter(fechaCierreCorte)) {
                    fechaCierreCorte = ultimoMov.plusMinutes(5);
                }
            }
            sesion.setFechaCierre(fechaCierreCorte);
        } else {
            sesion.setFechaCierre(LocalDateTime.now());
        }

        sesionCajaRepository.save(sesion);
        System.out.println("⏰ [Caja] Sesión #" + sesion.getId() + " auto-cerrada exitosamente. Saldo final calculado: S/ " + saldoFinalCalculado);
    }

    @Transactional
    public SesionCajaDTO getSesionAbierta() {
        verificarYAutoCerrarCajas();
        return sesionCajaRepository.findSesionAbierta()
                .map(cajaMapper::toDto)
                .orElse(null);
    }

    @Transactional
    public SesionCajaDTO abrirCaja(BigDecimal saldoInicial, Long usuarioId) {
        if (sesionCajaRepository.findSesionAbierta().isPresent()) {
            throw new RuntimeException("Ya existe una caja abierta. Debe cerrarla primero.");
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        SesionCaja nuevaSesion = SesionCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .saldoInicial(saldoInicial != null ? saldoInicial : BigDecimal.ZERO)
                .estado(SesionCaja.EstadoCaja.ABIERTA)
                .usuario(usuario)
                .build();

        SesionCaja saved = sesionCajaRepository.save(nuevaSesion);

        // Auto-incorporar ventas huérfanas emitidas previo a la apertura
        try {
            int autoInc = sincronizarVentasHuerfanas(saved);
            if (autoInc > 0) {
                System.out.println("📦 [Caja] Se auto-incorporaron " + autoInc + " ventas previas a la sesión #" + saved.getId());
            }
        } catch (Exception e) {
            System.err.println("⚠️ [Caja] Error al auto-incorporar ventas huérfanas: " + e.getMessage());
        }

        return cajaMapper.toDto(saved);
    }

    @Transactional
    public SesionCajaDTO cerrarCaja() {
        SesionCaja sesionAbierta = sesionCajaRepository.findSesionAbierta()
                .orElseThrow(() -> new RuntimeException("No hay ninguna caja abierta."));

        List<MovimientoCaja> movs = movimientoCajaRepository.findBySesionCajaIdOrderByFechaMovimientoDesc(sesionAbierta.getId());

        BigDecimal totalIngresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.INGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalEgresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.EGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal saldoFinalCalculado = sesionAbierta.getSaldoInicial()
                .add(totalIngresos)
                .subtract(totalEgresos);

        sesionAbierta.setEstado(SesionCaja.EstadoCaja.CERRADA);
        sesionAbierta.setFechaCierre(LocalDateTime.now());
        sesionAbierta.setSaldoFinal(saldoFinalCalculado);

        SesionCaja saved = sesionCajaRepository.save(sesionAbierta);
        return cajaMapper.toDto(saved);
    }

    @Transactional
    public MovimientoCajaDTO registrarMovimiento(MovimientoRequest request) {
        SesionCaja sesionAbierta = sesionCajaRepository.findSesionAbierta()
                .orElseThrow(() -> new RuntimeException("No hay ninguna caja abierta."));

        if (request.getMonto().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("El monto debe ser mayor a cero.");
        }

        MovimientoCaja movimiento = MovimientoCaja.builder()
                .sesionCaja(sesionAbierta)
                .tipoMovimiento(request.getTipoMovimiento())
                .categoria(request.getCategoria())
                .descripcion(request.getDescripcion())
                .monto(request.getMonto())
                .fechaMovimiento(LocalDateTime.now())
                .referenciaId(request.getReferenciaId())
                .build();

        MovimientoCaja saved = movimientoCajaRepository.save(movimiento);
        MovimientoCajaDTO dto = cajaMapper.toDto(saved);
        if (saved.getReferenciaId() != null) {
            try {
                String sql = """
                    SELECT COALESCE(
                        CASE 
                            WHEN sn.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(sn.razon_social), ''), NULLIF(TRIM(CONCAT(COALESCE(sn.nombres, ''), ' ', COALESCE(sn.apellidos, ''))), ''))
                            WHEN v.tipo_comprobante = 'FACTURA' THEN 'Sin Razón Social'
                            WHEN v.id IS NOT NULL THEN 'CLIENTES VARIOS'
                            ELSE NULL
                        END,
                        prov.razon_social
                    ) AS cliente_nombre,
                    COALESCE(sn.numero_documento, prov.numero_documento) AS cliente_documento,
                    COALESCE(v.numero_documento, c.numero_documento) AS numero_documento
                    FROM (SELECT ?::bigint AS ref_id) r
                    LEFT JOIN ventas v ON v.id = r.ref_id
                    LEFT JOIN socios_negocio sn ON v.cliente_id = sn.id
                    LEFT JOIN compras c ON c.id = r.ref_id
                    LEFT JOIN socios_negocio prov ON c.proveedor_id = prov.id
                """;
                jdbcTemplate.query(sql, rs -> {
                    dto.setClienteNombre(rs.getString("cliente_nombre"));
                    dto.setClienteDocumento(rs.getString("cliente_documento"));
                    dto.setNumeroDocumento(rs.getString("numero_documento"));
                }, saved.getReferenciaId());
            } catch (Exception ignored) {}
        }
        return dto;
    }

    @Transactional(readOnly = true)
    public List<MovimientoCajaDTO> getMovimientosBySesion(Long sesionId) {
        String sql = """
            SELECT mc.id, mc.sesion_caja_id, mc.tipo_movimiento, mc.categoria, mc.descripcion,
                   mc.monto, mc.fecha_movimiento, mc.referencia_id,
                   COALESCE(
                       CASE 
                           WHEN sn.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(sn.razon_social), ''), NULLIF(TRIM(CONCAT(COALESCE(sn.nombres, ''), ' ', COALESCE(sn.apellidos, ''))), ''))
                           WHEN v.tipo_comprobante = 'FACTURA' THEN 'Sin Razón Social'
                           WHEN v.id IS NOT NULL THEN 'CLIENTES VARIOS'
                           ELSE NULL
                       END,
                       prov.razon_social
                   ) AS cliente_nombre,
                   COALESCE(sn.numero_documento, prov.numero_documento) AS cliente_documento,
                   COALESCE(v.numero_documento, c.numero_documento) AS numero_documento,
                   v.tipo_comprobante AS tipo_comprobante
            FROM movimientos_caja mc
            LEFT JOIN ventas v ON mc.referencia_id = v.id AND (mc.categoria = 'VENTA' OR mc.categoria = 'OTROS')
            LEFT JOIN socios_negocio sn ON v.cliente_id = sn.id
            LEFT JOIN compras c ON mc.referencia_id = c.id AND mc.categoria = 'COMPRA'
            LEFT JOIN socios_negocio prov ON c.proveedor_id = prov.id
            WHERE mc.sesion_caja_id = ?
            ORDER BY mc.fecha_movimiento DESC
        """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Timestamp ts = rs.getTimestamp("fecha_movimiento");
            return MovimientoCajaDTO.builder()
                    .id(rs.getLong("id"))
                    .sesionCajaId(rs.getLong("sesion_caja_id"))
                    .tipoMovimiento(MovimientoCaja.TipoMovimiento.valueOf(rs.getString("tipo_movimiento")))
                    .categoria(MovimientoCaja.CategoriaMovimiento.valueOf(rs.getString("categoria")))
                    .descripcion(rs.getString("descripcion"))
                    .monto(rs.getBigDecimal("monto"))
                    .fechaMovimiento(ts != null ? ts.toLocalDateTime() : null)
                    .referenciaId(rs.getObject("referencia_id") != null ? rs.getLong("referencia_id") : null)
                    .clienteNombre(rs.getString("cliente_nombre"))
                    .clienteDocumento(rs.getString("cliente_documento"))
                    .numeroDocumento(rs.getString("numero_documento"))
                    .tipoComprobante(rs.getString("tipo_comprobante"))
                    .build();
        }, sesionId);
    }

    @Transactional(readOnly = true)
    public List<SesionCajaDTO> getHistorialSesiones() {
        return sesionCajaRepository.findAllByOrderByFechaAperturaDesc()
                .stream()
                .map(sesion -> {
                    SesionCajaDTO dto = cajaMapper.toDto(sesion);
                    
                    List<MovimientoCaja> movs = movimientoCajaRepository.findBySesionCajaIdOrderByFechaMovimientoDesc(sesion.getId());
                    
                    BigDecimal totalIngresos = movs.stream()
                            .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.INGRESO)
                            .map(MovimientoCaja::getMonto)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    BigDecimal totalEgresos = movs.stream()
                            .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.EGRESO)
                            .map(MovimientoCaja::getMonto)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    dto.setTotalIngresos(totalIngresos);
                    dto.setTotalEgresos(totalEgresos);
                    dto.setCantidadMovimientos(movs.size());
                    
                    if (dto.getSaldoFinal() == null && sesion.getEstado() == SesionCaja.EstadoCaja.ABIERTA) {
                        dto.setSaldoFinal(sesion.getSaldoInicial().add(totalIngresos).subtract(totalEgresos));
                    }
                    
                    return dto;
                })
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public SesionCajaDTO getSesionById(Long id) {
        SesionCaja sesion = sesionCajaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Sesión de caja no encontrada: " + id));
        
        SesionCajaDTO dto = cajaMapper.toDto(sesion);
        List<MovimientoCaja> movs = movimientoCajaRepository.findBySesionCajaIdOrderByFechaMovimientoDesc(id);

        BigDecimal totalIngresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.INGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalEgresos = movs.stream()
                .filter(m -> m.getTipoMovimiento() == MovimientoCaja.TipoMovimiento.EGRESO)
                .map(MovimientoCaja::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        dto.setTotalIngresos(totalIngresos);
        dto.setTotalEgresos(totalEgresos);
        dto.setCantidadMovimientos(movs.size());

        if (dto.getSaldoFinal() == null && sesion.getEstado() == SesionCaja.EstadoCaja.ABIERTA) {
            dto.setSaldoFinal(sesion.getSaldoInicial().add(totalIngresos).subtract(totalEgresos));
        }

        return dto;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getVentasHuerfanas() {
        String sql = """
            SELECT v.id, v.tipo_comprobante, v.numero_documento, v.total, v.medio_pago, v.created_at
            FROM ventas v
            LEFT JOIN movimientos_caja mc ON v.id = mc.referencia_id AND mc.categoria = 'VENTA'
            WHERE mc.id IS NULL 
              AND v.estado = 'EMITIDO' 
              AND v.estado_pago = 'PAGADO'
              -- Las notas canjeadas no representan un cobro: el ingreso corresponde a su factura.
              AND COALESCE(v.estado_facturacion, '') <> 'FACTURADO'
              AND v.factura_consolidada_id IS NULL
            ORDER BY v.created_at ASC
        """;
        return jdbcTemplate.queryForList(sql);
    }

    @Transactional
    public int sincronizarVentasHuerfanas(SesionCaja sesion) {
        if (sesion == null) return 0;
        List<Map<String, Object>> huerfanas = getVentasHuerfanas();
        if (huerfanas.isEmpty()) return 0;

        for (Map<String, Object> v : huerfanas) {
            Long ventaId = ((Number) v.get("id")).longValue();
            String numDoc = (String) v.get("numero_documento");
            String medioPago = (String) v.get("medio_pago");
            BigDecimal total = (BigDecimal) v.get("total");
            Timestamp createdAt = (Timestamp) v.get("created_at");

            MovimientoCaja mov = MovimientoCaja.builder()
                    .sesionCaja(sesion)
                    .tipoMovimiento(MovimientoCaja.TipoMovimiento.INGRESO)
                    .categoria(MovimientoCaja.CategoriaMovimiento.VENTA)
                    .descripcion("Venta " + numDoc + " (" + (medioPago != null ? medioPago : "EFECTIVO") + ") [Previa a apertura]")
                    .monto(total)
                    .fechaMovimiento(createdAt != null ? createdAt.toLocalDateTime() : LocalDateTime.now())
                    .referenciaId(ventaId)
                    .build();
            movimientoCajaRepository.save(mov);
        }
        return huerfanas.size();
    }

    @Transactional
    public int sincronizarVentasHuerfanasSesionActual() {
        SesionCaja sesionAbierta = sesionCajaRepository.findSesionAbierta()
                .orElseThrow(() -> new RuntimeException("No hay ninguna caja abierta actualmente para sincronizar."));
        return sincronizarVentasHuerfanas(sesionAbierta);
    }
}

