/**
 * Reglas de negocio para la emisión de comprobantes.
 * Una FACTURA solo se puede emitir a partir del monto mínimo definido.
 */

export const MIN_FACTURA_SOLES = 5.0;

export const MSJ_FACTURA_MINIMO = `No se puede emitir una FACTURA por menos de S/ ${MIN_FACTURA_SOLES.toFixed(2)}. Emite una BOLETA o NOTA DE VENTA.`;

/**
 * Indica si el comprobante es una FACTURA con un monto menor al mínimo permitido.
 *
 * @param {string|null|undefined} tipoComprobante - Tipo de comprobante a emitir.
 * @param {number|string|null|undefined} total - Monto total del comprobante (con IGV).
 * @returns {boolean}
 */
export function esFacturaBajoMinimo(tipoComprobante, total) {
    return (tipoComprobante || '').toString().toUpperCase() === 'FACTURA'
        && Number(total || 0) < MIN_FACTURA_SOLES;
}
