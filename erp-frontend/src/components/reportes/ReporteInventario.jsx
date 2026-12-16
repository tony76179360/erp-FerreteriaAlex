import React, { useState, useEffect, useMemo } from 'react';
import { 
    Package, Layers, AlertTriangle, ArrowDownToLine, Loader2, 
    Search, CheckCircle2, XCircle, Boxes, Warehouse, 
    ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
    Filter, RefreshCw, X, ShieldAlert, BarChart3, PieChart as PieChartIcon
} from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { getProductos } from '../../services/ProductoService';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

const ReporteInventario = () => {
    const [resumen, setResumen] = useState(null);
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filtros y paginación
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategoria, setSelectedCategoria] = useState('todas');
    const [selectedMarca, setSelectedMarca] = useState('todas');
    const [selectedEstado, setSelectedEstado] = useState('todos'); // 'todos' | 'normal' | 'bajo' | 'agotado'
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(15);

    useEffect(() => {
        cargarDatos();
    }, []);

    const cargarDatos = async () => {
        try {
            setLoading(true);
            const [res, prods] = await Promise.all([
                ReporteService.getResumenInventario().catch(() => null),
                getProductos().catch(() => [])
            ]);
            setResumen(res);
            setProductos(prods || []);
        } catch (error) {
            console.error('Error cargando datos del inventario:', error);
        } finally {
            setLoading(false);
        }
    };

    // Estadísticas operativas y físicas del inventario (sin valorizaciones monetarias)
    const stats = useMemo(() => {
        if (!productos || productos.length === 0) {
            return {
                totalProductos: 0,
                totalUnidades: 0,
                stockNormal: 0,
                stockBajo: 0,
                stockAgotado: 0,
                totalCategorias: 0,
                totalMarcas: 0
            };
        }

        let totalUnidades = 0;
        let stockNormal = 0;
        let stockBajo = 0;
        let stockAgotado = 0;
        const categoriasSet = new Set();
        const marcasSet = new Set();

        productos.forEach(p => {
            const stock = Number(p.stockActual) || 0;
            const min = Number(p.stockMinimo) || 0;
            totalUnidades += stock;

            if (stock <= 0) {
                stockAgotado++;
            } else if (stock <= min) {
                stockBajo++;
            } else {
                stockNormal++;
            }

            if (p.categoriaNombre) categoriasSet.add(p.categoriaNombre.trim());
            if (p.marcaNombre) marcasSet.add(p.marcaNombre.trim());
        });

        return {
            totalProductos: productos.length,
            totalUnidades,
            stockNormal,
            stockBajo,
            stockAgotado,
            totalCategorias: categoriasSet.size,
            totalMarcas: marcasSet.size
        };
    }, [productos]);

    // Lista de categorías únicas para el dropdown de filtro
    const listaCategorias = useMemo(() => {
        const catMap = {};
        productos.forEach(p => {
            const cat = p.categoriaNombre ? p.categoriaNombre.trim() : 'Sin categoría';
            catMap[cat] = (catMap[cat] || 0) + 1;
        });
        return Object.entries(catMap)
            .map(([nombre, count]) => ({ nombre, count }))
            .sort((a, b) => b.count - a.count);
    }, [productos]);

    // Lista de marcas únicas para el dropdown de filtro (adaptada a la categoría si está seleccionada)
    const { listaMarcas, totalProductosEnCategoria } = useMemo(() => {
        const prods = selectedCategoria !== 'todas'
            ? productos.filter(p => (p.categoriaNombre ? p.categoriaNombre.trim() : 'Sin categoría') === selectedCategoria)
            : productos;

        const marcaMap = {};
        prods.forEach(p => {
            const marca = p.marcaNombre && p.marcaNombre.trim() ? p.marcaNombre.trim() : 'Sin marca';
            marcaMap[marca] = (marcaMap[marca] || 0) + 1;
        });

        const marcas = Object.entries(marcaMap)
            .map(([nombre, count]) => ({ nombre, count }))
            .sort((a, b) => {
                if (a.nombre === 'Sin marca') return 1;
                if (b.nombre === 'Sin marca') return -1;
                return a.nombre.localeCompare(b.nombre, undefined, { sensitivity: 'base' });
            });

        return {
            listaMarcas: marcas,
            totalProductosEnCategoria: prods.length
        };
    }, [productos, selectedCategoria]);

    // Si cambia de categoría y la marca seleccionada ya no existe en esa categoría, resetear marca a 'todas'
    useEffect(() => {
        if (selectedMarca !== 'todas') {
            const existe = listaMarcas.some(m => m.nombre === selectedMarca);
            if (!existe) {
                setSelectedMarca('todas');
            }
        }
    }, [listaMarcas, selectedMarca]);

    // Preparar datos ordenados y agrupados para el gráfico de Donut (Top 5 + Otras)
    // Esto resuelve el problema de tener 71 micro-porciones ilegibles en el círculo
    const { pieData, topCategoriasDetalle } = useMemo(() => {
        if (!productos || productos.length === 0) return { pieData: [], topCategoriasDetalle: [] };

        const catMap = {};
        productos.forEach(p => {
            const cat = p.categoriaNombre ? p.categoriaNombre.trim() : 'Sin categoría';
            catMap[cat] = (catMap[cat] || 0) + 1;
        });

        const sorted = Object.entries(catMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        const TOP_LIMIT = 5;
        if (sorted.length <= TOP_LIMIT) {
            return { pieData: sorted, topCategoriasDetalle: sorted };
        }

        const top = sorted.slice(0, TOP_LIMIT);
        const otrosTotal = sorted.slice(TOP_LIMIT).reduce((acc, curr) => acc + curr.value, 0);
        const otrosCount = sorted.length - TOP_LIMIT;

        const resultado = [
            ...top,
            { name: `Otras (${otrosCount} cat.)`, value: otrosTotal, isOther: true }
        ];

        return { pieData: resultado, topCategoriasDetalle: resultado };
    }, [productos]);

    // Paleta de colores armoniosa y moderna
    const COLORS = ['#9AE600', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#c2ff4a'];

    // Tooltip personalizado para el Donut chart
    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const item = payload[0];
            const pct = stats.totalProductos > 0 
                ? ((item.value / stats.totalProductos) * 100).toFixed(1) 
                : 0;
            return (
                <div className="bg-slate-900/95 text-white text-xs rounded-xl py-2 px-3 shadow-xl border border-slate-700 pointer-events-none z-50">
                    <p className="font-semibold text-slate-100">{item.name}</p>
                    <p className="text-indigo-300 font-medium mt-0.5">
                        {item.value.toLocaleString()} productos ({pct}%)
                    </p>
                </div>
            );
        }
        return null;
    };

    // Filtrado de productos en tiempo real
    const productosFiltrados = useMemo(() => {
        return productos.filter(p => {
            // Filtro por texto
            const term = searchTerm.toLowerCase().trim();
            if (term) {
                const matchCodigo = p.codigo && p.codigo.toLowerCase().includes(term);
                const matchNombre = p.nombreCorto && p.nombreCorto.toLowerCase().includes(term);
                const matchMarca = p.marcaNombre && p.marcaNombre.toLowerCase().includes(term);
                const matchUbicacion = p.ubicacion && p.ubicacion.toLowerCase().includes(term);
                if (!matchCodigo && !matchNombre && !matchMarca && !matchUbicacion) {
                    return false;
                }
            }

            // Filtro por categoría
            if (selectedCategoria !== 'todas') {
                const cat = p.categoriaNombre ? p.categoriaNombre.trim() : 'Sin categoría';
                if (cat !== selectedCategoria) return false;
            }

            // Filtro por marca
            if (selectedMarca !== 'todas') {
                const marca = p.marcaNombre && p.marcaNombre.trim() ? p.marcaNombre.trim() : 'Sin marca';
                if (marca !== selectedMarca) return false;
            }

            // Filtro por estado de stock
            const stock = Number(p.stockActual) || 0;
            const min = Number(p.stockMinimo) || 0;
            if (selectedEstado === 'normal' && (stock <= min || stock <= 0)) return false;
            if (selectedEstado === 'bajo' && (stock <= 0 || stock > min)) return false;
            if (selectedEstado === 'agotado' && stock > 0) return false;

            return true;
        });
    }, [productos, searchTerm, selectedCategoria, selectedMarca, selectedEstado]);

    // Paginación
    const totalPages = Math.max(1, Math.ceil(productosFiltrados.length / itemsPerPage));
    const paginatedProductos = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return productosFiltrados.slice(start, start + itemsPerPage);
    }, [productosFiltrados, currentPage, itemsPerPage]);

    // Reiniciar a la primera página si cambian los filtros
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedCategoria, selectedMarca, selectedEstado, itemsPerPage]);

    // Exportar a PDF (foco en contenido físico y stock, sin costos)
    const handleExportPDF = () => {
        const columns = [
            { label: 'Código', key: 'codigo' },
            { label: 'Producto', key: 'nombreCorto' },
            { label: 'Categoría', key: 'categoriaNombre' },
            { label: 'Marca', key: 'marcaNombre' },
            { label: 'Stock Actual', key: 'stockActual' },
            { label: 'Stock Mín.', key: 'stockMinimo' },
            { label: 'Estado', key: 'estadoTexto' },
        ];
        const data = productosFiltrados.map(p => {
            const stock = Number(p.stockActual) || 0;
            const min = Number(p.stockMinimo) || 0;
            let estadoTexto = 'Disponible';
            if (stock <= 0) estadoTexto = 'Agotado';
            else if (stock <= min) estadoTexto = 'Stock Bajo';
            return {
                ...p,
                categoriaNombre: p.categoriaNombre || 'Sin categoría',
                marcaNombre: p.marcaNombre || '-',
                estadoTexto
            };
        });
        exportToPDF('Reporte Detallado de Inventario', columns, data, 'reporte_inventario.pdf');
    };

    // Exportar a Excel (foco en contenido físico y stock, sin costos)
    const handleExportExcel = () => {
        const data = productosFiltrados.map(p => {
            const stock = Number(p.stockActual) || 0;
            const min = Number(p.stockMinimo) || 0;
            let estadoTexto = 'Disponible';
            if (stock <= 0) estadoTexto = 'Agotado';
            else if (stock <= min) estadoTexto = 'Stock Bajo';
            return {
                'Código': p.codigo,
                'Producto': p.nombreCorto,
                'Categoría': p.categoriaNombre || 'Sin categoría',
                'Marca': p.marcaNombre || '-',
                'Stock Actual': stock,
                'Stock Mínimo': min,
                'Unidad': p.unidadNombre || 'UND',
                'Ubicación': p.ubicacion || '-',
                'Estado': estadoTexto
            };
        });
        exportToExcel(data, 'reporte_inventario.xlsx');
    };

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center h-full min-h-[500px]">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
                    <p className="text-slate-500 dark:text-slate-400 font-medium">Cargando reporte de inventario...</p>
                </div>
            </div>
        );
    }

    // Porcentajes para la barra de salud de stock
    const pctNormal = stats.totalProductos > 0 ? ((stats.stockNormal / stats.totalProductos) * 100).toFixed(1) : 0;
    const pctBajo = stats.totalProductos > 0 ? ((stats.stockBajo / stats.totalProductos) * 100).toFixed(1) : 0;
    const pctAgotado = stats.totalProductos > 0 ? ((stats.stockAgotado / stats.totalProductos) * 100).toFixed(1) : 0;

    return (
        <div className="p-4 md:p-8 lg:p-10 h-full overflow-y-auto max-w-7xl mx-auto custom-scrollbar">
            {/* Encabezado */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        <Warehouse className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                        Reporte de Inventario
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm md:text-base">
                        Control físico, composición por categorías y estado operativo del stock.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={cargarDatos}
                        title="Actualizar datos"
                        className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl shadow-sm transition-all"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                    <button 
                        onClick={handleExportExcel} 
                        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm shadow-emerald-600/20 transition-all active:scale-95 text-sm"
                    >
                        <ArrowDownToLine className="w-4 h-4" />
                        <span>Excel</span>
                    </button>
                    <button 
                        onClick={handleExportPDF} 
                        className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm shadow-rose-600/20 transition-all active:scale-95 text-sm"
                    >
                        <ArrowDownToLine className="w-4 h-4" />
                        <span>PDF</span>
                    </button>
                </div>
            </div>

            {/* Tarjetas de Métricas Físicas del Inventario (Sin valorización de costo) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 md:gap-5 mb-8">
                {/* 1. Total Catálogo */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catálogo Total</span>
                        <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                            <Boxes className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-slate-100">
                        {stats.totalProductos.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">{stats.totalCategorias}</span> categorías activas
                    </p>
                </div>

                {/* 2. Unidades Físicas Almacenadas */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Unidades en Stock</span>
                        <div className="p-2 bg-sky-50 dark:bg-sky-950/50 rounded-xl text-sky-600 dark:text-sky-400">
                            <Layers className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-slate-100">
                        {Math.round(stats.totalUnidades).toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Piezas físicas en almacén
                    </p>
                </div>

                {/* 3. Con Stock Óptimo */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Stock Normal</span>
                        <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {stats.stockNormal.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">{pctNormal}%</span> con stock adecuado
                    </p>
                </div>

                {/* 4. Stock Bajo */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Stock Bajo</span>
                        <div className="p-2 bg-amber-50 dark:bg-amber-950/50 rounded-xl text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                        {stats.stockBajo.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Por reponer (≤ stock mín.)
                    </p>
                </div>

                {/* 5. Agotados */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Agotados</span>
                        <div className="p-2 bg-rose-50 dark:bg-rose-950/50 rounded-xl text-rose-600 dark:text-rose-400">
                            <XCircle className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                        {stats.stockAgotado.toLocaleString()}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        0 unidades en almacén
                    </p>
                </div>
            </div>

            {/* Sección Visual: Gráficos y Salud de Stock */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
                {/* Donut Chart Rediseñado: Top Categorías */}
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                <PieChartIcon className="w-4 h-4 text-indigo-600" />
                                Distribución por Categorías Principales
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Agrupación de las {stats.totalCategorias} categorías del almacén
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center flex-1">
                        {/* Gráfico Donut con tamaño fijo y controlado */}
                        <div className="relative w-full h-[220px] flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie 
                                        data={pieData} 
                                        cx="50%" 
                                        cy="50%" 
                                        innerRadius={55}
                                        outerRadius={85} 
                                        paddingAngle={3}
                                        dataKey="value"
                                        stroke="none"
                                    >
                                        {pieData.map((entry, index) => (
                                            <Cell 
                                                key={`cell-${index}`} 
                                                fill={COLORS[index % COLORS.length]} 
                                                className="drop-shadow-sm hover:opacity-85 transition-opacity cursor-pointer outline-none" 
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                </PieChart>
                            </ResponsiveContainer>
                            {/* Texto central dentro del Donut */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-xl font-bold text-slate-800 dark:text-slate-100">
                                    {stats.totalCategorias}
                                </span>
                                <span className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                                    Categorías
                                </span>
                            </div>
                        </div>

                        {/* Leyenda limpia y legible sin desbordamientos */}
                        <div className="space-y-2 pr-2">
                            {topCategoriasDetalle.map((cat, idx) => {
                                const color = COLORS[idx % COLORS.length];
                                const pct = stats.totalProductos > 0 
                                    ? ((cat.value / stats.totalProductos) * 100).toFixed(1) 
                                    : 0;
                                return (
                                    <div 
                                        key={idx} 
                                        className="flex items-center justify-between p-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                            <span 
                                                className="w-3 h-3 rounded-full shrink-0 shadow-sm" 
                                                style={{ backgroundColor: color }} 
                                            />
                                            <span className="font-medium text-slate-700 dark:text-slate-200 truncate" title={cat.name}>
                                                {cat.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                                                {cat.value.toLocaleString()}
                                            </span>
                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium min-w-[38px] text-right">
                                                {pct}%
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Salud Operativa del Inventario */}
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                    <BarChart3 className="w-4 h-4 text-emerald-600" />
                                    Disponibilidad Operativa
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Estado físico del stock de los {stats.totalProductos} productos
                                </p>
                            </div>
                        </div>

                        {/* Barra compuesta visual */}
                        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex mb-6">
                            <div 
                                style={{ width: `${pctNormal}%` }} 
                                className="bg-emerald-500 h-full transition-all duration-500" 
                                title={`Stock Normal: ${pctNormal}%`}
                            />
                            <div 
                                style={{ width: `${pctBajo}%` }} 
                                className="bg-amber-500 h-full transition-all duration-500" 
                                title={`Stock Bajo: ${pctBajo}%`}
                            />
                            <div 
                                style={{ width: `${pctAgotado}%` }} 
                                className="bg-rose-500 h-full transition-all duration-500" 
                                title={`Agotados: ${pctAgotado}%`}
                            />
                        </div>

                        {/* Desglose con barras y métricas */}
                        <div className="space-y-3.5">
                            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
                                <div className="flex justify-between items-center text-xs mb-1">
                                    <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                        Stock Normal / Disponible
                                    </span>
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                        {stats.stockNormal.toLocaleString()} prods. ({pctNormal}%)
                                    </span>
                                </div>
                                <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400/80">
                                    Productos con nivel superior a la reserva de seguridad.
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30">
                                <div className="flex justify-between items-center text-xs mb-1">
                                    <span className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                                        Stock Bajo (Alerta de compra)
                                    </span>
                                    <span className="font-bold text-amber-700 dark:text-amber-400">
                                        {stats.stockBajo.toLocaleString()} prods. ({pctBajo}%)
                                    </span>
                                </div>
                                <p className="text-[11px] text-amber-600/90 dark:text-amber-400/80">
                                    Requieren reposición para evitar quiebre de inventario.
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30">
                                <div className="flex justify-between items-center text-xs mb-1">
                                    <span className="font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                                        Agotados (Stock Cero)
                                    </span>
                                    <span className="font-bold text-rose-700 dark:text-rose-400">
                                        {stats.stockAgotado.toLocaleString()} prods. ({pctAgotado}%)
                                    </span>
                                </div>
                                <p className="text-[11px] text-rose-600/90 dark:text-rose-400/80">
                                    Sin existencias disponibles en el almacén.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Líneas de producto registradas:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{stats.totalMarcas} marcas registradas</span>
                    </div>
                </div>
            </div>

            {/* Lista y Detalle de Inventario */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                {/* Barra de Búsqueda y Filtros */}
                <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                                Lista de Inventario
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Explorador interactivo con buscador y filtros por categoría, marca o estado
                            </p>
                        </div>

                        {/* Buscador, Filtro por Categoría y Filtro por Marca */}
                        <div className="flex flex-wrap items-center gap-3">
                            {/* Input de Búsqueda */}
                            <div className="relative min-w-[220px] sm:min-w-[260px]">
                                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Buscar por código, nombre o marca..."
                                    className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                                />
                                {searchTerm && (
                                    <button 
                                        onClick={() => setSearchTerm('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Selector de Categoría */}
                            <div className="relative">
                                <select
                                    value={selectedCategoria}
                                    onChange={(e) => setSelectedCategoria(e.target.value)}
                                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium max-w-[210px]"
                                    title="Filtrar por categoría"
                                >
                                    <option value="todas">Todas las categorías ({productos.length})</option>
                                    {listaCategorias.map(c => (
                                        <option key={c.nombre} value={c.nombre}>
                                            {c.nombre} ({c.count})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Selector de Marca */}
                            <div className="relative">
                                <select
                                    value={selectedMarca}
                                    onChange={(e) => setSelectedMarca(e.target.value)}
                                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium max-w-[210px]"
                                    title="Filtrar por marca"
                                >
                                    <option value="todas">Todas las marcas ({totalProductosEnCategoria})</option>
                                    {listaMarcas.map(m => (
                                        <option key={m.nombre} value={m.nombre}>
                                            {m.nombre} ({m.count})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Tabs / Chips de Filtro Rápido por Estado */}
                    <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800">
                        <button
                            onClick={() => setSelectedEstado('todos')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                selectedEstado === 'todos'
                                    ? 'bg-slate-800 text-white dark:bg-indigo-600 dark:text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Todos ({productos.length})
                        </button>
                        <button
                            onClick={() => setSelectedEstado('normal')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                selectedEstado === 'normal'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Stock Normal ({stats.stockNormal})
                        </button>
                        <button
                            onClick={() => setSelectedEstado('bajo')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                selectedEstado === 'bajo'
                                    ? 'bg-amber-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-400 border border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            Stock Bajo ({stats.stockBajo})
                        </button>
                        <button
                            onClick={() => setSelectedEstado('agotado')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                selectedEstado === 'agotado'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-400 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-rose-500" />
                            Agotados ({stats.stockAgotado})
                        </button>

                        {(searchTerm || selectedCategoria !== 'todas' || selectedMarca !== 'todas' || selectedEstado !== 'todos') && (
                            <button
                                onClick={() => {
                                    setSearchTerm('');
                                    setSelectedCategoria('todas');
                                    setSelectedMarca('todas');
                                    setSelectedEstado('todos');
                                }}
                                className="ml-auto text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                            >
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                </div>

                {/* Tabla de Productos */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider font-semibold">
                                <th className="p-3.5 lg:px-5">Código</th>
                                <th className="p-3.5 lg:px-5">Producto / Descripción</th>
                                <th className="p-3.5 lg:px-5">Categoría</th>
                                <th className="p-3.5 lg:px-5 text-right">Stock Actual</th>
                                <th className="p-3.5 lg:px-5 text-right">Stock Mín.</th>
                                <th className="p-3.5 lg:px-5 text-center">Estado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {paginatedProductos.map(p => {
                                const stock = Number(p.stockActual) || 0;
                                const min = Number(p.stockMinimo) || 0;
                                const isAgotado = stock <= 0;
                                const isBajo = stock > 0 && stock <= min;

                                return (
                                    <tr 
                                        key={p.id} 
                                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-sm transition-colors"
                                    >
                                        {/* Código */}
                                        <td className="p-3.5 lg:px-5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                                            {p.codigo}
                                        </td>

                                        {/* Nombre y detalles */}
                                        <td className="p-3.5 lg:px-5">
                                            <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">
                                                {p.nombreCorto}
                                            </div>
                                            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-2">
                                                {p.marcaNombre && (
                                                    <span>Marca: <strong className="text-slate-600 dark:text-slate-300">{p.marcaNombre}</strong></span>
                                                )}
                                                {p.unidadNombre && (
                                                    <span>• Und: {p.unidadNombre}</span>
                                                )}
                                                {p.ubicacion && (
                                                    <span>• Ubic: {p.ubicacion}</span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Categoría */}
                                        <td className="p-3.5 lg:px-5">
                                            <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-lg text-xs font-medium">
                                                {p.categoriaNombre || 'Sin categoría'}
                                            </span>
                                        </td>

                                        {/* Stock Actual */}
                                        <td className="p-3.5 lg:px-5 text-right">
                                            <span className={`text-base font-bold ${
                                                isAgotado 
                                                    ? 'text-rose-600 dark:text-rose-400' 
                                                    : isBajo 
                                                        ? 'text-amber-600 dark:text-amber-400' 
                                                        : 'text-slate-800 dark:text-slate-100'
                                            }`}>
                                                {stock}
                                            </span>
                                        </td>

                                        {/* Stock Mínimo */}
                                        <td className="p-3.5 lg:px-5 text-right text-xs text-slate-400 dark:text-slate-500 font-medium">
                                            {min}
                                        </td>

                                        {/* Badge de Estado */}
                                        <td className="p-3.5 lg:px-5 text-center">
                                            {isAgotado ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/50">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                                    Agotado
                                                </span>
                                            ) : isBajo ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/50">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                                    Stock Bajo
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/50">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                    Disponible
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* Estado vacío si no hay resultados */}
                    {productosFiltrados.length === 0 && (
                        <div className="p-12 text-center">
                            <Package className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                            <p className="text-slate-600 dark:text-slate-300 font-semibold text-base">
                                No se encontraron productos
                            </p>
                            <p className="text-slate-400 text-xs mt-1">
                                Intente ajustar los términos de búsqueda o cambiar los filtros.
                            </p>
                        </div>
                    )}
                </div>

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
                            <option value={30}>30</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                        <span className="ml-2 font-medium">
                            Mostrando {productosFiltrados.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, productosFiltrados.length)} de {productosFiltrados.length.toLocaleString()} productos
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

export default ReporteInventario;
