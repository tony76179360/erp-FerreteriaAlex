import React, { useState, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { 
    Search, FileText, CheckCircle2, Clock, X, ChevronDown, 
    ChevronUp, User, Calendar, AlertTriangle, ArrowRight, 
    Package, RefreshCw, ShoppingCart, DollarSign, FileCheck
} from 'lucide-react';
import { getCotizaciones } from '../services/CotizacionService';
import { toast } from 'sonner';

const ModalLectorCotizaciones = ({ isOpen, onClose, onSelectCotizacion, productosMaestros = [] }) => {
    const [cotizaciones, setCotizaciones] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [busqueda, setBusqueda] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('ACEPTADA'); // Por defecto 'ACEPTADA'
    const [expandidoId, setExpandidoId] = useState(null);

    const cargarCotizaciones = async () => {
        setCargando(true);
        try {
            const data = await getCotizaciones();
            data.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
            setCotizaciones(data);
        } catch (error) {
            console.error("Error al cargar cotizaciones:", error);
            toast.error("No se pudieron cargar las cotizaciones");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            cargarCotizaciones();
            setBusqueda('');
            setExpandidoId(null);
        }
    }, [isOpen]);

    // Cerrar con Escape
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    const cotizacionesFiltradas = useMemo(() => {
        return cotizaciones.filter(c => {
            const numDoc = (c.numeroDocumento || '').toLowerCase();
            const cliente = (c.clienteNombre || '').toLowerCase();
            const clienteDoc = (c.clienteDocumento || '').toLowerCase();
            const term = busqueda.toLowerCase().trim();

            const matchesSearch = !term || numDoc.includes(term) || cliente.includes(term) || clienteDoc.includes(term);
            const matchesEstado = filtroEstado === 'TODOS' || c.estado === filtroEstado;

            return matchesSearch && matchesEstado;
        });
    }, [cotizaciones, busqueda, filtroEstado]);

    const totalAprobadas = cotizaciones.filter(c => c.estado === 'ACEPTADA').length;
    const totalFacturadas = cotizaciones.filter(c => c.estado === 'FACTURADA').length;
    const totalPendientes = cotizaciones.filter(c => c.estado === 'PENDIENTE').length;

    const formatearMoneda = (monto, moneda = 'PEN') => {
        return new Intl.NumberFormat('es-PE', { 
            style: 'currency', 
            currency: moneda 
        }).format(monto || 0);
    };

    const formatearFecha = (fechaStr) => {
        if (!fechaStr) return '';
        return new Date(fechaStr).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    // Verificar si algún producto de la cotización tiene stock menor al solicitado
    const verificarStock = (detalles = []) => {
        if (!productosMaestros || productosMaestros.length === 0) return { tieneAlerta: false, sinStock: [] };
        
        const faltantes = [];
        for (const det of detalles) {
            const p = productosMaestros.find(prod => prod.id === det.productoId);
            if (p && p.controlStock !== false) {
                const stock = p.stockActual || 0;
                const cant = Number(det.cantidad) || 0;
                if (stock < cant) {
                    faltantes.push({
                        nombre: det.productoNombre,
                        solicitado: cant,
                        disponible: stock
                    });
                }
            }
        }
        return {
            tieneAlerta: faltantes.length > 0,
            sinStock: faltantes
        };
    };

    if (!isOpen) return null;

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
            <div 
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Cabecera del Modal */}
                <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-indigo-50/80 via-white to-white dark:from-indigo-950/20 dark:via-slate-900 dark:to-slate-900">
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
                            <FileText className="w-6 h-6" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                    Lector de Cotizaciones
                                </h2>
                                <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs px-2.5 py-0.5 rounded-full font-extrabold border border-emerald-200 dark:border-emerald-800/50">
                                    {totalAprobadas} Aprobadas
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Selecciona una cotización aprobada para cargar automáticamente productos, cantidades y precios pactados al carrito de venta.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={cargarCotizaciones}
                            disabled={cargando}
                            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                            title="Recargar cotizaciones"
                        >
                            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin text-indigo-600' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                            title="Cerrar modal (Esc)"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Filtros y Buscador */}
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row gap-3 items-center justify-between">
                    <div className="relative flex-1 w-full">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Buscar por N° Cotización, Cliente o RUC/DNI..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            autoFocus
                            className="w-full pl-10 pr-9 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs"
                        />
                        {busqueda && (
                            <button
                                type="button"
                                onClick={() => setBusqueda('')}
                                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl self-stretch sm:self-auto shrink-0 text-xs font-bold">
                        <button
                            type="button"
                            onClick={() => setFiltroEstado('ACEPTADA')}
                            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                filtroEstado === 'ACEPTADA'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                        >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Pendientes ({totalAprobadas})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setFiltroEstado('FACTURADA')}
                            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                filtroEstado === 'FACTURADA'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                        >
                            <FileCheck className="w-3.5 h-3.5" />
                            <span>Facturadas ({totalFacturadas})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setFiltroEstado('TODOS')}
                            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                filtroEstado === 'TODOS'
                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                        >
                            <span>Todas ({cotizaciones.length})</span>
                        </button>
                    </div>
                </div>

                {/* Contenido / Lista de Cotizaciones */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar space-y-3">
                    {cargando ? (
                        <div className="py-20 text-center">
                            <div className="w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Cargando cotizaciones...</p>
                            <p className="text-xs text-slate-400 mt-1">Obteniendo cotizaciones aprobadas para facturar</p>
                        </div>
                    ) : cotizacionesFiltradas.length === 0 ? (
                        <div className="py-16 text-center bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                            <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-sm">
                                <FileText className="w-7 h-7 text-slate-400" />
                            </div>
                            <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                                {filtroEstado === 'ACEPTADA' 
                                    ? 'No hay cotizaciones aprobadas pendientes' 
                                    : 'No se encontraron cotizaciones'}
                            </p>
                            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                                {filtroEstado === 'ACEPTADA'
                                    ? 'Aprueba una proforma en el módulo de Cotizaciones marcándola como "Aceptada" para que aparezca aquí automáticamente.'
                                    : 'Prueba cambiando los términos de búsqueda o filtros.'}
                            </p>
                        </div>
                    ) : (
                        cotizacionesFiltradas.map((cot) => {
                            const isExpandido = expandidoId === cot.id;
                            const isAceptada = cot.estado === 'ACEPTADA';
                            const isFacturada = cot.estado === 'FACTURADA';
                            const detalles = cot.detalles || [];
                            const stockInfo = verificarStock(detalles);

                            return (
                                <div 
                                    key={cot.id}
                                    className={`rounded-2xl border transition-all duration-200 ${
                                        isAceptada 
                                            ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 hover:shadow-md' 
                                            : isFacturada
                                            ? 'bg-white dark:bg-slate-900 border-blue-200/70 dark:border-blue-900/50 hover:shadow-md'
                                            : 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/50 opacity-75'
                                    }`}
                                >
                                    {/* Fila Principal */}
                                    <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                        <div className="flex items-start gap-3.5 flex-1 min-w-0">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 mt-0.5 ${
                                                isAceptada 
                                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40' 
                                                    : isFacturada
                                                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40'
                                                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40'
                                            }`}>
                                                {isAceptada && <CheckCircle2 className="w-5 h-5" />}
                                                {isFacturada && <FileCheck className="w-5 h-5" />}
                                                {!isAceptada && !isFacturada && <Clock className="w-5 h-5" />}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-mono font-bold text-sm text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200/60 dark:border-indigo-800/40">
                                                        {cot.numeroDocumento}
                                                    </span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider ${
                                                        isAceptada 
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' 
                                                            : isFacturada
                                                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                                    }`}>
                                                        {cot.estado}
                                                    </span>
                                                    <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                                                        <Calendar className="w-3 h-3" />
                                                        {formatearFecha(cot.fecha)}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-700 dark:text-slate-200 font-bold">
                                                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span className="truncate">{cot.clienteNombre || 'Cliente Varios'}</span>
                                                    {cot.clienteDocumento && (
                                                        <span className="text-[11px] font-mono text-slate-400 font-normal">
                                                            ({cot.clienteDocumento})
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Alerta de Stock si faltan unidades */}
                                                {stockInfo.tieneAlerta && (
                                                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/50 dark:border-amber-800/40">
                                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                                        <span>{stockInfo.sinStock.length} producto(s) con stock menor al cotizado</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Total y Botones */}
                                        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 dark:border-slate-800">
                                            <div className="text-left sm:text-right">
                                                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                                    Total Cotizado
                                                </div>
                                                <div className="text-base sm:text-lg font-black font-mono text-slate-900 dark:text-slate-100">
                                                    {formatearMoneda(cot.total, cot.moneda)}
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-medium">
                                                    {detalles.length} producto{detalles.length === 1 ? '' : 's'}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandidoId(isExpandido ? null : cot.id)}
                                                    className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl transition-all cursor-pointer text-xs font-bold flex items-center gap-1"
                                                    title={isExpandido ? "Ocultar detalles" : "Ver productos cotizados"}
                                                >
                                                    {isExpandido ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                </button>

                                                {isFacturada ? (
                                                    <span className="px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 bg-blue-100/70 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shadow-2xs">
                                                        <FileCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                                        <span>Ya Facturada</span>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => onSelectCotizacion(cot)}
                                                        className="px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20"
                                                    >
                                                        <ShoppingCart className="w-4 h-4" />
                                                        <span>Cargar en Venta</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Acordeón de Ítems / Previsualización */}
                                    {isExpandido && (
                                        <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 p-4 rounded-b-2xl animate-in fade-in duration-150">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                                    <Package className="w-3.5 h-3.5" /> Productos incluidos en la cotización:
                                                </span>
                                                {cot.formaPago && (
                                                    <span className="text-[11px] text-slate-500 font-medium">
                                                        Pago: <strong className="text-slate-700 dark:text-slate-300">{cot.formaPago}</strong>
                                                    </span>
                                                )}
                                            </div>

                                            <div className="overflow-x-auto">
                                                <table className="w-full text-xs">
                                                    <thead>
                                                        <tr className="text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800 pb-1 text-left text-[10px] uppercase">
                                                            <th className="py-1.5">Producto</th>
                                                            <th className="py-1.5 text-center">Cant.</th>
                                                            <th className="py-1.5 text-right">P. Unit.</th>
                                                            <th className="py-1.5 text-right">Desc.</th>
                                                            <th className="py-1.5 text-right">Subtotal</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/40">
                                                        {detalles.map((d, idx) => (
                                                            <tr key={idx} className="hover:bg-slate-100/50 dark:hover:bg-slate-800/30">
                                                                <td className="py-2 pr-3">
                                                                    <div className="font-bold text-slate-800 dark:text-slate-200">
                                                                        {d.productoNombre}
                                                                    </div>
                                                                    {d.productoCodigo && (
                                                                        <div className="text-[10px] font-mono text-slate-400">
                                                                            {d.productoCodigo}
                                                                        </div>
                                                                    )}
                                                                    {/* Accesorios si existen */}
                                                                    {d.accesorios && d.accesorios.length > 0 && (
                                                                        <div className="mt-1 pl-2 border-l-2 border-indigo-300 dark:border-indigo-700 space-y-0.5">
                                                                            {d.accesorios.map((acc, aIdx) => (
                                                                                <div key={acc.productoId || aIdx} className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                                                                                    + {acc.cantidad}x {acc.productoNombre} {Number(acc.precioUnitario || 0) > 0 ? `(S/ ${Number(acc.precioUnitario).toFixed(2)})` : <span className="text-[9.5px] opacity-75">(Incluido)</span>}
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="py-2 text-center font-bold text-slate-700 dark:text-slate-300">
                                                                    {d.cantidad} <span className="text-[10px] font-normal text-slate-400">{d.unidadAbreviatura || 'UND'}</span>
                                                                </td>
                                                                <td className="py-2 text-right font-mono text-slate-600 dark:text-slate-400">
                                                                    {formatearMoneda(d.precioUnitario, cot.moneda)}
                                                                </td>
                                                                <td className="py-2 text-right font-mono text-rose-500">
                                                                    {Number(d.descuento || 0) > 0 ? `-${formatearMoneda(d.descuento, cot.moneda)}` : '-'}
                                                                </td>
                                                                <td className="py-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                                                                    {formatearMoneda(d.subtotal || d.total, cot.moneda)}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Pie del Modal */}
                <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        Al seleccionar, el carrito actual será reemplazado con los productos cotizados.
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold transition-all cursor-pointer"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default ModalLectorCotizaciones;
