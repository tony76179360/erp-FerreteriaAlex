// LocalDate y LocalDateTime llegan sin zona horaria: no interpretarlos como medianoche UTC.
export const fechaCompraISO = value => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
};

export const formatearFechaCompra = value => {
  const fecha = fechaCompraISO(value);
  return fecha ? fecha.split('-').reverse().join('/') : '—';
};

export const horaIngresoCompra = value => String(value || '').match(/T(\d{2}:\d{2})/)?.[1] || '';

export const filtrarYOrdenarFechasCompras = (compras, desde = '', hasta = '', campo = 'fechaRegistro') =>
  compras.filter(compra => {
    const fecha = fechaCompraISO(compra[campo]);
    return (!desde || (fecha && fecha >= desde)) && (!hasta || (fecha && fecha <= hasta));
  }).sort((a, b) => String(b.fechaRegistro || '').localeCompare(String(a.fechaRegistro || ''))
    || Number(b.id || 0) - Number(a.id || 0));
