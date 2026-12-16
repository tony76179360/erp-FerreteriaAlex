import { useEffect, useState, useMemo } from 'react';
import { getOrdenesCompra, updateEstadoOrden, actualizarVerificacionOrden } from '../services/OrdenCompraService';
import { 
    Eye, XCircle, ShoppingBag, Search, CheckCircle, Download, Pencil, 
    Calendar, FileText, CheckCircle2, AlertOctagon, Clock, Package, 
    Printer, Check, X, Save, RefreshCw, ListFilter, CheckCheck, 
    RotateCcw, Sparkles, MessageSquare, Layers, Send, Plus
} from 'lucide-react';
import SlideOver from './SlideOver';
import OrdenCompraPrintTemplate from './OrdenCompraPrintTemplate';
import { toast } from 'sonner';

const OrdenesCompraList = ({ onNuevaOrden, onEditarOrden, onNuevaOrdenConProductos }) => {
    const [ordenes, setOrdenes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [ordenParaImprimir, setOrdenParaImprimir] = useState(null);
    
    // Filtros
    const [searchTerm, setSearchTerm] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('TODOS');
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');

    // Estado del SlideOver de Verificación y Detalle
    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [selectedOrden, setSelectedOrden] = useState(null);
    const [detallesVerificacion, setDetallesVerificacion] = useState([]);
    const [filtroDisponibilidad, setFiltroDisponibilidad] = useState('TODOS');
    const [guardandoVerificacion, setGuardandoVerificacion] = useState(false);
    const [hayCambios, setHayCambios] = useState(false);

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getOrdenesCompra();
            setOrdenes(data);
        } catch (error) {
            toast.error("Hubo un problema al cargar los pedidos de compra");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const handleViewDetail = (orden) => {
        setSelectedOrden(orden);
        const items = (orden.detalles || []).map(d => ({
            ...d,
            estadoDisponibilidad: d.estadoDisponibilidad || 'PENDIENTE',
            notaDisponibilidad: d.notaDisponibilidad || ''
        }));
        setDetallesVerificacion(items);
        setFiltroDisponibilidad('TODOS');
        setHayCambios(false);
        setIsDetailOpen(true);
    };

    const handleToggleDisponibilidad = (indexInFiltered, nuevoEstado) => {
        const itemFiltered = productosFiltrados[indexInFiltered];
        if (!itemFiltered) return;

        setDetallesVerificacion(prev => {
            return prev.map(item => {
                const match = (item.id && item.id === itemFiltered.id) || 
                              (item.productoId === itemFiltered.productoId);
                if (match) {
                    const actual = item.estadoDisponibilidad;
                    return {
                        ...item,
                        estadoDisponibilidad: actual === nuevoEstado ? 'PENDIENTE' : nuevoEstado
                    };
                }
                return item;
            });
        });
        setHayCambios(true);
    };

    const handleNotaChange = (indexInFiltered, nota) => {
        const itemFiltered = productosFiltrados[indexInFiltered];
        if (!itemFiltered) return;

        setDetallesVerificacion(prev => {
            return prev.map(item => {
                const match = (item.id && item.id === itemFiltered.id) || 
                              (item.productoId === itemFiltered.productoId);
                if (match) {
                    return { ...item, notaDisponibilidad: nota };
                }
                return item;
            });
        });
        setHayCambios(true);
    };

    const handleMarcarTodos = (estado) => {
        setDetallesVerificacion(prev => prev.map(d => ({ ...d, estadoDisponibilidad: estado })));
        setHayCambios(true);
    };

    const handleGuardarVerificacion = async () => {
        if (!selectedOrden) return;
        try {
            setGuardandoVerificacion(true);
            const payload = detallesVerificacion.map(d => ({
                id: d.id,
                productoId: d.productoId,
                estadoDisponibilidad: d.estadoDisponibilidad,
                notaDisponibilidad: d.notaDisponibilidad
            }));
            const ordenActualizada = await actualizarVerificacionOrden(selectedOrden.id, payload);
            setOrdenes(prev => prev.map(o => o.id === selectedOrden.id ? ordenActualizada : o));
            setSelectedOrden(ordenActualizada);
            setHayCambios(false);
            toast.success("Verificación de productos guardada correctamente");
        } catch (error) {
            console.error(error);
            toast.error("Error al guardar la verificación");
        } finally {
            setGuardandoVerificacion(false);
        }
    };

    const handleReenviarFaltantes = () => {
        const itemsFaltantes = detallesVerificacion.filter(d => d.estadoDisponibilidad === 'NO_DISPONIBLE');
        if (itemsFaltantes.length === 0) {
            toast.info("No hay productos marcados como agotados en esta orden");
            return;
        }
        setIsDetailOpen(false);
        if (onNuevaOrdenConProductos) {
            onNuevaOrdenConProductos(itemsFaltantes);
        } else if (onNuevaOrden) {
            onNuevaOrden();
        }
    };

    const handleCancelar = async (id) => {
        if (window.confirm("¿Está seguro de que desea cancelar este pedido / solicitud?")) {
            try {
                await updateEstadoOrden(id, 'CANCELADA');
                cargarDatos();
                toast.success("Pedido cancelado exitosamente");
            } catch (error) {
                toast.error("Error al cancelar el pedido");
            }
        }
    };

    const handleCompletar = async (id) => {
        if (window.confirm("¿Marcar esta orden como completada? (Esto asume que recibiste los productos)")) {
            try {
                await updateEstadoOrden(id, 'COMPLETADA');
                cargarDatos();
                toast.success("Orden marcada como completada");
            } catch (error) {
                toast.error("Error al completar la orden");
            }
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const handleDownloadPDF = (orden) => {
        if (!orden) return;
        setOrdenParaImprimir(orden);
    };

    // Cálculos de métricas de verificación
    const metricasVerificacion = useMemo(() => {
        const total = detallesVerificacion.length;
        const disp = detallesVerificacion.filter(d => d.estadoDisponibilidad === 'DISPONIBLE').length;
        const nodisp = detallesVerificacion.filter(d => d.estadoDisponibilidad === 'NO_DISPONIBLE').length;
        const pend = detallesVerificacion.filter(d => !d.estadoDisponibilidad || d.estadoDisponibilidad === 'PENDIENTE').length;
        const pct = total > 0 ? Math.round(((disp + nodisp) / total) * 100) : 0;
        return { total, disp, nodisp, pend, pct };
    }, [detallesVerificacion]);

    // Filtrar productos dentro del SlideOver
    const productosFiltrados = useMemo(() => {
        if (filtroDisponibilidad === 'TODOS') return detallesVerificacion;
        if (filtroDisponibilidad === 'DISPONIBLE') return detallesVerificacion.filter(d => d.estadoDisponibilidad === 'DISPONIBLE');
        if (filtroDisponibilidad === 'NO_DISPONIBLE') return detallesVerificacion.filter(d => d.estadoDisponibilidad === 'NO_DISPONIBLE');
        if (filtroDisponibilidad === 'PENDIENTE') return detallesVerificacion.filter(d => !d.estadoDisponibilidad || d.estadoDisponibilidad === 'PENDIENTE');
        return detallesVerificacion;
    }, [detallesVerificacion, filtroDisponibilidad]);

    const renderBadgeVerificacion = (orden) => {
        const dets = orden.detalles || [];
        if (dets.length === 0) return null;
        const disp = dets.filter(d => d.estadoDisponibilidad === 'DISPONIBLE').length;
        const nodisp = dets.filter(d => d.estadoDisponibilidad === 'NO_DISPONIBLE').length;
        const pend = dets.filter(d => !d.estadoDisponibilidad || d.estadoDisponibilidad === 'PENDIENTE').length;

        if (disp === 0 && nodisp === 0) {
            return (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 w-fit">
                    ⚪ Sin verificar
                </span>
            );
        }

        if (disp > 0 && nodisp === 0 && pend === 0) {
            return (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md w-fit shadow-xs">
                    ✓ En stock ({disp})
                </span>
            );
        }

        if (nodisp > 0) {
            return (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md w-fit bg-amber-50 dark:bg-amber-950/40 text-slate-800 dark:text-slate-200 border border-amber-200 dark:border-amber-800/80 shadow-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">✓ {disp}</span>
                    <span className="text-slate-300 dark:text-slate-600 font-normal">|</span>
                    <span className="text-rose-600 dark:text-rose-400 font-extrabold">✗ {nodisp}</span>
                    {pend > 0 && <span className="text-slate-400 dark:text-slate-500 font-normal">({pend} pend.)</span>}
                </span>
            );
        }

        return (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md w-fit shadow-xs">
                ✓ {disp} de {dets.length}
            </span>
        );
    };

    const filteredOrdenes = ordenes.filter(orden => {
        let matchSearch = true;
        let matchEstado = true;
        let matchFecha = true;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const provName = (orden.proveedorNombre || '').toLowerCase();
            const numDoc = (orden.numeroDocumento || '').toLowerCase();
            matchSearch = provName.includes(term) || numDoc.includes(term);
        }

        if (filtroEstado !== 'TODOS') {
            matchEstado = orden.estado === filtroEstado;
        }

        if (fechaInicio) {
            matchFecha = matchFecha && new Date(orden.fechaEmision) >= new Date(fechaInicio);
        }
        
        if (fechaFin) {
            matchFecha = matchFecha && new Date(orden.fechaEmision) <= new Date(fechaFin);
        }

        return matchSearch && matchEstado && matchFecha;
    });

    return (
        <div className="p-4 md:p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Pedidos de Compra
                        <span className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-xs px-2.5 py-1 rounded-full font-bold">
                            {filteredOrdenes.length} {filteredOrdenes.length === 1 ? 'pedido' : 'pedidos'}
                        </span>
                    </h1>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={onNuevaOrden}
                        className="flex items-center gap-2 bg-[#141418] hover:bg-zinc-800 dark:bg-white dark:text-[#141418] dark:hover:bg-slate-100 text-white px-5 py-2.5 rounded-full shadow-[0_4px_14px_rgba(20,20,24,0.18)] font-bold text-xs transition-all active:scale-95 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nuevo Pedido</span>
                    </button>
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
                        placeholder="Buscar por proveedor o Nº de pedido..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="flex flex-wrap gap-3 w-full lg:w-auto items-center">
                    {/* Date Inputs */}
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        <Calendar className="w-4 h-4 text-slate-400 ml-1.5" />
                        <input
                            type="date"
                            className="bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none py-1 px-1"
                            value={fechaInicio}
                            onChange={(e) => setFechaInicio(e.target.value)}
                            title="Fecha Desde"
                        />
                        <span className="text-slate-400 font-bold">-</span>
                        <input
                            type="date"
                            className="bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none py-1 px-1"
                            value={fechaFin}
                            onChange={(e) => setFechaFin(e.target.value)}
                            title="Fecha Hasta"
                        />
                    </div>

                    {/* Filter Estado */}
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center">
                        {[
                            { id: 'TODOS', label: 'Todos' },
                            { id: 'PENDIENTE', label: 'Pendientes' },
                            { id: 'COMPLETADA', label: 'Completadas' },
                            { id: 'CANCELADA', label: 'Canceladas' }
                        ].map(estado => (
                            <button
                                key={estado.id}
                                onClick={() => setFiltroEstado(estado.id)}
                                className={`px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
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
                    <p className="font-medium text-sm text-slate-500">Cargando pedidos de compra...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">Fecha Emisión</th>
                                    <th className="p-4 font-semibold">Nº Pedido / Verificación</th>
                                    <th className="p-4 font-semibold">Proveedor</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredOrdenes.map((orden) => (
                                    <tr key={orden.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                                                <Calendar className="w-4 h-4 text-slate-400" />
                                                <span>{formatDate(orden.fechaEmision)}</span>
                                            </div>
                                            {orden.fechaEsperada && (
                                                <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                                    Entrega: {formatDate(orden.fechaEsperada)}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex flex-col gap-1.5">
                                                <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-indigo-200/50 dark:border-indigo-500/20 w-fit">
                                                    {orden.numeroDocumento}
                                                </span>
                                                {renderBadgeVerificacion(orden)}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                {orden.proveedorNombre || 'Cotización General'}
                                            </div>
                                            <div className="text-xs text-slate-400 font-mono mt-0.5">
                                                {orden.proveedorDocumento ? `RUC: ${orden.proveedorDocumento}` : 'Sin proveedor asignado'}
                                            </div>
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                                orden.estado === 'COMPLETADA' 
                                                ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' 
                                                : orden.estado === 'CANCELADA'
                                                ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
                                                : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                                            }`}>
                                                {orden.estado === 'COMPLETADA' && <CheckCircle2 className="w-3 h-3 text-green-500" />}
                                                {orden.estado === 'CANCELADA' && <AlertOctagon className="w-3 h-3 text-rose-500" />}
                                                {orden.estado === 'PENDIENTE' && <Clock className="w-3 h-3 text-amber-500" />}
                                                {orden.estado}
                                            </span>
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex justify-center items-center gap-1.5">
                                                {/* Botón de Vista Previa / Verificación */}
                                                <button 
                                                    onClick={() => handleViewDetail(orden)}
                                                    className="p-2 text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-all cursor-pointer"
                                                    title="Ver detalle y verificar stock"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                
                                                {/* Botón de Impresión / PDF */}
                                                <button 
                                                    onClick={() => setOrdenParaImprimir(orden)}
                                                    className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
                                                    title="Ver / Imprimir Solicitud de Cotización (PDF A4)"
                                                >
                                                    <Printer className="w-4 h-4" />
                                                </button>
                                                
                                                {orden.estado === 'PENDIENTE' && (
                                                    <>
                                                        <button 
                                                            onClick={() => onEditarOrden && onEditarOrden(orden)}
                                                            className="p-2 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-all cursor-pointer"
                                                            title="Editar Pedido de Compra"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleCompletar(orden.id)}
                                                            className="p-2 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-all cursor-pointer"
                                                            title="Marcar como Completada"
                                                        >
                                                            <CheckCircle className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleCancelar(orden.id)}
                                                            className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-all cursor-pointer"
                                                            title="Cancelar Pedido"
                                                        >
                                                            <XCircle className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredOrdenes.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <ShoppingBag className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron pedidos de compra</p>
                                                <p className="text-xs text-slate-400 mt-1">Crea un nuevo pedido o modifica los filtros de búsqueda.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SLIDEOVER: PANEL DE CONTROL Y VERIFICACIÓN DE STOCK DE PRODUCTOS */}
            <SlideOver 
                isOpen={isDetailOpen} 
                onClose={() => {
                    if (hayCambios) {
                        if (!window.confirm("Tienes cambios de verificación sin guardar. ¿Deseas cerrar de todos modos?")) {
                            return;
                        }
                    }
                    setIsDetailOpen(false);
                }}
                title="Verificación de Stock de Proveedor"
            >
                {selectedOrden && (
                    <div className="space-y-6 pb-20">
                        {/* Cabecera Info Card */}
                        <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-md space-y-4">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] font-bold tracking-wider uppercase text-indigo-300 bg-indigo-950/80 px-2.5 py-0.5 rounded border border-indigo-800/60">
                                        SOLICITUD DE COTIZACIÓN
                                    </span>
                                    <h3 className="text-xl font-bold font-mono mt-1 text-white">{selectedOrden.numeroDocumento}</h3>
                                </div>
                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    selectedOrden.estado === 'COMPLETADA'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                    : selectedOrden.estado === 'CANCELADA'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                }`}>
                                    {selectedOrden.estado}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4 text-xs border-t border-slate-800 pt-3">
                                <div>
                                    <p className="text-slate-400 font-medium">Proveedor</p>
                                    <p className="font-bold text-slate-100 text-sm mt-0.5">{selectedOrden.proveedorNombre || 'Cotización General'}</p>
                                    <p className="text-slate-400 font-mono mt-0.5">{selectedOrden.proveedorDocumento ? `RUC: ${selectedOrden.proveedorDocumento}` : 'Sin proveedor asignado'}</p>
                                </div>
                                <div>
                                    <p className="text-slate-400 font-medium">Fecha Emisión</p>
                                    <p className="font-bold text-slate-100 text-sm mt-0.5">{formatDate(selectedOrden.fechaEmision)}</p>
                                    {selectedOrden.fechaEsperada && (
                                        <p className="text-indigo-400 font-bold mt-0.5">Entrega: {formatDate(selectedOrden.fechaEsperada)}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* PANEL DE CONTROL DE VERIFICACIÓN */}
                        <div className="bg-slate-50 dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3.5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg">
                                        <CheckCheck className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-xs uppercase tracking-wide text-slate-700 dark:text-slate-200">
                                        Control de Disponibilidad
                                    </span>
                                </div>
                                <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-400">
                                    {metricasVerificacion.disp + metricasVerificacion.nodisp} / {metricasVerificacion.total} ({metricasVerificacion.pct}%)
                                </span>
                            </div>

                            {/* Barra de Progreso Segmentada */}
                            <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                {metricasVerificacion.total > 0 && (
                                    <>
                                        <div 
                                            style={{ width: `${(metricasVerificacion.disp / metricasVerificacion.total) * 100}%` }}
                                            className="bg-emerald-500 h-full transition-all duration-300"
                                            title={`Disponibles: ${metricasVerificacion.disp}`}
                                        />
                                        <div 
                                            style={{ width: `${(metricasVerificacion.nodisp / metricasVerificacion.total) * 100}%` }}
                                            className="bg-rose-500 h-full transition-all duration-300"
                                            title={`Agotados: ${metricasVerificacion.nodisp}`}
                                        />
                                    </>
                                )}
                            </div>

                            {/* Píldoras de Filtro Rápido */}
                            <div className="grid grid-cols-4 gap-1.5 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setFiltroDisponibilidad('TODOS')}
                                    className={`py-1.5 px-2 rounded-xl text-center text-xs font-bold transition-all cursor-pointer border ${
                                        filtroDisponibilidad === 'TODOS'
                                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 shadow-sm'
                                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                    }`}
                                >
                                    <div className="text-[10px] font-normal leading-tight opacity-75">Todos</div>
                                    <div className="font-mono text-sm leading-tight">{metricasVerificacion.total}</div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setFiltroDisponibilidad('DISPONIBLE')}
                                    className={`py-1.5 px-2 rounded-xl text-center text-xs font-bold transition-all cursor-pointer border ${
                                        filtroDisponibilidad === 'DISPONIBLE'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-500/20'
                                            : 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100'
                                    }`}
                                >
                                    <div className="text-[10px] font-normal leading-tight opacity-90">✓ Tienen</div>
                                    <div className="font-mono text-sm leading-tight text-emerald-800 dark:text-emerald-300">{metricasVerificacion.disp}</div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setFiltroDisponibilidad('NO_DISPONIBLE')}
                                    className={`py-1.5 px-2 rounded-xl text-center text-xs font-bold transition-all cursor-pointer border ${
                                        filtroDisponibilidad === 'NO_DISPONIBLE'
                                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-500/20'
                                            : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100'
                                    }`}
                                >
                                    <div className="text-[10px] font-normal leading-tight opacity-90">✗ No tienen</div>
                                    <div className="font-mono text-sm leading-tight text-rose-800 dark:text-rose-300">{metricasVerificacion.nodisp}</div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setFiltroDisponibilidad('PENDIENTE')}
                                    className={`py-1.5 px-2 rounded-xl text-center text-xs font-bold transition-all cursor-pointer border ${
                                        filtroDisponibilidad === 'PENDIENTE'
                                            ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                                            : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                    }`}
                                >
                                    <div className="text-[10px] font-normal leading-tight opacity-75">⚪ Pend.</div>
                                    <div className="font-mono text-sm leading-tight">{metricasVerificacion.pend}</div>
                                </button>
                            </div>

                            {/* Acciones Rápidas en Lote */}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/80 dark:border-slate-800 text-[11px]">
                                <span className="text-slate-500 font-medium">Marcar todos como:</span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => handleMarcarTodos('DISPONIBLE')}
                                        className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900 rounded-md font-bold transition-all cursor-pointer"
                                        title="Marcar todos los productos como disponibles"
                                    >
                                        ✓ Sí tienen
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMarcarTodos('NO_DISPONIBLE')}
                                        className="px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900 rounded-md font-bold transition-all cursor-pointer"
                                        title="Marcar todos los productos como no disponibles"
                                    >
                                        ✗ Agotados
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMarcarTodos('PENDIENTE')}
                                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 rounded-md font-medium transition-all cursor-pointer"
                                        title="Limpiar y dejar en pendiente"
                                    >
                                        Limpiar
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* LISTADO DE PRODUCTOS A VERIFICAR */}
                        <div>
                            <div className="flex justify-between items-center mb-3">
                                <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 text-sm">
                                    <Package className="w-4 h-4 text-indigo-500" />
                                    Productos ({productosFiltrados.length} de {detallesVerificacion.length})
                                </h3>
                                <div className="flex items-center gap-2">
                                    <button 
                                        type="button"
                                        className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-bold px-3 py-1.5 bg-blue-50 dark:bg-blue-500/20 hover:bg-blue-100 dark:hover:bg-blue-500/30 rounded-lg transition-colors cursor-pointer" 
                                        onClick={() => handleDownloadPDF(selectedOrden)}
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        PDF A4
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {productosFiltrados.map((det, idx) => {
                                    const isDisponible = det.estadoDisponibilidad === 'DISPONIBLE';
                                    const isNoDisponible = det.estadoDisponibilidad === 'NO_DISPONIBLE';

                                    return (
                                        <div 
                                            key={det.id || det.productoId || idx} 
                                            className={`p-3.5 rounded-2xl border transition-all duration-200 shadow-xs ${
                                                isDisponible
                                                    ? 'bg-emerald-50/30 dark:bg-emerald-950/15 border-emerald-300 dark:border-emerald-800/80 shadow-emerald-500/5'
                                                    : isNoDisponible
                                                    ? 'bg-rose-50/30 dark:bg-rose-950/15 border-rose-300 dark:border-rose-800/80 shadow-rose-500/5'
                                                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                            }`}
                                        >
                                            {/* Cabecera del ítem */}
                                            <div className="flex justify-between items-start gap-3">
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                                                        {det.productoNombre}
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        {det.productoCodigo && (
                                                            <span className="font-mono text-[10.5px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                                                                CÓD: {det.productoCodigo}
                                                            </span>
                                                        )}
                                                        {isDisponible && (
                                                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950 px-2 py-0.5 rounded-md">
                                                                En Stock
                                                            </span>
                                                        )}
                                                        {isNoDisponible && (
                                                            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-100/70 dark:bg-rose-950 px-2 py-0.5 rounded-md">
                                                                Agotado
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                                                        Solicitado
                                                    </div>
                                                    <div className="font-black text-slate-900 dark:text-slate-100 text-base font-mono">
                                                        {det.cantidad} <span className="text-[11px] font-sans font-semibold text-slate-500">{det.unidadNombre || 'UND'}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* BOTONERA TÁCTIL DE MARCADO RÁPIDO A 1 CLIC */}
                                            <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleDisponibilidad(idx, 'DISPONIBLE')}
                                                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                                                        isDisponible
                                                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-2 ring-emerald-400 font-extrabold'
                                                            : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-300/60 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                                                    }`}
                                                >
                                                    <Check className={`w-4 h-4 ${isDisponible ? 'stroke-[3]' : ''}`} />
                                                    <span>{isDisponible ? '✓ Sí tiene' : 'Sí tiene'}</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleDisponibilidad(idx, 'NO_DISPONIBLE')}
                                                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                                                        isNoDisponible
                                                            ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30 ring-2 ring-rose-400 font-extrabold'
                                                            : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-300/60 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                                                    }`}
                                                >
                                                    <X className={`w-4 h-4 ${isNoDisponible ? 'stroke-[3]' : ''}`} />
                                                    <span>{isNoDisponible ? '✗ No tiene' : 'No tiene'}</span>
                                                </button>
                                            </div>

                                            {/* Nota opcional del proveedor */}
                                            <div className="mt-2.5">
                                                <input
                                                    type="text"
                                                    value={det.notaDisponibilidad || ''}
                                                    onChange={(e) => handleNotaChange(idx, e.target.value)}
                                                    placeholder="Nota opcional (ej. llega el martes, solo tienen 5 und)..."
                                                    className="w-full text-xs px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-lg text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                                                />
                                            </div>
                                        </div>
                                    );
                                })}

                                {productosFiltrados.length === 0 && (
                                    <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400">
                                        <p className="text-sm font-semibold">No hay productos en esta categoría de filtro</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {selectedOrden.observaciones && (
                            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 text-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Observaciones Iniciales:</p>
                                <p className="text-slate-700 dark:text-slate-300 font-medium">{selectedOrden.observaciones}</p>
                            </div>
                        )}
                    </div>
                )}

                {/* BARRA INFERIOR FIJA CON ACCIONES DE GUARDADO Y REENVÍO */}
                {selectedOrden && (
                    <div className="sticky bottom-0 left-0 right-0 -mx-6 -mb-6 p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-2xl space-y-2 z-20">
                        <div className="flex items-center gap-2">
                            {/* Botón Guardar Verificación */}
                            <button
                                type="button"
                                onClick={handleGuardarVerificacion}
                                disabled={guardandoVerificacion}
                                className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer active:scale-95 ${
                                    hayCambios
                                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25 animate-pulse'
                                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                                }`}
                            >
                                <Save className="w-4 h-4" />
                                <span>{guardandoVerificacion ? "Guardando..." : hayCambios ? "Guardar Cambios de Verificación" : "Verificación Guardada ✓"}</span>
                            </button>

                            {/* Botón Imprimir / PDF */}
                            <button
                                type="button"
                                onClick={() => handleDownloadPDF(selectedOrden)}
                                className="p-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-all cursor-pointer"
                                title="Ver / Descargar PDF Oficial"
                            >
                                <Printer className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Botón Reenviar Faltantes a Nuevo Pedido */}
                        {metricasVerificacion.nodisp > 0 && (
                            <button
                                type="button"
                                onClick={handleReenviarFaltantes}
                                className="w-full py-2.5 px-4 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                                title="Crear un nuevo pedido con los productos agotados para cotizar con otro proveedor"
                            >
                                <RefreshCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>Cotizar {metricasVerificacion.nodisp} Faltantes en Nuevo Pedido</span>
                            </button>
                        )}
                    </div>
                )}
            </SlideOver>

            {/* MODAL VISTA PREVIA E IMPRESIÓN OFICIAL TIPO FACTURA A4 */}
            {ordenParaImprimir && (
                <OrdenCompraPrintTemplate 
                    orden={ordenParaImprimir} 
                    onCerrar={() => setOrdenParaImprimir(null)} 
                />
            )}
        </div>
    );
};

export default OrdenesCompraList;
