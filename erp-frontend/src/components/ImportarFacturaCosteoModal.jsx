import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Upload, X, Plus, Trash2, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { leerFacturaCosteo } from '../utils/facturaCosteoParser';
import { findBestProductMatch, detectMatchConflict } from '../utils/xmlProductMatcher';
import ProductoVinculacionBuscador from './ProductoVinculacionBuscador';
import { getProveedores } from '../services/SocioNegocioService';
import { importarFacturaCosteo } from '../services/TablaCosteoService';
import { calcularPrecioDesdeImporte } from '../utils/facturaCosteoCalculos';

const normalizar = text => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const nuevaFila = () => ({ descripcionProveedor: '', codigoProveedor: '', cantidad: 1, precioLote: 0, productoId: null });
const inputClass = 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500';

export default function ImportarFacturaCosteoModal({ tablas, catalogo, tablaInicialId, onClose, onImported }) {
  const [factura, setFactura] = useState(null);
  const [tablaId, setTablaId] = useState('');
  const [nombreTabla, setNombreTabla] = useState('');
  const [factorGanancia, setFactorGanancia] = useState('1.40');
  const [factorIgv, setFactorIgv] = useState('1.18');
  const tablaSeleccionada = tablas.find(tabla => String(tabla.id) === tablaId);
  const tipoRedondeo = tablaSeleccionada?.tipoRedondeo || 'ENTERO_SUPERIOR';
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [buscarFila, setBuscarFila] = useState(null);
  const [query, setQuery] = useState('');
  const fileRef = useRef(null);
  const productos = useMemo(() => new Map(catalogo.map(p => [p.id, p])), [catalogo]);
  const vinculados = factura?.items.filter(row => productos.has(row.productoId)).length || 0;
  const patch = (key, value) => setFactura(prev => ({ ...prev, [key]: value }));
  const patchRow = (index, values) => setFactura(prev => ({ ...prev,
    items: prev.items.map((row, i) => i === index ? { ...row, ...values } : row) }));

  const cargar = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setProgress('Leyendo factura…');
    try {
      const data = await leerFacturaCosteo(file, setProgress);
      const proveedores = await getProveedores().catch(() => []);
      const proveedor = proveedores.find(p => p.numeroDocumento === data.proveedorRuc);
      if (proveedor) data.proveedorNombre = proveedor.razonSocial || data.proveedorNombre;
      const nombre = normalizar(data.proveedorNombre);
      const sugerida = tablas.find(t => proveedor && t.proveedorId === proveedor.id)
        || tablas.find(t => normalizar(t.nombre).length >= 4 && nombre.includes(normalizar(t.nombre)))
        || tablas.find(t => t.id === tablaInicialId);
      const items = data.items.map(row => {
        const { product, score } = findBestProductMatch(row.codigoProveedor, row.descripcionProveedor, catalogo);
        return { ...row, productoId: score >= 85 ? product?.id : null };
      });
      setFactura({ ...data, items, archivoOrigen: file.name, tipoCambio: data.moneda === 'PEN' ? 1 : sugerida?.tipoCambio || '' });
      setTablaId(sugerida ? String(sugerida.id) : '');
      setFactorGanancia(String(sugerida?.factorGanancia || 1.4));
      setFactorIgv(String(sugerida?.factorIgv || 1.18));
      setNombreTabla((data.proveedorNombre || '').slice(0, 100));
      setBuscarFila(null);
    } catch (err) {
      setError(err.message || 'No se pudo leer el archivo.');
    } finally { setBusy(false); setProgress(''); }
  };

  const guardar = async event => {
    event.preventDefault();
    setError('');
    if (!factura.items.length) { setError('Agrega al menos un producto.'); return; }
    setSaving(true);
    try {
      const result = await importarFacturaCosteo({ ...factura, texto: undefined, fuente: undefined,
        tablaId: tablaId ? Number(tablaId) : null, nombreTabla,
        tipoCambio: Number(factura.tipoCambio),
        factorGanancia: Number(factorGanancia),
        factorIgv: Number(factorIgv),
        usarFactoresTabla: true,
        items: factura.items.map(row => ({ ...row, cantidad: Number(row.cantidad),
          importeTotalFactura: undefined,
          precioLote: Number(row.precioLote),
          factorIgvFactura: Number(factorIgv),
          factorGananciaCustom: Number(factorGanancia) })) });
      toast.success(`Factura importada: ${factura.items.length} filas nuevas en el historial de ${result.nombre}`);
      onImported(result.id, result.items?.at(-1)?.numeroFactura);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.detail || 'No se pudo importar la factura. Revisa los datos e intenta nuevamente.');
    } finally { setSaving(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm p-3 md:p-6 flex items-center justify-center">
      <form onSubmit={guardar} role="dialog" aria-modal="true" aria-labelledby="importar-factura-title"
        className="w-full max-w-7xl h-[94dvh] max-h-[94dvh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl text-slate-800 dark:text-slate-100 overflow-hidden">
        <header className="shrink-0 p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center gap-4">
          <div>
            <h2 id="importar-factura-title" className="font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-blue-600" />Importar factura a tablas de precios</h2>
            <p className="text-xs text-slate-500 mt-1">XML, PDF o foto · Cada factura agrega nuevas filas y conserva el historial.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy || saving} aria-label="Cerrar" className="p-2 disabled:opacity-30"><X className="w-5 h-5" /></button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain" data-testid="factura-scroll">
        <fieldset disabled={saving} className="p-5 space-y-5 min-w-0 border-0">
          <input ref={fileRef} type="file" accept=".xml,.pdf,.jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff" onChange={cargar} className="hidden" disabled={busy || saving} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || saving}
            className="w-full rounded-2xl border-2 border-dashed border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-5 text-sm font-bold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-3 disabled:opacity-60">
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
            {busy ? progress : factura ? `Cambiar archivo: ${factura.archivoOrigen}` : 'Seleccionar factura XML, PDF o foto'}
          </button>
          {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-sm">{error}</p>}
          {factura && !busy && (
            <>
              {factura.fuente !== 'XML' && <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 p-3 text-xs space-y-2">
                <p>Revisa los datos extraídos del PDF o foto, especialmente proveedor, cantidades, descuentos e IGV. Puedes corregir o agregar filas antes de importar.</p>
                <details><summary className="cursor-pointer font-bold">Ver texto reconocido</summary><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap font-mono">{factura.texto}</pre></details>
              </div>}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
                <label className="text-xs font-semibold space-y-1"><span>RUC del proveedor</span><input className={inputClass} required pattern="[0-9]{11}" maxLength={11} value={factura.proveedorRuc} onChange={e => patch('proveedorRuc', e.target.value)} /></label>
                <label className="text-xs font-semibold space-y-1 md:col-span-2"><span>Empresa / proveedor</span><input className={inputClass} required maxLength={200} value={factura.proveedorNombre} onChange={e => patch('proveedorNombre', e.target.value)} /></label>
                <label className="text-xs font-semibold space-y-1"><span>Número de factura</span><input className={inputClass} required pattern="[A-Za-z0-9]{1,4}-[0-9]{1,8}" placeholder="F001-00000001" value={factura.numero} onChange={e => patch('numero', e.target.value.toUpperCase())} /></label>
                <label className="text-xs font-semibold space-y-1"><span>Fecha de emisión</span><input type="date" className={inputClass} required value={factura.fecha} onChange={e => patch('fecha', e.target.value)} /></label>
                <label className="text-xs font-semibold space-y-1"><span>Moneda de la factura</span><select className={inputClass} value={factura.moneda} onChange={e => setFactura(prev => ({ ...prev, moneda: e.target.value, tipoCambio: e.target.value === 'PEN' ? 1 : '' }))}><option value="PEN">Soles (PEN)</option><option value="USD">Dólares (USD)</option></select></label>
                <label className="text-xs font-semibold space-y-1"><span>Tipo de cambio de esta factura</span><input type="number" step="0.000001" min="0.000001" required disabled={factura.moneda === 'PEN'} className={inputClass} value={factura.tipoCambio} onChange={e => patch('tipoCambio', e.target.value)} /></label>
                <label className="text-xs font-semibold space-y-1"><span>Guardar en la tabla</span><select className={inputClass} value={tablaId} onChange={e => {
                  setTablaId(e.target.value);
                  const tabla = tablas.find(tabla => String(tabla.id) === e.target.value);
                  setFactorGanancia(String(tabla?.factorGanancia || 1.4));
                  setFactorIgv(String(tabla?.factorIgv || 1.18));
                  if (factura.moneda === 'USD' && tabla) patch('tipoCambio', tabla.tipoCambio);
                }}><option value="">Crear nueva tabla del proveedor</option>{tablas.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
                {!tablaId && <label className="text-xs font-semibold space-y-1 md:col-span-2"><span>Nombre de la nueva tabla</span><input className={inputClass} required maxLength={100} value={nombreTabla} onChange={e => setNombreTabla(e.target.value)} /></label>}
                <label className="text-xs font-semibold space-y-1"><span>Factor IGV de la tabla</span><input type="number" step="0.0001" min="1" max="3" required readOnly={Boolean(tablaSeleccionada)} className={inputClass} value={factorIgv} onChange={e => setFactorIgv(e.target.value)} /></label>
                <label className="text-xs font-semibold space-y-1"><span>Factor de ganancia de la tabla</span><input type="number" step="0.0001" min="0.0001" required readOnly={Boolean(tablaSeleccionada)} className={inputClass} value={factorGanancia} onChange={e => setFactorGanancia(e.target.value)} /></label>
                <div className="text-xs font-semibold space-y-1"><span>Factor compuesto (IGV × cambio × ganancia)</span><p className="px-3 py-2 font-mono font-bold text-blue-700 dark:text-blue-300">{(Number(factorIgv) * Number(factura.tipoCambio) * Number(factorGanancia)).toFixed(5)}</p></div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-sm">Productos de la factura ({factura.items.length})</h3>
                <button type="button" onClick={() => patch('items', [...factura.items, nuevaFila()])} className="text-xs text-blue-600 font-bold flex items-center gap-1"><Plus className="w-4 h-4" />Agregar fila</button>
              </div>
              <p className="text-xs text-slate-500" aria-live="polite">
                <span className="font-bold text-emerald-700 dark:text-emerald-300">{vinculados} vinculados</span>
                {' · '}<span className="font-bold text-amber-700 dark:text-amber-300">{factura.items.length - vinculados} pendientes</span>
                {' · Puedes importar sin vincular todos los productos. No se registra una compra ni se ingresa stock.'}
              </p>
              <p className="text-xs text-slate-500">Se usa el importe de la línea sin IGV y después de descuentos, igual que “Precio lote” en la tabla. Precio calculado = importe sin IGV ÷ cantidad × factor IGV × tipo de cambio × ganancia. Se aplican los factores y el redondeo de {tablaSeleccionada?.nombre || 'la nueva tabla'}.</p>
              {!factura.items.length && <p className="text-sm p-4 rounded-xl bg-slate-50 dark:bg-slate-800">No se reconocieron filas de productos. Usa el texto reconocido y “Agregar fila” para completarlas, o carga un archivo más nítido.</p>}
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[1050px]">
                  <thead className="text-slate-500 text-left"><tr><th className="p-2">Código / descripción proveedor</th><th className="p-2 w-24">Cantidad</th><th className="p-2 w-32">Importe sin IGV (Precio lote)</th><th className="p-2 w-28">Costo unit. S/</th><th className="p-2 w-28">Precio calculado S/</th><th className="p-2 w-28">Precio final S/</th><th className="p-2 min-w-[280px]">Producto ERP</th><th /></tr></thead>
                  <tbody>{factura.items.map((row, index) => {
                    const prod = productos.get(row.productoId);
                    const conflict = prod && detectMatchConflict(row.codigoProveedor, row.descripcionProveedor, prod);
                    const { costoUnitario, precioCalculado, precioRedondeado } = calcularPrecioDesdeImporte(
                      row.precioLote, row.cantidad, factura.tipoCambio, factorGanancia, tipoRedondeo, factorIgv);
                    return <tr key={index} className="border-t border-slate-100 dark:border-slate-800 align-top">
                      <td className="p-2">
                        <div className="min-w-[280px] rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2">
                          <label className="block space-y-1">
                            <span className="text-[10px] uppercase tracking-wide font-bold text-amber-800 dark:text-amber-300">Producto de la factura</span>
                            <textarea aria-label={`Descripción fila ${index + 1}`} rows={2}
                              className={`${inputClass.replace('text-xs', 'text-sm')} font-bold leading-relaxed resize-y`}
                              maxLength={300} required placeholder="Descripción" value={row.descripcionProveedor}
                              onChange={e => patchRow(index, { descripcionProveedor: e.target.value })} />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Código del proveedor</span>
                            <input aria-label={`Código fila ${index + 1}`} className={`${inputClass} font-mono`}
                              maxLength={60} placeholder="Código proveedor" value={row.codigoProveedor}
                              onChange={e => patchRow(index, { codigoProveedor: e.target.value })} />
                          </label>
                        </div>
                      </td>
                      <td className="p-2"><input aria-label={`Cantidad fila ${index + 1}`} type="number" min="0.001" step="0.001" required className={inputClass} value={row.cantidad} onChange={e => patchRow(index, { cantidad: e.target.value })} /></td>
                      <td className="p-2"><input aria-label={`Importe sin IGV fila ${index + 1}`} type="number" min="0" step="0.0001" required className={inputClass} value={row.precioLote} onChange={e => patchRow(index, { precioLote: e.target.value })} /></td>
                      <td className="p-2 font-mono">{costoUnitario.toFixed(4)}</td>
                      <td className="p-2 font-mono">{precioCalculado.toFixed(5)}</td>
                      <td className="p-2 font-mono font-bold text-blue-700 dark:text-blue-300">{precioRedondeado.toFixed(2)}</td>
                      <td className="p-2 space-y-2">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${prod ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}`}>
                          {prod ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                          {prod ? 'Enlazado' : 'Sin enlazar'}
                        </span>
                        {prod && <>
                          <p className="font-bold">{prod.nombreCorto}</p>
                          <p className="text-slate-500 font-mono">Cód: {prod.codigo}</p>
                          <div className="flex gap-3">
                            <button type="button" className="text-blue-600 dark:text-blue-400 font-bold" onClick={() => {
                              setBuscarFila(buscarFila === index ? null : index); setQuery(row.descripcionProveedor);
                            }}>{buscarFila === index ? 'Cancelar' : 'Cambiar'}</button>
                            <button type="button" className="text-rose-600 dark:text-rose-400" onClick={() => {
                              patchRow(index, { productoId: null }); setBuscarFila(index); setQuery(row.descripcionProveedor);
                            }}>Quitar vínculo</button>
                          </div>
                        </>}
                        {conflict && <p role="status" className="flex items-start gap-1 text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="w-4 h-4 shrink-0" />Revisar: el tipo o las medidas no coinciden con el producto enlazado.
                        </p>}
                        {(!prod || buscarFila === index) && <ProductoVinculacionBuscador
                          productos={catalogo} active={buscarFila === index} query={buscarFila === index ? query : ''}
                          disabled={saving} onFocus={() => {
                            if (buscarFila !== index) { setBuscarFila(index); setQuery(row.descripcionProveedor); }
                          }}
                          onQueryChange={value => { setBuscarFila(index); setQuery(value); }}
                          onClose={() => setBuscarFila(null)}
                          onSelect={selected => { patchRow(index, { productoId: selected.id }); setBuscarFila(null); }} />}
                        {!prod && buscarFila !== index && <SugerenciaProducto row={row} catalogo={catalogo}
                          onSelect={selected => patchRow(index, { productoId: selected.id })} />}
                      </td>
                      <td className="p-2"><button type="button" aria-label={`Eliminar fila ${index + 1}`} onClick={() => { patch('items', factura.items.filter((_, i) => i !== index)); setBuscarFila(null); }} className="text-rose-500 p-2"><Trash2 className="w-4 h-4" /></button></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="text-right text-sm font-bold">Total de productos sin IGV: {factura.moneda} {factura.items.reduce((sum, row) => sum + Number(row.precioLote), 0).toFixed(2)}</div>
            </>
          )}
        </fieldset>
        </div>
        <footer className="shrink-0 p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={busy || saving} className="rounded-full border border-slate-200 dark:border-slate-700 px-5 py-2 text-xs font-bold disabled:opacity-40">Cancelar</button>
          <button type="submit" disabled={!factura || busy || saving || !factura.items.length} className="rounded-full bg-blue-600 text-white px-5 py-2 text-xs font-bold disabled:opacity-40">{saving ? 'Guardando historial…' : 'Importar al historial'}</button>
        </footer>
      </form>
    </div>, document.body
  );
}

function SugerenciaProducto({ row, catalogo, onSelect }) {
  const { product, score } = useMemo(() => findBestProductMatch(row.codigoProveedor, row.descripcionProveedor, catalogo),
    [row.codigoProveedor, row.descripcionProveedor, catalogo]);
  if (!product || score < 45 || detectMatchConflict(row.codigoProveedor, row.descripcionProveedor, product)) return null;
  return <div className="rounded-lg border border-blue-200 dark:border-blue-800 p-2">
    <p className="text-slate-500">Sugerencia · revisar antes de enlazar</p>
    <p className="font-bold">{product.nombreCorto}</p>
    <p className="text-slate-500">{product.codigo}</p>
    <button type="button" className="mt-1 text-blue-600 dark:text-blue-400 font-bold" onClick={() => onSelect(product)}>Enlazar sugerencia</button>
  </div>;
}
