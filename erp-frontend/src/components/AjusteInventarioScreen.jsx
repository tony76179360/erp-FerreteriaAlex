import React, { useState, useEffect } from 'react';
import { Save, Search, AlertCircle, ArrowDown, ArrowUp, RefreshCcw, Package, Layers, CheckCircle2, ShieldAlert } from 'lucide-react';
import { getProductos } from '../services/ProductoService';
import { registrarAjuste } from '../services/InventarioService';
import { toast } from 'sonner';

const AjusteInventarioScreen = () => {
    const [productos, setProductos] = useState([]);
    const [productoBuscado, setProductoBuscado] = useState('');
    const [productoSeleccionado, setProductoSeleccionado] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [form, setForm] = useState({
        tipoMovimiento: 'ENTRADA',
        cantidad: '',
        justificacion: ''
    });

    useEffect(() => {
        cargarProductos();
    }, []);

    const cargarProductos = async () => {
        try {
            const data = await getProductos();
            setProductos(data);
        } catch (error) {
            console.error("Error al cargar productos", error);
            toast.error("Error al cargar la lista de productos");
        }
    };

    const handleBuscar = (e) => {
        setProductoBuscado(e.target.value);
    };

    const handleSelectProducto = (p) => {
        if (!p.controlStock) {
            toast.warning("Este producto no maneja control de stock.");
            return;
        }
        setProductoSeleccionado(p);
        setProductoBuscado('');
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!productoSeleccionado) {
            toast.warning('Por favor seleccione un producto');
            return;
        }
        
        if (!form.justificacion.trim()) {
            toast.warning('La justificación es obligatoria para registrar el ajuste');
            return;
        }

        const cantidadNum = parseFloat(form.cantidad);
        if (isNaN(cantidadNum) || cantidadNum <= 0) {
            toast.warning('La cantidad debe ser mayor a cero');
            return;
        }

        if (form.tipoMovimiento === 'SALIDA' && cantidadNum > (productoSeleccionado.stockActual || 0)) {
            toast.error('No hay suficiente stock para realizar esta salida. Stock negativo prohibido.');
            return;
        }

        try {
            setIsSubmitting(true);
            await registrarAjuste({
                productoId: productoSeleccionado.id,
                tipoMovimiento: form.tipoMovimiento,
                cantidad: cantidadNum,
                justificacion: form.justificacion
            });
            toast.success('Ajuste de inventario registrado correctamente');
            setProductoSeleccionado(null);
            setForm({ tipoMovimiento: 'ENTRADA', cantidad: '', justificacion: '' });
            cargarProductos();
        } catch (error) {
            console.error("Error al registrar ajuste", error);
            toast.error(error.response?.data?.message || 'Ocurrió un error al registrar el ajuste');
        } finally {
            setIsSubmitting(false);
        }
    };

    const stockActual = productoSeleccionado ? (productoSeleccionado.stockActual || 0) : 0;
    const cantidadIngresada = parseFloat(form.cantidad) || 0;
    let stockResultante = stockActual;
    if (productoSeleccionado) {
        if (form.tipoMovimiento === 'ENTRADA') stockResultante += cantidadIngresada;
        else stockResultante -= cantidadIngresada;
    }

    const productosFiltrados = productos.filter(p => 
        (p.codigo?.toLowerCase().includes(productoBuscado.toLowerCase()) || 
         p.nombreCorto?.toLowerCase().includes(productoBuscado.toLowerCase()))
    ).slice(0, 6);

    return (
        <div className="p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 overflow-y-auto transition-colors duration-300">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                    Ajuste de Inventario
                    <span className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                        Kardex Manual
                    </span>
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">
                    Registro directo de ingresos o egresos físicos (mermas, saldos iniciales, correcciones de conteo)
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-7xl">
                {/* Panel Izquierdo: Selección y Formulario */}
                <div className="lg:col-span-7 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 p-6 lg:p-8">
                    
                    {!productoSeleccionado ? (
                        <div className="mb-6 relative">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                                1. Seleccionar Producto del Catálogo
                            </label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Search className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    value={productoBuscado}
                                    onChange={handleBuscar}
                                    placeholder="Buscar por código SKU o nombre de producto..."
                                    className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400"
                                />
                            </div>
                            
                            {productoBuscado && productosFiltrados.length > 0 && (
                                <ul className="absolute z-20 w-full mt-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
                                    {productosFiltrados.map(p => (
                                        <li 
                                            key={p.id}
                                            onClick={() => handleSelectProducto(p)}
                                            className="p-3.5 hover:bg-indigo-50/60 dark:hover:bg-slate-800 cursor-pointer flex justify-between items-center transition-all group"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
                                                    <Package className="w-4 h-4" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-800 dark:text-slate-100 text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{p.nombreCorto}</p>
                                                    <p className="text-xs text-slate-400 font-mono">SKU: {p.codigo}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] uppercase font-bold text-slate-400">Stock Actual</span>
                                                <p className="font-extrabold text-slate-800 dark:text-slate-200 text-sm font-mono">{p.stockActual || 0}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    ) : (
                        <div className="mb-6 p-4 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40 rounded-2xl relative flex justify-between items-center">
                            <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-indigo-500/20">
                                    <Package className="w-6 h-6" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Producto Vinculado</span>
                                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">{productoSeleccionado.nombreCorto}</h3>
                                    <p className="text-xs text-slate-400 font-mono">SKU: {productoSeleccionado.codigo}</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setProductoSeleccionado(null)}
                                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 transition-all shadow-sm"
                            >
                                Cambiar
                            </button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className={`space-y-6 ${!productoSeleccionado ? 'opacity-40 pointer-events-none' : ''}`}>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                                2. Tipo de Movimiento
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setForm({...form, tipoMovimiento: 'ENTRADA'})}
                                    className={`py-3 px-4 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm transition-all ${
                                        form.tipoMovimiento === 'ENTRADA' 
                                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900' 
                                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    <ArrowUp className="w-4 h-4" /> Entrada (Ingreso)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setForm({...form, tipoMovimiento: 'SALIDA'})}
                                    className={`py-3 px-4 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm transition-all ${
                                        form.tipoMovimiento === 'SALIDA' 
                                        ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/25 ring-2 ring-rose-500 ring-offset-2 dark:ring-offset-slate-900' 
                                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    <ArrowDown className="w-4 h-4" /> Salida (Egreso/Merma)
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                                3. Cantidad a Ajustar
                            </label>
                            <input
                                type="number"
                                name="cantidad"
                                min="0.01"
                                step="0.01"
                                required
                                value={form.cantidad}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-slate-800 dark:text-slate-100 text-xl font-bold font-mono"
                                placeholder="0.00"
                            />
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    4. Justificación / Motivo
                                </label>
                                <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider">Obligatorio</span>
                            </div>
                            <textarea
                                name="justificacion"
                                required
                                rows="3"
                                value={form.justificacion}
                                onChange={handleChange}
                                placeholder="Ej: Conteo físico fin de mes, producto averiado en almacén, donación..."
                                className="w-full p-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-slate-800 dark:text-slate-100 text-sm resize-none font-medium placeholder-slate-400"
                            ></textarea>
                            <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                                Esta justificación quedará registrada de forma inmutable en el Kardex.
                            </p>
                        </div>

                        <button 
                            type="submit" 
                            disabled={!productoSeleccionado || isSubmitting || stockResultante < 0}
                            className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                        >
                            {isSubmitting ? (
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    Registrar Ajuste de Kardex
                                </>
                            )}
                        </button>
                    </form>
                </div>

                {/* Panel Derecho: Previsualización de Impacto */}
                <div className="lg:col-span-5 space-y-6">
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl p-6 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-6">
                        <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg tracking-tight flex items-center gap-2">
                                <Layers className="w-5 h-5 text-indigo-500" />
                                Impacto en Inventario
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">Cálculo en vivo antes de persistir la transacción</p>
                        </div>
                        
                        <div className="space-y-4 text-sm">
                            <div className="flex justify-between items-center p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400 font-medium">Stock Actual Registrado</span>
                                <span className="text-xl font-bold font-mono text-slate-800 dark:text-slate-100">{stockActual}</span>
                            </div>
                            
                            <div className="flex justify-between items-center p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-2">
                                    Movimiento
                                    {form.tipoMovimiento === 'ENTRADA' ? (
                                        <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                                            + Entrada
                                        </span>
                                    ) : (
                                        <span className="bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                                            - Salida
                                        </span>
                                    )}
                                </span>
                                <span className={`text-xl font-bold font-mono ${form.tipoMovimiento === 'ENTRADA' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                    {form.tipoMovimiento === 'ENTRADA' ? '+' : '-'}{cantidadIngresada}
                                </span>
                            </div>

                            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center">
                                <div>
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Nuevo Saldo Kardex</span>
                                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Stock Resultante</span>
                                </div>
                                <span className={`text-3xl font-extrabold font-mono ${
                                    stockResultante < 0 
                                    ? 'text-rose-600 dark:text-rose-400' 
                                    : 'text-indigo-600 dark:text-indigo-400'
                                }`}>
                                    {stockResultante}
                                </span>
                            </div>
                        </div>

                        {stockResultante < 0 && (
                            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40 rounded-2xl flex items-start gap-3 text-xs font-medium">
                                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-bold">Operación Bloqueada</p>
                                    <p className="mt-0.5">El sistema prohíbe terminantemente los saldos negativos de inventario. Verifica la cantidad ingresada.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AjusteInventarioScreen;
