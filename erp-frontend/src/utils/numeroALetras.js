// Conversor de montos numéricos a texto en español según estándar de SUNAT (Perú)

const UNIDADES = ['', 'UN ', 'DOS ', 'TRES ', 'CUATRO ', 'CINCO ', 'SEIS ', 'SIETE ', 'OCHO ', 'NUEVE '];
const DECENAS = ['DIEZ ', 'ONCE ', 'DOCE ', 'TRECE ', 'CATORCE ', 'QUINCE ', 'DIECISEIS ', 'DIECISIETE ', 'DIECIOCHO ', 'DIECINUEVE '];
const DIEZ_DIEZ = ['CERO', 'DIEZ ', 'VEINTE ', 'TREINTA ', 'CUARENTA ', 'CINCUENTA ', 'SESENTA ', 'SETENTA ', 'OCHENTA ', 'NOVENTA '];
const CENTENAS = ['', 'CIENTO ', 'DOSCIENTOS ', 'TRESCIENTOS ', 'CUATROCIENTOS ', 'QUINIENTOS ', 'SEISCIENTOS ', 'SETECIENTOS ', 'OCHOCIENTOS ', 'NOVECIENTOS '];

function leerCentenas(num) {
    const c = Math.floor(num / 100);
    const d = Math.floor((num % 100) / 10);
    const u = num % 10;

    let texto = '';

    if (num === 100) {
        return 'CIEN ';
    }

    if (c > 0) {
        texto += CENTENAS[c];
    }

    if (d === 1) {
        texto += DECENAS[u];
        return texto;
    } else if (d === 2) {
        if (u === 0) {
            texto += 'VEINTE ';
        } else {
            texto += 'VEINTI' + UNIDADES[u];
        }
        return texto;
    } else if (d > 2) {
        texto += DIEZ_DIEZ[d];
        if (u > 0) {
            texto += 'Y ' + UNIDADES[u];
        }
        return texto;
    }

    if (u > 0) {
        texto += UNIDADES[u];
    }

    return texto;
}

function leerSeccion(num, divisor, strSingular, strPlural) {
    const cientos = Math.floor(num / divisor);
    const resto = num - (cientos * divisor);

    let letras = '';

    if (cientos > 0) {
        if (cientos > 1) {
            letras = leerCentenas(cientos) + ' ' + strPlural;
        } else {
            letras = strSingular;
        }
    }

    if (resto > 0) {
        letras += '';
    }

    return { letras, resto };
}

export function numeroALetras(monto, moneda = 'SOLES') {
    if (monto === null || monto === undefined || isNaN(monto)) {
        return `SON: CERO Y 00/100 ${moneda}`;
    }

    const num = Math.abs(Number(monto));
    const enteros = Math.floor(num);
    const centavos = Math.round((num - enteros) * 100);
    const strCentavos = (centavos < 10 ? '0' : '') + centavos + '/100';

    if (enteros === 0) {
        return `SON: CERO Y ${strCentavos} ${moneda}`;
    }

    let resultado = '';

    // Millones
    const millones = leerSeccion(enteros, 1000000, 'UN MILLON ', 'MILLONES ');
    if (millones.letras) {
        resultado += millones.letras + ' ';
    }

    // Miles
    const miles = leerSeccion(millones.resto, 1000, 'UN MIL ', 'MIL ');
    if (miles.letras) {
        resultado += miles.letras + ' ';
    }

    // Centenas finales
    const c = leerCentenas(miles.resto);
    if (c) {
        resultado += c;
    }

    resultado = resultado.replace(/\s+/g, ' ').trim();

    return `SON: ${resultado} Y ${strCentavos} ${moneda}`;
}

export default numeroALetras;
