import { useId, useMemo } from 'react';
import { Search } from 'lucide-react';
import { buscarProductosParaVincular } from '../utils/productLinkSearch';

// Controlled by the row: both purchases and price imports use the same search.
export default function ProductoVinculacionBuscador({ productos, query, active, onQueryChange, onFocus, onClose, onSelect, disabled = false }) {
  const id = useId();
  const resultados = useMemo(() => active ? buscarProductosParaVincular(productos, query) : [], [productos, query, active]);
  return (
    <div className="min-w-[200px] flex-1">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
        <input type="text" aria-label="Buscar producto para vincular" aria-controls={active ? id : undefined}
          autoComplete="off" disabled={disabled}
          placeholder="Buscar en catálogo para asociar..."
          className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
          value={query} onChange={e => onQueryChange(e.target.value)} onFocus={onFocus}
          onKeyDown={e => {
            if (e.key === 'Enter') e.preventDefault();
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
          }} />
      </div>
      {active && <div id={id} className="mt-1 w-full bg-white dark:bg-slate-800 max-h-48 rounded-xl overflow-auto text-xs border border-slate-200 dark:border-slate-700">
        {resultados.map(prod => (
          <button type="button" key={prod.id} disabled={disabled} onClick={() => onSelect(prod)}
            className="w-full text-left py-2 px-3 hover:bg-emerald-50 dark:hover:bg-slate-700 focus:bg-emerald-50 dark:focus:bg-slate-700">
            <span className="block font-bold">{prod.nombreCorto}</span>
            <span className="block text-slate-500">Cód: {prod.codigo} · Stock: {Number(prod.stockActual || 0).toFixed(2)} · S/ {Number(prod.precioVenta || 0).toFixed(2)}</span>
          </button>
        ))}
        {!resultados.length && <p className="p-3 text-slate-500">{query.trim() ? 'No hay coincidencias. Prueba con menos palabras o con el código.' : 'Escribe un nombre, medida, marca o código.'}</p>}
        <button type="button" onClick={onClose} className="w-full p-2 text-slate-500 hover:underline">Cerrar búsqueda</button>
      </div>}
    </div>
  );
}
