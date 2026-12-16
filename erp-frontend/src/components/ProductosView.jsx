import React from 'react';
import { Calculator } from 'lucide-react';
import ProductoList from './ProductoList';

const ProductosView = ({ onOpenTablasCosteo }) => {
  return (
    <div className="flex-1 overflow-auto p-6 lg:p-8">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#141418] dark:text-slate-100 tracking-tight">Productos</h1>
        </div>
        {onOpenTablasCosteo && (
          <button
            onClick={onOpenTablasCosteo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#141418] dark:text-slate-100 border border-slate-200/90 dark:border-slate-700 text-xs font-bold shadow-2xs transition-all cursor-pointer"
          >
            <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Ir a Tablas de Precios</span>
          </button>
        )}
      </div>

      <div className="-mx-6 lg:-mx-8 -mt-4">
        <ProductoList />
      </div>
    </div>
  );
};

export default ProductosView;
