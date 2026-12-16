/**
 * Motor de búsqueda inteligente para Ferretería Demo.
 * Optimizado para dimensiones (pulgadas, fracciones como 1/4, 2 1/2, 3.1/2, 1/2),
 * medidas milimétricas (4mm / 4 mm, 3.5mm / 3.5 mm), abreviaturas en cualquier orden,
 * atributos técnicos (diámetro, longitud, material, grado) y códigos/códigos de barra.
 * Soporta tanto objetos Producto del ERP como filas TablaCosteoItem de Tablas de Precios.
 */

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeText(text) {
    if (!text) return '';
    return text
        .toString()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/["'']/g, '')
        // Convertir fracciones mixtas con punto o guion (ej: "3.1/2" o "1-1/4") a espacio ("3 1/2", "1 1/4")
        .replace(/\b(\d+)[.-](\d+\/\d+)\b/g, '$1 $2')
        // Separar puntos de abreviaturas pegadas (ej: "ac.inox" -> "ac inox") sin afectar decimales (ej: "3.5")
        .replace(/([a-z])\.(?=[a-z])/g, '$1 ')
        .replace(/([a-z])\.(?=\s|$)/g, '$1')
        // Separar número pegado a unidad (ej: "4mm" -> "4 mm", "3.5mm" -> "3.5 mm")
        .replace(/(\d+(?:\.\d+)?)\s*(mm|cm|mts|mt|pulg|kg|gr|lt|ml|hp|watts)\b/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim();
}

// Reconoce patrones de dimensiones: ej. "1/4x2", "1/4 x 2", "1/4X2 1/2", "1/4*1/2", "5/16 x 1 1/4"
const DIMENSION_REGEX = /(\d+(?:\/\d+)?(?:["'']|pulg)?)\s*[*xX]\s*(\d+\s+\d+\/\d+|\d+[.-]\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:["'']|pulg)?)/;

/**
 * Filtra y califica productos o filas de Tabla de Precios por relevancia técnica
 * @param {Array} productos 
 * @param {string} query 
 * @returns {Array} Productos o filas ordenados por relevancia
 */
export function filterAndRankProductos(productos, query) {
    if (!query || !query.trim()) return productos;
    if (!Array.isArray(productos) || productos.length === 0) return [];

    const rawSearch = query.trim();
    const cleanSearch = normalizeText(rawSearch);

    const dimMatch = rawSearch.match(DIMENSION_REGEX);

    let queryDiam = null;
    let queryLong = null;
    let remainingTokens = [];

    if (dimMatch) {
        queryDiam = normalizeText(dimMatch[1]).replace(/pulg/g, '').trim();
        queryLong = normalizeText(dimMatch[2]).replace(/pulg/g, '').replace(/[.-]/g, ' ').trim();
        const withoutDim = rawSearch.replace(dimMatch[0], ' ');
        remainingTokens = normalizeText(withoutDim).split(/\s+/).filter(Boolean);
    } else {
        // Extraer primero fracciones mixtas para no romperlas por espacios (ej: "2 1/2" o "3 1/2")
        let tempText = cleanSearch;
        const mixedFractions = [];
        tempText = tempText.replace(/\b(\d+)\s+(\d+\/\d+)\b/g, (m, whole, frac) => {
            mixedFractions.push(`${whole} ${frac}`);
            return `__MIXED_${mixedFractions.length - 1}__`;
        });

        const rawTokens = tempText.split(/\s+/).filter(Boolean);
        remainingTokens = rawTokens.map(t => {
            const mixedMatch = t.match(/__MIXED_(\d+)__/);
            if (mixedMatch) {
                return mixedFractions[parseInt(mixedMatch[1], 10)];
            }
            return t;
        });
    }

    const scored = [];

    for (const p of productos) {
        // Compatible con Producto (ERP) y TablaCosteoItem (Tablas de Precios Excel)
        const pCodigo = normalizeText(p.codigo || p.codigoProveedor || '');
        const pCodigoBarras = normalizeText(p.codigoBarras || p.productoCodigo || '');
        const pNombre = normalizeText(p.nombreCorto || p.descripcionProveedor || '');
        const pDesc = normalizeText(p.descripcion || p.productoNombreCorto || '');
        const pCat = normalizeText(p.categoriaNombre || '');
        const pMarca = normalizeText(p.marcaNombre || '');
        const pUnidad = normalizeText(p.unidadNombre || p.unidadAbreviatura || p.unidad?.nombre || '');

        const attrMap = {};
        (p.atributos || []).forEach(a => {
            const k = normalizeText(a.atributoNombre);
            const v = normalizeText(a.valor);
            attrMap[k] = v;
        });

        const pDiam = attrMap['diametro'] || null;
        const pLong = attrMap['longitud'] || null;

        const fullText = `${pCodigo} ${pCodigoBarras} ${pNombre} ${pDesc} ${pCat} ${pMarca} ${pUnidad} ${Object.values(attrMap).join(' ')}`;
        const fullTextNoSpacesX = fullText.replace(/\s*x\s*/g, 'x').replace(/(\d)\s+(mm|cm|pulg|hp)\b/g, '$1$2');

        let isMatch = true;
        let score = 0;

        // 1. Coincidencia exacta por código o código de barras
        if (pCodigo && (pCodigo === cleanSearch || pCodigoBarras === cleanSearch)) {
            score += 2000;
            scored.push({ p, score });
            continue;
        }

        if ((pCodigo && pCodigo.startsWith(cleanSearch)) || (pCodigoBarras && pCodigoBarras.startsWith(cleanSearch))) {
            score += 1200;
        }

        // 2. Si el usuario escribió una dimensión (ej: 1/4x2 o 1/4 x 2 1/2)
        if (dimMatch) {
            let dimMatches = false;

            // Comparar contra atributos técnicos estructurados
            if (pDiam && pLong) {
                if (pDiam === queryDiam && pLong === queryLong) {
                    dimMatches = true;
                    score += 800;
                }
            }

            // Si no tiene atributos o no coincidió, comparar en texto con delimitador estricto
            if (!dimMatches) {
                const textDimRegex = new RegExp(
                    `(?:^|[^\\d/])${escapeRegex(queryDiam)}\\s*[*xX]\\s*${escapeRegex(queryLong)}(?![\\d/]|\\s*\\d+\\/)`,
                    'i'
                );
                if (textDimRegex.test(pNombre) || textDimRegex.test(pDesc)) {
                    dimMatches = true;
                    score += 600;
                }
            }

            if (!dimMatches) {
                continue; // No coincide con la medida solicitada
            }

            // Verificar los demás términos (ej: "inox", "g8", "hex")
            for (const token of remainingTokens) {
                if (!fullText.includes(token) && !fullTextNoSpacesX.includes(token)) {
                    isMatch = false;
                    break;
                }
                score += 50;
            }

            if (!isMatch) continue;

        } else {
            // 3. Búsqueda general tokenizada con delimitadores para números/medidas y palabras en cualquier orden
            for (const token of remainingTokens) {
                let tokenMatches = false;

                if (Object.values(attrMap).some(v => v === token)) {
                    tokenMatches = true;
                    score += 100;
                } else if (/^\d+(?:\.\d+)?$/.test(token)) {
                    // Número entero o decimal: no debe coincidir con partes de fracciones (ej: "2" no coincide con "1/2" ni "2 1/2")
                    const boundaryRegex = new RegExp(`(?<![\\d/.])` + escapeRegex(token) + `(?![\\d/.]|\\s*\\d+\\/)`, 'i');
                    if (boundaryRegex.test(fullText)) {
                        tokenMatches = true;
                        score += 50;
                    }
                } else if (/^\d+\/\d+$/.test(token)) {
                    // Fracción simple (ej: "1/2", "3/16", "5/32"): no debe coincidir dentro de fracción mixta como "1 1/2" o "2 1/2"
                    const fractionRegex = new RegExp(`(?<![\\d/]|(?:^|[\\s,;xX])\\d{1,2}\\s+)` + escapeRegex(token) + `(?![\\d/])`, 'i');
                    if (fractionRegex.test(fullText)) {
                        tokenMatches = true;
                        score += 60;
                    }
                } else if (/^\d+\s+\d+\/\d+$/.test(token)) {
                    // Fracción mixta (ej: "2 1/2", "3 1/2")
                    const parts = token.split(/\s+/);
                    const mixedRegex = new RegExp(`(?<![\\d/.])` + escapeRegex(parts[0]) + `\\s+` + escapeRegex(parts[1]) + `(?![\\d/])`, 'i');
                    if (mixedRegex.test(fullText)) {
                        tokenMatches = true;
                        score += 80;
                    }
                } else {
                    // Palabra normal o abreviatura (ej: "broca", "bro", "cobalto", "cob", "alpen", "inox")
                    if (fullText.includes(token) || fullTextNoSpacesX.includes(token)) {
                        tokenMatches = true;
                        score += 30;
                    }
                }

                if (!tokenMatches) {
                    isMatch = false;
                    break;
                }
            }

            if (!isMatch) continue;
        }

        if (pNombre.startsWith(cleanSearch)) score += 100;
        if (pNombre.includes(cleanSearch)) score += 50;
        if (p.stockActual > 0) score += 5;
        score -= pNombre.length * 0.1;

        scored.push({ p, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map(s => s.p);
}
