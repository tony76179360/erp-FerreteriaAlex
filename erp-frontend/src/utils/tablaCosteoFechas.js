// Las facturas usan AAAA-MM-DD y las tablas de Excel suelen usar DD/MM/AAAA.
export const normalizarFechaCosteo = (value) => {
  const text = String(value || '').trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T)/);
  const local = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (!iso && !local) return '';
  let year = Number(iso ? iso[1] : local[3]);
  if (year < 100) year += 2000;
  const month = Number(iso ? iso[2] : local[2]);
  const day = Number(iso ? iso[3] : local[1]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const filtrarYOrdenarCosteoPorFecha = (items, desde = '', hasta = '') => items
  .map(item => ({ item, fecha: normalizarFechaCosteo(item.fechaCompra) }))
  .filter(({ fecha }) => (!desde || (fecha && fecha >= desde)) && (!hasta || (fecha && fecha <= hasta)))
  .sort((a, b) => b.fecha.localeCompare(a.fecha) || Number(b.item.id || 0) - Number(a.item.id || 0))
  .map(({ item }) => item);
