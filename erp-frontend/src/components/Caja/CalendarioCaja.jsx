import React, { useState, useEffect, useMemo } from 'react';
import { 
    Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, User, 
    ArrowUpRight, ArrowDownRight, Wallet, CheckCircle2, AlertCircle, 
    Layers, Search, FileText, Download, Printer, Filter, Eye, RefreshCw,
    TrendingUp, TrendingDown, DollarSign, X, ChevronDown, ListFilter, Grid, Building2
} from 'lucide-react';
import CajaService from '../../services/CajaService';
import { getVentaById } from '../../services/VentaService';
import ComprobantePrintTemplate from '../ComprobantePrintTemplate';
import { toast } from 'sonner';

const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DIAS_SEMANA = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

const CalendarioCaja = () => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [sesiones, setSesiones] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSesion, setSelectedSesion] = useState(null);
    const [movimientosSesion, setMovimientosSesion] = useState([]);
    const [loadingMovimientos, setLoadingMovimientos] = useState(false);
    const [vistaModo, setVistaModo] = useState('calendario'); // 'calendario' | 'lista'
    const [filtroEstado, setFiltroEstado] = useState('TODOS'); // 'TODOS' | 'CERRADA' | 'ABIERTA'
    const [ventaVistaPrevia, setVentaVistaPrevia] = useState(null);
    const [cargandoComprobanteId, setCargandoComprobanteId] = useState(null);

    useEffect(() => {
        cargarHistorial();
    }, []);

    const cargarHistorial = async () => {
        setLoading(true);
        try {
            const resp = await CajaService.getHistorial();
            setSesiones(resp.data || []);
            // Auto select latest session if available
            if (resp.data && resp.data.length > 0 && !selectedSesion) {
                handleSelectSesion(resp.data[0]);
            }
        } catch (error) {
            console.error('Error al cargar historial de caja:', error);
            toast.error('Error al consultar historial de cajas');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectSesion = async (sesion) => {
        setSelectedSesion(sesion);
        setLoadingMovimientos(true);
        try {
            const resp = await CajaService.getMovimientos(sesion.id);
            setMovimientosSesion(resp.data || []);
        } catch (error) {
            console.error('Error al cargar movimientos de sesión:', error);
            toast.error('Error al cargar transacciones del día');
        } finally {
            setLoadingMovimientos(false);
        }
    };

    const handleVistaPrevia = async (movimiento) => {
        if (cargandoComprobanteId !== null) return;
        setCargandoComprobanteId(movimiento.id);
        try {
            const venta = await getVentaById(movimiento.referenciaId);
            setVentaVistaPrevia(venta);
        } catch (error) {
            console.error('Error al cargar comprobante:', error);
            toast.error('No se pudo cargar la vista previa del comprobante');
        } finally {
            setCargandoComprobanteId(null);
        }
    };

    const mesActual = currentDate.getMonth();
    const anioActual = currentDate.getFullYear();

    const handlePrevMonth = () => {
        setCurrentDate(new Date(anioActual, mesActual - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentDate(new Date(anioActual, mesActual + 1, 1));
    };

    const handleGoToday = () => {
        const today = new Date();
        setCurrentDate(today);
        // Find session of today if exists
        const hoyStr = today.toISOString().split('T')[0];
        const sesionHoy = sesiones.find(s => s.fechaApertura?.startsWith(hoyStr));
        if (sesionHoy) {
            handleSelectSesion(sesionHoy);
        }
    };

    // Sesiones filtradas por estado y mes actual
    const sesionesDelMes = useMemo(() => {
        return sesiones.filter(s => {
            if (!s.fechaApertura) return false;
            const f = new Date(s.fechaApertura);
            const coincideMes = f.getMonth() === mesActual && f.getFullYear() === anioActual;
            const coincideEstado = filtroEstado === 'TODOS' || s.estado === filtroEstado;
            return coincideMes && coincideEstado;
        });
    }, [sesiones, mesActual, anioActual, filtroEstado]);

    // Resumen financiero del mes
    const kpiMes = useMemo(() => {
        let ingresos = 0;
        let egresos = 0;
        let totalCajas = sesionesDelMes.length;

        sesionesDelMes.forEach(s => {
            ingresos += Number(s.totalIngresos || 0);
            egresos += Number(s.totalEgresos || 0);
        });

        return {
            ingresos,
            egresos,
            flujoNeto: ingresos - egresos,
            totalCajas
        };
    }, [sesionesDelMes]);

    // Mapeo de sesiones por día del mes (formato "YYYY-MM-DD")
    const sesionesPorFecha = useMemo(() => {
        const map = {};
        sesiones.forEach(s => {
            if (s.fechaApertura) {
                const dateKey = s.fechaApertura.split('T')[0];
                if (!map[dateKey]) map[dateKey] = [];
                map[dateKey].push(s);
            }
        });
        return map;
    }, [sesiones]);

    // Generador de la cuadrícula del calendario (Matriz de días)
    const diasCalendario = useMemo(() => {
        const primerDiaMes = new Date(anioActual, mesActual, 1);
        const ultimoDiaMes = new Date(anioActual, mesActual + 1, 0);

        // Día de la semana del primer día (0=Dom, 1=Lun, ..., 6=Sáb)
        // Convertimos a 0=Lun, 1=Mar, ..., 6=Dom
        let diaInicio = primerDiaMes.getDay() - 1;
        if (diaInicio === -1) diaInicio = 6;

        const totalDias = ultimoDiaMes.getDate();
        const celdas = [];

        // Celdas vacías del mes anterior
        for (let i = 0; i < diaInicio; i++) {
            celdas.push({ tipo: 'vacio', id: `prev-${i}` });
        }

        const today = new Date();
        const hoyStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

        // Días del mes actual
        for (let d = 1; d <= totalDias; d++) {
            const fechaStr = `${anioActual}-${String(mesActual + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const sesionesDelDia = sesionesPorFecha[fechaStr] || [];
            
            const esHoy = hoyStr === fechaStr;
            const esSeleccionado = selectedSesion && selectedSesion.fechaApertura?.startsWith(fechaStr);

            celdas.push({
                tipo: 'dia',
                dia: d,
                fechaStr,
                esHoy,
                esSeleccionado,
                sesiones: sesionesDelDia
            });
        }

        return celdas;
    }, [anioActual, mesActual, sesionesPorFecha, selectedSesion]);

    return (
        <div className="space-y-6 animate-in fade-in duration-300">
            {/* Header del Calendario y Controles */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm">
                {/* Selector Mes y Año */}
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 shadow-inner">
                        <CalendarIcon className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                                {MESES[mesActual]} {anioActual}
                            </h2>
                            <button
                                onClick={handleGoToday}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors border border-indigo-100 dark:border-indigo-800/40"
                            >
                                Hoy
                            </button>
                        </div>
                        <p className="text-xs text-slate-400 font-medium">Historial y arqueos de turnos anteriores</p>
                    </div>

                    <div className="flex items-center gap-1 ml-3 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                        <button
                            onClick={handlePrevMonth}
                            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                            title="Mes anterior"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                            onClick={handleNextMonth}
                            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                            title="Mes siguiente"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Filtros y Modo de Vista */}
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end">
                    {/* Filtro Estado */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs font-bold">
                        {['TODOS', 'CERRADA', 'ABIERTA'].map((estado) => (
                            <button
                                key={estado}
                                onClick={() => setFiltroEstado(estado)}
                                className={`px-3 py-1.5 rounded-lg transition-all ${
                                    filtroEstado === estado
                                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                {estado === 'TODOS' ? 'Todos' : estado === 'CERRADA' ? 'Cerradas' : 'Abiertas'}
                            </button>
                        ))}
                    </div>

                    {/* Botón Switch Vista: Calendario vs Lista */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs font-bold">
                        <button
                            onClick={() => setVistaModo('calendario')}
                            className={`p-1.5 rounded-lg transition-all flex items-center gap-1 ${
                                vistaModo === 'calendario'
                                    ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                            title="Vista Calendario"
                        >
                            <Grid className="w-4 h-4" />
                            <span className="hidden sm:inline">Calendario</span>
                        </button>
                        <button
                            onClick={() => setVistaModo('lista')}
                            className={`p-1.5 rounded-lg transition-all flex items-center gap-1 ${
                                vistaModo === 'lista'
                                    ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                            title="Vista Lista"
                        >
                            <ListFilter className="w-4 h-4" />
                            <span className="hidden sm:inline">Lista</span>
                        </button>
                    </div>

                    <button
                        onClick={cargarHistorial}
                        disabled={loading}
                        className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors border border-slate-200/60 dark:border-slate-700/60"
                        title="Actualizar datos"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Tarjetas KPI del Mes Seleccionado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-slate-200/60 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ingresos del Mes</p>
                        <p className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                            + S/ {kpiMes.ingresos.toFixed(2)}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/40">
                        <ArrowUpRight className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-slate-200/60 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Egresos / Gastos</p>
                        <p className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
                            - S/ {kpiMes.egresos.toFixed(2)}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-100 dark:border-rose-900/40">
                        <ArrowDownRight className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-slate-200/60 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Flujo Neto del Mes</p>
                        <p className={`text-2xl font-black font-mono mt-1 ${kpiMes.flujoNeto >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            S/ {kpiMes.flujoNeto.toFixed(2)}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/40">
                        <Wallet className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-4 border border-slate-200/60 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Arqueos / Turnos</p>
                        <p className="text-2xl font-black font-mono text-slate-800 dark:text-slate-100 mt-1">
                            {kpiMes.totalCajas} <span className="text-xs text-slate-400 font-normal">turnos</span>
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-100 dark:border-amber-900/40">
                        <Layers className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Contenido Principal: Calendario o Lista + Panel de Detalle */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Columna Izquierda: Calendario o Lista de Sesiones (7 u 8 cols) */}
                <div className="xl:col-span-7 lg:col-span-12 space-y-4">
                    {vistaModo === 'calendario' ? (
                        /* Vista Cuadrícula Calendario */
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-200/60 dark:border-slate-800 p-5 shadow-sm">
                            {/* Cabecera Días de la Semana */}
                            <div className="grid grid-cols-7 gap-2 mb-3 text-center">
                                {DIAS_SEMANA.map((dia, idx) => (
                                    <div 
                                        key={dia} 
                                        className={`py-2 text-xs font-bold uppercase tracking-wider ${
                                            idx >= 5 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400 dark:text-slate-500'
                                        }`}
                                    >
                                        {dia}
                                    </div>
                                ))}
                            </div>

                            {/* Matriz de Celdas */}
                            <div className="grid grid-cols-7 gap-2">
                                {diasCalendario.map((celda, idx) => {
                                    if (celda.tipo === 'vacio') {
                                        return (
                                            <div 
                                                key={celda.id} 
                                                className="min-h-[90px] sm:min-h-[105px] rounded-2xl bg-slate-50/40 dark:bg-slate-900/30 border border-dashed border-slate-200/40 dark:border-slate-800/40 opacity-40"
                                            />
                                        );
                                    }

                                    const tieneSesiones = celda.sesiones && celda.sesiones.length > 0;
                                    const primeraSesion = tieneSesiones ? celda.sesiones[0] : null;

                                    return (
                                        <div
                                            key={celda.fechaStr}
                                            onClick={() => {
                                                if (tieneSesiones) {
                                                    handleSelectSesion(primeraSesion);
                                                }
                                            }}
                                            className={`min-h-[92px] sm:min-h-[108px] p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 flex flex-col justify-between relative group ${
                                                celda.esSeleccionado
                                                    ? 'bg-gradient-to-br from-indigo-50/95 to-blue-50/80 dark:from-indigo-950/60 dark:to-slate-900/90 border-indigo-500 ring-2 ring-indigo-500/30 shadow-[0_10px_25px_rgba(99,102,241,0.25)] scale-[1.02] z-10'
                                                    : tieneSesiones
                                                    ? 'bg-white dark:bg-slate-800/90 hover:bg-slate-50/90 dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-[0_6px_20px_rgba(0,0,0,0.07)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.35)] hover:shadow-[0_12px_28px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 cursor-pointer'
                                                    : 'bg-slate-50/80 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 shadow-[0_2px_8px_rgba(0,0,0,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.2)] text-slate-400'
                                            }`}
                                        >
                                            {/* Cabecera de la celda: Número del día y Badge Hoy */}
                                            <div className="flex justify-between items-start">
                                                <span className={`font-mono transition-colors ${
                                                    celda.esHoy
                                                        ? 'w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl bg-indigo-600 text-white font-black text-sm sm:text-base shadow-md shadow-indigo-500/35 -ml-0.5 -mt-0.5'
                                                        : tieneSesiones
                                                        ? 'text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                                                        : 'text-sm sm:text-base font-black text-slate-400 dark:text-slate-500'
                                                }`}>
                                                    {celda.dia}
                                                </span>

                                                {tieneSesiones && (
                                                    <span className={`w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                                                        primeraSesion.estado === 'ABIERTA' 
                                                            ? 'bg-amber-500 animate-pulse ring-amber-200 dark:ring-amber-900' 
                                                            : 'bg-emerald-500 ring-emerald-100 dark:ring-emerald-900/60'
                                                    }`} title={primeraSesion.estado === 'ABIERTA' ? 'Caja Abierta' : 'Caja Cerrada'} />
                                                )}
                                            </div>

                                            {/* Contenido financiero del día */}
                                            {tieneSesiones ? (
                                                <div className="space-y-1 mt-1 font-mono leading-tight">
                                                    {Number(primeraSesion.totalIngresos) > 0 && (
                                                        <div className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[11px] truncate">
                                                            +{Number(primeraSesion.totalIngresos).toFixed(0)}
                                                        </div>
                                                    )}
                                                    {Number(primeraSesion.totalEgresos) > 0 && (
                                                        <div className="text-rose-500 dark:text-rose-400 font-bold text-[11px] truncate">
                                                            -{Number(primeraSesion.totalEgresos).toFixed(0)}
                                                        </div>
                                                    )}
                                                    <div className="font-black text-slate-900 dark:text-white text-xs sm:text-[13px] pt-1 border-t border-slate-100 dark:border-slate-700/60 truncate">
                                                        S/ {Number(primeraSesion.saldoFinal ?? (primeraSesion.saldoInicial + (primeraSesion.totalIngresos || 0) - (primeraSesion.totalEgresos || 0))).toFixed(0)}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-[10px] text-slate-300 dark:text-slate-600 font-medium text-center py-2">
                                                    Sin caja
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        /* Vista Tabla Lista */
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden">
                            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
                                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Historial Cronológico de Cajas</h3>
                                <span className="text-xs font-bold text-slate-500 font-mono">{sesionesDelMes.length} registros</span>
                            </div>
                            <div className="overflow-x-auto max-h-[550px] custom-scrollbar">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold sticky top-0">
                                        <tr>
                                            <th className="px-4 py-3">Fecha & Turno</th>
                                            <th className="px-4 py-3">Estado</th>
                                            <th className="px-4 py-3 text-right">Saldo Inicial</th>
                                            <th className="px-4 py-3 text-right">Ingresos</th>
                                            <th className="px-4 py-3 text-right">Egresos</th>
                                            <th className="px-4 py-3 text-right">Saldo Final</th>
                                            <th className="px-3 py-3 text-center">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                        {sesionesDelMes.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" className="px-4 py-12 text-center text-slate-400">
                                                    No se encontraron cajas registradas para este mes o filtro.
                                                </td>
                                            </tr>
                                        ) : (
                                            sesionesDelMes.map((s) => {
                                                const isSelected = selectedSesion?.id === s.id;
                                                const saldoFinalCalc = s.saldoFinal ?? (s.saldoInicial + (s.totalIngresos || 0) - (s.totalEgresos || 0));

                                                return (
                                                    <tr 
                                                        key={s.id}
                                                        onClick={() => handleSelectSesion(s)}
                                                        className={`hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors cursor-pointer ${
                                                            isSelected ? 'bg-indigo-50/80 dark:bg-indigo-950/60 font-semibold' : ''
                                                        }`}
                                                    >
                                                        <td className="px-4 py-3">
                                                            <div className="font-bold text-slate-800 dark:text-slate-100">
                                                                {new Date(s.fechaApertura).toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: 'short' })}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400 font-mono">
                                                                {new Date(s.fechaApertura).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                                                                {s.fechaCierre ? ` - ${new Date(s.fechaCierre).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}` : ' (Abierta)'}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                                                s.estado === 'ABIERTA'
                                                                    ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 border-amber-200 dark:border-amber-800'
                                                                    : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 border-emerald-200 dark:border-emerald-800'
                                                            }`}>
                                                                {s.estado}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono">
                                                            S/ {Number(s.saldoInicial).toFixed(2)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                            + S/ {Number(s.totalIngresos || 0).toFixed(2)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono font-bold text-rose-500">
                                                            - S/ {Number(s.totalEgresos || 0).toFixed(2)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                                                            S/ {Number(saldoFinalCalc).toFixed(2)}
                                                        </td>
                                                        <td className="px-3 py-3 text-center">
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleSelectSesion(s); }}
                                                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-600 dark:text-slate-300 transition-colors"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Columna Derecha: Detalle de la Caja Seleccionada (5 cols) */}
                <div className="xl:col-span-5 lg:col-span-12 space-y-4">
                    {selectedSesion ? (
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-200/60 dark:border-slate-800 p-6 shadow-sm space-y-6 animate-in fade-in duration-300 sticky top-6">
                            {/* Cabecera del Detalle */}
                            <div className="flex justify-between items-start pb-4 border-b border-slate-100 dark:border-slate-800">
                                <div>
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border mb-2 ${
                                        selectedSesion.estado === 'ABIERTA'
                                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 border-amber-200 dark:border-amber-800'
                                            : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 border-emerald-200 dark:border-emerald-800'
                                    }`}>
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        CAJA {selectedSesion.estado} (ID #{selectedSesion.id})
                                    </span>
                                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                        Arqueo del {new Date(selectedSesion.fechaApertura).toLocaleDateString('es-PE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                                    </h3>
                                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 font-medium">
                                        <Clock className="w-3.5 h-3.5" /> 
                                        Apertura: {new Date(selectedSesion.fechaApertura).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                                        {selectedSesion.fechaCierre && ` • Cierre: ${new Date(selectedSesion.fechaCierre).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`}
                                    </p>
                                </div>
                            </div>

                            {/* Desglose Matemático del Arqueo */}
                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-200/60 dark:border-slate-700/60 space-y-2.5 text-xs font-mono">
                                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                    <span>Saldo Inicial (Fondo base):</span>
                                    <span className="font-bold">S/ {Number(selectedSesion.saldoInicial).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                    <span>(+) Ingresos del Turno:</span>
                                    <span className="font-bold">+ S/ {Number(selectedSesion.totalIngresos || 0).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-rose-500 dark:text-rose-400">
                                    <span>(-) Egresos / Gastos:</span>
                                    <span className="font-bold">- S/ {Number(selectedSesion.totalEgresos || 0).toFixed(2)}</span>
                                </div>
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-base font-sans font-black text-slate-900 dark:text-white">
                                    <span>Saldo Final Arqueado:</span>
                                    <span className="font-mono text-indigo-600 dark:text-indigo-400">
                                        S/ {Number(selectedSesion.saldoFinal ?? (selectedSesion.saldoInicial + (selectedSesion.totalIngresos || 0) - (selectedSesion.totalEgresos || 0))).toFixed(2)}
                                    </span>
                                </div>
                            </div>

                            {/* Tabla de Movimientos del Día */}
                            <div>
                                <div className="flex justify-between items-center mb-3">
                                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                                        Movimientos del Turno ({movimientosSesion.length})
                                    </h4>
                                </div>

                                {loadingMovimientos ? (
                                    <div className="py-10 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                                        <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
                                        <span className="text-xs">Cargando transacciones...</span>
                                    </div>
                                ) : movimientosSesion.length === 0 ? (
                                    <div className="py-8 text-center bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl border border-slate-200/40 dark:border-slate-800/40 text-slate-400 text-xs">
                                        No se registraron movimientos en este turno.
                                    </div>
                                ) : (
                                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                        {movimientosSesion.map((mov) => (
                                            <div 
                                                key={mov.id} 
                                                className="p-3 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 text-xs"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className={`p-1.5 rounded-lg shrink-0 ${
                                                        mov.tipoMovimiento === 'INGRESO' 
                                                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600' 
                                                            : 'bg-rose-50 dark:bg-rose-950 text-rose-500'
                                                    }`}>
                                                        {mov.tipoMovimiento === 'INGRESO' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                                            {mov.descripcion}
                                                        </p>
                                                        {mov.clienteNombre && (
                                                            <div className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold flex items-center gap-1 mt-0.5 truncate">
                                                                <Building2 className="w-3 h-3 text-indigo-500 shrink-0" />
                                                                <span className="truncate">{mov.clienteNombre}</span>
                                                                {mov.clienteDocumento && (
                                                                    <span className="text-[10px] text-slate-400 font-mono shrink-0">({mov.clienteDocumento})</span>
                                                                )}
                                                            </div>
                                                        )}
                                                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                                            {new Date(mov.fechaMovimiento).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })} • {mov.categoria.replace('_', ' ')}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-col items-end gap-2 shrink-0">
                                                    <span className={`font-mono font-bold shrink-0 ${
                                                        mov.tipoMovimiento === 'INGRESO'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600 dark:text-rose-400'
                                                    }`}>
                                                        {mov.tipoMovimiento === 'INGRESO' ? '+' : '-'} S/ {Number(mov.monto).toFixed(2)}
                                                    </span>
                                                    {mov.referenciaId && ['VENTA', 'OTROS'].includes(mov.categoria) && ['FACTURA', 'BOLETA'].includes(mov.tipoComprobante) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleVistaPrevia(mov)}
                                                            disabled={cargandoComprobanteId !== null}
                                                            title={`Ver comprobante ${mov.numeroDocumento || ''}`}
                                                            aria-label={`Vista previa del comprobante ${mov.numeroDocumento || mov.descripcion}`}
                                                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-indigo-100 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-[10px] font-bold transition-colors disabled:opacity-50 disabled:cursor-wait"
                                                        >
                                                            {cargandoComprobanteId === mov.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                                                            Vista previa
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl border border-slate-200/60 dark:border-slate-800 p-12 text-center shadow-sm flex flex-col items-center justify-center min-h-[350px]">
                            <CalendarIcon className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">Selecciona un día en el calendario</p>
                            <p className="text-xs text-slate-400 mt-1 max-w-xs">
                                Haz clic sobre cualquier día con caja registrada para visualizar el desglose del arqueo y todos sus movimientos.
                            </p>
                        </div>
                    )}
                </div>
            </div>
            {ventaVistaPrevia && (
                <ComprobantePrintTemplate
                    venta={ventaVistaPrevia}
                    onCerrar={() => setVentaVistaPrevia(null)}
                />
            )}
        </div>
    );
};

export default CalendarioCaja;
