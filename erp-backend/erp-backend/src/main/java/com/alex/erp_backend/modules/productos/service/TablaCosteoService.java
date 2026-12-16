package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.TablaCosteoDTO;
import com.alex.erp_backend.modules.productos.dto.TablaCosteoItemDTO;
import com.alex.erp_backend.modules.productos.dto.ImportarFacturaCosteoRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.alex.erp_backend.modules.productos.model.*;
import com.alex.erp_backend.modules.productos.repository.*;
import com.alex.erp_backend.modules.socios.model.SocioNegocio;
import com.alex.erp_backend.modules.socios.repository.SocioNegocioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TablaCosteoService {

    private final TablaCosteoRepository tablaCosteoRepository;
    private final TablaCosteoItemRepository tablaCosteoItemRepository;
    private final ProductoRepository productoRepository;
    private final CategoriaRepository categoriaRepository;
    private final MarcaRepository marcaRepository;
    private final UnidadRepository unidadRepository;
    private final SocioNegocioRepository socioNegocioRepository;
    private final FacturaCosteoRepository facturaCosteoRepository;

    private static final Pattern PAREN_CODE_PATTERN = Pattern.compile("\\(([A-Za-z0-9\\-_\\.]{3,30})\\)");

    @Transactional(readOnly = true)
    public List<TablaCosteoDTO> findAllSummaries() {
        Map<Long, Integer> countsByTablaId = new HashMap<>();
        for (Object[] row : tablaCosteoItemRepository.countItemsGroupByTablaId()) {
            if (row[0] != null && row[1] != null) {
                countsByTablaId.put(((Number) row[0]).longValue(), ((Number) row[1]).intValue());
            }
        }
        return tablaCosteoRepository.findByActivoTrueOrderByOrdenAscIdAsc().stream()
                .map(t -> toSummaryDTO(t, countsByTablaId.getOrDefault(t.getId(), 0)))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public TablaCosteoDTO findById(Long id) {
        TablaCosteo tabla = tablaCosteoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Tabla de costeo no encontrada con ID: " + id));
        List<Producto> catalogo = productoRepository.findByActivoTrue();
        return toDTO(tabla, true, catalogo);
    }

    @Transactional(readOnly = true)
    public List<TablaCosteoItemDTO> findItemsByProductoId(Long productoId) {
        return tablaCosteoItemRepository.findByProductoId(productoId).stream()
                .filter(i -> i.getTablaCosteo() != null && Boolean.TRUE.equals(i.getTablaCosteo().getActivo()))
                .map(i -> toItemDTO(i, null, null))
                .collect(Collectors.toList());
    }

    @Transactional
    public TablaCosteoDTO createOrUpdateTabla(TablaCosteoDTO dto) {
        TablaCosteo tabla;
        if (dto.getId() != null) {
            tabla = tablaCosteoRepository.findById(dto.getId())
                    .orElseThrow(() -> new RuntimeException("Tabla de costeo no encontrada"));
        } else {
            tabla = new TablaCosteo();
            long count = tablaCosteoRepository.count();
            tabla.setOrden((int) count + 1);
        }

        tabla.setNombre(dto.getNombre() != null ? dto.getNombre().trim() : "NUEVA TABLA");
        if (dto.getProveedorId() != null) {
            SocioNegocio prov = socioNegocioRepository.findById(dto.getProveedorId()).orElse(null);
            tabla.setProveedor(prov);
        } else {
            tabla.setProveedor(null);
        }

        tabla.setMoneda(dto.getMoneda() != null ? dto.getMoneda() : "PEN");
        tabla.setFactorIgv(dto.getFactorIgv() != null && dto.getFactorIgv().compareTo(BigDecimal.ZERO) > 0
                ? dto.getFactorIgv() : new BigDecimal("1.1800"));
        tabla.setTipoCambio(dto.getTipoCambio() != null && dto.getTipoCambio().compareTo(BigDecimal.ZERO) > 0
                ? dto.getTipoCambio() : new BigDecimal("1.0000"));
        tabla.setFactorGanancia(dto.getFactorGanancia() != null && dto.getFactorGanancia().compareTo(BigDecimal.ZERO) > 0
                ? dto.getFactorGanancia() : new BigDecimal("1.4000"));
        tabla.setTipoRedondeo(dto.getTipoRedondeo() != null ? dto.getTipoRedondeo() : "ENTERO_SUPERIOR");
        tabla.setCostoIncluyeIgv(dto.getCostoIncluyeIgv() != null ? dto.getCostoIncluyeIgv() : true);
        tabla.setAutoSincronizar(false);
        tabla.setActivo(true);

        TablaCosteo saved = tablaCosteoRepository.save(tabla);

        // Recalcular todos los items de la tabla (solo cálculo de referencia, sin modificar el ERP)
        if (saved.getItems() != null && !saved.getItems().isEmpty()) {
            for (TablaCosteoItem item : saved.getItems()) {
                recalcularItem(saved, item);
            }
            tablaCosteoRepository.save(saved);
        }

        List<Producto> catalogo = productoRepository.findByActivoTrue();
        return toDTO(saved, true, catalogo);
    }

    @Transactional
    public void deleteTabla(Long id) {
        TablaCosteo tabla = tablaCosteoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Tabla de costeo no encontrada"));
        tabla.setActivo(false);
        tablaCosteoRepository.save(tabla);
    }

    @Transactional
    public TablaCosteoItemDTO saveItem(Long tablaId, TablaCosteoItemDTO dto) {
        TablaCosteo tabla = tablaCosteoRepository.findById(tablaId)
                .orElseThrow(() -> new RuntimeException("Tabla de costeo no encontrada"));

        TablaCosteoItem item;
        if (dto.getId() != null) {
            item = tablaCosteoItemRepository.findById(dto.getId())
                    .orElseThrow(() -> new RuntimeException("Fila de costeo no encontrada"));
        } else {
            item = new TablaCosteoItem();
            item.setTablaCosteo(tabla);
            item.setOrden(tabla.getItems() != null ? tabla.getItems().size() + 1 : 1);
        }

        item.setFechaCompra(dto.getFechaCompra());
        item.setCantidad(dto.getCantidad() != null && dto.getCantidad().compareTo(BigDecimal.ZERO) > 0
                ? dto.getCantidad() : BigDecimal.ONE);

        String desc = dto.getDescripcionProveedor() != null ? dto.getDescripcionProveedor().trim() : "";
        item.setDescripcionProveedor(desc);

        String codProv = dto.getCodigoProveedor();
        if ((codProv == null || codProv.isBlank()) && !desc.isEmpty()) {
            codProv = extraerCodigoParentesis(desc);
        }
        item.setCodigoProveedor(codProv);

        item.setPrecioLote(dto.getPrecioLote() != null ? dto.getPrecioLote() : BigDecimal.ZERO);
        item.setFactorGananciaCustom(dto.getFactorGananciaCustom());
        item.setPrecioManual(dto.getPrecioManual());

        recalcularItem(tabla, item);
        TablaCosteoItem savedItem = tablaCosteoItemRepository.save(item);

        List<Producto> catalogo = productoRepository.findByActivoTrue();
        Map<String, Producto> porCodigo = new HashMap<>();
        Map<String, Producto> porNombre = new HashMap<>();
        indexarCatalogo(catalogo, porCodigo, porNombre);

        return toItemDTO(savedItem, porCodigo, porNombre);
    }

    @Transactional
    public void deleteItem(Long itemId) {
        tablaCosteoItemRepository.deleteById(itemId);
    }

    @Transactional
    public TablaCosteoItemDTO vincularProducto(Long itemId, Long productoId) {
        TablaCosteoItem item = tablaCosteoItemRepository.findById(itemId)
                .orElseThrow(() -> new RuntimeException("Fila no encontrada"));

        if (productoId != null) {
            Producto producto = productoRepository.findById(productoId)
                    .orElseThrow(() -> new RuntimeException("Producto no encontrado"));
            item.setProducto(producto);
        } else {
            item.setProducto(null);
        }

        TablaCosteoItem saved = tablaCosteoItemRepository.save(item);
        return toItemDTO(saved, null, null);
    }

    @Transactional
    public TablaCosteoItemDTO crearProductoDesdeItem(Long itemId, Long categoriaId, Long marcaId, Long unidadId) {
        TablaCosteoItem item = tablaCosteoItemRepository.findById(itemId)
                .orElseThrow(() -> new RuntimeException("Fila no encontrada"));
        return toItemDTO(item, null, null);
    }

    @Transactional
    public Map<String, Object> autoVincularYCrearEnTabla(Long tablaId, boolean crearNoEncontrados) {
        TablaCosteo tabla = tablaCosteoRepository.findById(tablaId)
                .orElseThrow(() -> new RuntimeException("Tabla de costeo no encontrada"));
        List<Producto> catalogo = productoRepository.findByActivoTrue();
        Map<String, Object> result = new HashMap<>();
        result.put("tabla", toDTO(tabla, true, catalogo));
        return result;
    }

    @Transactional
    public List<TablaCosteoDTO> importarTablasExcel(List<TablaCosteoDTO> tablasImportadas, boolean autoVincular, boolean crearFaltantes) {
        List<TablaCosteoDTO> resultado = new ArrayList<>();
        int ordenBase = (int) tablaCosteoRepository.count();

        for (TablaCosteoDTO tabDto : tablasImportadas) {
            if (tabDto.getNombre() == null || tabDto.getNombre().isBlank()) continue;
            String nombreHoja = tabDto.getNombre().trim();

            Optional<TablaCosteo> existenteOpt = tablaCosteoRepository.findFirstByNombreIgnoreCaseAndActivoTrue(nombreHoja);
            TablaCosteo tabla;
            if (existenteOpt.isPresent()) {
                tabla = existenteOpt.get();
                // La actualización de Excel conserva las filas históricas procedentes de facturas.
                tabla.getItems().removeIf(item -> item.getFactura() == null);
            } else {
                tabla = new TablaCosteo();
                tabla.setNombre(nombreHoja);
                tabla.setOrden(++ordenBase);
            }

            BigDecimal tipoCambio = tabDto.getTipoCambio() != null && tabDto.getTipoCambio().compareTo(BigDecimal.ZERO) > 0
                    ? tabDto.getTipoCambio() : BigDecimal.ONE;
            tabla.setTipoCambio(tipoCambio);
            tabla.setMoneda(tipoCambio.compareTo(new BigDecimal("1.05")) > 0 ? "USD" : (tabDto.getMoneda() != null ? tabDto.getMoneda() : "PEN"));
            tabla.setFactorIgv(tabDto.getFactorIgv() != null && tabDto.getFactorIgv().compareTo(BigDecimal.ZERO) > 0
                    ? tabDto.getFactorIgv() : new BigDecimal("1.1800"));
            tabla.setFactorGanancia(tabDto.getFactorGanancia() != null && tabDto.getFactorGanancia().compareTo(BigDecimal.ZERO) > 0
                    ? tabDto.getFactorGanancia() : new BigDecimal("1.4000"));
            tabla.setTipoRedondeo(tabDto.getTipoRedondeo() != null ? tabDto.getTipoRedondeo() : "ENTERO_SUPERIOR");
            tabla.setCostoIncluyeIgv(true);
            tabla.setAutoSincronizar(false);
            tabla.setActivo(true);

            TablaCosteo savedTabla = tablaCosteoRepository.save(tabla);

            if (tabDto.getItems() != null) {
                int rowOrder = 1;
                for (TablaCosteoItemDTO itemDto : tabDto.getItems()) {
                    if (itemDto.getDescripcionProveedor() == null || itemDto.getDescripcionProveedor().trim().isEmpty()) {
                        continue;
                    }
                    String desc = itemDto.getDescripcionProveedor().trim();
                    String codProv = itemDto.getCodigoProveedor();
                    if (codProv == null || codProv.isBlank()) {
                        codProv = extraerCodigoParentesis(desc);
                    }

                    TablaCosteoItem item = TablaCosteoItem.builder()
                            .tablaCosteo(savedTabla)
                            .fechaCompra(itemDto.getFechaCompra())
                            .cantidad(itemDto.getCantidad() != null && itemDto.getCantidad().compareTo(BigDecimal.ZERO) > 0
                                    ? itemDto.getCantidad() : BigDecimal.ONE)
                            .descripcionProveedor(desc.length() > 300 ? desc.substring(0, 300) : desc)
                            .codigoProveedor(codProv)
                            .precioLote(itemDto.getPrecioLote() != null ? itemDto.getPrecioLote() : BigDecimal.ZERO)
                            .factorGananciaCustom(itemDto.getFactorGananciaCustom())
                            .precioManual(itemDto.getPrecioManual())
                            .orden(rowOrder++)
                            .build();

                    recalcularItem(savedTabla, item);
                    savedTabla.getItems().add(item);
                }
            }

            savedTabla = tablaCosteoRepository.save(savedTabla);
            resultado.add(toDTO(savedTabla, false, null));
        }

        return resultado;
    }

    @Transactional
    public TablaCosteoDTO importarFactura(ImportarFacturaCosteoRequest req) {
        String ruc = req.getProveedorRuc() != null ? req.getProveedorRuc().trim() : "";
        String numero = req.getNumero() != null ? req.getNumero().trim().toUpperCase(Locale.ROOT) : "";
        String nombre = req.getProveedorNombre() != null ? req.getProveedorNombre().trim() : "";
        if (!ruc.matches("\\d{11}") || !numero.matches("[A-Z0-9]{1,4}-\\d{1,8}")
                || nombre.isBlank() || nombre.length() > 200 || req.getFecha() == null
                || !Set.of("PEN", "USD").contains(req.getMoneda() != null ? req.getMoneda() : "")
                || req.getTipoCambio() == null || req.getTipoCambio().signum() <= 0
                || req.getItems() == null || req.getItems().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Completa proveedor, RUC, factura, fecha, moneda, tipo de cambio y productos.");
        }
        // Normalizar correlativo: F001-1 y F001-00000001 son el mismo comprobante.
        String[] partes = numero.split("-");
        numero = partes[0] + "-" + String.format("%08d", Long.parseLong(partes[1]));
        if (facturaCosteoRepository.existsByProveedorRucAndNumero(ruc, numero)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta factura del proveedor ya fue importada a las tablas de precios.");
        }
        TablaCosteo tabla;
        if (req.getTablaId() != null) {
            tabla = tablaCosteoRepository.findById(req.getTablaId())
                    .filter(t -> Boolean.TRUE.equals(t.getActivo()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tabla no encontrada."));
        } else {
            String nombreTabla = req.getNombreTabla() != null ? req.getNombreTabla().trim() : "";
            if (nombreTabla.isBlank() || nombreTabla.length() > 100) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ingresa el nombre de la nueva tabla (máximo 100 caracteres).");
            }
            tabla = new TablaCosteo();
            tabla.setNombre(nombreTabla);
            if (req.isUsarFactoresTabla() && req.getFactorIgv() != null) {
                if (req.getFactorIgv().compareTo(BigDecimal.ONE) < 0 || req.getFactorIgv().compareTo(new BigDecimal("3")) > 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa el factor IGV de la nueva tabla.");
                }
                tabla.setFactorIgv(req.getFactorIgv());
            }
            socioNegocioRepository.findByNumeroDocumento(ruc).ifPresent(tabla::setProveedor);
            tabla.setMoneda(req.getMoneda());
            tabla.setTipoCambio("PEN".equals(req.getMoneda()) ? BigDecimal.ONE : req.getTipoCambio());
            tabla.setAutoSincronizar(false);
            if (req.getFactorGanancia() != null && req.getFactorGanancia().signum() > 0) {
                tabla.setFactorGanancia(req.getFactorGanancia());
            }
            tabla.setOrden((int) tablaCosteoRepository.count() + 1);
            tabla = tablaCosteoRepository.save(tabla);
        }
        FacturaCosteo factura = new FacturaCosteo();
        factura.setTablaCosteo(tabla);
        factura.setProveedorRuc(ruc);
        factura.setProveedorNombre(nombre);
        factura.setNumero(numero);
        factura.setFecha(req.getFecha());
        factura.setMoneda(req.getMoneda());
        factura.setTipoCambio("PEN".equals(req.getMoneda()) ? BigDecimal.ONE : req.getTipoCambio());
        factura.setArchivoOrigen(req.getArchivoOrigen() != null
                ? req.getArchivoOrigen().substring(0, Math.min(255, req.getArchivoOrigen().length())) : null);
        facturaCosteoRepository.saveAndFlush(factura);
        int orden = tabla.getItems().size();
        for (TablaCosteoItemDTO dto : req.getItems()) {
            // El importe total de la línea ya incluye impuestos y descuentos.
            // Mantener compatibilidad con importaciones anteriores que enviaban neto y factor IGV.
            BigDecimal importe = dto.getImporteTotalFactura() != null ? dto.getImporteTotalFactura() : dto.getPrecioLote();
            BigDecimal factorIgv = dto.getImporteTotalFactura() != null ? BigDecimal.ONE : dto.getFactorIgvFactura();
            BigDecimal ganancia = dto.getFactorGananciaCustom();
            if (req.isUsarFactoresTabla()) {
                // Igual que el Excel: importe neto / cantidad × IGV tabla × cambio × ganancia tabla.
                importe = dto.getPrecioLote();
                factorIgv = tabla.getFactorIgv();
                ganancia = tabla.getFactorGanancia();
            }
            if (dto.getCantidad() == null || dto.getCantidad().signum() <= 0
                    || importe == null || importe.signum() < 0
                    || dto.getDescripcionProveedor() == null || dto.getDescripcionProveedor().isBlank()
                    || dto.getDescripcionProveedor().length() > 300
                    || (dto.getCodigoProveedor() != null && dto.getCodigoProveedor().length() > 60)
                    || factorIgv == null || factorIgv.compareTo(BigDecimal.ONE) < 0
                    || factorIgv.compareTo(new BigDecimal("3")) > 0
                    || (dto.getFactorGananciaCustom() != null && dto.getFactorGananciaCustom().signum() <= 0)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa descripción, cantidad, precio e impuestos de cada fila.");
            }
            TablaCosteoItem item = TablaCosteoItem.builder()
                    .tablaCosteo(tabla).factura(factura).factorIgvFactura(factorIgv)
                    .fechaCompra(req.getFecha().toString()).cantidad(dto.getCantidad())
                    .descripcionProveedor(dto.getDescripcionProveedor().trim()).codigoProveedor(dto.getCodigoProveedor())
                    .precioLote(importe.setScale(4, RoundingMode.HALF_UP))
                    .factorGananciaCustom(ganancia).orden(++orden).build();
            if (dto.getProductoId() != null) {
                item.setProducto(productoRepository.findById(dto.getProductoId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Producto vinculado no encontrado.")));
            }
            recalcularItem(tabla, item);
            tabla.getItems().add(item);
        }
        tablaCosteoRepository.saveAndFlush(tabla);
        return toDTO(tabla, true, productoRepository.findByActivoTrue());
    }

    public void recalcularItem(TablaCosteo tabla, TablaCosteoItem item) {
        BigDecimal cantidad = (item.getCantidad() != null && item.getCantidad().compareTo(BigDecimal.ZERO) > 0)
                ? item.getCantidad() : BigDecimal.ONE;
        BigDecimal precioLote = (item.getPrecioLote() != null && item.getPrecioLote().compareTo(BigDecimal.ZERO) >= 0)
                ? item.getPrecioLote() : BigDecimal.ZERO;

        BigDecimal igv = (tabla.getFactorIgv() != null && tabla.getFactorIgv().compareTo(BigDecimal.ZERO) > 0)
                ? tabla.getFactorIgv() : new BigDecimal("1.1800");
        BigDecimal tc = (tabla.getTipoCambio() != null && tabla.getTipoCambio().compareTo(BigDecimal.ZERO) > 0)
                ? tabla.getTipoCambio() : BigDecimal.ONE;
        if (item.getFactura() != null) {
            tc = item.getFactura().getTipoCambio();
            igv = item.getFactorIgvFactura();
        }
        BigDecimal ganancia = (item.getFactorGananciaCustom() != null && item.getFactorGananciaCustom().compareTo(BigDecimal.ZERO) > 0)
                ? item.getFactorGananciaCustom()
                : ((tabla.getFactorGanancia() != null && tabla.getFactorGanancia().compareTo(BigDecimal.ZERO) > 0)
                    ? tabla.getFactorGanancia() : new BigDecimal("1.4000"));

        BigDecimal costoUnitarioOrigen = precioLote.divide(cantidad, 8, RoundingMode.HALF_UP);
        BigDecimal costoUnitarioSolesSinIgv = costoUnitarioOrigen.multiply(tc);
        BigDecimal costoUnitarioSolesConIgv = costoUnitarioSolesSinIgv.multiply(igv);

        BigDecimal costoGuardar = Boolean.FALSE.equals(tabla.getCostoIncluyeIgv())
                ? costoUnitarioSolesSinIgv.setScale(4, RoundingMode.HALF_UP)
                : costoUnitarioSolesConIgv.setScale(4, RoundingMode.HALF_UP);
        item.setCostoUnitarioSoles(costoGuardar);

        BigDecimal precioCalculado = costoUnitarioSolesConIgv.multiply(ganancia).setScale(5, RoundingMode.HALF_UP);
        item.setPrecioCalculado(precioCalculado);

        if (item.getPrecioManual() != null && item.getPrecioManual().compareTo(BigDecimal.ZERO) > 0) {
            item.setPrecioRedondeado(item.getPrecioManual().setScale(2, RoundingMode.HALF_UP));
        } else if (precioCalculado.compareTo(BigDecimal.ZERO) <= 0) {
            item.setPrecioRedondeado(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        } else {
            String modo = tabla.getTipoRedondeo() != null ? tabla.getTipoRedondeo() : "ENTERO_SUPERIOR";
            BigDecimal redondeado;
            switch (modo) {
                case "MEDIO_SOL_SUPERIOR":
                    redondeado = precioCalculado.multiply(new BigDecimal("2"))
                            .setScale(0, RoundingMode.CEILING)
                            .divide(new BigDecimal("2"), 2, RoundingMode.HALF_UP);
                    break;
                case "ENTERO_CERCANO":
                    redondeado = precioCalculado.setScale(0, RoundingMode.HALF_UP).setScale(2, RoundingMode.HALF_UP);
                    break;
                case "EXACTO_2_DEC":
                    redondeado = precioCalculado.setScale(2, RoundingMode.HALF_UP);
                    break;
                case "ENTERO_SUPERIOR":
                default:
                    BigDecimal ajustado = precioCalculado.subtract(new BigDecimal("0.00001"));
                    if (ajustado.compareTo(BigDecimal.ZERO) < 0) ajustado = precioCalculado;
                    redondeado = ajustado.setScale(0, RoundingMode.CEILING).setScale(2, RoundingMode.HALF_UP);
                    break;
            }
            item.setPrecioRedondeado(redondeado);
        }
    }

    private void indexarCatalogo(List<Producto> catalogo, Map<String, Producto> porCodigo, Map<String, Producto> porNombre) {
        if (catalogo == null) return;
        for (Producto p : catalogo) {
            if (p.getCodigo() != null && !p.getCodigo().isBlank()) {
                porCodigo.put(p.getCodigo().trim().toUpperCase(), p);
            }
            if (p.getNombreCorto() != null && !p.getNombreCorto().isBlank()) {
                porNombre.put(normalizarTexto(p.getNombreCorto()), p);
                String sinParen = p.getNombreCorto().replaceAll("\\([^)]*\\)", "").trim();
                if (!sinParen.isEmpty()) {
                    porNombre.putIfAbsent(normalizarTexto(sinParen), p);
                }
                String codParen = extraerCodigoParentesis(p.getNombreCorto());
                if (codParen != null) {
                    porCodigo.putIfAbsent(codParen.toUpperCase(), p);
                }
            }
        }
    }

    private Producto buscarMatchParaComparacion(TablaCosteoItem item, Map<String, Producto> porCodigo, Map<String, Producto> porNombre) {
        if (item.getProducto() != null) {
            return item.getProducto();
        }
        if (porCodigo == null || porNombre == null) {
            return null;
        }
        if (item.getCodigoProveedor() != null && !item.getCodigoProveedor().isBlank()) {
            Producto m = porCodigo.get(item.getCodigoProveedor().trim().toUpperCase());
            if (m != null) return m;
        }
        if (item.getDescripcionProveedor() != null && !item.getDescripcionProveedor().isBlank()) {
            String codParen = extraerCodigoParentesis(item.getDescripcionProveedor());
            if (codParen != null) {
                Producto m = porCodigo.get(codParen.toUpperCase());
                if (m != null) return m;
            }
            String norm = normalizarTexto(item.getDescripcionProveedor());
            Producto m = porNombre.get(norm);
            if (m != null) return m;

            String sinParen = normalizarTexto(item.getDescripcionProveedor().replaceAll("\\([^)]*\\)", ""));
            if (!sinParen.isEmpty()) {
                m = porNombre.get(sinParen);
                if (m != null) return m;
            }
        }
        return null;
    }

    private String extraerCodigoParentesis(String texto) {
        if (texto == null) return null;
        Matcher m = PAREN_CODE_PATTERN.matcher(texto);
        String lastMatch = null;
        while (m.find()) {
            lastMatch = m.group(1).trim();
        }
        return lastMatch;
    }

    private String normalizarTexto(String s) {
        if (s == null) return "";
        return s.trim().toUpperCase().replaceAll("\\s+", " ");
    }

    private TablaCosteoDTO toSummaryDTO(TablaCosteo t, int totalItems) {
        return TablaCosteoDTO.builder()
                .id(t.getId())
                .nombre(t.getNombre())
                .proveedorId(t.getProveedor() != null ? t.getProveedor().getId() : null)
                .proveedorNombre(t.getProveedor() != null ? t.getProveedor().getRazonSocial() : null)
                .moneda(t.getMoneda())
                .factorIgv(t.getFactorIgv())
                .tipoCambio(t.getTipoCambio())
                .factorGanancia(t.getFactorGanancia())
                .tipoRedondeo(t.getTipoRedondeo())
                .costoIncluyeIgv(t.getCostoIncluyeIgv())
                .autoSincronizar(false)
                .orden(t.getOrden())
                .activo(t.getActivo())
                .totalItems(totalItems)
                .itemsVinculados(0)
                .updatedAt(t.getUpdatedAt())
                .build();
    }

    private TablaCosteoDTO toDTO(TablaCosteo t, boolean includeItems, List<Producto> catalogo) {
        List<TablaCosteoItem> items = t.getItems() != null ? t.getItems() : List.of();
        int total = items.size();

        TablaCosteoDTO.TablaCosteoDTOBuilder builder = TablaCosteoDTO.builder()
                .id(t.getId())
                .nombre(t.getNombre())
                .proveedorId(t.getProveedor() != null ? t.getProveedor().getId() : null)
                .proveedorNombre(t.getProveedor() != null ? t.getProveedor().getRazonSocial() : null)
                .moneda(t.getMoneda())
                .factorIgv(t.getFactorIgv())
                .tipoCambio(t.getTipoCambio())
                .factorGanancia(t.getFactorGanancia())
                .tipoRedondeo(t.getTipoRedondeo())
                .costoIncluyeIgv(t.getCostoIncluyeIgv())
                .autoSincronizar(false)
                .orden(t.getOrden())
                .activo(t.getActivo())
                .totalItems(total)
                .itemsVinculados(0)
                .updatedAt(t.getUpdatedAt());

        if (includeItems) {
            Map<String, Producto> porCodigo = new HashMap<>();
            Map<String, Producto> porNombre = new HashMap<>();
            indexarCatalogo(catalogo, porCodigo, porNombre);

            builder.items(items.stream()
                    .map(i -> toItemDTO(i, porCodigo, porNombre))
                    .collect(Collectors.toList()));
        }

        return builder.build();
    }

    private TablaCosteoItemDTO toItemDTO(TablaCosteoItem i, Map<String, Producto> porCodigo, Map<String, Producto> porNombre) {
        Producto p = buscarMatchParaComparacion(i, porCodigo, porNombre);
        return TablaCosteoItemDTO.builder()
                .id(i.getId())
                .tablaCosteoId(i.getTablaCosteo() != null ? i.getTablaCosteo().getId() : null)
                .tablaCosteoNombre(i.getTablaCosteo() != null ? i.getTablaCosteo().getNombre() : null)
                .productoId(p != null ? p.getId() : null)
                .productoCodigo(p != null ? p.getCodigo() : null)
                .productoNombreCorto(p != null ? p.getNombreCorto() : null)
                .productoPrecioVentaActual(p != null ? p.getPrecioVenta() : null)
                .productoCostoActual(p != null ? p.getCostoActual() : null)
                .productoStockActual(p != null ? p.getStockActual() : null)
                .fechaCompra(i.getFechaCompra())
                .cantidad(i.getCantidad())
                .descripcionProveedor(i.getDescripcionProveedor())
                .codigoProveedor(i.getCodigoProveedor())
                .numeroFactura(i.getFactura() != null ? i.getFactura().getNumero() : null)
                .proveedorRuc(i.getFactura() != null ? i.getFactura().getProveedorRuc() : null)
                .proveedorNombre(i.getFactura() != null ? i.getFactura().getProveedorNombre() : null)
                .monedaFactura(i.getFactura() != null ? i.getFactura().getMoneda() : null)
                .tipoCambioFactura(i.getFactura() != null ? i.getFactura().getTipoCambio() : null)
                .factorIgvFactura(i.getFactorIgvFactura())
                .archivoOrigen(i.getFactura() != null ? i.getFactura().getArchivoOrigen() : null)
                .precioLote(i.getPrecioLote())
                .importeTotalFactura(i.getFactura() != null
                        ? i.getPrecioLote().multiply(i.getFactorIgvFactura()).setScale(4, RoundingMode.HALF_UP) : null)
                .factorGananciaCustom(i.getFactorGananciaCustom())
                .costoUnitarioSoles(i.getCostoUnitarioSoles())
                .precioCalculado(i.getPrecioCalculado())
                .precioRedondeado(i.getPrecioRedondeado())
                .precioManual(i.getPrecioManual())
                .orden(i.getOrden())
                .updatedAt(i.getUpdatedAt())
                .build();
    }
}
