const COMMON_BRANDS = [
    'SKF', 'KOYO', 'FAG', 'SNZ', 'OPTIBELT', 'GATES', 'TIMKEN', 'NSK', 'NTN', 'INA',
    'TRUPER', 'PRETUL', 'STANLEY', 'BOSCH', 'MAKITA', 'DEWALT', 'HILTI', 'URREA',
    '3M', 'KARCHER', 'ALPEN', 'DURON', 'INTERPAINTS'
];

const PRODUCT_TYPES = [
    ['reten', ['reten', 'retenes', 'retainer']],
    ['rodamiento', ['rodamiento', 'rodamientos', 'bearing']],
    ['faja', ['faja', 'fajas', 'correa', 'correas', 'belt']],
    ['perno', ['perno', 'pernos', 'tornillo', 'tornillos', 'bulon', 'bulones']],
    ['tuerca', ['tuerca', 'tuercas']],
    ['arandela', ['arandela', 'arandelas', 'washer']],
    ['broca', ['broca', 'brocas', 'drill']],
    ['llave', ['llave', 'llaves']],
    ['abrazadera', ['abrazadera', 'abrazaderas', 'clamp']],
    ['manguera', ['manguera', 'mangueras', 'hose']],
    ['polea', ['polea', 'poleas', 'pulley']],
    ['oring', ['oring', 'o-ring', 'o ring']],
    ['empaquetadura', ['empaquetadura', 'empaquetaduras', 'empaque']],
    ['chumacera', ['chumacera', 'chumaceras']],
    ['cable', ['cable', 'cables']],
    ['pintura', ['pintura', 'pinturas', 'spray']],
    ['valvula', ['valvula', 'valvulas']],
    ['niple', ['niple', 'niples']],
    ['reduccion', ['reduccion', 'reducciones']],
    ['tirafon', ['tirafon', 'tirafones']],
    ['autoperforante', ['autoperforante', 'autoperforantes']],
    ['remache', ['remache', 'remaches']],
    ['soldadura', ['soldadura', 'soldaduras', 'electrodo']],
    ['lija', ['lija', 'lijas']],
    ['disco', ['disco', 'discos']],
    ['seguro', ['seguro', 'seguros', 'seeger']],
    ['pistola', ['pistola', 'pistolas']],
    ['sierra', ['sierra', 'sierras']],
    ['macho', ['macho', 'machos']],
    ['dado', ['dado', 'dados']]
];

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const normalizeText = (text) => {
    if (!text) return '';
    return String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9/\s.-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

const canonicalNumber = (value) => {
    const raw = String(value ?? '').replace(',', '.').trim();
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
        return String(parseFloat(raw));
    }
    return raw;
};

const canonicalizeForTokens = (text) => {
    if (!text) return '';
    return String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/(\d)[.,]0+(?=\D|$)/g, '$1')
        .replace(/(\d)\s*[xX*]\s*(?=\d)/g, '$1 ')
        .replace(/[^a-z0-9/\s.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

export const extractDimensionGroups = (text) => {
    if (!text) return [];
    const raw = String(text).toLowerCase();
    const groups = [];
    const regex = /(\d+(?:[.,]\d+)?(?:\/\d+)?)\s*[xX*]\s*(\d+(?:[.,]\d+)?(?:\/\d+)?)(?:\s*[xX*]\s*(\d+(?:[.,]\d+)?(?:\/\d+)?))?/g;
    let match;
    while ((match = regex.exec(raw)) !== null) {
        const numbers = [match[1], match[2], match[3]]
            .filter(Boolean)
            .map(canonicalNumber);
        if (numbers.length >= 2) {
            groups.push(numbers.join('x'));
        }
    }
    return groups;
};

export const extractBeltSignature = (text) => {
    if (!text) return null;
    const raw = String(text).toLowerCase();
    const match = raw.match(/\b(ax|bx|cx|dx|xpz|xpa|xpb|xpc|spz|spa|spb|spc|z|a|b|c|d)\s*[- ]?\s*(\d{2,4})\b/i);
    if (!match) return null;
    return { profile: match[1].toUpperCase(), size: canonicalNumber(match[2]) };
};

export const extractProductType = (text) => {
    if (!text) return null;
    const raw = normalizeText(text);
    for (const [type, words] of PRODUCT_TYPES) {
        if (words.some(word => raw.includes(word))) {
            return type;
        }
    }
    return null;
};

const extractBrand = (text, knownBrands = COMMON_BRANDS) => {
    if (!text) return null;
    const raw = normalizeText(text);
    for (const brand of knownBrands) {
        const normalizedBrand = normalizeText(brand);
        if (!normalizedBrand) continue;
        const regex = new RegExp(`(^|\\s)${escapeRegex(normalizedBrand)}(\\s|$)`);
        if (regex.test(raw)) {
            return normalizedBrand;
        }
    }
    return null;
};

const buildTokens = (text) => {
    const normalized = canonicalizeForTokens(text);
    if (!normalized) return [];
    return normalized
        .split(/\s+/)
        .filter(token => token.length >= 3 || /^\d+(?:\.\d+)?$/.test(token) || /^\d+\/\d+$/.test(token));
};

const getKnownBrands = (products) => {
    const brands = new Set(COMMON_BRANDS);
    for (const product of products || []) {
        if (product?.marcaNombre) brands.add(product.marcaNombre);
    }
    return Array.from(brands);
};

export const findBestProductMatch = (itemCode, description, products) => {
    if (!products || products.length === 0) {
        return { product: null, score: 0, reason: 'sin_catalogo' };
    }

    const xmlText = `${description || ''} ${itemCode || ''}`;
    const xmlBelt = extractBeltSignature(xmlText);
    const xmlDimensions = extractDimensionGroups(xmlText);
    const xmlType = extractProductType(xmlText);
    const knownBrands = getKnownBrands(products);
    const xmlBrand = extractBrand(xmlText, knownBrands);

    const normDesc = normalizeText(description);
    const normCode = normalizeText(itemCode);
    const tokens = buildTokens(xmlText);

    let bestMatch = null;
    let highestScore = 0;

    for (const product of products) {
        const productText = `${product.nombreCorto || ''} ${product.codigo || ''} ${product.descripcion || ''} ${product.codigoBarras || ''} ${product.marcaNombre || ''}`;
        const normProdCode = normalizeText(product.codigo);
        const normProdBar = normalizeText(product.codigoBarras);
        const normProdName = normalizeText(product.nombreCorto);
        const prodBelt = extractBeltSignature(productText);
        const prodDimensions = extractDimensionGroups(productText);
        const prodType = extractProductType(productText);
        const prodBrand = extractBrand(productText, knownBrands);

        // 1. Código exacto: máxima confianza
        if (normCode && (normCode === normProdCode || normCode === normProdBar)) {
            return { product, score: 100, reason: 'codigo_exacto' };
        }

        // 2. Tipos de producto incompatibles: no puede ser el mismo artículo
        if (xmlType && prodType && xmlType !== prodType) {
            continue;
        }

        // 3. Perfil de faja incompatible (A vs AX, B vs BX, etc.)
        if (xmlBelt && prodBelt) {
            if (xmlBelt.profile !== prodBelt.profile || xmlBelt.size !== prodBelt.size) {
                continue;
            }
        }

        // 4. Dimensiones: si el XML trae una medida compuesta, debe existir tal cual
        if (xmlDimensions.length > 0) {
            const hasExactDimension = xmlDimensions.some(group => prodDimensions.includes(group));
            if (!hasExactDimension) {
                continue;
            }
        }

        let score = 0;

        // 5. Coincidencia exacta de nombre
        if (normDesc && normDesc === normProdName) {
            score = 98;
        }

        // 6. Perfil de faja exacto
        if (xmlBelt && prodBelt) {
            score = Math.max(score, 60);
        }

        // 7. Dimensiones exactas
        if (xmlDimensions.length > 0 && prodDimensions.length > 0) {
            score = Math.max(score, 55);
        }

        // 8. Tokens de descripción / código
        if (tokens.length > 0) {
            const productTokens = `${canonicalizeForTokens(product.nombreCorto || '')} ${canonicalizeForTokens(product.codigo || '')} ${canonicalizeForTokens(product.descripcion || '')} ${canonicalizeForTokens(product.marcaNombre || '')}`;
            const matches = tokens.filter(token => productTokens.includes(token)).length;
            score += Math.round((matches / tokens.length) * 40);
        }

        // 9. Bonificación por mismo tipo de producto
        if (xmlType && prodType && xmlType === prodType) {
            score += 15;
        }

        // 10. Código contenido (solo si es suficientemente largo)
        if (normCode.length >= 5) {
            if (normProdCode.includes(normCode) || normCode.includes(normProdCode)) {
                score = Math.max(score, 80);
            }
        }

        // 11. Marca: si el XML trae marca y el producto no coincide, dejar solo sugerencia
        if (xmlBrand) {
            if (!prodBrand) {
                score = Math.min(score, 70);
            } else if (xmlBrand !== prodBrand) {
                score = Math.min(score, 70);
            }
        }

        score = Math.max(0, Math.min(100, score));

        if (score > highestScore) {
            highestScore = score;
            bestMatch = product;
        }
    }

    return {
        product: bestMatch,
        score: highestScore,
        reason: highestScore >= 85 ? 'alta_confianza' : highestScore >= 45 ? 'sugerencia' : 'sin_coincidencia'
    };
};

export const detectMatchConflict = (itemCode, description, product) => {
    if (!product) return false;

    const xmlText = `${description || ''} ${itemCode || ''}`;
    const productText = `${product.nombreCorto || ''} ${product.codigo || ''} ${product.descripcion || ''} ${product.marcaNombre || ''}`;

    const xmlBelt = extractBeltSignature(xmlText);
    const prodBelt = extractBeltSignature(productText);
    if (xmlBelt && prodBelt && (xmlBelt.profile !== prodBelt.profile || xmlBelt.size !== prodBelt.size)) {
        return true;
    }

    const xmlType = extractProductType(xmlText);
    const prodType = extractProductType(productText);
    if (xmlType && prodType && xmlType !== prodType) {
        return true;
    }

    const xmlDimensions = extractDimensionGroups(xmlText);
    const prodDimensions = extractDimensionGroups(productText);
    if (xmlDimensions.length > 0 && prodDimensions.length > 0) {
        if (!xmlDimensions.some(group => prodDimensions.includes(group))) {
            return true;
        }
    }

    return false;
};
