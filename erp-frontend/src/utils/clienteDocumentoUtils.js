/**
 * Utilidades para formatear y clasificar los tipos de documentos de clientes en comprobantes
 * (Factura, Boleta de Venta, Nota de Venta) conforme a la normativa SUNAT (Catálogo 06).
 */

/**
 * Obtiene el nombre visible sin exponer nombres técnicos de compradores anónimos.
 */
export function getClienteNombreImpresion(venta) {
    const nombre = (venta?.clienteNombre || '').trim();
    const { tieneDocumento } = getClienteDocumentoInfo(venta?.clienteDocumento, venta?.clienteTipoDocumento);
    // Algunos comprobantes consultados desde XML traen este nombre técnico.
    const esNombreGenerico = /^(CLIENTES? VARIOS|VARIOS CLIENTES)$/i.test(nombre);
    return !tieneDocumento && esNombreGenerico ? '' : nombre;
}

/**
 * Obtiene la información procesada del documento del cliente.
 * 
 * @param {string|null|undefined} docNum - Número del documento (DNI, RUC, etc.)
 * @param {string|null|undefined} docType - Tipo de documento si viene explícito (DNI, RUC, CE, PAS, SIN_DOC)
 * @param {boolean} isFactura - Si el comprobante es Factura Electrónica
 * @returns {{
 *   tipo: string,
 *   etiqueta: string,
 *   etiquetaA4: string,
 *   codigoSunat: string,
 *   numeroMostrar: string,
 *   tieneDocumento: boolean
 * }}
 */
export function getClienteDocumentoInfo(docNum, docType = null, isFactura = false) {
    const rawDoc = (docNum || '').toString().trim();
    const cleanDoc = rawDoc.replace(/[^0-9A-Za-z]/g, '');
    const cleanType = (docType || '').toString().toUpperCase().trim();

    // Caso 1: Sin documento o documento comodín (Clientes Varios / Menor a S/ 700)
    if (!cleanDoc || cleanDoc === '00000000' || cleanDoc === '0' || cleanDoc === '-' || cleanType === 'SIN_DOC') {
        return {
            tipo: 'SIN_DOC',
            etiqueta: 'DOC:',
            etiquetaA4: 'DOC. IDENTIDAD:',
            codigoSunat: '0',
            numeroMostrar: '-',
            tieneDocumento: false
        };
    }

    // Caso 2: RUC (11 dígitos o explícito RUC)
    if (cleanType === 'RUC' || cleanDoc.length === 11) {
        return {
            tipo: 'RUC',
            etiqueta: 'RUC:',
            etiquetaA4: 'R.U.C.:',
            codigoSunat: '6',
            numeroMostrar: cleanDoc,
            tieneDocumento: true
        };
    }

    // Caso 3: DNI (8 dígitos o explícito DNI)
    if (cleanType === 'DNI' || cleanDoc.length === 8) {
        return {
            tipo: 'DNI',
            etiqueta: 'DNI:',
            etiquetaA4: 'D.N.I.:',
            codigoSunat: '1',
            numeroMostrar: cleanDoc,
            tieneDocumento: true
        };
    }

    // Caso 4: Carné de Extranjería
    if (cleanType === 'CE' || cleanType === 'CARNET_EXTRANJERIA') {
        return {
            tipo: 'CE',
            etiqueta: 'C.E.:',
            etiquetaA4: 'CARNET EXT.:',
            codigoSunat: '4',
            numeroMostrar: cleanDoc,
            tieneDocumento: true
        };
    }

    // Caso 5: Pasaporte
    if (cleanType === 'PAS' || cleanType === 'PASAPORTE') {
        return {
            tipo: 'PAS',
            etiqueta: 'PASAPORTE:',
            etiquetaA4: 'PASAPORTE:',
            codigoSunat: '7',
            numeroMostrar: cleanDoc,
            tieneDocumento: true
        };
    }

    // Por defecto (si no encaja en longitud pero tiene valor)
    return {
        tipo: isFactura ? 'RUC' : 'DNI',
        etiqueta: isFactura ? 'RUC:' : 'DOC:',
        etiquetaA4: isFactura ? 'R.U.C.:' : 'DOC / DNI:',
        codigoSunat: isFactura ? '6' : '1',
        numeroMostrar: cleanDoc,
        tieneDocumento: true
    };
}
