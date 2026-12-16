import { useEffect, useState } from 'react';
import { getCompras, anularCompra } from '../services/CompraService';
import { Eye, XCircle, ShoppingBag, Search, Calendar, FileText, CheckCircle2, AlertOctagon, Package, ArrowUpRight, DollarSign } from 'lucide-react';
import SlideOver from './SlideOver';
import { toast } from 'sonner';
import { filtrarYOrdenarFechasCompras, formatearFechaCompra, horaIngresoCompra } from '../utils/fechasCompras';

const HistorialCompras = () => {
    const [compras, setCompras] = useState([]);
    const [cargando, setCargando] = useState(true);
    
    // Filtros
    const [searchTerm, setSearchTerm] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('TODOS');
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');
    const [tipoFecha, setTipoFecha] = useState('fechaRegistro');

    // For detail view
    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [selectedCompra, setSelectedCompra] = useState(null);

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getCompras();
            setCompras(data);
        } catch (error) {
            toast.error("Hubo un problema al cargar el historial de compras");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const handleViewDetail = (compra) => {
        setSelectedCompra(compra);
        setIsDetailOpen(true);
    };

    const handleAnular = async (id) => {
        if (window.confirm("¿Está seguro de que desea anular esta compra? Esto revertirá el stock ingresado al inventario.")) {
            try {
                await anularCompra(id);
                cargarDatos();
                toast.success("Compra anulada exitosamente");
            } catch (error) {
                toast.error("Error al anular la compra. Puede que ya esté anulada.");
            }
        }
    };

    const formatDate = formatearFechaCompra;

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount || 0);
    };

    const filteredCompras = filtrarYOrdenarFechasCompras(compras.filter(compra => {
        let matchSearch = true;
        let matchEstado = true;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const provName = (compra.proveedorNombre || '').toLowerCase();
            const numDoc = (compra.numeroDocumento || '').toLowerCase();
            matchSearch = provName.includes(term) || numDoc.includes(term);
        }

        if (filtroEstado !== 'TODOS') {
            matchEstado = compra.estado === filtroEstado;
        }

        return matchSearch && matchEstado;
    }), fechaInicio, fechaFin, tipoFecha);

    // Calcular estadísticas rápidas
    const totalComprasMonto = filteredCompras
        .filter(c => c.estado !== 'ANULADO')
        .reduce((sum, c) => sum + (c.total || 0), 0);

    return (
        <div className="p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Historial de Compras
                        <span className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {filteredCompras.length} registros
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Ingresos más recientes primero. La fecha de ingreso al sistema y la emisión del documento se muestran por separado.</p>
                </div>
                
                {/* Stat Card */}
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-5 py-3 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 shadow-sm flex items-center gap-4">
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                        <DollarSign className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Comprado (Válido)</p>
                        <p className="text-lg font-bold text-slate-800 dark:text-slate-100 font-mono">
                            S/ {formatCurrency(totalComprasMonto)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col lg:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por proveedor o Nº de documento..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="flex flex-wrap gap-3 w-full lg:w-auto items-center">
                    {/* Date Inputs */}
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <span className="block mb-1">Filtrar fechas por</span>
                        <select value={tipoFecha} onChange={(e) => setTipoFecha(e.target.value)}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
                            <option value="fechaRegistro">Ingreso al sistema</option>
                            <option value="fechaEmision">Emisión del documento</option>
                        </select>
                    </label>
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        <Calendar className="w-4 h-4 text-slate-400 ml-1.5" />
                        <input
                            type="date"
                            className="bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none py-1 px-1"
                            value={fechaInicio}
                            onChange={(e) => setFechaInicio(e.target.value)}
                            title="Fecha Desde"
                            aria-label="Fecha desde"
                            max={fechaFin || undefined}
                        />
                        <span className="text-slate-400 font-bold">-</span>
                        <input
                            type="date"
                            className="bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none py-1 px-1"
                            value={fechaFin}
                            onChange={(e) => setFechaFin(e.target.value)}
                            title="Fecha Hasta"
                            aria-label="Fecha hasta"
                            min={fechaInicio || undefined}
                        />
                    </div>
                    {(fechaInicio || fechaFin) && (
                        <button onClick={() => { setFechaInicio(''); setFechaFin(''); }}
                            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 px-2 py-2">
                            Limpiar fechas
                        </button>
                    )}

                    {/* Filter Estado */}
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center">
                        {[
                            { id: 'TODOS', label: 'Todos' },
                            { id: 'EMITIDO', label: 'Emitidos' },
                            { id: 'ANULADO', label: 'Anulados' }
                        ].map(estado => (
                            <button
                                key={estado.id}
                                onClick={() => setFiltroEstado(estado.id)}
                                className={`px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                                    filtroEstado === estado.id 
                                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                            >
                                {estado.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            
            {/* Table */}
            {cargando ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando historial de compras...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">Ingreso al sistema</th>
                                    <th className="p-4 font-semibold">Emisión del documento</th>
                                    <th className="p-4 font-semibold">Comprobante</th>
                                    <th className="p-4 font-semibold">Proveedor</th>
                                    <th className="p-4 font-semibold text-right">Total</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredCompras.map((compra) => (
                                    <tr key={compra.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                                                <Calendar className="w-4 h-4 text-slate-400" />
                                                <div>
                                                    <span>{formatDate(compra.fechaRegistro)}</span>
                                                    <span className="block text-xs text-slate-400 font-mono mt-1">{horaIngresoCompra(compra.fechaRegistro)}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                                            {formatDate(compra.fechaEmision)}
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-2 py-0.5 rounded-md text-xs font-bold font-mono border border-indigo-200/50 dark:border-indigo-500/20">
                                                    {compra.tipoComprobante}
                                                </span>
                                                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono text-xs">
                                                    {compra.numeroDocumento}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                {compra.proveedorNombre}
                                            </div>
                                            <div className="text-xs text-slate-400 font-mono mt-0.5">
                                                RUC: {compra.proveedorDocumento}
                                            </div>
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-right">
                                            <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                                                {compra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(compra.total)}
                                            </span>
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                                compra.estado === 'EMITIDO' 
                                                ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' 
                                                : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
                                            }`}>
                                                {compra.estado === 'EMITIDO' ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <AlertOctagon className="w-3 h-3 text-rose-500" />}
                                                {compra.estado}
                                            </span>
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button 
                                                    onClick={() => handleViewDetail(compra)}
                                                    className="p-2 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Ver Detalle"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                {compra.estado !== 'ANULADO' && (
                                                    <button 
                                                        onClick={() => handleAnular(compra.id)}
                                                        className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                        title="Anular Compra"
                                                    >
                                                        <XCircle className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredCompras.length === 0 && (
                                    <tr>
                                        <td colSpan="7" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <ShoppingBag className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron compras</p>
                                                <p className="text-xs text-slate-400 mt-1">Ajusta los filtros de búsqueda o rango de fechas.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Detalle SlideOver */}
            <SlideOver 
                isOpen={isDetailOpen} 
                onClose={() => setIsDetailOpen(false)}
                title="Desglose de Compra"
            >
                {selectedCompra && (
                    <div className="space-y-6">
                        {/* Cabecera Info Card */}
                        <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-md space-y-4">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] font-bold tracking-wider uppercase text-indigo-300 bg-indigo-950/80 px-2 py-0.5 rounded border border-indigo-800/60">
                                        {selectedCompra.tipoComprobante}
                                    </span>
                                    <h3 className="text-xl font-bold font-mono mt-1 text-white">{selectedCompra.numeroDocumento}</h3>
                                </div>
                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    selectedCompra.estado === 'EMITIDO'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                }`}>
                                    {selectedCompra.estado}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4 text-xs border-t border-slate-800 pt-3">
                                <div>
                                    <p className="text-slate-400 font-medium">Proveedor</p>
                                    <p className="font-bold text-slate-100 text-sm mt-0.5">{selectedCompra.proveedorNombre}</p>
                                    <p className="text-slate-400 font-mono mt-0.5">RUC: {selectedCompra.proveedorDocumento}</p>
                                </div>
                                <div>
                                    <p className="text-slate-400 font-medium">Fecha Emisión</p>
                                    <p className="font-bold text-slate-100 text-sm mt-0.5">{formatDate(selectedCompra.fechaEmision)}</p>
                                    <p className="text-slate-400 font-medium mt-2">Ingreso al sistema</p>
                                    <p className="font-bold text-slate-100 text-sm mt-0.5">{formatDate(selectedCompra.fechaRegistro)} {horaIngresoCompra(selectedCompra.fechaRegistro)}</p>
                                    <p className="text-slate-400 mt-0.5">Moneda: <strong className="text-slate-200">{selectedCompra.moneda}</strong></p>
                                </div>
                            </div>
                        </div>

                        {/* Tabla Detalles */}
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                    <Package className="w-4 h-4 text-indigo-500" />
                                    Líneas de Compra ({selectedCompra.detalles?.length || 0})
                                </h4>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 overflow-hidden shadow-sm">
                                <table className="min-w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                                        <tr>
                                            <th className="p-3">Producto</th>
                                            <th className="p-3 text-right">Cant.</th>
                                            <th className="p-3 text-right">Costo Unit.</th>
                                            <th className="p-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {selectedCompra.detalles?.map((det) => (
                                            <tr key={det.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                                <td className="p-3">
                                                    <div className="font-bold text-slate-800 dark:text-slate-200">{det.productoNombre}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">SKU: {det.productoCodigo}</div>
                                                </td>
                                                <td className="p-3 text-right font-bold font-mono text-slate-700 dark:text-slate-300">{det.cantidad}</td>
                                                <td className="p-3 text-right font-mono text-slate-600 dark:text-slate-400">{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(det.costoUnitario)}</td>
                                                <td className="p-3 text-right font-bold font-mono text-slate-900 dark:text-slate-100">{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(det.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Totales Card */}
                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 space-y-2 text-sm">
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                <span>Subtotal:</span>
                                <span className="font-mono font-medium text-slate-700 dark:text-slate-200">{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(selectedCompra.subtotal)}</span>
                            </div>
                            {selectedCompra.descuento > 0 && (
                                <div className="flex justify-between text-rose-500 font-medium">
                                    <span>Descuento:</span>
                                    <span className="font-mono">-{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(selectedCompra.descuento)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                <span>IGV ({selectedCompra.porcentajeIgv}%):</span>
                                <span className="font-mono font-medium text-slate-700 dark:text-slate-200">{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(selectedCompra.igv)}</span>
                            </div>
                            <div className="flex justify-between items-center text-base font-bold text-slate-900 dark:text-slate-100 border-t border-slate-200 dark:border-slate-700 pt-3 mt-2">
                                <span>TOTAL PAGADO:</span>
                                <span className="text-xl font-mono text-indigo-600 dark:text-indigo-400">{selectedCompra.moneda === 'USD' ? '$' : 'S/'} {formatCurrency(selectedCompra.total)}</span>
                            </div>
                        </div>
                    </div>
                )}
            </SlideOver>
        </div>
    );
};

export default HistorialCompras;
