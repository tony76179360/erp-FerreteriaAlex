/**
 * Utilidades para presentación y normalización de Unidades de Medida
 * Ferretería Demo
 */

export function getUnidadInfo(productoOrUnidad) {
    if (!productoOrUnidad) {
        return {
            tipo: 'UNIDAD',
            nombre: 'Unidad',
            abrev: 'und',
            label: 'x Unidad',
            labelLargo: 'Por Unidad',
            badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
            pillClass: 'bg-slate-600 text-white dark:bg-slate-700',
            isEmpaque: false,
            icono: '🔩'
        };
    }

    const rawNombre = (
        productoOrUnidad.unidadAbreviatura ||
        productoOrUnidad.unidadNombre ||
        productoOrUnidad.unidad?.nombre ||
        productoOrUnidad.unidad?.abreviatura ||
        productoOrUnidad.nombre ||
        ''
    ).toString().trim();

    const clean = rawNombre.toLowerCase();

    // 1. CIENTO (100 unidades) - Muy común en tornillería / autoperforantes
    if (clean.includes('ciento') || clean === 'cto' || clean === '100u') {
        return {
            tipo: 'CIENTO',
            nombre: 'Ciento',
            abrev: 'cto',
            label: 'x Ciento',
            labelLargo: 'Por Ciento (100 u.)',
            badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60 font-bold',
            pillClass: 'bg-amber-500 text-white dark:bg-amber-600',
            isEmpaque: true,
            icono: '📦'
        };
    }

    // 2. CAJA
    if (clean.includes('caja') || clean === 'cja') {
        return {
            tipo: 'CAJA',
            nombre: 'Caja',
            abrev: 'cja',
            label: 'x Caja',
            labelLargo: 'Por Caja',
            badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-700/60 font-bold',
            pillClass: 'bg-purple-600 text-white dark:bg-purple-700',
            isEmpaque: true,
            icono: '📦'
        };
    }

    // 3. BOLSA
    if (clean.includes('bolsa') || clean === 'bls') {
        return {
            tipo: 'BOLSA',
            nombre: 'Bolsa',
            abrev: 'bls',
            label: 'x Bolsa',
            labelLargo: 'Por Bolsa',
            badgeClass: 'bg-teal-100 text-teal-900 border border-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-700/60 font-bold',
            pillClass: 'bg-teal-600 text-white dark:bg-teal-700',
            isEmpaque: true,
            icono: '🛍️'
        };
    }

    // 4. METRO
    if (clean.includes('metro') || clean === 'm' || clean === 'mtr') {
        return {
            tipo: 'METRO',
            nombre: 'Metro',
            abrev: 'm',
            label: 'x Metro',
            labelLargo: 'Por Metro',
            badgeClass: 'bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700/60 font-bold',
            pillClass: 'bg-sky-600 text-white dark:bg-sky-700',
            isEmpaque: false,
            icono: '📏'
        };
    }

    // 5. KILOGRAMO
    if (clean.includes('kilo') || clean === 'kg' || clean === 'kgr') {
        return {
            tipo: 'KILO',
            nombre: 'Kilo',
            abrev: 'kg',
            label: 'x Kilo',
            labelLargo: 'Por Kilogramo',
            badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/60 font-bold',
            pillClass: 'bg-rose-600 text-white dark:bg-rose-700',
            isEmpaque: false,
            icono: '⚖️'
        };
    }

    // 6. DOCENA
    if (clean.includes('docena') || clean === 'doc') {
        return {
            tipo: 'DOCENA',
            nombre: 'Docena',
            abrev: 'doc',
            label: 'x Docena',
            labelLargo: 'Por Docena (12 u.)',
            badgeClass: 'bg-orange-100 text-orange-900 border border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700/60 font-bold',
            pillClass: 'bg-orange-600 text-white dark:bg-orange-700',
            isEmpaque: true,
            icono: '📦'
        };
    }

    // 7. JUEGO / SET
    if (clean.includes('juego') || clean === 'jgo' || clean.includes('set')) {
        return {
            tipo: 'JUEGO',
            nombre: 'Juego',
            abrev: 'jgo',
            label: 'x Juego',
            labelLargo: 'Por Juego / Set',
            badgeClass: 'bg-indigo-100 text-indigo-900 border border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700/60 font-bold',
            pillClass: 'bg-indigo-600 text-white dark:bg-indigo-700',
            isEmpaque: false,
            icono: '🧰'
        };
    }

    // 8. BALDE
    if (clean.includes('balde') || clean === 'bld') {
        return {
            tipo: 'BALDE',
            nombre: 'Balde',
            abrev: 'bld',
            label: 'x Balde',
            labelLargo: 'Por Balde',
            badgeClass: 'bg-yellow-100 text-yellow-900 border border-yellow-300 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-700/60 font-bold',
            pillClass: 'bg-yellow-600 text-white dark:bg-yellow-700',
            isEmpaque: true,
            icono: '🪣'
        };
    }

    // 9. GALON
    if (clean.includes('galon') || clean === 'gln') {
        return {
            tipo: 'GALON',
            nombre: 'Galón',
            abrev: 'gln',
            label: 'x Galón',
            labelLargo: 'Por Galón',
            badgeClass: 'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700/60 font-bold',
            pillClass: 'bg-blue-600 text-white dark:bg-blue-700',
            isEmpaque: false,
            icono: '🛢️'
        };
    }

    // 10. LITRO
    if (clean.includes('litro') || clean === 'lt') {
        return {
            tipo: 'LITRO',
            nombre: 'Litro',
            abrev: 'lt',
            label: 'x Litro',
            labelLargo: 'Por Litro',
            badgeClass: 'bg-cyan-100 text-cyan-900 border border-cyan-300 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-700/60 font-bold',
            pillClass: 'bg-cyan-600 text-white dark:bg-cyan-700',
            isEmpaque: false,
            icono: '🧴'
        };
    }

    // 11. PAQUETE
    if (clean.includes('paquete') || clean === 'pqt') {
        return {
            tipo: 'PAQUETE',
            nombre: 'Paquete',
            abrev: 'pqt',
            label: 'x Paquete',
            labelLargo: 'Por Paquete',
            badgeClass: 'bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-700/60 font-bold',
            pillClass: 'bg-violet-600 text-white dark:bg-violet-700',
            isEmpaque: true,
            icono: '📦'
        };
    }

    // 12. PAR
    if (clean.includes('par')) {
        return {
            tipo: 'PAR',
            nombre: 'Par',
            abrev: 'par',
            label: 'x Par',
            labelLargo: 'Por Par',
            badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/60 font-bold',
            pillClass: 'bg-emerald-600 text-white dark:bg-emerald-700',
            isEmpaque: false,
            icono: '🧤'
        };
    }

    // DEFAULT: UNIDAD (UND)
    return {
        tipo: 'UNIDAD',
        nombre: 'Unidad',
        abrev: 'und',
        label: 'x Unidad',
        labelLargo: 'Por Unidad',
        badgeClass: 'bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        pillClass: 'bg-slate-600 text-white dark:bg-slate-700',
        isEmpaque: false,
        icono: '🔩'
    };
}

/**
 * Normaliza y devuelve la abreviatura comercial en mayúsculas (CJA, CTO, UND, M, KG, etc.)
 * para imprimir y declarar en comprobantes (Facturas, Boletas, Cotizaciones, etc.)
 */
export function obtenerAbreviaturaUnidad(itemOrUnidad) {
    if (!itemOrUnidad) return 'UND';

    // 1. Si se pasa directamente un string
    if (typeof itemOrUnidad === 'string') {
        const str = itemOrUnidad.trim().toUpperCase();
        if (str && str !== 'NIU') return normalizarAbreviatura(str);
    }

    // 2. Si viene la abreviatura explícita en el objeto
    const rawAbrev = (
        itemOrUnidad.unidadAbreviatura ||
        itemOrUnidad.unidad?.abreviatura ||
        ''
    ).toString().trim().toUpperCase();

    if (rawAbrev && rawAbrev !== 'NIU') {
        return normalizarAbreviatura(rawAbrev);
    }

    // 3. Si viene el nombre de la unidad
    const rawNombre = (
        itemOrUnidad.unidadNombre ||
        itemOrUnidad.unidad?.nombre ||
        ''
    ).toString().trim().toLowerCase();

    if (rawNombre) {
        if (rawNombre.includes('caja')) return 'CJA';
        if (rawNombre.includes('ciento')) return 'CTO';
        if (rawNombre.includes('metro')) return 'M';
        if (rawNombre.includes('kilo')) return 'KG';
        if (rawNombre.includes('bolsa')) return 'BLS';
        if (rawNombre.includes('balde')) return 'BLD';
        if (rawNombre.includes('galon') || rawNombre.includes('galón')) return 'GLN';
        if (rawNombre.includes('litro')) return 'LT';
        if (rawNombre.includes('juego') || rawNombre.includes('set')) return 'JGO';
        if (rawNombre.includes('paquete')) return 'PQT';
        if (rawNombre.includes('par')) return 'PAR';
        if (rawNombre.includes('docena')) return 'DOC';
        if (rawNombre.includes('unidad')) return 'UND';
    }

    // 4. Inferencia por nombre del producto si no vino la unidad en el objeto
    const nombreProd = (
        itemOrUnidad.productoNombre ||
        itemOrUnidad.nombreCorto ||
        itemOrUnidad.nombre ||
        ''
    ).toString().toLowerCase();

    if (nombreProd) {
        if (nombreProd.includes('caja') || /\bx\s*\d+\s*und\b/i.test(nombreProd)) {
            return 'CJA';
        }
        if (nombreProd.includes('ciento')) {
            return 'CTO';
        }
        if (/\bx\s*metro\b/i.test(nombreProd) || /\bx\s*m\b/i.test(nombreProd)) {
            return 'M';
        }
        if (/\bx\s*kilo\b/i.test(nombreProd) || /\bx\s*kg\b/i.test(nombreProd)) {
            return 'KG';
        }
        if (nombreProd.includes('bolsa')) {
            return 'BLS';
        }
        if (nombreProd.includes('balde')) {
            return 'BLD';
        }
        if (nombreProd.includes('galon') || nombreProd.includes('galón')) {
            return 'GLN';
        }
    }

    return 'UND';
}

function normalizarAbreviatura(abrev) {
    switch (abrev) {
        case 'UND':
        case 'UNI':
        case 'UNID':
        case 'UNIDAD':
            return 'UND';
        case 'CJA':
        case 'CAJ':
        case 'BX':
        case 'CAJA':
            return 'CJA';
        case 'CTO':
        case 'CEN':
        case 'CIENTO':
            return 'CTO';
        case 'M':
        case 'MTR':
        case 'MET':
        case 'METRO':
            return 'M';
        case 'KG':
        case 'KGM':
        case 'KGS':
        case 'KILOGRAMO':
            return 'KG';
        case 'BLS':
        case 'BG':
        case 'BOLSA':
            return 'BLS';
        case 'LT':
        case 'LTR':
        case 'LITRO':
            return 'LT';
        case 'GLN':
        case 'GLL':
        case 'GALON':
            return 'GLN';
        case 'JGO':
        case 'SET':
        case 'JUEGO':
            return 'JGO';
        case 'PQT':
        case 'PK':
        case 'PAQUETE':
            return 'PQT';
        case 'PAR':
        case 'PR':
            return 'PAR';
        case 'DOC':
        case 'DZN':
        case 'DOCENA':
            return 'DOC';
        case 'BLD':
        case 'BJ':
        case 'BALDE':
            return 'BLD';
        default:
            return abrev;
    }
}

