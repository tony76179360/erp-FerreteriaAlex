package com.alex.erp_backend.modules.productos.service;

import com.alex.erp_backend.modules.productos.dto.ProductoDTO;
import com.alex.erp_backend.modules.productos.mapper.ProductoMapper;
import com.alex.erp_backend.modules.productos.model.Categoria;
import com.alex.erp_backend.modules.productos.model.Marca;
import com.alex.erp_backend.modules.productos.model.Producto;
import com.alex.erp_backend.modules.productos.model.Unidad;
import com.alex.erp_backend.modules.productos.model.Atributo;
import com.alex.erp_backend.modules.productos.repository.CategoriaRepository;
import com.alex.erp_backend.modules.productos.repository.MarcaRepository;
import com.alex.erp_backend.modules.productos.repository.ProductoRepository;
import com.alex.erp_backend.modules.productos.repository.UnidadRepository;
import com.alex.erp_backend.modules.inventario.repository.MovimientoInventarioRepository;
import com.alex.erp_backend.modules.inventario.model.MovimientoInventario;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final CategoriaRepository categoriaRepository;
    private final MarcaRepository marcaRepository;
    private final UnidadRepository unidadRepository;
    private final com.alex.erp_backend.modules.productos.repository.AtributoRepository atributoRepository;
    private final MovimientoInventarioRepository movimientoInventarioRepository;
    private final ProductoMapper productoMapper;

    @Transactional(readOnly = true)
    public List<ProductoDTO> findAll() {
        return productoRepository.findAll().stream()
                .map(productoMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<ProductoDTO> findPaged(int page, int size, String search, Long categoriaId, Long marcaId, Boolean activo) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size, org.springframework.data.domain.Sort.by("id").descending());
        String searchParam = (search != null && !search.trim().isEmpty()) ? search.trim() : null;
        org.springframework.data.domain.Page<Producto> pageResult = productoRepository.findPagedWithFilters(searchParam, categoriaId, marcaId, activo, pageable);
        return pageResult.map(productoMapper::toDTO);
    }

    @Transactional(readOnly = true)
    public ProductoDTO findById(Long id) {
        return productoRepository.findById(id)
                .map(productoMapper::toDTO)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado con ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<ProductoDTO> findActivos() {
        return productoRepository.findByActivoTrue().stream()
                .map(productoMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ProductoDTO> findCompatibles(Long id) {
        Producto existing = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

        // El configurador de kit de accesorios aplica estrictamente a pernos
        boolean esPerno = false;
        if (existing.getCategoria() != null && existing.getCategoria().getNombre() != null) {
            String catNombre = existing.getCategoria().getNombre().toLowerCase();
            if (catNombre.contains("perno")) {
                esPerno = true;
            }
        }
        if (!esPerno && existing.getNombreCorto() != null) {
            if (existing.getNombreCorto().toLowerCase().contains("perno")) {
                esPerno = true;
            }
        }

        if (!esPerno) {
            return List.of(); // Si no es un perno, no se activa el kit
        }

        String diametro = null;
        String material = null;
        String grado = null;
        String rosca = null;

        if (existing.getAtributos() != null) {
            for (com.alex.erp_backend.modules.productos.model.ProductoAtributo pa : existing.getAtributos()) {
                if (pa.getAtributo() != null && pa.getAtributo().getNombre() != null) {
                    String attrName = pa.getAtributo().getNombre().toLowerCase().trim();
                    Long attrId = pa.getAtributo().getId();
                    if ((attrId != null && attrId == 2L) || attrName.contains("diametro") || attrName.contains("diámetro")) {
                        diametro = pa.getValor() != null ? pa.getValor().trim() : null;
                    } else if ((attrId != null && attrId == 1L) || "material".equals(attrName)) {
                        material = pa.getValor() != null ? pa.getValor().trim() : null;
                    } else if ((attrId != null && attrId == 10L) || "grado".equals(attrName)) {
                        grado = pa.getValor() != null ? pa.getValor().trim() : null;
                    } else if ((attrId != null && (attrId == 4L || attrId == 9L)) || attrName.contains("rosca")) {
                        rosca = pa.getValor() != null ? pa.getValor().trim() : null;
                    }
                }
            }
        }

        String nombreCorto = existing.getNombreCorto() != null ? existing.getNombreCorto().toUpperCase().trim() : "";
        String codigoPerno = existing.getCodigo() != null ? existing.getCodigo().toUpperCase().trim() : "";

        // Si el diámetro no vino como atributo estructurado, deducirlo del nombre o código
        if (diametro == null || diametro.isBlank()) {
            diametro = parseDiameter(nombreCorto, codigoPerno);
        }

        if (diametro == null || diametro.isBlank()) {
            return List.of(); // Si no tiene diámetro identificable, no hay compatibles automáticos
        }

        // Limpiar diámetro para búsqueda (quitar comillas, espacios extras)
        String cleanDiam = diametro.replace("\"", "").replace("'", "").replace("pulg", "").trim();
        String altDiam = cleanDiam;
        if (cleanDiam.toUpperCase().startsWith("M")) {
            altDiam = cleanDiam.substring(1); // M6 -> 6
        } else if (cleanDiam.matches("^\\d+$")) {
            altDiam = "M" + cleanDiam; // 6 -> M6
        }

        // Determinar si el perno es Inoxidable
        boolean isInox = (material != null && material.toUpperCase().contains("INOX"))
                || (grado != null && grado.toUpperCase().contains("INOX"))
                || nombreCorto.contains("INOX")
                || nombreCorto.contains("AC.INOX");

        // Determinar si el perno es Rosca Fina (RF / UNF / NF)
        boolean isRF = false;
        if (rosca != null) {
            String r = rosca.toUpperCase().trim();
            if (r.equals("RF") || r.contains("FINA") || r.equals("UNF") || r.equals("NF")) {
                isRF = true;
            }
        }
        if (!isRF && !nombreCorto.isEmpty()) {
            if (nombreCorto.matches(".*\\b(RF|UNF|NF)\\b.*") || nombreCorto.contains("ROSCA FINA") || nombreCorto.contains("FINA")) {
                isRF = true;
            }
        }
        if (!isRF && !codigoPerno.isEmpty()) {
            if (codigoPerno.contains("-RF-") || codigoPerno.contains("-RF") || codigoPerno.contains("RF-") || codigoPerno.endsWith("RF") || codigoPerno.contains("UNF")) {
                isRF = true;
            }
        }

                // Determinar si es Perno Coche o Zincado (Grado 2 / Comercial)
        boolean isZinc = (material != null && (material.toUpperCase().contains("ZINC") || material.toUpperCase().contains("ZIN")))
                || nombreCorto.contains("ZINC")
                || nombreCorto.contains("ZIN")
                || codigoPerno.contains("ZIN");

        boolean isCoche = nombreCorto.contains("COCHE")
                || codigoPerno.startsWith("COC")
                || (existing.getCategoria() != null && existing.getCategoria().getNombre() != null 
                    && existing.getCategoria().getNombre().toUpperCase().contains("COCHE"));

        // Determinar el grado objetivo del perno si no es Inox
        String gradoTarget = null;
        if (!isInox) {
            if (grado != null && !grado.isBlank()) {
                gradoTarget = grado.trim();
            } else if (nombreCorto.contains("G8") || nombreCorto.contains("8.8") || nombreCorto.contains("10.9") || nombreCorto.contains("GRADO 8")) {
                gradoTarget = "8";
            } else if (nombreCorto.contains("G5") || nombreCorto.contains("GRADO 5")) {
                gradoTarget = "5";
            } else if (nombreCorto.contains("G2") || nombreCorto.contains("GRADO 2") || isCoche || isZinc) {
                // Pernos Coche y pernos Zincados comerciales usan tuerca estándar Grado 2 (G2)
                gradoTarget = "2";
            } else {
                gradoTarget = "8"; // Grado 8 por defecto para pernos negros de alta resistencia estándar/RF
            }
        }

        List<Producto> candidates = productoRepository.findAccessoriesByDiametro(id, cleanDiam, altDiam);

        // Seleccionar 1 tuerca (coincidente estricta con rosca RF o normal y grado), 1 anillo plano y 1 anillo de presión
                Producto selectedTuerca = selectBestTuerca(candidates, isInox, gradoTarget, isRF, isZinc);
        Producto selectedTuercaTeflon = selectBestTuercaTeflon(candidates, isInox, isRF);
        Producto selectedPlano = selectBestPlano(candidates, isInox, isZinc);
        Producto selectedPresion = selectBestPresion(candidates, isInox, isZinc);

        List<Producto> result = new ArrayList<>();
        if (selectedTuerca != null) result.add(selectedTuerca);
        if (selectedTuercaTeflon != null) result.add(selectedTuercaTeflon);
        if (selectedPlano != null) result.add(selectedPlano);
        if (selectedPresion != null) result.add(selectedPresion);

        return result.stream()
                .sorted((p1, p2) -> Integer.compare(getAccessoryScore(p1), getAccessoryScore(p2)))
                .map(productoMapper::toDTO)
                .collect(Collectors.toList());
    }

    private String parseDiameter(String nombreCorto, String codigo) {
        if (nombreCorto != null && !nombreCorto.isBlank()) {
            // Dimensiones con multiplicador 'x' o '*', ej: "1/4x1", "5/16 x 2", "M6 x 25", "1 1/2 x 3"
            java.util.regex.Pattern pDim = java.util.regex.Pattern.compile(
                "(\\d+\\s+\\d+/\\d+|\\d+/\\d+|M\\d+|\\d+(?:\\.\\d+)?)\\s*(?:\"|''|pulg)?\\s*[*xX]", 
                java.util.regex.Pattern.CASE_INSENSITIVE);
            java.util.regex.Matcher mDim = pDim.matcher(nombreCorto);
            if (mDim.find()) {
                return mDim.group(1).trim();
            }

            // Métrica explícita: M3, M4, M5, M6, M8, M10, M12, etc.
            java.util.regex.Pattern pMetric = java.util.regex.Pattern.compile(
                "\\b(M\\d{1,2})\\b", 
                java.util.regex.Pattern.CASE_INSENSITIVE);
            java.util.regex.Matcher mMetric = pMetric.matcher(nombreCorto);
            if (mMetric.find()) {
                return mMetric.group(1).toUpperCase().trim();
            }

            // Fracciones de pulgada conocidas
            String[] inchDiameters = {
                "1 1/2", "1 1/4", "1 1/8", "5/16", "7/16", "9/16", "3/16", "5/32", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "1/8"
            };
            for (String inch : inchDiameters) {
                if (nombreCorto.contains(inch)) {
                    return inch;
                }
            }
        }

        if (codigo != null && !codigo.isBlank()) {
            // Códigos milimétricos: PER-6-25-..., PER-M6-...
            java.util.regex.Pattern pCodMetric = java.util.regex.Pattern.compile(
                "PER-(?:M)?(\\d{1,2})-", 
                java.util.regex.Pattern.CASE_INSENSITIVE);
            java.util.regex.Matcher mCodMetric = pCodMetric.matcher(codigo);
            if (mCodMetric.find()) {
                return "M" + mCodMetric.group(1);
            }
            // Códigos en pulgadas: PER-14-..., PER-516-..., PER-38-..., PER-HEX-RF-141...
            if (codigo.contains("14") || codigo.contains("1-4")) return "1/4";
            if (codigo.contains("516") || codigo.contains("5-16")) return "5/16";
            if (codigo.contains("38") || codigo.contains("3-8")) return "3/8";
            if (codigo.contains("716") || codigo.contains("7-16")) return "7/16";
            if (codigo.contains("12") || codigo.contains("1-2")) return "1/2";
            if (codigo.contains("916") || codigo.contains("9-16")) return "9/16";
            if (codigo.contains("58") || codigo.contains("5-8")) return "5/8";
            if (codigo.contains("34") || codigo.contains("3-4")) return "3/4";
            if (codigo.contains("78") || codigo.contains("7-8")) return "7/8";
        }

        return null;
    }

        private Producto selectBestTuerca(List<Producto> candidates, boolean isInox, String gradoTarget, boolean isRF, boolean isZinc) {
        List<Producto> tuercas = candidates.stream()
                .filter(p -> {
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
                    String cat = (p.getCategoria() != null && p.getCategoria().getNombre() != null ? p.getCategoria().getNombre() : "").toLowerCase();
                    return cat.contains("tuerca") || name.contains("tuerca");
                })
                .filter(p -> isInox == isProductInox(p))
                .filter(p -> isRF == isProductRF(p))
                .collect(Collectors.toList());

        if (tuercas.isEmpty()) {
            return null; // Si no hay tuerca compatible con esa rosca, no devolver una de paso incompatible
        }

        if (isInox) {
            return tuercas.stream()
                    .max(Comparator.comparingInt(p -> {
                        int score = 0;
                        String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toUpperCase();
                        if (name.contains("HEX") && !name.contains("TEFLON")) score += 50;
                        return score;
                    }))
                    .orElse(tuercas.get(0));
        }

        String cleanTarget = gradoTarget != null ? gradoTarget.trim().toUpperCase().replace("G", "") : "2";

        return tuercas.stream()
                .max(Comparator.comparingInt(p -> {
                    int score = 0;
                    String grade = getProductGrade(p);
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toUpperCase();
                    boolean isHex = name.contains("HEX") && !name.contains("TEFLON");
                    boolean prodZinc = isProductZinc(p);

                    if (isHex) score += 50;

                    if (grade != null) {
                        String cleanGrade = grade.trim().toUpperCase().replace("G", "");
                        if (cleanGrade.equals(cleanTarget)) {
                            score += 300;
                        } else {
                            score -= 200;
                        }
                    }
                    if (name.contains("G" + cleanTarget) || name.contains("GRADO " + cleanTarget)) {
                        score += 200;
                    }

                    // Coincidencia estricta de acabado Zinc vs Negro/Alta Resistencia
                    if (isZinc) {
                        if (prodZinc) score += 250;
                        if (name.contains("ZINC") || name.contains("ZIN")) score += 200;
                        if ("2".equals(cleanTarget) && ("2".equals(grade) || name.contains("G2"))) score += 200;
                        // Castigar tuercas G8 o negras si el perno es Zincado
                        if (name.contains("G8") || "8".equals(grade) || name.contains("RC-G8") || name.contains("NEGR") || name.contains("PAV")) {
                            score -= 600;
                        }
                    } else if ("8".equals(cleanTarget)) {
                        // Castigar tuercas G2 o zincadas si el perno es Grado 8
                        if ("2".equals(grade) || name.contains("G2") || prodZinc) {
                            score -= 400;
                        }
                        if (name.contains("G8") || "8".equals(grade) || name.contains("RC-G8")) {
                            score += 250;
                        }
                    }

                    if (name.contains("TEFLON") || name.contains("MARIPOSA") || name.contains("CIEGA")) {
                        score -= 300;
                    }

                    // Priorizar tuercas con stock disponible
                    if (p.getStockActual() != null && p.getStockActual().compareTo(java.math.BigDecimal.ZERO) > 0) {
                        score += 50;
                    }

                    return score;
                }))
                .orElse(tuercas.get(0));
    }

    private Producto selectBestTuercaTeflon(List<Producto> candidates, boolean isInox, boolean isRF) {
        List<Producto> teflonCandidates = candidates.stream()
                .filter(p -> {
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
                    String desc = (p.getDescripcion() != null ? p.getDescripcion() : "").toLowerCase();
                    String cod = (p.getCodigo() != null ? p.getCodigo() : "").toLowerCase();
                    return name.contains("teflon") || desc.contains("teflon") || cod.contains("tef");
                })
                .filter(p -> isInox == isProductInox(p))
                .filter(p -> isRF == isProductRF(p))
                .collect(Collectors.toList());

        if (teflonCandidates.isEmpty()) {
            return null;
        }

        if (isInox) {
            return teflonCandidates.stream()
                    .max(Comparator.comparingInt(p -> {
                        String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toUpperCase();
                        int score = 0;
                        if (name.contains("INOX")) score += 50;
                        return score;
                    }))
                    .orElse(teflonCandidates.get(0));
        }

        return teflonCandidates.stream()
                .max(Comparator.comparingInt(p -> {
                    int score = 0;
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toUpperCase();
                    if (name.contains("ZIN") || name.contains("ZINC")) score += 50;
                    if (p.getStockActual() != null && p.getStockActual().compareTo(java.math.BigDecimal.ZERO) > 0) score += 30;
                    return score;
                }))
                .orElse(teflonCandidates.get(0));
    }

        private Producto selectBestPlano(List<Producto> candidates, boolean isInox, boolean isZinc) {
        List<Producto> planos = candidates.stream()
                .filter(p -> {
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
                    return name.contains("plano") || name.contains("plana");
                })
                .filter(p -> isInox == isProductInox(p))
                .collect(Collectors.toList());

        if (planos.isEmpty()) return null;
        if (isInox) return planos.get(0);

        return planos.stream()
                .max(Comparator.comparingInt(p -> {
                    int score = 0;
                    boolean prodZinc = isProductZinc(p);
                    if (isZinc && prodZinc) score += 200;
                    if (!isZinc && !prodZinc) score += 200;
                    if (p.getStockActual() != null && p.getStockActual().compareTo(java.math.BigDecimal.ZERO) > 0) score += 30;
                    return score;
                }))
                .orElse(planos.get(0));
    }

        private Producto selectBestPresion(List<Producto> candidates, boolean isInox, boolean isZinc) {
        List<Producto> presiones = candidates.stream()
                .filter(p -> {
                    String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
                    return name.contains("presion") || name.contains("presión") || name.contains("grower");
                })
                .filter(p -> isInox == isProductInox(p))
                .collect(Collectors.toList());

        if (presiones.isEmpty()) return null;
        if (isInox) return presiones.get(0);

        return presiones.stream()
                .max(Comparator.comparingInt(p -> {
                    int score = 0;
                    boolean prodZinc = isProductZinc(p);
                    if (isZinc && prodZinc) score += 200;
                    if (!isZinc && !prodZinc) score += 200;
                    if (p.getStockActual() != null && p.getStockActual().compareTo(java.math.BigDecimal.ZERO) > 0) score += 30;
                    return score;
                }))
                .orElse(presiones.get(0));
    }

    private boolean isProductRF(Producto p) {
        if (p.getCodigo() != null) {
            String c = p.getCodigo().toUpperCase();
            if (c.contains("-RF-") || c.contains("-RF") || c.contains("RF-") || c.endsWith("RF") || c.contains("UNF")) {
                return true;
            }
        }
        if (p.getNombreCorto() != null) {
            String n = p.getNombreCorto().toUpperCase();
            if (n.matches(".*\\b(RF|UNF|NF)\\b.*") || n.contains("ROSCA FINA") || n.contains("FINA")) {
                return true;
            }
        }
        if (p.getAtributos() != null) {
            for (com.alex.erp_backend.modules.productos.model.ProductoAtributo pa : p.getAtributos()) {
                if (pa.getAtributo() != null && pa.getAtributo().getNombre() != null) {
                    String attr = pa.getAtributo().getNombre().toLowerCase().trim();
                    Long attrId = pa.getAtributo().getId();
                    if ((attrId != null && (attrId == 4L || attrId == 9L)) || attr.contains("rosca")) {
                        if (pa.getValor() != null) {
                            String v = pa.getValor().toUpperCase().trim();
                            if (v.equals("RF") || v.contains("FINA") || v.equals("UNF") || v.equals("NF")) {
                                return true;
                            }
                        }
                    }
                }
            }
        }
        return false;
    }

        private boolean isProductInox(Producto p) {
        if (p.getNombreCorto() != null) {
            String n = p.getNombreCorto().toLowerCase();
            if (n.contains("inox") || n.contains("ac.inox") || n.contains("inoxidable")) {
                return true;
            }
        }
        if (p.getAtributos() != null) {
            for (com.alex.erp_backend.modules.productos.model.ProductoAtributo pa : p.getAtributos()) {
                if (pa.getValor() != null && pa.getValor().toUpperCase().contains("INOX")) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean isProductZinc(Producto p) {
        if (p.getNombreCorto() != null) {
            String n = p.getNombreCorto().toUpperCase();
            if (n.contains("ZINC") || n.contains("ZIN")) return true;
        }
        if (p.getCodigo() != null && p.getCodigo().toUpperCase().contains("ZIN")) {
            return true;
        }
        if (p.getDescripcion() != null && p.getDescripcion().toUpperCase().contains("ZINC")) {
            return true;
        }
        if (p.getAtributos() != null) {
            for (com.alex.erp_backend.modules.productos.model.ProductoAtributo pa : p.getAtributos()) {
                if (pa.getValor() != null && pa.getValor().toUpperCase().contains("ZINC")) {
                    return true;
                }
            }
        }
        return false;
    }

    private String getProductGrade(Producto p) {
        if (p.getAtributos() != null) {
            for (com.alex.erp_backend.modules.productos.model.ProductoAtributo pa : p.getAtributos()) {
                if (pa.getAtributo() != null && pa.getAtributo().getNombre() != null) {
                    if ("grado".equalsIgnoreCase(pa.getAtributo().getNombre().trim())) {
                        if (pa.getValor() != null) {
                            return pa.getValor().trim();
                        }
                    }
                }
            }
        }
        if (p.getNombreCorto() != null) {
            String n = p.getNombreCorto().toUpperCase();
            if (n.contains("G8") || n.contains("8.8") || n.contains("GRADO 8")) return "8";
            if (n.contains("G2") || n.contains("GRADO 2")) return "2";
            if (n.contains("G5") || n.contains("GRADO 5")) return "5";
            if (n.contains("INOX")) return "INOX";
        }
        return null;
    }

    private int getAccessoryScore(Producto p) {
        String n = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
        if (n.contains("tuerca")) return n.contains("teflon") ? 2 : 1;
        if (n.contains("plano") || n.contains("plana")) return 3;
        if (n.contains("presion") || n.contains("grower") || n.contains("presi")) return 4;
        return 5;
    }

    private int getAccessoryScoreOld(Producto p) {
        String name = (p.getNombreCorto() != null ? p.getNombreCorto() : "").toLowerCase();
        String cat = (p.getCategoria() != null && p.getCategoria().getNombre() != null ? p.getCategoria().getNombre() : "").toLowerCase();
        if (cat.contains("tuerca") || name.contains("tuerca")) {
            return 1;
        }
        if (name.contains("plano") || name.contains("plana")) {
            return 2;
        }
        if (name.contains("presion") || name.contains("presión") || name.contains("grower")) {
            return 3;
        }
        return 4;
    }

    private String truncate(String value, int maxLength) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }

    private Categoria resolveDefaultCategoria() {
        List<Categoria> activas = categoriaRepository.findAllByActivoTrueOrderByNombreAsc();
        if (activas.isEmpty()) return null;
        String[] preferidas = {"Ferretería General", "Ferreteria General", "Accesorios", "Varios", "General"};
        for (String preferida : preferidas) {
            for (Categoria c : activas) {
                if (c.getNombre() != null && c.getNombre().trim().equalsIgnoreCase(preferida)) {
                    return c;
                }
            }
        }
        return activas.get(0);
    }

    private Unidad resolveDefaultUnidad() {
        List<Unidad> activas = unidadRepository.findByActivoTrueOrderByNombreAsc();
        if (activas.isEmpty()) return null;
        for (Unidad u : activas) {
            if ("UND".equalsIgnoreCase(u.getAbreviatura()) || "Unidad".equalsIgnoreCase(u.getNombre())) {
                return u;
            }
        }
        return activas.get(0);
    }

    @Transactional
    public ProductoDTO save(ProductoDTO dto) {
        if (dto.getNombreCorto() == null || dto.getNombreCorto().trim().isEmpty()) {
            throw new RuntimeException("El nombre del producto es obligatorio");
        }

        Categoria categoria = dto.getCategoriaId() != null ? categoriaRepository.findById(dto.getCategoriaId()).orElse(null) : null;
        if (categoria == null) categoria = resolveDefaultCategoria();
        if (categoria == null) throw new RuntimeException("No existe una categoría activa para asignar al producto");

        Marca marca = dto.getMarcaId() != null ? marcaRepository.findById(dto.getMarcaId()).orElse(null) : null;

        Unidad unidad = dto.getUnidadId() != null ? unidadRepository.findById(dto.getUnidadId()).orElse(null) : null;
        if (unidad == null) unidad = resolveDefaultUnidad();
        if (unidad == null) throw new RuntimeException("No existe una unidad activa para asignar al producto");

        if (dto.getCodigo() == null || dto.getCodigo().trim().isEmpty()) {
            dto.setCodigo("GEN-" + java.util.UUID.randomUUID().toString().substring(0, 8));
        }
        dto.setCodigo(truncate(dto.getCodigo(), 30));
        dto.setNombreCorto(truncate(dto.getNombreCorto(), 120));
        dto.setDescripcion(truncate(dto.getDescripcion(), 300));
        dto.setCodigoBarras(truncate(dto.getCodigoBarras(), 60));

        if (productoRepository.findByCodigo(dto.getCodigo()).isPresent()) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.CONFLICT,
                "Ya existe un producto con el código " + dto.getCodigo()
            );
        }

        Producto producto = productoMapper.toEntity(dto, categoria, marca, unidad);
        
        if (producto.getActivo() == null) producto.setActivo(true);
        
        // Asignar stock y costo base si vienen en el DTO (como saldo inicial)
        if (dto.getStockActual() != null) {
            producto.setStockActual(dto.getStockActual());
        } else {
            producto.setStockActual(java.math.BigDecimal.ZERO);
        }
        if (dto.getCostoActual() != null) {
            producto.setCostoActual(dto.getCostoActual());
        } else {
            producto.setCostoActual(java.math.BigDecimal.ZERO);
        }
        
        // Manejar Atributos antes de guardar (gracias al cascade)
        if (dto.getAtributos() != null && !dto.getAtributos().isEmpty()) {
            for (com.alex.erp_backend.modules.productos.dto.ProductoAtributoDTO paDto : dto.getAtributos()) {
                Atributo atributo = atributoRepository.findById(paDto.getAtributoId()).orElse(null);
                if (atributo != null) {
                    com.alex.erp_backend.modules.productos.model.ProductoAtributo pa = new com.alex.erp_backend.modules.productos.model.ProductoAtributo();
                    pa.setId(new com.alex.erp_backend.modules.productos.model.ProductoAtributoId(producto.getId(), atributo.getId()));
                    pa.setProducto(producto);
                    pa.setAtributo(atributo);
                    pa.setValor(paDto.getValor());
                    pa.setOrden(paDto.getOrden());
                    producto.getAtributos().add(pa);
                }
            }
        }
        
        Producto saved = productoRepository.save(producto);
        
        // Si hay stock inicial, registramos el movimiento en kardex para mantener consistencia
        if (saved.getStockActual() != null && saved.getStockActual().compareTo(java.math.BigDecimal.ZERO) > 0) {
            MovimientoInventario mov = MovimientoInventario.builder()
                .producto(saved)
                .tipoMovimiento(MovimientoInventario.TipoMovimiento.ENTRADA)
                .cantidad(saved.getStockActual())
                .stockAnterior(java.math.BigDecimal.ZERO)
                .stockResultante(saved.getStockActual())
                .costoUnitario(saved.getCostoActual())
                .referencia("Saldo Inicial")
                .build();
            movimientoInventarioRepository.save(mov);
        }

        return productoMapper.toDTO(saved);
    }

    @Transactional
    public ProductoDTO update(Long id, ProductoDTO dto) {
        Producto existing = productoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Producto no encontrado"));

        if (dto.getCategoriaId() != null) {
            existing.setCategoria(categoriaRepository.findById(dto.getCategoriaId()).orElse(null));
        } else {
            existing.setCategoria(null);
        }
        
        if (dto.getMarcaId() != null) {
            existing.setMarca(marcaRepository.findById(dto.getMarcaId()).orElse(null));
        } else {
            existing.setMarca(null);
        }
        
        if (dto.getUnidadId() != null) {
            existing.setUnidad(unidadRepository.findById(dto.getUnidadId()).orElse(null));
        } else {
            existing.setUnidad(null);
        }

        existing.setCodigo(dto.getCodigo() != null && !dto.getCodigo().trim().isEmpty() ? dto.getCodigo() : null);
        existing.setCodigoBarras(dto.getCodigoBarras() != null && !dto.getCodigoBarras().trim().isEmpty() ? dto.getCodigoBarras() : null);
        existing.setNombreCorto(dto.getNombreCorto());
        existing.setDescripcion(dto.getDescripcion());
        
        if (dto.getCostoActual() != null) existing.setCostoActual(dto.getCostoActual());
        if (dto.getPrecioVenta() != null) existing.setPrecioVenta(dto.getPrecioVenta());
        if (dto.getPrecioMayorista() != null) existing.setPrecioMayorista(dto.getPrecioMayorista());
        if (dto.getPrecioDistribuidor() != null) existing.setPrecioDistribuidor(dto.getPrecioDistribuidor());
        
        // El stock solo puede venir de kardex, no lo actualizamos en update, o lo ignoramos.
        // Solo para no borrarlo si viene en el DTO, lo omitiremos en update para cumplir regla "Stock no editable"
        // (Pero dejamos el get por si acaso)
        
        if (dto.getStockMinimo() != null) existing.setStockMinimo(dto.getStockMinimo());
        if (dto.getStockMaximo() != null) existing.setStockMaximo(dto.getStockMaximo());
        
        existing.setUbicacion(dto.getUbicacion());
        if (dto.getControlStock() != null) existing.setControlStock(dto.getControlStock());
        if (dto.getPermiteDecimal() != null) existing.setPermiteDecimal(dto.getPermiteDecimal());
        if (dto.getAfectoIgv() != null) existing.setAfectoIgv(dto.getAfectoIgv());
        existing.setImagen(dto.getImagen());

        if (dto.getActivo() != null) {
            existing.setActivo(dto.getActivo());
        }
        
        // Manejar Atributos
        existing.getAtributos().clear();
        if (dto.getAtributos() != null && !dto.getAtributos().isEmpty()) {
            for (com.alex.erp_backend.modules.productos.dto.ProductoAtributoDTO paDto : dto.getAtributos()) {
                Atributo atributo = atributoRepository.findById(paDto.getAtributoId()).orElse(null);
                if (atributo != null) {
                    com.alex.erp_backend.modules.productos.model.ProductoAtributo pa = new com.alex.erp_backend.modules.productos.model.ProductoAtributo();
                    pa.setId(new com.alex.erp_backend.modules.productos.model.ProductoAtributoId(existing.getId(), atributo.getId()));
                    pa.setProducto(existing);
                    pa.setAtributo(atributo);
                    pa.setValor(paDto.getValor());
                    pa.setOrden(paDto.getOrden());
                    existing.getAtributos().add(pa);
                }
            }
        }

        Producto updated = productoRepository.save(existing);
        return productoMapper.toDTO(updated);
    }

    @Transactional
    public void delete(Long id) {
        Producto existing = productoRepository.findById(id)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Producto no encontrado"));
        try {
            productoRepository.delete(existing);
            productoRepository.flush();
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "No se puede eliminar el producto porque tiene registros asociados (ventas, compras, movimientos u otros). Puedes desactivarlo para ocultarlo de las búsquedas de productos activos.",
                    ex);
        }
    }

    @Transactional
    public void desactivar(Long id) {
        Producto existing = productoRepository.findById(id)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Producto no encontrado"));
        existing.setActivo(false);
        productoRepository.save(existing);
    }
}
