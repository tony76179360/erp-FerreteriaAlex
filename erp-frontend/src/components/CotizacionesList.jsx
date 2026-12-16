import React, { useState, useEffect, useMemo } from 'react';
import { 
    Search, Plus, FileText, Download, Calendar, CheckCircle2, 
    Clock, XCircle, User, Edit3, Eye, ChevronDown, Check, X, RotateCcw, ShoppingCart, FileCheck
} from 'lucide-react';
import { getCotizaciones, cambiarEstadoCotizacion } from '../services/CotizacionService';
import { toast } from 'sonner';

const CotizacionesList = ({ onNewCotizacion, onPrint, onEditCotizacion, onDownload, onFacturarCotizacion }) => {
    const [cotizaciones, setCotizaciones] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [busqueda, setBusqueda] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('TODOS');
    const [actualizandoId, setActualizandoId] = useState(null);
    const [menuEstadoAbiertoId, setMenuEstadoAbiertoId] = useState(null);

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getCotizaciones();
            data.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
            setCotizaciones(data);
        } catch (error) {
            console.error(error);
            toast.error("Error al cargar las cotizaciones");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    // Cerrar menú al hacer clic fuera
    useEffect(() => {
        const handleClickFuera = () => setMenuEstadoAbiertoId(null);
        window.addEventListener('click', handleClickFuera);
        return () => window.removeEventListener('click', handleClickFuera);
    }, []);

    const handleCambiarEstado = async (cotizacion, nuevoEstado) => {
        if (cotizacion.estado === nuevoEstado) {
            setMenuEstadoAbiertoId(null);
            return;
        }
        setActualizandoId(cotizacion.id);
        setMenuEstadoAbiertoId(null);
        try {
            await cambiarEstadoCotizacion(cotizacion.id, nuevoEstado);
            setCotizaciones(prev => prev.map(item => 
                item.id === cotizacion.id ? { ...item, estado: nuevoEstado } : item
            ));
            
            if (nuevoEstado === 'ACEPTADA') {
                toast.success(`Cotización ${cotizacion.numeroDocumento} marcada como ACEPTADA`);
            } else if (nuevoEstado === 'FACTURADA') {
                toast.success(`Cotización ${cotizacion.numeroDocumento} marcada como FACTURADA`);
            } else if (nuevoEstado === 'RECHAZADA') {
                toast.error(`Cotización ${cotizacion.numeroDocumento} marcada como RECHAZADA`);
            } else {
                toast.info(`Cotización ${cotizacion.numeroDocumento} restaurada a PENDIENTE`);
            }
        } catch (error) {
            console.error("Error al cambiar estado:", error);
            toast.error("No se pudo actualizar el estado de la cotización");
        } finally {
            setActualizandoId(null);
        }
    };

    const filtradas = cotizaciones.filter(c => {
        const matchesSearch = (c.numeroDocumento && c.numeroDocumento.toLowerCase().includes(busqueda.toLowerCase())) ||
            (c.clienteNombre && c.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()));
        const matchesEstado = filtroEstado === 'TODOS' || c.estado === filtroEstado;
        return matchesSearch && matchesEstado;
    });

    const totalPendientes = cotizaciones.filter(c => c.estado === 'PENDIENTE').length;
    const totalAceptadas = cotizaciones.filter(c => c.estado === 'ACEPTADA').length;
    const totalFacturadas = cotizaciones.filter(c => c.estado === 'FACTURADA').length;
    const totalRechazadas = cotizaciones.filter(c => c.estado === 'RECHAZADA').length;

    const formatearMoneda = (monto, moneda = 'PEN') => {
        return new Intl.NumberFormat('es-PE', { 
            style: 'currency', 
            currency: moneda 
        }).format(monto || 0);
    };

    const formatDate = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    return (
        <div className="p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Cotizaciones y Proformas
                        <span className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {cotizaciones.length} emitidas
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">
                        Gestión, seguimiento, aprobación y conversión de proformas de venta
                    </p>
                </div>
                <button 
                    onClick={onNewCotizacion}
                    className="group flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white px-5 py-3 rounded-xl shadow-lg shadow-indigo-500/25 font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95 cursor-pointer"
                >
                    <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    Nueva Cotización
                </button>
            </div>
            
            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full max-w-md group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por N° Cotización o Cliente..." 
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                    />
                </div>

                <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center self-stretch sm:self-auto">
                    {[
                        { id: 'TODOS', label: 'Todas', count: cotizaciones.length },
                        { id: 'PENDIENTE', label: 'Pendientes', count: totalPendientes },
                        { id: 'ACEPTADA', label: 'Aceptadas', count: totalAceptadas },
                        { id: 'FACTURADA', label: 'Facturadas', count: totalFacturadas },
                        { id: 'RECHAZADA', label: 'Rechazadas', count: totalRechazadas }
                    ].map(estado => (
                        <button
                            key={estado.id}
                            onClick={() => setFiltroEstado(estado.id)}
                            className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                filtroEstado === estado.id 
                                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' 
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                            <span>{estado.label}</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                                filtroEstado === estado.id
                                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                            }`}>
                                {estado.count}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Table */}
            {cargando ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando cotizaciones...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-visible">
                    <div className="overflow-x-auto custom-scrollbar overflow-y-visible">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">Fecha Emisión</th>
                                    <th className="p-4 font-semibold">N° Cotización</th>
                                    <th className="p-4 font-semibold">Cliente</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-right">Total</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filtradas.map(c => {
                                    const isMenuOpen = menuEstadoAbiertoId === c.id;
                                    return (
                                    <tr 
                                        key={c.id} 
                                        className={`bg-white dark:bg-slate-900 transition-all duration-200 group ${
                                            isMenuOpen 
                                                ? 'relative z-50 shadow-md ring-1 ring-indigo-500/20' 
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                        }`}
                                    >
                                        <td className="p-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                                                <Calendar className="w-4 h-4 text-slate-400" />
                                                <span>{formatDate(c.fecha)}</span>
                                            </div>
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-indigo-200/50 dark:border-indigo-500/20">
                                                {c.numeroDocumento}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                                                <User className="w-4 h-4 text-slate-400" />
                                                {c.clienteNombre || 'CLIENTE VARIOS'}
                                            </div>
                                        </td>
                                        <td className={`p-4 whitespace-nowrap text-center ${isMenuOpen ? 'relative z-50' : 'relative z-10'}`}>
                                            {/* Selector desplegable de Estado */}
                                            <div className={`relative inline-block text-left ${isMenuOpen ? 'z-50' : ''}`} onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    type="button"
                                                    onClick={() => setMenuEstadoAbiertoId(isMenuOpen ? null : c.id)}
                                                    disabled={actualizandoId === c.id}
                                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 disabled:opacity-50 ${
                                                        c.estado === 'ACEPTADA' 
                                                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/40' 
                                                        : c.estado === 'FACTURADA'
                                                        ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-500/30 hover:bg-blue-100 dark:hover:bg-blue-950/40'
                                                        : c.estado === 'RECHAZADA' || c.estado === 'ANULADA'
                                                        ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-950/40' 
                                                        : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-950/40'
                                                    }`}
                                                    title="Clic para cambiar estado (Aceptada / Facturada / Rechazada / Pendiente)"
                                                >
                                                    {actualizandoId === c.id ? (
                                                        <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                                    ) : (
                                                        <>
                                                            {c.estado === 'ACEPTADA' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                                                            {c.estado === 'FACTURADA' && <FileCheck className="w-3.5 h-3.5 text-blue-500" />}
                                                            {(c.estado === 'RECHAZADA' || c.estado === 'ANULADA') && <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                                                            {c.estado === 'PENDIENTE' && <Clock className="w-3.5 h-3.5 text-amber-500" />}
                                                        </>
                                                    )}
                                                    <span>{c.estado}</span>
                                                    <ChevronDown className="w-3 h-3 opacity-60 ml-0.5" />
                                                </button>

                                                {/* Menú de opciones de estado */}
                                                {isMenuOpen && (
                                                    <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-48 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-1.5 z-[9999] animate-in fade-in zoom-in-95 duration-150">
                                                        <div className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1 tracking-wider">
                                                            Cambiar a:
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'ACEPTADA')}
                                                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors text-left cursor-pointer text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 ${
                                                                c.estado === 'ACEPTADA' ? 'bg-emerald-50/80 dark:bg-emerald-950/40 font-extrabold' : ''
                                                            }`}
                                                        >
                                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                            <span>Aceptada</span>
                                                            {c.estado === 'ACEPTADA' && <Check className="w-3 h-3 ml-auto text-emerald-600" />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'FACTURADA')}
                                                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors text-left cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 ${
                                                                c.estado === 'FACTURADA' ? 'bg-blue-50/80 dark:bg-blue-950/40 font-extrabold' : ''
                                                            }`}
                                                        >
                                                            <FileCheck className="w-3.5 h-3.5 text-blue-500" />
                                                            <span>Facturada</span>
                                                            {c.estado === 'FACTURADA' && <Check className="w-3 h-3 ml-auto text-blue-600" />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'RECHAZADA')}
                                                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors text-left cursor-pointer text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 ${
                                                                c.estado === 'RECHAZADA' ? 'bg-rose-50/80 dark:bg-rose-950/40 font-extrabold' : ''
                                                            }`}
                                                        >
                                                            <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                                            <span>Rechazada</span>
                                                            {c.estado === 'RECHAZADA' && <Check className="w-3 h-3 ml-auto text-rose-600" />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'PENDIENTE')}
                                                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors text-left cursor-pointer text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 ${
                                                                c.estado === 'PENDIENTE' ? 'bg-amber-50/80 dark:bg-amber-950/40 font-extrabold' : ''
                                                            }`}
                                                        >
                                                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                                                            <span>Pendiente</span>
                                                            {c.estado === 'PENDIENTE' && <Check className="w-3 h-3 ml-auto text-amber-600" />}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-right font-extrabold font-mono text-slate-900 dark:text-slate-100 text-sm">
                                            {formatearMoneda(c.total, c.moneda)}
                                        </td>
                                        <td className="p-4 whitespace-nowrap text-center">
                                            <div className="flex justify-center items-center gap-1.5">
                                                {/* BOTONES DIRECTOS PARA ACEPTAR O RECHAZAR */}
                                                {c.estado === 'PENDIENTE' && (
                                                    <>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'ACEPTADA')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-emerald-200/50 dark:border-emerald-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Aceptar cotización"
                                                        >
                                                            <CheckCircle2 className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'RECHAZADA')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-rose-200/50 dark:border-rose-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Rechazar cotización"
                                                        >
                                                            <XCircle className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}

                                                {c.estado === 'ACEPTADA' && (
                                                    <>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'RECHAZADA')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-rose-200/50 dark:border-rose-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Cambiar a Rechazada"
                                                        >
                                                            <XCircle className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'PENDIENTE')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-amber-200/50 dark:border-amber-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Revertir a Pendiente"
                                                        >
                                                            <RotateCcw className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}

                                                {c.estado === 'FACTURADA' && (
                                                    <>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'ACEPTADA')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-amber-200/50 dark:border-amber-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Revertir a Aceptada"
                                                        >
                                                            <RotateCcw className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}

                                                {c.estado === 'RECHAZADA' && (
                                                    <>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'ACEPTADA')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-emerald-200/50 dark:border-emerald-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Aceptar cotización"
                                                        >
                                                            <CheckCircle2 className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            type="button"
                                                            onClick={() => handleCambiarEstado(c, 'PENDIENTE')}
                                                            disabled={actualizandoId === c.id}
                                                            className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-amber-200/50 dark:border-amber-700/40 active:scale-95 cursor-pointer disabled:opacity-50"
                                                            title="Revertir a Pendiente"
                                                        >
                                                            <RotateCcw className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}

                                                {c.estado === 'ACEPTADA' && onFacturarCotizacion && (
                                                    <button 
                                                        type="button"
                                                        onClick={() => onFacturarCotizacion(c)}
                                                        className="p-2 text-emerald-700 dark:text-emerald-300 bg-emerald-100 hover:bg-emerald-600 hover:text-white dark:bg-emerald-950/60 dark:hover:bg-emerald-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-emerald-300 dark:border-emerald-700/60 active:scale-95 cursor-pointer"
                                                        title="Facturar en Nueva Venta (Punto de Venta)"
                                                    >
                                                        <ShoppingCart className="w-4 h-4" />
                                                    </button>
                                                )}

                                                {c.estado === 'FACTURADA' && (
                                                    <span 
                                                        className="px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/60 rounded-xl border border-blue-200 dark:border-blue-800/60 flex items-center gap-1 shadow-2xs select-none"
                                                        title="Cotización ya convertida a venta"
                                                    >
                                                        <FileCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                                        <span>Venta Emitida</span>
                                                    </span>
                                                )}

                                                <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 my-auto mx-0.5"></div>

                                                <button 
                                                    type="button"
                                                    onClick={() => onEditCotizacion && onEditCotizacion(c)}
                                                    className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-amber-200/50 dark:border-amber-700/40 active:scale-95 cursor-pointer"
                                                    title="Editar cotización (modificar/agregar productos)"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={() => onPrint && onPrint(c)}
                                                    className="p-2 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-indigo-200/50 dark:border-indigo-700/40 active:scale-95 cursor-pointer"
                                                    title="Ver vista previa e imprimir"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={() => onDownload ? onDownload(c) : onPrint(c)}
                                                    className="p-2 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-500 dark:hover:text-white rounded-xl transition-all shadow-xs border border-blue-200/50 dark:border-blue-700/40 active:scale-95 cursor-pointer"
                                                    title="Descargar PDF de Proforma"
                                                >
                                                    <Download className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                                })}
                                {filtradas.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <FileText className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron cotizaciones</p>
                                                <p className="text-xs text-slate-400 mt-1">Crea una nueva proforma o prueba otros términos de búsqueda.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CotizacionesList;
