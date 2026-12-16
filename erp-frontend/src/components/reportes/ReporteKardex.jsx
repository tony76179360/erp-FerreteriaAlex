import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
    Activity, ArrowDownLeft, ArrowUpRight, RefreshCw, Calendar, 
    Search, PackageSearch, FileSpreadsheet, FileText, X, 
    ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
    Check, Boxes, TrendingUp, TrendingDown, Filter, Loader2,
    SlidersHorizontal, Clock, ArrowRightLeft, Sparkles
} from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { getProductos } from '../../services/ProductoService';
import { toast } from 'sonner';

const ReporteKardex = () => {
    const [productos, setProductos] = useState([]);
    const [datos, setDatos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingProds, setLoadingProds] = useState(true);

    // Filtros
    const [productoSeleccionado, setProductoSeleccionado] = useState(null); // null = Todos los productos
    const [busquedaProducto, setBusquedaProducto] = useState('');
    const [mostrarDropdownProd, setMostrarDropdownProd] = useState(false);
    const dropdownRef = useRef(null);

    const [tipoMovimiento, setTipoMovimiento] = useState('TODOS'); // 'TODOS' | 'ENTRADA' | 'SALIDA' | 'AJUSTE'
    const [textoFiltro, setTextoFiltro] = useState('');
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');
    const [presetFecha, setPresetFecha] = useState('todo'); // 'hoy' | '7dias' | 'mes' | 'todo' | 'personalizado'

    // Paginación
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(25);

    // Cargar lista de productos para el selector inteligente
    useEffect(() => {
        const cargarCatalogo = async () => {
            try {
                setLoadingProds(true);
                const prods = await getProductos();
                setProductos(prods || []);
            } catch (error) {
                console.error('Error al cargar productos:', error);
            } finally {
                setLoadingProds(false);
            }
        };
        cargarCatalogo();
    }, []);

    // Cargar datos del Kardex (tiempo real)
    const cargarKardex = async (prodId = (productoSeleccionado?.id || null), fIni = fechaInicio, fFin = fechaFin, tipo = tipoMovimiento) => {
        try {
            setLoading(true);
            const res = await ReporteService.getKardex(
                prodId || null,
                fIni || null,
                fFin || null,
                tipo !== 'TODOS' ? tipo : null,
                null,
                1500
            );
            setDatos(res || []);
        } catch (error) {
            console.error('Error al consultar Kardex:', error);
            toast.error('Error al cargar los movimientos del Kardex');
        } finally {
            setLoading(false);
        }
    };

    // Carga inicial automática al montar
    useEffect(() => {
        cargarKardex(null, '', '', 'TODOS');
    }, []);

    // Cerrar dropdown al hacer click fuera
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setMostrarDropdownProd(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Manejo de presets de fechas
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

        setFechaInicio(ini);
        setFechaFin(fin);
        cargarKardex(productoSeleccionado?.id, ini, fin, tipoMovimiento);
    };

    // Selección de producto
    const handleSeleccionarProducto = (prod) => {
        setProductoSeleccionado(prod);
        setBusquedaProducto('');
        setMostrarDropdownProd(false);
        cargarKardex(prod ? prod.id : null, fechaInicio, fechaFin, tipoMovimiento);
    };

    // Cambio de tipo de movimiento
    const handleCambiarTipo = (tipo) => {
        setTipoMovimiento(tipo);
        cargarKardex(productoSeleccionado?.id, fechaInicio, fechaFin, tipo);
    };

    // Filtrar productos para el selector autocomplete
    const productosFiltradosParaSelector = useMemo(() => {
        if (!busquedaProducto.trim()) return productos.slice(0, 40);
        const term = busquedaProducto.toLowerCase().trim();
        return productos.filter(p => 
            (p.codigo && p.codigo.toLowerCase().includes(term)) ||
            (p.nombreCorto && p.nombreCorto.toLowerCase().includes(term))
        ).slice(0, 40);
    }, [productos, busquedaProducto]);

    // Filtrado local en tiempo real sobre los datos traídos (por texto rápido)
    const datosFiltrados = useMemo(() => {
        if (!textoFiltro.trim()) return datos;
        const term = textoFiltro.toLowerCase().trim();
        return datos.filter(d => 
            (d.productoCodigo && d.productoCodigo.toLowerCase().includes(term)) ||
            (d.productoNombre && d.productoNombre.toLowerCase().includes(term)) ||
            (d.referencia && d.referencia.toLowerCase().includes(term)) ||
            (d.tipoMovimiento && d.tipoMovimiento.toLowerCase().includes(term))
        );
    }, [datos, textoFiltro]);

    // Estadísticas del conjunto de datos filtrado
    const stats = useMemo(() => {
        let totalEntradas = 0;
        let cantEntradas = 0;
        let totalSalidas = 0;
        let cantSalidas = 0;
        let totalAjustes = 0;

        datosFiltrados.forEach(d => {
            const cant = Number(d.cantidad) || 0;
            if (d.tipoMovimiento === 'ENTRADA') {
                totalEntradas++;
                cantEntradas += cant;
            } else if (d.tipoMovimiento === 'SALIDA') {
                totalSalidas++;
                cantSalidas += cant;
            } else if (d.tipoMovimiento === 'AJUSTE') {
                totalAjustes++;
            }
        });

        return {
            total: datosFiltrados.length,
            totalEntradas,
            cantEntradas,
            totalSalidas,
            cantSalidas,
            totalAjustes,
            balanceNeto: cantEntradas - cantSalidas
        };
    }, [datosFiltrados]);

    // Paginación
    const totalPages = Math.max(1, Math.ceil(datosFiltrados.length / itemsPerPage));
    const paginatedDatos = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return datosFiltrados.slice(start, start + itemsPerPage);
    }, [datosFiltrados, currentPage, itemsPerPage]);

    useEffect(() => {
        setCurrentPage(1);
    }, [textoFiltro, productoSeleccionado, tipoMovimiento, fechaInicio, fechaFin, itemsPerPage]);

    // Exportar a PDF
    const handleExportPDF = () => {
        if (datosFiltrados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }
        const columns = [
            { label: 'Fecha y Hora', key: 'fecha' },
            { label: 'Código', key: 'productoCodigo' },
            { label: 'Producto', key: 'productoNombre' },
            { label: 'Tipo', key: 'tipoMovimiento' },
            { label: 'Referencia', key: 'referencia' },
            { label: 'Stock Ant.', key: 'stockAnterior' },
            { label: 'Cant.', key: 'cantidad' },
            { label: 'Saldo Result.', key: 'stockResultante' },
        ];
        
        const dataFormatted = datosFiltrados.map(d => ({
            ...d,
            fecha: d.fecha ? new Date(d.fecha).toLocaleString('es-PE') : '-',
            referencia: d.referencia || 'Operación regular'
        }));

        const titulo = productoSeleccionado 
            ? `Kardex - ${productoSeleccionado.codigo} (${productoSeleccionado.nombreCorto})`
            : 'Kardex General de Inventario';

        exportToPDF(titulo, columns, dataFormatted, `kardex_${productoSeleccionado ? productoSeleccionado.codigo : 'general'}.pdf`);
        toast.success("PDF generado exitosamente");
    };

    // Exportar a Excel
    const handleExportExcel = () => {
        if (datosFiltrados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }
        const dataFormatted = datosFiltrados.map(d => ({
            'Fecha y Hora': d.fecha ? new Date(d.fecha).toLocaleString('es-PE') : '',
            'Código': d.productoCodigo || '',
            'Producto': d.productoNombre || '',
            'Tipo de Movimiento': d.tipoMovimiento || '',
            'Referencia / Motivo': d.referencia || 'Operación regular',
            'Stock Anterior': d.stockAnterior,
            'Cantidad': d.tipoMovimiento === 'SALIDA' ? -Math.abs(d.cantidad) : d.cantidad,
            'Saldo Resultante': d.stockResultante,
            'Costo Unitario (S/)': d.costoUnitario || 0
        }));
        exportToExcel(dataFormatted, `kardex_${productoSeleccionado ? productoSeleccionado.codigo : 'general'}.xlsx`);
        toast.success("Excel generado exitosamente");
    };

    return (
        <div className="p-4 md:p-8 lg:p-10 h-full overflow-y-auto max-w-7xl mx-auto custom-scrollbar">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
                <div>
                    <div className="flex items-center gap-2.5 mb-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Registro en Tiempo Real
                        </span>
                        {productoSeleccionado && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/40">
                                {productoSeleccionado.codigo}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        <ArrowRightLeft className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                        Kardex de Movimientos
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm md:text-base">
                        Trazabilidad completa e inmutable de entradas, salidas y saldos físicos del almacén.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => cargarKardex()} 
                        disabled={loading}
                        title="Recargar datos en tiempo real"
                        className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-2.5 rounded-xl shadow-sm transition-all text-sm active:scale-95"
                    >
                        <RefreshCw className={`w-4 h-4 text-indigo-600 dark:text-indigo-400 ${loading ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">Actualizar</span>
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
                {/* Total Transacciones */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Movimientos Totales</span>
                        <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                            <Activity className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-slate-100">
                        {stats.total.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Transacciones en el periodo
                    </p>
                </div>

                {/* Entradas */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Entradas / Ingresos</span>
                        <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl text-emerald-600 dark:text-emerald-400">
                            <ArrowDownLeft className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        +{stats.cantEntradas.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">{stats.totalEntradas}</span> operaciones de entrada
                    </p>
                </div>

                {/* Salidas */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Salidas / Ventas</span>
                        <div className="p-2 bg-rose-50 dark:bg-rose-950/50 rounded-xl text-rose-600 dark:text-rose-400">
                            <ArrowUpRight className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                        -{stats.cantSalidas.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                        <span className="font-semibold text-rose-600 dark:text-rose-400">{stats.totalSalidas}</span> operaciones de despacho
                    </p>
                </div>

                {/* Ajustes y Balance */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Ajustes & Regulariz.</span>
                        <div className="p-2 bg-blue-50 dark:bg-blue-950/50 rounded-xl text-blue-600 dark:text-blue-400">
                            <SlidersHorizontal className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-blue-600 dark:text-blue-400">
                        {stats.totalAjustes.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                        Balance Neto: <span className={`font-semibold ${stats.balanceNeto >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{stats.balanceNeto >= 0 ? '+' : ''}{stats.balanceNeto.toLocaleString()} und.</span>
                    </p>
                </div>
            </div>

            {/* Panel de Filtros Inteligentes */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm mb-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    {/* Selector de Producto Inteligente (Searchable Autocomplete) */}
                    <div className="md:col-span-5 relative" ref={dropdownRef}>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Filtrar por Producto
                        </label>
                        <div className="relative">
                            <PackageSearch className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={mostrarDropdownProd ? busquedaProducto : (productoSeleccionado ? `${productoSeleccionado.codigo} - ${productoSeleccionado.nombreCorto}` : '🌐 Todos los productos (Kardex General)')}
                                onFocus={() => setMostrarDropdownProd(true)}
                                onChange={(e) => {
                                    setBusquedaProducto(e.target.value);
                                    setMostrarDropdownProd(true);
                                }}
                                placeholder="Escribe para buscar un producto..."
                                className={`w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/60 border rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                                    productoSeleccionado 
                                        ? 'border-indigo-300 dark:border-indigo-700 text-indigo-950 dark:text-indigo-200 bg-indigo-50/30' 
                                        : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                                }`}
                            />
                            {productoSeleccionado && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSeleccionarProducto(null);
                                    }}
                                    title="Quitar filtro de producto"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Dropdown flotante con resultados */}
                        {mostrarDropdownProd && (
                            <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl max-h-72 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
                                {/* Opción Todos los Productos */}
                                <div
                                    onClick={() => handleSeleccionarProducto(null)}
                                    className={`p-3 cursor-pointer text-xs sm:text-sm hover:bg-indigo-50 dark:hover:bg-slate-800 flex items-center justify-between ${
                                        !productoSeleccionado ? 'bg-indigo-50/70 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <Boxes className="w-4 h-4 text-indigo-500" />
                                        <span>🌐 Ver Todos los Productos (Kardex General)</span>
                                    </div>
                                    {!productoSeleccionado && <Check className="w-4 h-4 text-indigo-600" />}
                                </div>

                                {/* Lista de productos filtrados */}
                                {productosFiltradosParaSelector.map(p => {
                                    const isSelected = productoSeleccionado?.id === p.id;
                                    return (
                                        <div
                                            key={p.id}
                                            onClick={() => handleSeleccionarProducto(p)}
                                            className={`p-2.5 cursor-pointer text-xs hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                                                isSelected ? 'bg-indigo-50/70 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-700 dark:text-slate-300'
                                            }`}
                                        >
                                            <div className="min-w-0 pr-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-bold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px]">
                                                        {p.codigo}
                                                    </span>
                                                    <span className="truncate">{p.nombreCorto}</span>
                                                </div>
                                                <span className="text-[10px] text-slate-400 block mt-0.5">
                                                    Stock actual: <strong>{p.stockActual}</strong> {p.categoriaNombre ? `• ${p.categoriaNombre}` : ''}
                                                </span>
                                            </div>
                                            {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                                        </div>
                                    );
                                })}

                                {productosFiltradosParaSelector.length === 0 && (
                                    <div className="p-4 text-center text-xs text-slate-400">
                                        No se encontraron productos coincidentes
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Buscador de Texto Rápido */}
                    <div className="md:col-span-4">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Búsqueda Rápida en Resultados
                        </label>
                        <div className="relative">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={textoFiltro}
                                onChange={(e) => setTextoFiltro(e.target.value)}
                                placeholder="Buscar por referencia, código o motivo..."
                                className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
                            />
                            {textoFiltro && (
                                <button
                                    onClick={() => setTextoFiltro('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Presets de Fecha */}
                    <div className="md:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                            Rango de Fechas
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                            <button
                                onClick={() => aplicarPresetFecha('hoy')}
                                className={`py-2 px-1 text-[11px] font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'hoy'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Hoy
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('7dias')}
                                className={`py-2 px-1 text-[11px] font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === '7dias'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                7 Días
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('mes')}
                                className={`py-2 px-1 text-[11px] font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'mes'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Este Mes
                            </button>
                            <button
                                onClick={() => aplicarPresetFecha('todo')}
                                className={`py-2 px-1 text-[11px] font-semibold rounded-lg transition-all text-center ${
                                    presetFecha === 'todo'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                Todo
                            </button>
                        </div>
                    </div>
                </div>

                {/* Filtros Secundarios: Selector Manual de Fecha y Tipo de Movimiento */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {/* Tabs de Tipo de Movimiento */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-400 mr-1">Tipo:</span>
                        <button
                            onClick={() => handleCambiarTipo('TODOS')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                tipoMovimiento === 'TODOS'
                                    ? 'bg-slate-800 text-white dark:bg-indigo-600 dark:text-white shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                            }`}
                        >
                            Todos ({stats.total})
                        </button>
                        <button
                            onClick={() => handleCambiarTipo('ENTRADA')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                tipoMovimiento === 'ENTRADA'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 hover:bg-emerald-100'
                            }`}
                        >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            Entradas ({stats.totalEntradas})
                        </button>
                        <button
                            onClick={() => handleCambiarTipo('SALIDA')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                tipoMovimiento === 'SALIDA'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40 hover:bg-rose-100'
                            }`}
                        >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            Salidas ({stats.totalSalidas})
                        </button>
                        <button
                            onClick={() => handleCambiarTipo('AJUSTE')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                tipoMovimiento === 'AJUSTE'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40 hover:bg-blue-100'
                            }`}
                        >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Ajustes ({stats.totalAjustes})
                        </button>
                    </div>

                    {/* Inputs de Fechas Personalizadas */}
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-xs">
                            <span className="text-slate-400 font-medium">Desde:</span>
                            <input
                                type="date"
                                value={fechaInicio}
                                onChange={(e) => {
                                    setFechaInicio(e.target.value);
                                    setPresetFecha('personalizado');
                                }}
                                className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                            />
                        </div>
                        <div className="flex items-center gap-1 text-xs">
                            <span className="text-slate-400 font-medium">Hasta:</span>
                            <input
                                type="date"
                                value={fechaFin}
                                onChange={(e) => {
                                    setFechaFin(e.target.value);
                                    setPresetFecha('personalizado');
                                }}
                                className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                            />
                        </div>
                        <button
                            onClick={() => cargarKardex(productoSeleccionado?.id, fechaInicio, fechaFin, tipoMovimiento)}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                        >
                            Filtrar
                        </button>
                    </div>
                </div>
            </div>

            {/* Tabla de Movimientos del Kardex */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 lg:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex justify-between items-center">
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                            <span>Historial de Movimientos de Inventario</span>
                            {productoSeleccionado && (
                                <span className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                                    • Filtrado para: <strong>{productoSeleccionado.nombreCorto}</strong>
                                </span>
                            )}
                        </h3>
                    </div>
                    <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 text-xs font-bold px-2.5 py-1 rounded-full border border-indigo-200/60 dark:border-indigo-900/40">
                        {datosFiltrados.length.toLocaleString()} transacciones
                    </span>
                </div>

                {loading ? (
                    <div className="p-20 text-center">
                        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-3" />
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Cargando movimientos de inventario en tiempo real...
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto min-h-[350px]">
                        <table className="w-full text-left border-collapse min-w-[850px]">
                            <thead>
                                <tr className="bg-slate-50/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider border-b border-slate-200/80 dark:border-slate-800 font-semibold">
                                    <th className="p-3.5 lg:px-5">Fecha y Hora</th>
                                    <th className="p-3.5 lg:px-5">Producto</th>
                                    <th className="p-3.5 lg:px-5 text-center">Tipo</th>
                                    <th className="p-3.5 lg:px-5">Referencia / Motivo</th>
                                    <th className="p-3.5 lg:px-5 text-right">Stock Ant.</th>
                                    <th className="p-3.5 lg:px-5 text-right">Movimiento</th>
                                    <th className="p-3.5 lg:px-5 text-right bg-indigo-50/30 dark:bg-indigo-950/20">Saldo Result.</th>
                                    <th className="p-3.5 lg:px-5 text-right">Costo Unit.</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                                {paginatedDatos.map((d) => {
                                    const esEntrada = d.tipoMovimiento === 'ENTRADA';
                                    const esSalida = d.tipoMovimiento === 'SALIDA';

                                    return (
                                        <tr 
                                            key={d.id} 
                                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group"
                                        >
                                            {/* Fecha y Hora */}
                                            <td className="p-3.5 lg:px-5 text-slate-600 dark:text-slate-400 text-xs font-mono whitespace-nowrap">
                                                {d.fecha ? new Date(d.fecha).toLocaleString('es-PE', { 
                                                    day: '2-digit', month: '2-digit', year: 'numeric',
                                                    hour: '2-digit', minute: '2-digit', second: '2-digit',
                                                    hour12: true 
                                                }) : '-'}
                                            </td>

                                            {/* Producto */}
                                            <td className="p-3.5 lg:px-5">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md shrink-0">
                                                        {d.productoCodigo || '-'}
                                                    </span>
                                                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[240px]" title={d.productoNombre}>
                                                        {d.productoNombre || 'Producto'}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Tipo de Movimiento */}
                                            <td className="p-3.5 lg:px-5 text-center">
                                                {esEntrada ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/50">
                                                        <ArrowDownLeft className="w-3.5 h-3.5" />
                                                        Entrada
                                                    </span>
                                                ) : esSalida ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/50">
                                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                                        Salida
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/50">
                                                        <SlidersHorizontal className="w-3.5 h-3.5" />
                                                        Ajuste
                                                    </span>
                                                )}
                                            </td>

                                            {/* Referencia / Motivo */}
                                            <td className="p-3.5 lg:px-5 text-slate-600 dark:text-slate-400 text-xs">
                                                <span className="inline-block bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded text-[11px] font-medium max-w-[200px] truncate" title={d.referencia || 'Operación regular'}>
                                                    {d.referencia || 'Operación regular'}
                                                </span>
                                            </td>

                                            {/* Stock Anterior */}
                                            <td className="p-3.5 lg:px-5 text-right font-mono text-slate-500 dark:text-slate-400 text-xs">
                                                {d.stockAnterior}
                                            </td>

                                            {/* Cantidad */}
                                            <td className={`p-3.5 lg:px-5 text-right font-mono font-bold text-sm ${
                                                esSalida 
                                                    ? 'text-rose-600 dark:text-rose-400' 
                                                    : 'text-emerald-600 dark:text-emerald-400'
                                            }`}>
                                                {esSalida ? '-' : '+'}{d.cantidad}
                                            </td>

                                            {/* Saldo Resultante */}
                                            <td className="p-3.5 lg:px-5 text-right font-mono font-extrabold text-sm text-indigo-700 dark:text-indigo-300 bg-indigo-50/20 dark:bg-indigo-950/10">
                                                {d.stockResultante}
                                            </td>

                                            {/* Costo Unitario */}
                                            <td className="p-3.5 lg:px-5 text-right font-mono text-slate-600 dark:text-slate-400 text-xs">
                                                {d.costoUnitario != null ? `S/ ${Number(d.costoUnitario).toFixed(2)}` : '-'}
                                            </td>
                                        </tr>
                                    );
                                })}

                                {datosFiltrados.length === 0 && (
                                    <tr>
                                        <td colSpan="8" className="p-16 text-center text-slate-400">
                                            <PackageSearch className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                                            <p className="font-bold text-slate-600 dark:text-slate-300 text-base">
                                                No se encontraron movimientos registrados
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">
                                                Pruebe cambiando las fechas, el tipo de movimiento o limpiando el filtro de producto.
                                            </p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Barra de Paginación */}
                <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                        <span>Filas por página:</span>
                        <select
                            value={itemsPerPage}
                            onChange={(e) => setItemsPerPage(Number(e.target.value))}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
                        >
                            <option value={15}>15</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                        <span className="ml-2 font-medium">
                            Mostrando {datosFiltrados.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, datosFiltrados.length)} de {datosFiltrados.length.toLocaleString()} movimientos
                        </span>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setCurrentPage(1)}
                            disabled={currentPage === 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Primera página"
                        >
                            <ChevronsLeft className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Página anterior"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>

                        <span className="px-3 py-1 font-semibold text-slate-700 dark:text-slate-200">
                            Página {currentPage} de {totalPages}
                        </span>

                        <button
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Página siguiente"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={currentPage === totalPages}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Última página"
                        >
                            <ChevronsRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReporteKardex;
