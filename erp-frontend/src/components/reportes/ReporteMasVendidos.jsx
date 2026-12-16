import React, { useState, useEffect, useMemo } from 'react';
import { 
    Download, Search, Calendar, BarChart2, TrendingUp, 
    Award, ShoppingCart, DollarSign, RefreshCw, FileSpreadsheet, 
    FileText, Package, ArrowUpRight, Flame, Layers
} from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { toast } from 'sonner';

const COLORS = ['#9AE600', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#c2ff4a', '#3b82f6', '#14b8a6', '#f97316', '#84cc16'];

const ReporteMasVendidos = () => {
    const [datos, setDatos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [presetFecha, setPresetFecha] = useState('todo');
    const [filtros, setFiltros] = useState({
        fechaInicio: '',
        fechaFin: '',
        limit: 10
    });

    const cargarDatos = async (fIni = filtros.fechaInicio, fFin = filtros.fechaFin, lim = filtros.limit) => {
        try {
            setLoading(true);
            const res = await ReporteService.getMasVendidos(fIni || null, fFin || null, lim);
            setDatos(res || []);
        } catch (error) {
            console.error('Error al cargar productos más vendidos:', error);
            toast.error('Error al obtener el reporte de productos más vendidos');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const handleChangeFiltro = (e) => {
        const { name, value } = e.target;
        const nuevosFiltros = { ...filtros, [name]: value };
        setFiltros(nuevosFiltros);
        if (name === 'limit') {
            cargarDatos(nuevosFiltros.fechaInicio, nuevosFiltros.fechaFin, value);
        }
    };

    const aplicarPresetFecha = (preset) => {
        setPresetFecha(preset);
        const hoy = new Date();
        const yyyy = hoy.getFullYear();
        const mm = String(hoy.getMonth() + 1).padStart(2, '0');
        const dd = String(hoy.getDate()).padStart(2, '0');
        const hoyStr = `${yyyy}-${mm}-${dd}`;

        let ini = '';
        let fin = '';

        if (preset === 'hoy') {
            ini = hoyStr;
            fin = hoyStr;
        } else if (preset === '7dias') {
            const fecha7 = new Date();
            fecha7.setDate(hoy.getDate() - 7);
            const y7 = fecha7.getFullYear();
            const m7 = String(fecha7.getMonth() + 1).padStart(2, '0');
            const d7 = String(fecha7.getDate()).padStart(2, '0');
            ini = `${y7}-${m7}-${d7}`;
            fin = hoyStr;
        } else if (preset === 'mes') {
            ini = `${yyyy}-${mm}-01`;
            fin = hoyStr;
        } else if (preset === 'todo') {
            ini = '';
            fin = '';
        }

        const nuevosFiltros = { ...filtros, fechaInicio: ini, fechaFin: fin };
        setFiltros(nuevosFiltros);
        cargarDatos(ini, fin, filtros.limit);
    };

    // Filtrar localmente por texto de búsqueda si el usuario escribe
    const datosFiltrados = useMemo(() => {
        if (!busqueda.trim()) return datos;
        const term = busqueda.toLowerCase().trim();
        return datos.filter(d => 
            (d.codigo && d.codigo.toLowerCase().includes(term)) ||
            (d.nombre && d.nombre.toLowerCase().includes(term)) ||
            (d.categoria && d.categoria.toLowerCase().includes(term))
        );
    }, [datos, busqueda]);

    // Estadísticas del ranking
    const stats = useMemo(() => {
        if (!datos || datos.length === 0) {
            return {
                productoEstrella: null,
                totalVeces: 0,
                totalUnidades: 0,
                totalMonto: 0
            };
        }

        const productoEstrella = datos[0];
        const totalVeces = datos.reduce((acc, d) => acc + (Number(d.vecesVendido) || 0), 0);
        const totalUnidades = datos.reduce((acc, d) => acc + (Number(d.cantidadVendida) || 0), 0);
        const totalMonto = datos.reduce((acc, d) => acc + (Number(d.montoTotalGenerado) || 0), 0);

        return {
            productoEstrella,
            totalVeces,
            totalUnidades,
            totalMonto
        };
    }, [datos]);

    const handleExportPDF = () => {
        if (datosFiltrados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }
        const columns = [
            { label: 'Ranking', key: 'posicion' },
            { label: 'Código', key: 'codigo' },
            { label: 'Producto', key: 'nombre' },
            { label: 'Categoría', key: 'categoria' },
            { label: 'Veces Vendido', key: 'vecesVendido' },
            { label: 'Cant. Total', key: 'cantidadVendida' },
            { label: 'Ingresos (S/)', key: 'montoTotalGenerado' },
        ];
        const dataFormatted = datosFiltrados.map((d, idx) => ({
            ...d,
            posicion: `#${idx + 1}`,
            vecesVendido: `${d.vecesVendido || 0} veces`,
            montoTotalGenerado: d.montoTotalGenerado ? Number(d.montoTotalGenerado).toFixed(2) : '0.00'
        }));
        exportToPDF('Reporte de Productos Más Vendidos por Frecuencia', columns, dataFormatted, 'productos_mas_vendidos.pdf');
        toast.success('PDF generado exitosamente');
    };

    const handleExportExcel = () => {
        if (datosFiltrados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }
        const dataFormatted = datosFiltrados.map((d, idx) => ({
            'Puesto': idx + 1,
            'Código': d.codigo,
            'Producto': d.nombre,
            'Categoría': d.categoria || '-',
            'Veces Vendido (Frecuencia)': d.vecesVendido || 0,
            'Cantidad Total Vendida': d.cantidadVendida,
            'Ingresos Generados (S/)': d.montoTotalGenerado ? Number(d.montoTotalGenerado).toFixed(2) : 0
        }));
        exportToExcel(dataFormatted, 'productos_mas_vendidos.xlsx');
        toast.success('Excel generado exitosamente');
    };

    // Tooltip personalizado para el gráfico de barras
    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const item = payload[0].payload;
            return (
                <div className="bg-slate-900/95 text-white text-xs rounded-xl p-3 shadow-xl border border-slate-700 pointer-events-none z-50">
                    <p className="font-bold text-slate-100 text-sm mb-1">{item.nombre}</p>
                    <p className="text-slate-400 text-[11px] font-mono mb-2">Código: {item.codigo}</p>
                    <div className="space-y-1">
                        <p className="text-indigo-300 font-semibold flex items-center justify-between gap-3">
                            <span>Veces vendido (Tickets):</span>
                            <span className="text-white font-bold">{item.vecesVendido} veces</span>
                        </p>
                        <p className="text-emerald-300 font-medium flex items-center justify-between gap-3">
                            <span>Unidades despachadas:</span>
                            <span className="text-white font-bold">{item.cantidadVendida} und.</span>
                        </p>
                        <p className="text-amber-300 font-medium flex items-center justify-between gap-3">
                            <span>Ingresos generados:</span>
                            <span className="text-white font-bold">S/ {Number(item.montoTotalGenerado || 0).toFixed(2)}</span>
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="p-4 md:p-8 lg:p-10 h-full overflow-y-auto max-w-7xl mx-auto custom-scrollbar">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/40">
                            <Flame className="w-3.5 h-3.5 text-amber-500" />
                            Mayor Frecuencia y Rotación
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        <Award className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                        Productos Más Vendidos
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm md:text-base">
                        Ranking ordenado por las <strong>veces que cada producto fue vendido</strong> (frecuencia en comprobantes).
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => cargarDatos()} 
                        disabled={loading}
                        title="Actualizar ranking"
                        className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl shadow-sm transition-all active:scale-95"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button 
                        onClick={handleExportExcel} 
                        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm shadow-emerald-600/20 transition-all active:scale-95 text-sm"
                    >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>Excel</span>
                    </button>
                    <button 
                        onClick={handleExportPDF} 
                        className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm shadow-rose-600/20 transition-all active:scale-95 text-sm"
                    >
                        <FileText className="w-4 h-4" />
                        <span>PDF</span>
                    </button>
                </div>
            </div>

            {/* Tarjetas KPI de Resumen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 mb-8">
                {/* Producto Más Frecuente */}
                <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-2xl p-5 text-white shadow-lg shadow-indigo-600/15 relative overflow-hidden">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-indigo-100 uppercase tracking-wider">Top #1 en Ventas</span>
                        <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                            <Award className="w-5 h-5 text-amber-300" />
                        </div>
                    </div>
                    <div className="text-xl font-extrabold truncate" title={stats.productoEstrella?.nombre}>
                        {stats.productoEstrella ? stats.productoEstrella.nombre : '-'}
                    </div>
                    <p className="text-xs text-indigo-100 mt-1 flex items-center gap-1.5">
                        <span className="font-bold text-white bg-white/20 px-2 py-0.5 rounded-md">
                            {stats.productoEstrella ? `${stats.productoEstrella.vecesVendido} veces` : '0'}
                        </span>
                        en diferentes tickets
                    </p>
                </div>

                {/* Transacciones Totales del Top */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Frecuencia Acumulada</span>
                        <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                            <ShoppingCart className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-slate-100">
                        {stats.totalVeces.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Veces vendido en el Top {filtros.limit}
                    </p>
                </div>

                {/* Unidades Totales Despachadas */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Unidades Despachadas</span>
                        <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl text-emerald-600 dark:text-emerald-400">
                            <Layers className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {Math.round(stats.totalUnidades).toLocaleString()} und.
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Volumen físico vendido
                    </p>
                </div>

                {/* Ingresos Generados */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Monto Facturado</span>
                        <div className="p-2 bg-amber-50 dark:bg-amber-950/50 rounded-xl text-amber-600 dark:text-amber-400">
                            <DollarSign className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                        S/ {stats.totalMonto.toFixed(2)}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Ingresos totales generados
                    </p>
                </div>
            </div>

            {/* Panel de Filtros */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm mb-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    {/* Presets de Fecha */}
                    <div className="md:col-span-5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Periodo de Consulta
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                            <button
                                onClick={() => aplicarPresetFecha('hoy')}
                                className={`py-2 px-1 text-xs font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'hoy'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Hoy
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('7dias')}
                                className={`py-2 px-1 text-xs font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === '7dias'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                7 Días
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('mes')}
                                className={`py-2 px-1 text-xs font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'mes'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Este Mes
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('todo')}
                                className={`py-2 px-1 text-xs font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'todo'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Todo
                            </button>
                        </div>
                    </div>

                    {/* Selector de Límite Top N */}
                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Tamaño de Ranking
                        </label>
                        <select
                            name="limit"
                            value={filtros.limit}
                            onChange={handleChangeFiltro}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="5">Top 5 más vendidos</option>
                            <option value="10">Top 10 más vendidos</option>
                            <option value="20">Top 20 más vendidos</option>
                            <option value="50">Top 50 más vendidos</option>
                        </select>
                    </div>

                    {/* Buscador Rápido en la Tabla */}
                    <div className="md:col-span-4">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Filtrar por Nombre o Código
                        </label>
                        <div className="relative">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                placeholder="Buscar en el ranking..."
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                        </div>
                    </div>
                </div>

                {/* Filtro manual de fechas */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 font-medium">Rango Manual:</span>
                        <input
                            type="date"
                            name="fechaInicio"
                            value={filtros.fechaInicio}
                            onChange={handleChangeFiltro}
                            className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                        />
                        <span className="text-slate-400 font-medium">-</span>
                        <input
                            type="date"
                            name="fechaFin"
                            value={filtros.fechaFin}
                            onChange={handleChangeFiltro}
                            className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                        />
                        <button
                            onClick={() => {
                                setPresetFecha('personalizado');
                                cargarDatos(filtros.fechaInicio, filtros.fechaFin, filtros.limit);
                            }}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                        >
                            Filtrar
                        </button>
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400">
                        Criterio de orden: <strong className="text-indigo-600 dark:text-indigo-400">Veces Vendido (Mayor frecuencia)</strong>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="p-20 text-center">
                    <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                        Calculando ranking por frecuencia de venta...
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Gráfico de Barras: Veces Vendido */}
                    <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm flex flex-col">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                    <BarChart2 className="w-5 h-5 text-indigo-600" />
                                    Top {filtros.limit} por Veces Vendido
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Frecuencia de compra en comprobantes distintos
                                </p>
                            </div>
                        </div>

                        <div className="h-80 w-full flex-1">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={datosFiltrados} margin={{ top: 10, right: 15, left: -10, bottom: 60 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                    <XAxis 
                                        dataKey="nombre" 
                                        angle={-40} 
                                        textAnchor="end" 
                                        height={75} 
                                        interval={0} 
                                        fontSize={11} 
                                        tickFormatter={(val) => val && val.length > 14 ? val.substring(0, 14) + '...' : val} 
                                        tick={{ fill: '#64748b' }} 
                                    />
                                    <YAxis tick={{ fill: '#64748b' }} fontSize={11} allowDecimals={false} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Bar dataKey="vecesVendido" name="Veces Vendido" radius={[6, 6, 0, 0]}>
                                        {datosFiltrados.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Tabla de Detalle del Ranking */}
                    <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
                        <div className="p-4 lg:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                                    Detalle del Ranking por Frecuencia
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Productos ordenados por recurrencia de compra
                                </p>
                            </div>
                            <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 text-xs font-bold px-2.5 py-1 rounded-full border border-indigo-200/60 dark:border-indigo-900/40">
                                {datosFiltrados.length} productos
                            </span>
                        </div>

                        <div className="overflow-x-auto flex-1">
                            <table className="w-full text-left border-collapse min-w-[620px]">
                                <thead>
                                    <tr className="bg-slate-50/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider border-b border-slate-200/80 dark:border-slate-800 font-semibold">
                                        <th className="p-3.5 lg:px-4 text-center w-12">#</th>
                                        <th className="p-3.5 lg:px-4">Código</th>
                                        <th className="p-3.5 lg:px-4">Producto</th>
                                        <th className="p-3.5 lg:px-4 text-center">Veces Vendido</th>
                                        <th className="p-3.5 lg:px-4 text-right">Cant. Total</th>
                                        <th className="p-3.5 lg:px-4 text-right">Ingresos (S/)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                                    {datosFiltrados.map((d, index) => {
                                        const isTop1 = index === 0;
                                        const isTop2 = index === 1;
                                        const isTop3 = index === 2;

                                        return (
                                            <tr 
                                                key={d.productoId} 
                                                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group"
                                            >
                                                {/* Posición / Medalla */}
                                                <td className="p-3.5 lg:px-4 text-center">
                                                    {isTop1 ? (
                                                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 text-amber-700 font-bold text-xs shadow-sm">
                                                            🥇
                                                        </span>
                                                    ) : isTop2 ? (
                                                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-bold text-xs shadow-sm">
                                                            🥈
                                                        </span>
                                                    ) : isTop3 ? (
                                                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-50 text-amber-800 font-bold text-xs shadow-sm">
                                                            🥉
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-semibold text-slate-400">
                                                            {index + 1}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Código */}
                                                <td className="p-3.5 lg:px-4 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                                                    {d.codigo}
                                                </td>

                                                {/* Producto */}
                                                <td className="p-3.5 lg:px-4">
                                                    <div className="font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[220px]" title={d.nombre}>
                                                        {d.nombre}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                                        {d.categoria || 'Sin categoría'}
                                                    </div>
                                                </td>

                                                {/* Veces Vendido (Métrica clave de ranking) */}
                                                <td className="p-3.5 lg:px-4 text-center">
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/50 shadow-sm">
                                                        <ShoppingCart className="w-3 h-3" />
                                                        {d.vecesVendido || 0} {Number(d.vecesVendido) === 1 ? 'venta' : 'ventas'}
                                                    </span>
                                                </td>

                                                {/* Cantidad Total */}
                                                <td className="p-3.5 lg:px-4 text-right font-mono font-semibold text-slate-700 dark:text-slate-200">
                                                    {d.cantidadVendida}
                                                </td>

                                                {/* Ingresos */}
                                                <td className="p-3.5 lg:px-4 text-right font-mono font-semibold text-slate-800 dark:text-slate-100">
                                                    S/ {Number(d.montoTotalGenerado || 0).toFixed(2)}
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {datosFiltrados.length === 0 && (
                                        <tr>
                                            <td colSpan="6" className="p-16 text-center text-slate-400">
                                                <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                                                <p className="font-bold text-slate-600 dark:text-slate-300">
                                                    No hay ventas registradas para el periodo seleccionado
                                                </p>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    Pruebe ampliando el rango de fechas con "Todo" o seleccionando otro periodo.
                                                </p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReporteMasVendidos;
