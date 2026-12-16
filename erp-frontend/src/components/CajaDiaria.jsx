import React, { useState, useEffect } from 'react';
import { Wallet, Plus, LogIn, LogOut, TrendingUp, TrendingDown, Clock, Search, X, DollarSign, ShieldCheck, ArrowUpRight, ArrowDownRight, Layers, Calendar, RotateCcw, Ban, AlertCircle, RefreshCw, Loader2, Building2 } from 'lucide-react';
import CajaService from '../services/CajaService';
import ModalMovimiento from './Caja/ModalMovimiento';
import CalendarioCaja from './Caja/CalendarioCaja';
import ModalAnularNotaVenta from './Caja/ModalAnularNotaVenta';
import { toast } from 'sonner';

const CajaDiaria = () => {
    const [activeTab, setActiveTab] = useState('turno'); // 'turno' | 'historial'
    const [sesion, setSesion] = useState(null);
    const [movimientos, setMovimientos] = useState([]);
    const [ventasHuerfanas, setVentasHuerfanas] = useState([]);
    const [sincronizando, setSincronizando] = useState(false);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [modalAnularOpen, setModalAnularOpen] = useState(false);
    const [ventaToAnularId, setVentaToAnularId] = useState(null);
    const [saldoApertura, setSaldoApertura] = useState('');

    useEffect(() => {
        cargarCajaAbierta();
    }, []);

    const cargarCajaAbierta = async () => {
        setLoading(true);
        try {
            const resp = await CajaService.getSesionAbierta();
            if (resp.data) {
                setSesion(resp.data);
                cargarMovimientos(resp.data.id);
            } else {
                setSesion(null);
                setMovimientos([]);
            }
            await cargarVentasHuerfanas();
        } catch (error) {
            console.error('Error al cargar caja:', error);
            toast.error('Error al consultar estado de caja');
        } finally {
            setLoading(false);
        }
    };

    const cargarVentasHuerfanas = async () => {
        try {
            const resp = await CajaService.getVentasHuerfanas();
            setVentasHuerfanas(resp.data || []);
        } catch (error) {
            console.error('Error al cargar ventas huérfanas:', error);
        }
    };

    const handleSincronizarVentas = async () => {
        setSincronizando(true);
        try {
            const resp = await CajaService.sincronizarVentas();
            toast.success(resp.data?.message || 'Ventas sincronizadas exitosamente');
            await cargarCajaAbierta();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error al sincronizar ventas');
        } finally {
            setSincronizando(false);
        }
    };

    const cargarMovimientos = async (sesionId) => {
        try {
            const resp = await CajaService.getMovimientos(sesionId);
            setMovimientos(resp.data || []);
        } catch (error) {
            console.error('Error al cargar movimientos:', error);
        }
    };

    const handleAbrirCaja = async (e) => {
        e.preventDefault();
        try {
            const user = JSON.parse(localStorage.getItem('user'));
            const resp = await CajaService.abrirCaja(parseFloat(saldoApertura || 0), user?.id || 1);
            setSesion(resp.data);
            setMovimientos([]);
            toast.success('¡Caja abierta exitosamente!');
            cargarCajaAbierta();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error al abrir caja');
        }
    };

    const handleCerrarCaja = async () => {
        if (!window.confirm('¿Estás seguro de realizar el arqueo y cierre de caja? Esta acción calculará el saldo final.')) return;
        
        try {
            const resp = await CajaService.cerrarCaja();
            setSesion(null);
            setMovimientos([]);
            toast.success(`Caja cerrada exitosamente. Saldo Final: S/ ${Number(resp.data.saldoFinal).toFixed(2)}`);
            // Switch to history tab to view closed box in calendar
            setActiveTab('historial');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error al cerrar caja');
        }
    };

    const calcularTotalIngresos = () => {
        return movimientos
            .filter(m => m.tipoMovimiento === 'INGRESO')
            .reduce((sum, m) => sum + m.monto, 0);
    };

    const calcularTotalEgresos = () => {
        return movimientos
            .filter(m => m.tipoMovimiento === 'EGRESO')
            .reduce((sum, m) => sum + m.monto, 0);
    };

    if (loading) {
        return (
            <div className="p-16 flex justify-center items-center h-full">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    const totalIngresos = calcularTotalIngresos();
    const totalEgresos = calcularTotalEgresos();
    const saldoActual = sesion ? (sesion.saldoInicial + totalIngresos - totalEgresos) : 0;

    return (
        <div className="p-6 md:p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Barra Superior con Selector de Pestañas */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-slate-200/80 dark:border-slate-800/80 pb-5">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
                        Gestión de Caja Diaria
                        {sesion ? (
                            <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                Turno Abierto
                            </span>
                        ) : (
                            <span className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs px-2.5 py-1 rounded-full font-bold border border-amber-200 dark:border-amber-800">
                                Caja Cerrada
                            </span>
                        )}
                    </h1>

                </div>

                {/* Tabs de Navegación */}
                <div className="flex items-center bg-slate-200/70 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-300/60 dark:border-slate-700/60 shadow-inner">
                    <button
                        onClick={() => setActiveTab('turno')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeTab === 'turno'
                                ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-md'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <Wallet className="w-4 h-4" />
                        <span>Turno Actual</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('historial')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeTab === 'historial'
                                ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-md'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <Calendar className="w-4 h-4" />
                        <span>Calendario & Historial</span>
                    </button>
                </div>
            </div>

            {/* Contenido según la pestaña activa */}
            {activeTab === 'historial' ? (
                <CalendarioCaja />
            ) : (
                /* Pestaña: Turno Actual */
                !sesion ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-12">
                        {ventasHuerfanas.length > 0 && (
                            <div className="max-w-md w-full mx-auto mb-5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-2xl p-4 flex items-center gap-3 text-left shadow-sm">
                                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <div className="text-xs text-amber-800 dark:text-amber-300">
                                    <p className="font-bold">Hay {ventasHuerfanas.length} venta(s) previa(s) sin caja (S/ {ventasHuerfanas.reduce((sum, v) => sum + Number(v.total || 0), 0).toFixed(2)})</p>
                                    <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">Se incorporarán automáticamente a este turno al abrir la caja.</p>
                                </div>
                            </div>
                        )}
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-8 md:p-10 rounded-3xl shadow-xl border border-slate-200/60 dark:border-slate-800 w-full max-w-md text-center animate-in fade-in zoom-in-95 duration-300">
                            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 text-[#141418] dark:text-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-slate-200 dark:border-slate-700">
                                <Wallet className="w-10 h-10" />
                            </div>
                            <span className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                                Sin Turno Activo
                            </span>
                            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-3 mb-2 tracking-tight">Apertura de Caja Diaria</h2>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 leading-relaxed">
                                Ingresa el monto de fondo inicial en efectivo para comenzar a registrar ventas y gastos del turno.
                            </p>
                            
                            <form onSubmit={handleAbrirCaja} className="space-y-5 text-left">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                                        Saldo Inicial en Efectivo (S/)
                                    </label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 font-bold font-mono">
                                            S/
                                        </div>
                                        <input 
                                            type="number" 
                                            step="0.10"
                                            min="0"
                                            value={saldoApertura}
                                            onChange={e => setSaldoApertura(e.target.value)}
                                            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none text-lg font-bold font-mono text-slate-800 dark:text-slate-100 transition-all placeholder-slate-400"
                                            placeholder="0.00"
                                            autoFocus
                                        />
                                    </div>
                                </div>
                                <button 
                                    type="submit"
                                    className="w-full bg-[#141418] hover:bg-zinc-800 dark:bg-white dark:text-[#141418] dark:hover:bg-slate-100 text-white font-bold py-3.5 px-6 rounded-2xl transition-all shadow-md flex justify-center items-center gap-2 text-sm hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                                >
                                    <LogIn size={18} />
                                    Iniciar Turno / Abrir Caja
                                </button>
                            </form>

                            <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('historial')}
                                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center justify-center gap-1.5 mx-auto"
                                >
                                    <Calendar className="w-3.5 h-3.5" /> Ver historial y calendario de cajas cerradas
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        {/* Alerta de Ventas Huérfanas si las hay */}
                        {ventasHuerfanas.length > 0 && (
                            <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border-2 border-amber-300 dark:border-amber-700/60 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md animate-in fade-in slide-in-from-top-2 duration-200">
                                <div className="flex items-start sm:items-center gap-3.5">
                                    <div className="p-3 bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded-2xl shrink-0 shadow-sm">
                                        <AlertCircle className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-extrabold text-amber-900 dark:text-amber-100 flex flex-wrap items-center gap-2">
                                            <span>⚠️ {ventasHuerfanas.length} venta(s) emitida(s) sin registrar en caja</span>
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 font-mono">
                                                {ventasHuerfanas.map(v => v.numero_documento).join(', ')}
                                            </span>
                                        </h4>
                                        <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                                            Monto total pendiente de ingreso: <strong className="font-mono font-bold text-amber-950 dark:text-white">S/ {ventasHuerfanas.reduce((sum, v) => sum + Number(v.total || 0), 0).toFixed(2)}</strong>. Estas ventas fueron emitidas antes de abrir la caja o fuera de turno.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={sincronizando}
                                    onClick={handleSincronizarVentas}
                                    className="w-full sm:w-auto px-5 py-3 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-amber-600/25 flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                                >
                                    {sincronizando ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                    <span>Vincular a esta Caja Ahora</span>
                                </button>
                            </div>
                        )}

                        {/* Subheader Turno */}
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl border border-emerald-100 dark:border-emerald-900/50">
                                    <Clock className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Turno en Curso</p>
                                    <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                                        Abierta desde el {new Date(sesion.fechaApertura).toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </h3>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button 
                                    onClick={() => { setVentaToAnularId(null); setModalAnularOpen(true); }}
                                    className="bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm font-bold text-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                                    title="Anular una Nota de Venta y devolver dinero/stock"
                                >
                                    <RotateCcw size={16} />
                                    <span>Anular Nota de Venta</span>
                                </button>
                                <button 
                                    onClick={() => setModalOpen(true)}
                                    className="bg-[#141418] hover:bg-zinc-800 dark:bg-white dark:text-[#141418] dark:hover:bg-slate-100 text-white px-5 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-md font-bold text-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                                >
                                    <Plus size={16} />
                                    <span>Nuevo Movimiento</span>
                                </button>
                                <button 
                                    onClick={handleCerrarCaja}
                                    className="bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm font-bold text-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                                >
                                    <LogOut size={16} />
                                    <span>Arqueo & Cierre</span>
                                </button>
                            </div>
                        </div>

                        {/* Resumen Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 shadow-sm border border-slate-200/60 dark:border-slate-800 flex flex-col justify-between">
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Saldo Apertura</p>
                                    <p className="text-2xl font-extrabold font-mono text-slate-800 dark:text-slate-100">S/ {Number(sesion.saldoInicial).toFixed(2)}</p>
                                </div>
                                <span className="text-[11px] text-slate-400 mt-3 font-medium">Fondo base en efectivo</span>
                            </div>

                            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 shadow-sm border border-slate-200/60 dark:border-slate-800 flex flex-col justify-between">
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                        <ArrowUpRight size={16} className="text-emerald-500" /> Ingresos del Turno
                                    </p>
                                    <p className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">+ S/ {totalIngresos.toFixed(2)}</p>
                                </div>
                                <span className="text-[11px] text-emerald-600/80 font-medium">Ventas e ingresos extraordinarios</span>
                            </div>

                            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 shadow-sm border border-slate-200/60 dark:border-slate-800 flex flex-col justify-between">
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                        <ArrowDownRight size={16} className="text-rose-500" /> Egresos del Turno
                                    </p>
                                    <p className="text-2xl font-extrabold font-mono text-rose-600 dark:text-rose-400">- S/ {totalEgresos.toFixed(2)}</p>
                                </div>
                                <span className="text-[11px] text-rose-600/80 font-medium">Gastos operativos y compras</span>
                            </div>

                            <div className="bg-[#FF8C00] rounded-2xl p-5 shadow-xl text-white flex flex-col justify-between border border-orange-600/30 relative overflow-hidden group">
                                <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
                                <div className="relative z-10">
                                    <p className="text-xs font-bold text-orange-50 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                        <Wallet size={15} className="text-white" /> Efectivo Total en Caja
                                    </p>
                                    <p className="text-3xl font-black font-mono tracking-tight text-white">S/ {saldoActual.toFixed(2)}</p>
                                </div>
                                <span className="text-[11px] text-white/80 font-medium mt-2 relative z-10">Saldo físico estimado disponible</span>
                            </div>
                        </div>

                        {/* Lista de Movimientos */}
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800 overflow-hidden flex flex-col flex-1">
                            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex justify-between items-center">
                                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Movimientos del Día</h3>
                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                                    {movimientos.length} transacciones
                                </span>
                            </div>
                            <div className="flex-1 overflow-auto custom-scrollbar">
                                <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
                                    <thead className="bg-slate-50/90 dark:bg-slate-800/90 backdrop-blur-sm sticky top-0 z-10 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200/60 dark:border-slate-700/60">
                                        <tr>
                                            <th className="px-6 py-4">Hora</th>
                                            <th className="px-6 py-4">Tipo / Categoría</th>
                                            <th className="px-6 py-4 w-full">Descripción</th>
                                            <th className="px-6 py-4 text-right">Monto</th>
                                            <th className="px-6 py-4 text-center">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                        {movimientos.length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="px-6 py-16 text-center text-slate-400">
                                                    <Layers className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                                                    <p className="font-bold text-slate-600 dark:text-slate-300">No hay movimientos registrados en este turno</p>
                                                    <p className="text-xs text-slate-400 mt-0.5">Usa el botón "Nuevo Movimiento" para asentar ingresos o egresos manuales.</p>
                                                </td>
                                            </tr>
                                        ) : (
                                            movimientos.map((mov) => (
                                                <tr key={mov.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                    <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                                                        {new Date(mov.fechaMovimiento).toLocaleTimeString('es-PE', {hour: '2-digit', minute:'2-digit'})}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${
                                                            mov.tipoMovimiento === 'INGRESO' 
                                                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' 
                                                            : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                                                        }`}>
                                                            {mov.categoria.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-normal min-w-[260px]">
                                                        <div className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                                            {mov.descripcion}
                                                        </div>
                                                        {mov.clienteNombre && (
                                                            <div className="flex items-center gap-1.5 mt-1">
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs border border-slate-200/80 dark:border-slate-700/80">
                                                                    <Building2 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                                                                    <span className="font-semibold text-slate-800 dark:text-slate-200">{mov.clienteNombre}</span>
                                                                    {mov.clienteDocumento && (
                                                                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">({mov.clienteDocumento})</span>
                                                                    )}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className={`px-6 py-4 text-right font-extrabold font-mono text-base ${
                                                        mov.tipoMovimiento === 'INGRESO' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                                    }`}>
                                                        {mov.tipoMovimiento === 'INGRESO' ? '+' : '-'} S/ {Number(mov.monto).toFixed(2)}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        {mov.categoria === 'VENTA' && mov.tipoMovimiento === 'INGRESO' && mov.referenciaId ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => { setVentaToAnularId(mov.referenciaId); setModalAnularOpen(true); }}
                                                                className="px-2.5 py-1.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800/40 transition-all font-bold text-xs inline-flex items-center gap-1.5 shadow-sm hover:scale-105 active:scale-95 cursor-pointer"
                                                                title="Anular esta Nota de Venta y devolver dinero/stock"
                                                            >
                                                                <RotateCcw className="w-3.5 h-3.5" />
                                                                <span>Anular</span>
                                                            </button>
                                                        ) : (
                                                            <span className="text-slate-300 dark:text-slate-700 text-xs">-</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )
            )}

            <ModalMovimiento 
                isOpen={modalOpen} 
                onClose={() => setModalOpen(false)} 
                onMovimientoRegistrado={() => cargarCajaAbierta()} 
            />

            <ModalAnularNotaVenta 
                isOpen={modalAnularOpen} 
                onClose={() => { setModalAnularOpen(false); setVentaToAnularId(null); }} 
                ventaPreseleccionadaId={ventaToAnularId}
                onSuccess={() => cargarCajaAbierta()} 
            />
        </div>
    );
};

export default CajaDiaria;
