/**
 * Utilidades para el manejo de combinaciones de productos y kits de pernos con accesorios.
 * Permite resumir kits completos en "PERNO ... COMPLETO" evitando descripciones largas en tickets y facturas.
 */

/** Los pernos Hiltin ya incluyen sus accesorios de fábrica. */
export const esPernoHiltin = (producto = {}) => {
    const nombre = `${producto.nombreCorto || producto.productoNombre || ''} ${producto.categoriaNombre || ''}`;
    const codigo = producto.codigo || producto.productoCodigo || '';
    return /^PER-EXP-/i.test(codigo) || /\bhilti[n]?\b/i.test(nombre);
};

/**
 * Determina si una lista de accesorios para un producto base conforma un kit de Perno Completo
 * (Perno + Tuerca + Anillo Plano + Anillo de Presión).
 */
const limpiarNombreBase = (nombre = '') => nombre.split(' + ')[0]
    .replace(/\s+(?:COMPLETO(?:\s+C\/\s*(?:T\.)?TEFL[OÓ]N)?|C\/(?:T(?:\.TEFLON)?|A\.PL|A\.PR)(?: Y A\.(?:PL|PR))*)$/i, '').trim();

const normalizar = (nombre) => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const abreviarAccesorio = (nombre) => {
    const n = normalizar(nombre);
    if (/^tuerca\b/.test(n)) {
        if (n.includes('teflon')) return 'T.TEFLON';
        if (/^tuerca\s+hex\b/.test(n)) return 'T';
    }
    if (/^(anillo|arandela)\b/.test(n)) {
        if (/presion|grower/.test(n)) return 'A.PR';
        if (/plan[oa]/.test(n)) return 'A.PL';
    }
    return null;
};

export const esPernoCompleto = (nombreBase = '', accesorios = []) => {
    if (!nombreBase || !accesorios || accesorios.length === 0) return false;

    const baseLimpio = limpiarNombreBase(nombreBase).toLowerCase();
    const esPerno = baseLimpio.includes('perno');
    if (!esPerno) return false;

    let tieneTuerca = false;
    let tienePlano = false;
    let tienePresion = false;

    accesorios.forEach(acc => {
        const cant = parseFloat(acc.cantidad) || 0;
        if (cant > 0) {
            const n = (acc.productoNombre || acc.producto?.nombreCorto || '').toLowerCase();
            if (n.includes('tuerca')) tieneTuerca = true;
            if (n.includes('plano') || n.includes('plana')) tienePlano = true;
            if (n.includes('presion') || n.includes('presión') || n.includes('grower')) tienePresion = true;
        }
    });

    return tieneTuerca && tienePlano && tienePresion;
};

/**
 * Determina si entre los accesorios seleccionados con cantidad mayor a cero figura una tuerca teflón (autofrenante).
 */
export const tieneTuercaTeflon = (accesorios = []) => {
    if (!accesorios || accesorios.length === 0) return false;
    return accesorios.some(acc => {
        const cant = parseFloat(acc.cantidad) || 0;
        if (cant <= 0) return false;
        const n = normalizar(acc.productoNombre || acc.producto?.nombreCorto || '');
        return n.includes('tuerca') && n.includes('teflon');
    });
};

/**
 * Genera el nombre del combo para el carrito o documento.
 * Si es un perno con sus 3 accesorios (tuerca, plano, presión), devuelve:
 * - "PERNO ... COMPLETO C/T.TEFLON" si la tuerca seleccionada es de teflón.
 * - "PERNO ... COMPLETO" si es tuerca hexagonal estándar.
 * Si no, enumera los accesorios correspondientes.
 */
export const generarNombreCombo = (nombreBase = '', accesorios = []) => {
    if (!nombreBase) return '';

    // Extraer nombre base limpio
    const baseLimpio = limpiarNombreBase(nombreBase);

    const accNombres = accesorios
        .filter(a => (parseFloat(a.cantidad) || 0) > 0)
        .map(a => a.productoNombre || a.producto?.nombreCorto || '')
        .filter(Boolean);

    if (accNombres.length === 0) return baseLimpio;
    if (/\bperno\b/i.test(baseLimpio)) {
        const abreviados = accNombres.map(abreviarAccesorio);
        if (abreviados.every(Boolean)) {
            const tipos = new Set(abreviados);
            if (abreviados.length === 3 && tipos.size === 3 && tipos.has('A.PL') && tipos.has('A.PR')) {
                return `${baseLimpio} COMPLETO${tipos.has('T.TEFLON') ? ' C/T.TEFLON' : ''}`;
            }
            return `${baseLimpio} C/${abreviados.join(' Y ')}`;
        }
    }
    return `${baseLimpio} + ${accNombres.join(', ')}`;
};

/**
 * Limpia y formatea la descripción de un ítem para impresión en Comprobantes (Tickets / Facturas / Boletas / Cotizaciones).
 * Si un comprobante contiene la descripción larga concatenada con tuerca, anillo plano y presión,
 * resume los accesorios con las mismas abreviaturas que el configurador.
 */
export const formatearDescripcionComprobante = (descripcion = '') => {
    if (!descripcion || typeof descripcion !== 'string') return descripcion;

    if (/\bperno\b/i.test(descripcion) && descripcion.includes(' + ')) {
        const [base, ...partes] = descripcion.split(' + ');
        const accesorios = partes.join(', ').split(/,\s*/).filter(Boolean)
            .map(productoNombre => ({ productoNombre: productoNombre.trim(), cantidad: 1 }));
        return generarNombreCombo(base, accesorios);
    }
    return descripcion.replace(/\bCOMPLETO C\/\s+TEFL[OÓ]N\b/i, 'COMPLETO C/T.TEFLON');
};
