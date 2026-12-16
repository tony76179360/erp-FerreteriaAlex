import React, { useState, useEffect, useMemo } from 'react';
import { 
    Download, AlertTriangle, FileSpreadsheet, FileText, PackageX, 
    Flame, TrendingUp, TrendingDown, Clock, Search, Filter, 
    ArrowUpDown, RefreshCw, DollarSign, Activity, ShoppingBag, 
    Boxes, Info, X, Copy, Check, ChevronRight, AlertCircle, Sparkles,
    Trash2, ArrowRight
} from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { useReposicion } from '../../services/ReposicionService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
    ResponsiveContainer, Legend, Cell 
} from 'recharts';
import { toast } from 'sonner';

const ReporteStockBajo = ({ onIrAOrdenCompra }) => {
    const reposicion = useReposicion();
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [datos, setDatos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [diasAnalisis, setDiasAnalisis] = useState(30);
    const [busqueda, setBusqueda] = useState('');
    const [tabActivo, setTabActivo] = useState('TODOS'); // TODOS, ALTA, MEDIA, BAJA, AGOTADOS
    const [categoriaFiltro, setCategoriaFiltro] = useState('TODAS');
    const [marcaFiltro, setMarcaFiltro] = useState('TODAS');
    const [ordenarPor, setOrdenarPor] = useState('ROTACION_DESC'); // ROTACION_DESC, ROTACION_ASC, DEFICIT_DESC, STOCK_ASC, COSTO_DESC, NOMBRE_ASC
    const [graficoModo, setGraficoModo] = useState('ALTA_ROTACION'); // ALTA_ROTACION, BAJA_ROTACION
    const [productoSeleccionado, setProductoSeleccionado] = useState(null);
    const [copiadoId, setCopiadoId] = useState(null);

    const cargarDatos = async (dias = diasAnalisis) => {
        try {
            setLoading(true);
            const res = await ReporteService.getStockBajo(dias);
            setDatos(res || []);
        } catch (error) {
            console.error('Error al cargar reporte de stock bajo:', error);
            toast.error('Error al cargar reporte de stock bajo y rotación');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarDatos(diasAnalisis);
    }, [diasAnalisis]);

    // Extraer categorías únicas para el filtro
    const categoriasDisponibles = useMemo(() => {
        const cats = new Set();
        datos.forEach(d => {
            if (d.categoria) cats.add(d.categoria);
        });
        return Array.from(cats).sort();
    }, [datos]);

    // Extraer marcas únicas para el filtro
    const marcasDisponibles = useMemo(() => {
        const marcas = new Set();
        datos.forEach(d => {
            if (d.marca) marcas.add(d.marca);
        });
        return Array.from(marcas).sort();
    }, [datos]);

    // Estadísticas generales y métricas de inteligencia de stock
    const stats = useMemo(() => {
        if (!datos || datos.length === 0) {
            return {
                total: 0,
                altaRotacion: 0,
                mediaRotacion: 0,
                bajaRotacion: 0,
                agotados: 0,
                totalDeficit: 0,
                inversionTotal: 0,
                inversionAltaRotacion: 0
            };
        }

        let alta = 0;
        let media = 0;
        let baja = 0;
        let agotados = 0;
        let totalDeficit = 0;
        let inversionTotal = 0;
        let inversionAlta = 0;

        datos.forEach(item => {
            const rot = item.nivelRotacion || 'BAJA';
            const stockAct = Number(item.stockActual) || 0;
            const def = Number(item.deficit) || 0;
            const reposicion = Number(item.costoReposicion) || 0;

            if (rot === 'ALTA') {
                alta++;
                inversionAlta += reposicion;
            } else if (rot === 'MEDIA') {
                media++;
            } else {
                baja++;
            }

            if (stockAct <= 0) {
                agotados++;
            }

            totalDeficit += def;
            inversionTotal += reposicion;
        });

        return {
            total: datos.length,
            altaRotacion: alta,
            mediaRotacion: media,
            bajaRotacion: baja,
            agotados,
            totalDeficit,
            inversionTotal,
            inversionAltaRotacion: inversionAlta
        };
    }, [datos]);

    // Filtrado y ordenamiento interactivo
    const datosProcesados = useMemo(() => {
        let filtrados = [...datos];

        // 1. Filtro por búsqueda de texto
        if (busqueda.trim()) {
            const query = busqueda.toLowerCase().trim();
            filtrados = filtrados.filter(item => 
                (item.nombre && item.nombre.toLowerCase().includes(query)) ||
                (item.codigo && item.codigo.toLowerCase().includes(query)) ||
                (item.categoria && item.categoria.toLowerCase().includes(query)) ||
                (item.ubicacion && item.ubicacion.toLowerCase().includes(query))
            );
        }

        // 2. Filtro por pestaña de rotación / estado
        if (tabActivo === 'ALTA') {
            filtrados = filtrados.filter(item => item.nivelRotacion === 'ALTA');
        } else if (tabActivo === 'MEDIA') {
            filtrados = filtrados.filter(item => item.nivelRotacion === 'MEDIA');
        } else if (tabActivo === 'BAJA') {
            filtrados = filtrados.filter(item => item.nivelRotacion === 'BAJA');
        } else if (tabActivo === 'AGOTADOS') {
            filtrados = filtrados.filter(item => Number(item.stockActual) <= 0);
        }

        // 3. Filtro por categoría
        if (categoriaFiltro !== 'TODAS') {
            filtrados = filtrados.filter(item => item.categoria === categoriaFiltro);
        }

        // 3.1 Filtro por marca
        if (marcaFiltro !== 'TODAS') {
            filtrados = filtrados.filter(item => item.marca === marcaFiltro);
        }

        // 4. Ordenamiento
        filtrados.sort((a, b) => {
            const ventasA = Number(a.cantidadVendidaPeriodo) || 0;
            const ventasB = Number(b.cantidadVendidaPeriodo) || 0;
            const stockA = Number(a.stockActual) || 0;
            const stockB = Number(b.stockActual) || 0;
            const defA = Number(a.deficit) || 0;
            const defB = Number(b.deficit) || 0;
            const costoA = Number(a.costoReposicion) || 0;
            const costoB = Number(b.costoReposicion) || 0;

            switch (ordenarPor) {
                case 'ROTACION_DESC':
                    return ventasB - ventasA || defB - defA;
                case 'ROTACION_ASC':
                    return ventasA - ventasB || stockA - stockB;
                case 'DEFICIT_DESC':
                    return defB - defA || ventasB - ventasA;
                case 'STOCK_ASC':
                    return stockA - stockB;
                case 'COSTO_DESC':
                    return costoB - costoA;
                case 'NOMBRE_ASC':
                    return (a.nombre || '').localeCompare(b.nombre || '');
                default:
                    return 0;
            }
        });

        return filtrados;
    }, [datos, busqueda, tabActivo, categoriaFiltro, marcaFiltro, ordenarPor]);

    // Datos preparados para el gráfico
    const datosGrafico = useMemo(() => {
        if (!datos || datos.length === 0) return [];

        if (graficoModo === 'ALTA_ROTACION') {
            // Top 10 de productos con bajo stock que MÁS se venden
            return [...datos]
                .filter(d => (Number(d.cantidadVendidaPeriodo) || 0) > 0)
                .sort((a, b) => (Number(b.cantidadVendidaPeriodo) || 0) - (Number(a.cantidadVendidaPeriodo) || 0))
                .slice(0, 10)
                .map(d => ({
                    nombre: d.nombre && d.nombre.length > 18 ? d.nombre.substring(0, 18) + '...' : (d.nombre || 'Sin nombre'),
                    nombreCompleto: d.nombre,
                    codigo: d.codigo,
                    ventas: Number(d.cantidadVendidaPeriodo) || 0,
                    stockActual: Number(d.stockActual) || 0,
                    stockMinimo: Number(d.stockMinimo) || 0,
                    rotacion: d.nivelRotacion
                }));
        } else {
            // Top 10 de productos con bajo stock que MENOS se venden (0 o muy pocas ventas)
            return [...datos]
                .sort((a, b) => {
                    const vA = Number(a.cantidadVendidaPeriodo) || 0;
                    const vB = Number(b.cantidadVendidaPeriodo) || 0;
                    if (vA === vB) {
                        return (Number(a.stockActual) || 0) - (Number(b.stockActual) || 0);
                    }
                    return vA - vB;
                })
                .slice(0, 10)
                .map(d => ({
                    nombre: d.nombre && d.nombre.length > 18 ? d.nombre.substring(0, 18) + '...' : (d.nombre || 'Sin nombre'),
                    nombreCompleto: d.nombre,
                    codigo: d.codigo,
                    ventas: Number(d.cantidadVendidaPeriodo) || 0,
                    stockActual: Number(d.stockActual) || 0,
                    stockMinimo: Number(d.stockMinimo) || 0,
                    rotacion: d.nivelRotacion
                }));
        }
    }, [datos, graficoModo]);

    // Copiar código al portapapeles
    const handleCopiarCodigo = (codigo, e) => {
        e.stopPropagation();
        if (!codigo) return;
        navigator.clipboard.writeText(codigo);
        setCopiadoId(codigo);
        toast.success(`Código ${codigo} copiado`);
        setTimeout(() => setCopiadoId(null), 2000);
    };

    // Formatear moneda
    const formatMoneda = (valor) => {
        const num = Number(valor) || 0;
        return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    // Formatear fecha relativa de venta
    const formatFechaUltimaVenta = (fechaStr) => {
        if (!fechaStr) return { texto: 'Sin ventas', detalle: 'Nunca registrado' };
        const fecha = new Date(fechaStr);
        if (isNaN(fecha.getTime())) return { texto: 'Sin fecha', detalle: '' };
        
        const hoy = new Date();
        const diffMs = hoy - fecha;
        const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        const fechaCorta = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });

        if (diffDias === 0) return { texto: 'Hoy', detalle: fechaCorta };
        if (diffDias === 1) return { texto: 'Ayer', detalle: fechaCorta };
        if (diffDias < 30) return { texto: `Hace ${diffDias} días`, detalle: fechaCorta };
        if (diffDias < 365) return { texto: `Hace ${Math.floor(diffDias / 30)} meses`, detalle: fechaCorta };
        return { texto: `Hace >1 año`, detalle: fechaCorta };
    };

    // Alternar selección individual de checkboxes
    const toggleSeleccion = (id, e) => {
        if (e) e.stopPropagation();
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    // Seleccionar o deseleccionar todos los visibles
    const toggleTodosVisibles = () => {
        const visiblesIds = datosProcesados.map(d => d.productoId || d.codigo);
        const todosSeleccionados = visiblesIds.length > 0 && visiblesIds.every(id => selectedIds.has(id));

        if (todosSeleccionados) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(visiblesIds));
        }
    };

    // Seleccionar todos los de Alta Salida
    const seleccionarAltaRotacion = () => {
        const altas = datosProcesados
            .filter(d => d.nivelRotacion === 'ALTA')
            .map(d => d.productoId || d.codigo);
        setSelectedIds(new Set(altas));
        toast.info(`${altas.length} productos de Alta Salida seleccionados`);
    };

    // Alternar un ítem en la bolsa de reposición (agregar/quitar)
    const handleToggleBolsaItem = (item, e) => {
        if (e) e.stopPropagation();
        const id = item.productoId || item.codigo;
        if (reposicion.isEnReposicion(id)) {
            reposicion.removerItem(id);
            toast.success(`"${item.nombre}" quitado de la bolsa`);
        } else {
            const def = Number(item.deficit) || 0;
            const cant = def > 0 ? def : 1;
            reposicion.agregarItem(item, cant);
            toast.success(`"${item.nombre}" añadido a la bolsa (+${cant} und)`);
        }
    };

    // Agregar múltiples productos seleccionados a la bolsa
    const handleAgregarSeleccionadosABolsa = () => {
        const prodsParaAgregar = datosProcesados
            .filter(d => selectedIds.has(d.productoId || d.codigo))
            .map(d => {
                const def = Number(d.deficit) || 0;
                return {
                    ...d,
                    cantidadSugerida: def > 0 ? def : 1
                };
            });

        if (prodsParaAgregar.length === 0) {
            toast.warning("Selecciona al menos un producto para agregar a la bolsa");
            return;
        }

        reposicion.agregarMultiples(prodsParaAgregar);
        toast.success(`${prodsParaAgregar.length} productos agregados a la bolsa de reposición`);
        setSelectedIds(new Set());
    };

    // Exportación a Excel personalizada
    const handleExportExcel = () => {
        if (datosProcesados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }

        const dataExcel = datosProcesados.map(d => ({
            'Código': d.codigo || '',
            'Producto': d.nombre || '',
            'Categoría': d.categoria || 'Sin categoría',
            'Marca': d.marca || 'Sin marca',
            'Ubicación': d.ubicacion || 'No asignada',
            'Unidad': d.unidad || 'UND',
            'Rotación': d.nivelRotacion === 'ALTA' ? 'ALTA (Top Demanda)' : (d.nivelRotacion === 'MEDIA' ? 'MEDIA (Regular)' : 'BAJA (Poco movimiento)'),
            [`Ventas (${diasAnalisis}d)`]: Number(d.cantidadVendidaPeriodo) || 0,
            'Ventas Totales': Number(d.cantidadVendidaTotal) || 0,
            'Veces Vendido': Number(d.vecesVendido) || 0,
            'Stock Actual': Number(d.stockActual) || 0,
            'Stock Mínimo': Number(d.stockMinimo) || 0,
            'Déficit Faltante': Number(d.deficit) || 0,
            'Costo Unitario (S/)': Number(d.costoActual) || 0,
            'Inversión Reposición (S/)': Number(d.costoReposicion) || 0,
            'Prioridad Compra': d.nivelRotacion === 'ALTA' ? 'URGENTE (Alta salida)' : (d.nivelRotacion === 'MEDIA' ? 'NORMAL' : 'BAJA (Compra bajo pedido)')
        }));

        exportToExcel(dataExcel, `stock_bajo_rotacion_${diasAnalisis}d.xlsx`);
        toast.success('Reporte de rotación exportado a Excel');
    };

    // Exportación a PDF personalizada
    const handleExportPDF = () => {
        if (datosProcesados.length === 0) {
            toast.warning('No hay datos para exportar');
            return;
        }

        const columns = [
            { label: 'Código', key: 'codigo' },
            { label: 'Producto', key: 'nombre' },
            { label: 'Categoría', key: 'categoria' },
            { label: 'Marca', key: 'marca' },
            { label: 'Rotación', key: 'nivelRotacion' },
            { label: `Venta (${diasAnalisis}d)`, key: 'cantidadVendidaPeriodo' },
            { label: 'Actual', key: 'stockActual' },
            { label: 'Mínimo', key: 'stockMinimo' },
            { label: 'Déficit', key: 'deficit' },
            { label: 'Inversión S/', key: 'costoReposicion' }
        ];

        const dataPdf = datosProcesados.map(d => ({
            ...d,
            costoReposicion: (Number(d.costoReposicion) || 0).toFixed(2),
            cantidadVendidaPeriodo: Number(d.cantidadVendidaPeriodo) || 0,
            deficit: Number(d.deficit) || 0
        }));

        exportToPDF(`Control de Stock Bajo y Rotación (${diasAnalisis} días)`, columns, dataPdf, `stock_bajo_rotacion_${diasAnalisis}d.pdf`);
        toast.success('Reporte generado en PDF');
    };

    if (loading && datos.length === 0) {
        return (
            <div className="flex flex-col justify-center items-center py-40">
                <div className="w-12 h-12 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-slate-600 dark:text-slate-400 font-semibold text-sm">Analizando velocidad de ventas y stock crítico...</p>
            </div>
        );
    }

    return (
        <div className="p-6 md:p-8 min-h-screen bg-slate-50/70 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Header Principal */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
                        <span className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <AlertTriangle className="w-6 h-6" />
                        </span>
                        Control de Stock Crítico & Rotación
                    </h1>
                    <span className="bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 text-xs px-3 py-1 rounded-full font-bold shadow-sm">
                        {stats.total} productos en alerta
                    </span>
                </div>

                {/* Controles del encabezado: Período y Actualizar */}
                <div className="flex items-center gap-2.5">
                    {/* Selector de Período para calcular rotación */}
                    <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-sm">
                        <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 px-2.5 flex items-center gap-1.5 uppercase tracking-wider">
                            <Clock className="w-3.5 h-3.5" /> Analizar Ventas:
                        </span>
                        {[
                            { valor: 30, etiqueta: '30 días' },
                            { valor: 60, etiqueta: '60 días' },
                            { valor: 90, etiqueta: '90 días' },
                            { valor: 365, etiqueta: '1 año' }
                        ].map((p) => (
                            <button
                                key={p.valor}
                                onClick={() => setDiasAnalisis(p.valor)}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                                    diasAnalisis === p.valor
                                        ? 'bg-rose-600 text-white shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                {p.etiqueta}
                            </button>
                        ))}
                    </div>

                    <button 
                        onClick={() => cargarDatos(diasAnalisis)}
                        disabled={loading}
                        className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl shadow-sm transition-all"
                        title="Actualizar datos"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-rose-500' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Tarjetas KPI de Inteligencia de Inventario */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                {/* 1. Alta Rotación (Urgentes) */}
                <div 
                    onClick={() => setTabActivo('ALTA')}
                    className={`cursor-pointer rounded-2xl p-4 transition-all border shadow-sm relative overflow-hidden group ${
                        tabActivo === 'ALTA'
                            ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-900'
                    }`}
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                                <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500 animate-pulse" />
                                Top Salida (Urgente)
                            </p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                {stats.altaRotacion}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                Se agotan rápido. ¡Prioridad de compra!
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-rose-100 dark:border-rose-900/40 flex justify-between items-center text-[11px]">
                        <span className="text-slate-400">Inversión sugerida:</span>
                        <span className="font-extrabold text-rose-600 dark:text-rose-400">{formatMoneda(stats.inversionAltaRotacion)}</span>
                    </div>
                </div>

                {/* 2. Media Rotación */}
                <div 
                    onClick={() => setTabActivo('MEDIA')}
                    className={`cursor-pointer rounded-2xl p-4 transition-all border shadow-sm relative overflow-hidden group ${
                        tabActivo === 'MEDIA'
                            ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-900'
                    }`}
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5" />
                                Salida Regular
                            </p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                {stats.mediaRotacion}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                Movimiento constante en tienda
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400">
                            <Boxes className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-blue-100 dark:border-blue-900/40 flex justify-between items-center text-[11px]">
                        <span className="text-slate-400">Tipo de compra:</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">Pedidos periódicos</span>
                    </div>
                </div>

                {/* 3. Baja Rotación (Los que menos salen) */}
                <div 
                    onClick={() => setTabActivo('BAJA')}
                    className={`cursor-pointer rounded-2xl p-4 transition-all border shadow-sm relative overflow-hidden group ${
                        tabActivo === 'BAJA'
                            ? 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-500 ring-2 ring-slate-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                                <TrendingDown className="w-3.5 h-3.5" />
                                Lenta Salida ("Hueso")
                            </p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                {stats.bajaRotacion}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                Poco movimiento. No sobre-comprar
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            <Clock className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-[11px]">
                        <span className="text-slate-400">Recomendación:</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">Bajo pedido</span>
                    </div>
                </div>

                {/* 4. Totalmente Agotados */}
                <div 
                    onClick={() => setTabActivo('AGOTADOS')}
                    className={`cursor-pointer rounded-2xl p-4 transition-all border shadow-sm relative overflow-hidden group ${
                        tabActivo === 'AGOTADOS'
                            ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-900'
                    }`}
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                                <PackageX className="w-3.5 h-3.5" />
                                Agotados (Stock 0)
                            </p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                {stats.agotados}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                Quiebre total de inventario
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-amber-100 dark:border-amber-900/40 flex justify-between items-center text-[11px]">
                        <span className="text-slate-400">Existencias:</span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">Cero unidades</span>
                    </div>
                </div>

                {/* 5. Inversión Total para Reposición */}
                <div className="rounded-2xl p-4 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/30 dark:border-emerald-500/20 shadow-sm relative overflow-hidden">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                                <DollarSign className="w-3.5 h-3.5" />
                                Inversión Mínima Sugerida
                            </p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                {formatMoneda(stats.inversionTotal)}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                Para cubrir {stats.totalDeficit.toLocaleString()} unidades faltantes
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400">
                            <ShoppingBag className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-emerald-200 dark:border-emerald-900/40 flex justify-between items-center text-[11px]">
                        <span className="text-slate-400">Alcanza nivel:</span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400">Stock Mínimo Seguro</span>
                    </div>
                </div>
            </div>

            {/* Sección Gráfica Interactiva */}
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800/80 p-5 mb-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-rose-500" />
                            {graficoModo === 'ALTA_ROTACION' 
                                ? `Top 10 Productos con Mayor Salida y Stock Bajo (${diasAnalisis} días)`
                                : `Productos con Bajo Stock y Menor Movimiento (${diasAnalisis} días)`}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {graficoModo === 'ALTA_ROTACION'
                                ? 'Estos productos registran alta demanda. La barra verde muestra las unidades vendidas frente al escaso stock disponible.'
                                : 'Productos que casi no se venden a pesar de estar bajo stock. Evalúa si conviene reponerlos o esperar pedidos.'}
                        </p>
                    </div>

                    {/* Switcher de Gráficos */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                        <button
                            onClick={() => setGraficoModo('ALTA_ROTACION')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                graficoModo === 'ALTA_ROTACION'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Flame className="w-3.5 h-3.5" /> Los que Más Salen
                        </button>
                        <button
                            onClick={() => setGraficoModo('BAJA_ROTACION')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                graficoModo === 'BAJA_ROTACION'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <TrendingDown className="w-3.5 h-3.5" /> Los que Menos Salen
                        </button>
                    </div>
                </div>

                {datosGrafico.length > 0 ? (
                    <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={datosGrafico} margin={{ top: 15, right: 25, left: 0, bottom: 45 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} />
                                <XAxis 
                                    dataKey="nombre" 
                                    angle={-25} 
                                    textAnchor="end" 
                                    height={55} 
                                    interval={0} 
                                    fontSize={11} 
                                    tick={{ fill: '#94a3b8' }} 
                                />
                                <YAxis tick={{ fill: '#94a3b8' }} fontSize={11} />
                                <Tooltip 
                                    cursor={{ fill: 'rgba(244, 63, 94, 0.05)' }} 
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            const data = payload[0].payload;
                                            return (
                                                <div className="bg-slate-900 border border-slate-800 text-white p-3 rounded-xl shadow-xl text-xs space-y-1.5 max-w-xs">
                                                    <p className="font-bold text-slate-100 text-sm">{data.nombreCompleto}</p>
                                                    <p className="text-slate-400 font-mono text-[11px]">Código: {data.codigo}</p>
                                                    <div className="pt-2 border-t border-slate-800 space-y-1">
                                                        <div className="flex justify-between text-emerald-400 font-semibold">
                                                            <span>Vendido ({diasAnalisis}d):</span>
                                                            <span>{data.ventas} und</span>
                                                        </div>
                                                        <div className="flex justify-between text-rose-400 font-semibold">
                                                            <span>Stock Actual:</span>
                                                            <span>{data.stockActual} und</span>
                                                        </div>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>Stock Mínimo:</span>
                                                            <span>{data.stockMinimo} und</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        return null;
                                    }}
                                />
                                <Legend 
                                    verticalAlign="top" 
                                    height={36} 
                                    formatter={(value) => <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-4">{value}</span>} 
                                />
                                <Bar 
                                    dataKey="ventas" 
                                    name={`Unidades Vendidas (${diasAnalisis}d)`} 
                                    fill={graficoModo === 'ALTA_ROTACION' ? '#10b981' : '#9AE600'} 
                                    radius={[6, 6, 0, 0]} 
                                />
                                <Bar 
                                    dataKey="stockActual" 
                                    name="Stock Actual" 
                                    fill="#f43f5e" 
                                    radius={[6, 6, 0, 0]} 
                                />
                                <Bar 
                                    dataKey="stockMinimo" 
                                    name="Stock Mínimo Requerido" 
                                    fill="#94a3b8" 
                                    radius={[6, 6, 0, 0]} 
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="py-16 text-center text-slate-400">
                        <PackageX className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm font-semibold">No hay suficientes datos de rotación para este criterio</p>
                    </div>
                )}
            </div>

            {/* Barra de Filtros, Búsqueda y Pestañas */}
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800/80 p-4 mb-4">
                <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
                    {/* Tabs / Pestañas de Vista Rápida */}
                    <div className="flex flex-wrap items-center gap-1.5 border-b lg:border-b-0 pb-3 lg:pb-0 border-slate-100 dark:border-slate-800">
                        {[
                            { id: 'TODOS', label: 'Todos', count: stats.total, icon: Boxes },
                            { id: 'ALTA', label: 'Más Salen (Urgentes)', count: stats.altaRotacion, icon: Flame, color: 'text-rose-500' },
                            { id: 'MEDIA', label: 'Salida Media', count: stats.mediaRotacion, icon: Activity, color: 'text-blue-500' },
                            { id: 'BAJA', label: 'Menos Salen (Poco Movimiento)', count: stats.bajaRotacion, icon: TrendingDown, color: 'text-slate-500' },
                            { id: 'AGOTADOS', label: 'Agotados (0)', count: stats.agotados, icon: PackageX, color: 'text-amber-500' },
                        ].map(tab => {
                            const Icon = tab.icon;
                            const isActive = tabActivo === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setTabActivo(tab.id)}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                        isActive
                                            ? 'bg-slate-900 text-white dark:bg-rose-600 dark:text-white shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : tab.color || ''}`} />
                                    <span>{tab.label}</span>
                                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                        isActive 
                                            ? 'bg-white/20 text-white' 
                                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                    }`}>
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Controles de Búsqueda y Ordenamiento */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Buscador */}
                        <div className="relative flex-1 sm:w-64">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Buscar por nombre, código o ubicación..."
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                            {busqueda && (
                                <button 
                                    onClick={() => setBusqueda('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Filtro por Categoría */}
                        {categoriasDisponibles.length > 0 && (
                            <select
                                value={categoriaFiltro}
                                onChange={(e) => setCategoriaFiltro(e.target.value)}
                                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                            >
                                <option value="TODAS">Todas las categorías</option>
                                {categoriasDisponibles.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        )}

                        {/* Filtro por Marca */}
                        {marcasDisponibles.length > 0 && (
                            <select
                                value={marcaFiltro}
                                onChange={(e) => setMarcaFiltro(e.target.value)}
                                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                            >
                                <option value="TODAS">Todas las marcas</option>
                                {marcasDisponibles.map(marca => (
                                    <option key={marca} value={marca}>{marca}</option>
                                ))}
                            </select>
                        )}

                        {/* Ordenar por */}
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5">
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                            <select
                                value={ordenarPor}
                                onChange={(e) => setOrdenarPor(e.target.value)}
                                className="bg-transparent text-xs text-slate-700 dark:text-slate-300 font-bold focus:outline-none"
                            >
                                <option value="ROTACION_DESC">Más vendidos primero (🔥 Mayor salida)</option>
                                <option value="ROTACION_ASC">Menos vendidos primero (💤 Menor salida)</option>
                                <option value="DEFICIT_DESC">Mayor déficit de stock</option>
                                <option value="STOCK_ASC">Menor stock actual (0 primero)</option>
                                <option value="COSTO_DESC">Mayor inversión requerida (S/)</option>
                                <option value="NOMBRE_ASC">Nombre A-Z</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabla Detallada de Productos Críticos */}
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800/80 overflow-hidden flex flex-col flex-1">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3 bg-slate-50/50 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                            Lista Detallada de Artículos Críticos
                        </h3>
                        <span className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-extrabold px-2 py-0.5 rounded-full">
                            {datosProcesados.length} mostrados
                        </span>
                    </div>

                    {/* Acciones de Selección y Reposición */}
                    <div className="flex items-center gap-2">
                        {selectedIds.size > 0 ? (
                            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/80 px-3 py-1.5 rounded-xl animate-in fade-in duration-150">
                                <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                                    {selectedIds.size} seleccionados
                                </span>
                                <button
                                    onClick={handleAgregarSeleccionadosABolsa}
                                    className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                                >
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    Añadir a Bolsa
                                </button>
                                <button
                                    onClick={() => setSelectedIds(new Set())}
                                    className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-1"
                                >
                                    Desmarcar
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={seleccionarAltaRotacion}
                                    className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 transition-colors flex items-center gap-1"
                                    title="Selecciona todos los productos de alta rotación para agregarlos juntos a la bolsa"
                                >
                                    <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                                    <span>Marcar Alta Salida ({stats.altaRotacion})</span>
                                </button>
                                {onIrAOrdenCompra && reposicion.totalProductos > 0 && (
                                    <button
                                        onClick={onIrAOrdenCompra}
                                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 transition-colors flex items-center gap-1 shadow-sm"
                                    >
                                        <ShoppingBag className="w-3.5 h-3.5" />
                                        <span>Ir a Orden ({reposicion.totalProductos})</span>
                                        <ArrowRight className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="hidden lg:flex items-center gap-3 pl-2 border-l border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span> Alta Salida
                            </span>
                            <span className="flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block"></span> Regular
                            </span>
                            <span className="flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block"></span> Lenta Salida
                            </span>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto flex-1 custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-slate-100/90 dark:bg-slate-800/95 backdrop-blur-sm z-10 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-bold">
                            <tr>
                                <th className="p-3.5 w-10 text-center">
                                    <input 
                                        type="checkbox"
                                        checked={datosProcesados.length > 0 && datosProcesados.every(d => selectedIds.has(d.productoId || d.codigo))}
                                        onChange={toggleTodosVisibles}
                                        className="rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                        title="Seleccionar / deseleccionar todos los visibles"
                                    />
                                </th>
                                <th className="p-3.5">Producto / Código</th>
                                <th className="p-3.5">Categoría / Ubic.</th>
                                <th className="p-3.5 text-center">Rotación de Salida</th>
                                <th className="p-3.5 text-center">Ventas ({diasAnalisis}d)</th>
                                <th className="p-3.5 text-center">Última Venta</th>
                                <th className="p-3.5 text-right">Stock Actual</th>
                                <th className="p-3.5 text-right">Mínimo</th>
                                <th className="p-3.5 text-right">Déficit</th>
                                <th className="p-3.5 text-center">Prioridad</th>
                                <th className="p-3.5 text-center">Bolsa / Reponer</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                            {datosProcesados.map((item) => {
                                const stockActual = Number(item.stockActual) || 0;
                                const stockMinimo = Number(item.stockMinimo) || 1;
                                const deficit = Number(item.deficit) || 0;
                                const ventasPeriodo = Number(item.cantidadVendidaPeriodo) || 0;
                                const vecesVendido = Number(item.vecesVendido) || 0;
                                const costoReposicion = Number(item.costoReposicion) || 0;
                                const pctStock = Math.min(100, Math.max(0, (stockActual / stockMinimo) * 100));
                                const esAgotado = stockActual <= 0;
                                const esAlta = item.nivelRotacion === 'ALTA';
                                const esMedia = item.nivelRotacion === 'MEDIA';
                                const ultVenta = formatFechaUltimaVenta(item.ultimaVenta);

                                return (
                                    <tr 
                                        key={item.productoId || item.codigo} 
                                        onClick={() => setProductoSeleccionado(item)}
                                        className="bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                                    >
                                        {/* Casilla de selección individual */}
                                        <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                                            <input 
                                                type="checkbox"
                                                checked={selectedIds.has(item.productoId || item.codigo)}
                                                onChange={(e) => toggleSeleccion(item.productoId || item.codigo, e)}
                                                className="rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                            />
                                        </td>

                                        {/* Producto y Código */}
                                        <td className="p-3.5 max-w-xs">
                                            <div className="flex items-start gap-2">
                                                <div>
                                                    <p className="font-bold text-slate-800 dark:text-slate-100 hover:text-rose-600 transition-colors line-clamp-1">
                                                        {item.nombre}
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <span 
                                                            onClick={(e) => handleCopiarCodigo(item.codigo, e)}
                                                            className="text-[10px] text-slate-400 font-mono hover:text-rose-500 flex items-center gap-1 group/code"
                                                            title="Clic para copiar código"
                                                        >
                                                            {item.codigo}
                                                            {copiadoId === item.codigo ? (
                                                                <Check className="w-3 h-3 text-emerald-500" />
                                                            ) : (
                                                                <Copy className="w-3 h-3 opacity-0 group-hover/code:opacity-100" />
                                                            )}
                                                        </span>
                                                        {item.unidad && (
                                                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded text-slate-500 font-semibold">
                                                                {item.unidad}
                                                            </span>
                                                        )}
                                                        {item.marca && (
                                                            <span className="text-[10px] bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 px-1.5 py-0.2 rounded font-semibold">
                                                                {item.marca}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        {/* Categoría y Ubicación */}
                                        <td className="p-3.5">
                                            <p className="text-slate-700 dark:text-slate-300 font-medium">
                                                {item.categoria || '-'}
                                            </p>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                📍 {item.ubicacion || 'Sin estante'}
                                            </p>
                                        </td>

                                        {/* Nivel de Rotación / Salida */}
                                        <td className="p-3.5 text-center">
                                            {esAlta ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shadow-sm">
                                                    <Flame className="w-3 h-3 fill-rose-500 text-rose-500 animate-pulse" />
                                                    Alta Salida
                                                </span>
                                            ) : esMedia ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                    <Activity className="w-3 h-3 text-blue-500" />
                                                    Media Salida
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                                    <TrendingDown className="w-3 h-3 text-slate-400" />
                                                    Poco Movimiento
                                                </span>
                                            )}
                                        </td>

                                        {/* Ventas en el período */}
                                        <td className="p-3.5 text-center">
                                            <span className={`font-mono font-extrabold text-sm ${
                                                ventasPeriodo > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                                            }`}>
                                                {ventasPeriodo} {item.unidad || 'und'}
                                            </span>
                                            <p className="text-[10px] text-slate-400">
                                                {vecesVendido} {vecesVendido === 1 ? 'venta' : 'ventas'}
                                            </p>
                                        </td>

                                        {/* Última Venta */}
                                        <td className="p-3.5 text-center">
                                            <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                                                {ultVenta.texto}
                                            </span>
                                            {ultVenta.detalle && (
                                                <span className="text-[10px] text-slate-400 font-mono">
                                                    {ultVenta.detalle}
                                                </span>
                                            )}
                                        </td>

                                        {/* Stock Actual con barra visual */}
                                        <td className="p-3.5 text-right">
                                            <span className={`font-mono font-black text-sm ${
                                                esAgotado ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                                            }`}>
                                                {stockActual}
                                            </span>
                                            <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-1.5 ml-auto overflow-hidden">
                                                <div 
                                                    className={`h-full rounded-full ${
                                                        esAgotado ? 'bg-rose-600' : pctStock < 30 ? 'bg-rose-500' : 'bg-amber-500'
                                                    }`} 
                                                    style={{ width: `${pctStock}%` }}
                                                />
                                            </div>
                                        </td>

                                        {/* Stock Mínimo */}
                                        <td className="p-3.5 text-right font-mono font-semibold text-slate-500 dark:text-slate-400">
                                            {stockMinimo}
                                        </td>

                                        {/* Déficit (Faltante) */}
                                        <td className="p-3.5 text-right">
                                            <span className="font-mono font-extrabold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-lg border border-rose-200 dark:border-rose-900">
                                                +{deficit}
                                            </span>
                                        </td>

                                        {/* Prioridad de compra sugerida */}
                                        <td className="p-3.5 text-center">
                                            {esAlta ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white shadow-sm">
                                                    ¡Reponer Ya!
                                                </span>
                                            ) : esAgotado ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-white">
                                                    Agotado
                                                </span>
                                            ) : esMedia ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                                                    Normal
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800">
                                                    Bajo Pedido
                                                </span>
                                            )}
                                        </td>

                                        {/* Acción rápida de reposición */}
                                        <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                                            {reposicion.isEnReposicion(item.productoId || item.codigo) ? (
                                                <button
                                                    onClick={(e) => handleToggleBolsaItem(item, e)}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-rose-100 hover:text-rose-700 hover:border-rose-300 transition-all group"
                                                    title="En bolsa. Clic para quitar"
                                                >
                                                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:hidden" />
                                                    <Trash2 className="w-3.5 h-3.5 text-rose-500 hidden group-hover:inline" />
                                                    <span className="group-hover:hidden">En Bolsa</span>
                                                    <span className="hidden group-hover:inline">Quitar</span>
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={(e) => handleToggleBolsaItem(item, e)}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-900 hover:bg-blue-600 text-white dark:bg-slate-800 dark:hover:bg-blue-600 transition-all shadow-sm active:scale-95"
                                                    title={`Añadir ${deficit > 0 ? deficit : 1} und a la bolsa de reposición`}
                                                >
                                                    <ShoppingBag className="w-3.5 h-3.5 text-blue-400" />
                                                    <span>+ Pedir ({deficit > 0 ? deficit : 1})</span>
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}

                            {datosProcesados.length === 0 && (
                                <tr>
                                    <td colSpan="11" className="p-16 text-center text-slate-400">
                                        <PackageX className="w-10 h-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                                        <p className="font-bold text-slate-700 dark:text-slate-200 text-base">
                                            {busqueda || tabActivo !== 'TODOS' || categoriaFiltro !== 'TODAS'
                                                ? 'No se encontraron productos con los filtros seleccionados'
                                                : '¡Excelente! Todo el inventario se encuentra en niveles óptimos'}
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                                            {busqueda || tabActivo !== 'TODOS' || categoriaFiltro !== 'TODAS'
                                                ? 'Prueba modificando la búsqueda o seleccionando otra pestaña de rotación.'
                                                : 'No hay productos que hayan perforado su nivel de stock de seguridad.'}
                                        </p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal de Detalle de Producto / Sugerencia de Reposición */}
            {productoSeleccionado && (
                <div 
                    className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setProductoSeleccionado(null)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Cabecera del Modal */}
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider mb-2 ${
                                    productoSeleccionado.nivelRotacion === 'ALTA'
                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                        : productoSeleccionado.nivelRotacion === 'MEDIA'
                                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}>
                                    {productoSeleccionado.nivelRotacion === 'ALTA' ? '🔥 Alta Rotación - Urgente' : productoSeleccionado.nivelRotacion === 'MEDIA' ? '⚡ Salida Regular' : '💤 Baja Rotación - Lenta Salida'}
                                </span>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                                    {productoSeleccionado.nombre}
                                </h3>
                                <p className="text-xs text-slate-400 font-mono mt-0.5">
                                    Código: {productoSeleccionado.codigo} | Categoría: {productoSeleccionado.categoria || 'Sin categoría'} | Marca: {productoSeleccionado.marca || 'Sin marca'}
                                </p>
                            </div>
                            <button 
                                onClick={() => setProductoSeleccionado(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Métricas de Diagnóstico */}
                        <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-400 block text-[11px]">Stock Actual</span>
                                <span className={`text-lg font-black font-mono ${
                                    Number(productoSeleccionado.stockActual) <= 0 ? 'text-rose-600' : 'text-amber-600'
                                }`}>
                                    {productoSeleccionado.stockActual} {productoSeleccionado.unidad || 'UND'}
                                </span>
                                <span className="text-[10px] text-slate-400 block mt-0.5">
                                    Mínimo seguro: {productoSeleccionado.stockMinimo} {productoSeleccionado.unidad || 'UND'}
                                </span>
                            </div>

                            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-400 block text-[11px]">Ventas ({diasAnalisis} días)</span>
                                <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                                    {productoSeleccionado.cantidadVendidaPeriodo || 0} {productoSeleccionado.unidad || 'UND'}
                                </span>
                                <span className="text-[10px] text-slate-400 block mt-0.5">
                                    En {productoSeleccionado.vecesVendido || 0} compras de clientes
                                </span>
                            </div>

                            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-400 block text-[11px]">Déficit para Stock Mínimo</span>
                                <span className="text-lg font-black font-mono text-rose-600 dark:text-rose-400">
                                    +{productoSeleccionado.deficit || 0} {productoSeleccionado.unidad || 'UND'}
                                </span>
                                <span className="text-[10px] text-slate-400 block mt-0.5">
                                    Unidades a pedir al proveedor
                                </span>
                            </div>

                            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-slate-400 block text-[11px]">Costo de Reposición</span>
                                <span className="text-lg font-black font-mono text-slate-900 dark:text-white">
                                    {formatMoneda(productoSeleccionado.costoReposicion)}
                                </span>
                                <span className="text-[10px] text-slate-400 block mt-0.5">
                                    Costo unitario: {formatMoneda(productoSeleccionado.costoActual)}
                                </span>
                            </div>
                        </div>

                        {/* Consejo de Reposición Inteligente */}
                        <div className={`p-4 rounded-2xl mb-4 border text-xs leading-relaxed ${
                            productoSeleccionado.nivelRotacion === 'ALTA'
                                ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200'
                                : productoSeleccionado.nivelRotacion === 'MEDIA'
                                ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200'
                                : 'bg-slate-100/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}>
                            <p className="font-bold mb-1 flex items-center gap-1.5">
                                <Info className="w-4 h-4" /> 
                                Diagnóstico Estratégico para Compras:
                            </p>
                            {productoSeleccionado.nivelRotacion === 'ALTA' ? (
                                <p>
                                    Este producto tiene <strong>alta rotación</strong> en tu ferretería (se han vendido {productoSeleccionado.cantidadVendidaPeriodo} {productoSeleccionado.unidad || 'unidades'} en {diasAnalisis} días). 
                                    Se recomienda <strong>emitir orden de compra inmediata</strong> de al menos <strong>{productoSeleccionado.deficit} unidades</strong> para evitar rotura de stock y no perder ventas.
                                </p>
                            ) : productoSeleccionado.nivelRotacion === 'MEDIA' ? (
                                <p>
                                    Este producto mantiene una <strong>demanda estable</strong>. Se sugiere incluirlo en el próximo pedido regular al proveedor para reponer las {productoSeleccionado.deficit} unidades faltantes.
                                </p>
                            ) : (
                                <p>
                                    Este producto registra <strong>muy baja o nula salida</strong> en los últimos {diasAnalisis} días. <strong>Precaución:</strong> No compres en exceso para no inmovilizar capital. Se sugiere pedir solo por encargo de cliente o mantener una cantidad mínima en exhibición.
                                </p>
                            )}
                        </div>

                        {/* Botones de acción del Modal */}
                        <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div>
                                {reposicion.isEnReposicion(productoSeleccionado.productoId || productoSeleccionado.codigo) ? (
                                    <button
                                        onClick={() => {
                                            reposicion.removerItem(productoSeleccionado.productoId || productoSeleccionado.codigo);
                                            toast.success(`"${productoSeleccionado.nombre}" quitado de la bolsa`);
                                        }}
                                        className="px-3.5 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors border border-rose-200 dark:border-rose-900/50"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        Quitar de la bolsa
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => {
                                            const def = Number(productoSeleccionado.deficit) || 0;
                                            const cant = def > 0 ? def : 1;
                                            reposicion.agregarItem(productoSeleccionado, cant);
                                            toast.success(`"${productoSeleccionado.nombre}" añadido a la bolsa (+${cant} und)`);
                                        }}
                                        className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all active:scale-95"
                                    >
                                        <ShoppingBag className="w-3.5 h-3.5" />
                                        Añadir a Bolsa de Reposición (+{productoSeleccionado.deficit || 1} und)
                                    </button>
                                )}
                            </div>
                            <button
                                onClick={() => setProductoSeleccionado(null)}
                                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition-colors"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReporteStockBajo;
