import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
    Search, Filter, Save, Check, RefreshCw, Layers, Package, 
    ArrowDown, ArrowUp, Wifi, CheckCircle2, AlertCircle, Laptop, 
    Sparkles, ChevronLeft, ChevronRight, Hash, Info, CheckCheck, Clock
} from 'lucide-react';
import { getProductos } from '../services/ProductoService';
import { getCategorias } from '../services/CategoriaService';
import { getMarcas } from '../services/MarcaService';
import { registrarConteoRapido, registrarConteoMasivo } from '../services/InventarioService';
import { filterAndRankProductos } from '../utils/productSearch';
import { getUnidadInfo } from '../utils/unidadUtils';
import { toast } from 'sonner';

const ConteoRapidoScreen = () => {
    // Data states
    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [marcas, setMarcas] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategoria, setSelectedCategoria] = useState('');
    const [selectedMarca, setSelectedMarca] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('todos'); // 'todos' | 'pendientes' | 'contados' | 'modificados'

    // Working counts state: { [productoId]: string | number }
    const [conteos, setConteos] = useState({});
    // Track saving status per row: { [productoId]: 'saving' | 'saved' | 'error' }
    const [saveStatus, setSaveStatus] = useState({});
    // Track which items were modified in this session: Set of IDs
    const [modifiedIds, setModifiedIds] = useState(new Set());

    // Bulk save loading
    const [savingAll, setSavingAll] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);

    // Network Info Modal
    const [showNetworkInfo, setShowNetworkInfo] = useState(false);

    // Input refs array for fast Enter navigation
    const inputRefs = useRef({});

    useEffect(() => {
        cargarDatos();
    }, []);

    const cargarDatos = async () => {
        setLoading(true);
        try {
            const [prodsData, catsData, marcasData] = await Promise.all([
                getProductos(),
                getCategorias(),
                getMarcas()
            ]);
            setProductos(prodsData || []);
            setCategorias(catsData || []);
            setMarcas(marcasData || []);

            // Initialize counts with current stock
            const initialCounts = {};
            (prodsData || []).forEach(p => {
                initialCounts[p.id] = p.stockActual !== null && p.stockActual !== undefined ? p.stockActual : 0;
            });
            setConteos(initialCounts);
        } catch (error) {
            console.error("Error al cargar datos de inventario:", error);
            toast.error("Error al cargar los productos del inventario");
        } finally {
            setLoading(false);
        }
    };

    // Filter logic con buscador inteligente de ferretería
    const productosFiltrados = useMemo(() => {
        let list = productos;

        // Categoria
        if (selectedCategoria) {
            list = list.filter(p => String(p.categoriaId) === String(selectedCategoria));
        }

        // Marca
        if (selectedMarca) {
            list = list.filter(p => String(p.marcaId) === String(selectedMarca));
        }

        // Filtro estado
        if (filtroEstado === 'pendientes') {
            list = list.filter(p => Number(p.stockActual || 0) === 0);
        } else if (filtroEstado === 'contados') {
            list = list.filter(p => Number(p.stockActual || 0) > 0);
        } else if (filtroEstado === 'modificados') {
            list = list.filter(p => modifiedIds.has(p.id));
        }

        // Buscador inteligente (medidas, fracciones, códigos, multi-palabras)
        if (searchTerm && searchTerm.trim()) {
            list = filterAndRankProductos(list, searchTerm);
        }

        return list;
    }, [productos, searchTerm, selectedCategoria, selectedMarca, filtroEstado, modifiedIds]);

    // Pagination calculations
    const totalItems = productosFiltrados.length;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    const paginatedProductos = productosFiltrados.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // Summary statistics
    const totalStockCero = productos.filter(p => Number(p.stockActual || 0) === 0).length;
    const totalConStock = productos.filter(p => Number(p.stockActual || 0) > 0).length;
    const porcentajeContado = productos.length > 0 
        ? Math.round((totalConStock / productos.length) * 100) 
        : 0;

    // Handle input change
    const handleConteoChange = (id, value) => {
        setConteos(prev => ({ ...prev, [id]: value }));
        setModifiedIds(prev => new Set(prev).add(id));
        setSaveStatus(prev => ({ ...prev, [id]: undefined }));
    };

    // Save individual product count
    const handleGuardarFila = async (producto, nextIndex = null) => {
        const valorConteo = conteos[producto.id];
        if (valorConteo === undefined || valorConteo === '' || isNaN(valorConteo) || Number(valorConteo) < 0) {
            toast.warning(`Cantidad inválida para ${producto.codigo || producto.nombreCorto}`);
            return;
        }

        const stockFisico = Number(valorConteo);
        setSaveStatus(prev => ({ ...prev, [producto.id]: 'saving' }));

        try {
            await registrarConteoRapido({
                productoId: producto.id,
                stockFisico: stockFisico,
                motivo: `Conteo Físico Rápido (Previamente: ${producto.stockActual || 0} -> Nuevo: ${stockFisico})`
            });

            // Update local producto stockActual
            setProductos(prev => prev.map(p => p.id === producto.id ? { ...p, stockActual: stockFisico } : p));
            setSaveStatus(prev => ({ ...prev, [producto.id]: 'saved' }));
            
            // Remove from modified set once saved
            setModifiedIds(prev => {
                const next = new Set(prev);
                next.delete(producto.id);
                return next;
            });

            // Focus next input if provided
            if (nextIndex !== null && inputRefs.current[nextIndex]) {
                inputRefs.current[nextIndex].focus();
                inputRefs.current[nextIndex].select();
            }
        } catch (error) {
            console.error("Error al guardar conteo:", error);
            setSaveStatus(prev => ({ ...prev, [producto.id]: 'error' }));
            toast.error(`Error al guardar ${producto.codigo}: ` + (error.response?.data?.message || error.message));
        }
    };

    // Keydown navigation in the table (Enter -> save & jump down, ArrowDown -> jump down, ArrowUp -> jump up)
    const handleKeyDown = (e, producto, currentIndex) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const nextIndex = currentIndex + 1;
            handleGuardarFila(producto, nextIndex);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            const nextIndex = currentIndex + 1;
            if (inputRefs.current[nextIndex]) {
                inputRefs.current[nextIndex].focus();
                inputRefs.current[nextIndex].select();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prevIndex = currentIndex - 1;
            if (inputRefs.current[prevIndex]) {
                inputRefs.current[prevIndex].focus();
                inputRefs.current[prevIndex].select();
            }
        }
    };

    // Bulk save all currently modified items
    const handleGuardarTodos = async () => {
        if (modifiedIds.size === 0) {
            toast.info("No hay productos con cambios pendientes de guardar.");
            return;
        }

        setSavingAll(true);
        const itemsToSave = [];
        modifiedIds.forEach(id => {
            const val = conteos[id];
            if (val !== undefined && val !== '' && !isNaN(val) && Number(val) >= 0) {
                itemsToSave.push({
                    productoId: id,
                    stockFisico: Number(val)
                });
            }
        });

        if (itemsToSave.length === 0) {
            toast.warning("No hay valores válidos para guardar.");
            setSavingAll(false);
            return;
        }

        try {
            await registrarConteoMasivo({
                motivo: `Toma de Inventario Masivo (${itemsToSave.length} productos actualizados)`,
                items: itemsToSave
            });

            // Update in local state
            const mapUpdated = {};
            itemsToSave.forEach(it => { mapUpdated[it.productoId] = it.stockFisico; });
            setProductos(prev => prev.map(p => mapUpdated[p.id] !== undefined ? { ...p, stockActual: mapUpdated[p.id] } : p));

            // Mark all as saved
            const updatedStatus = {};
            itemsToSave.forEach(it => { updatedStatus[it.productoId] = 'saved'; });
            setSaveStatus(prev => ({ ...prev, ...updatedStatus }));
            setModifiedIds(new Set());

            toast.success(`¡Éxito! Se actualizaron las cantidades de ${itemsToSave.length} productos.`);
        } catch (error) {
            console.error("Error en guardado masivo:", error);
            toast.error("Error al guardar conteo masivo: " + (error.response?.data?.message || error.message));
        } finally {
            setSavingAll(false);
        }
    };

    return (
        <div className="p-4 md:p-8 min-h-screen bg-slate-50/50 dark:bg-slate-950 flex flex-col transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl text-white shadow-lg shadow-emerald-500/20">
                            <Layers className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                                Toma de Inventario & Conteo Rápido
                                <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5">
                                    <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                    Tiempo Real
                                </span>
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm mt-0.5">
                                Digita las cantidades en los estantes con teclado ultra-rápido (<kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[11px]">Enter</kbd> para guardar y pasar al siguiente).
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-stretch lg:self-auto justify-end">
                    <button
                        onClick={() => setShowNetworkInfo(true)}
                        className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold border border-indigo-200/60 dark:border-indigo-800/60 transition-all flex items-center gap-2 shadow-sm"
                        title="Información de conexión para Laptop en Red Local"
                    >
                        <Wifi className="w-4 h-4 text-indigo-500" />
                        <span className="hidden sm:inline">Conectar Laptop (LAN):</span>
                        <span className="font-mono font-bold bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 rounded text-[11px]">192.168.1.38:5173</span>
                    </button>

                    <button
                        onClick={cargarDatos}
                        disabled={loading}
                        className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all shadow-sm"
                        title="Recargar productos desde la base de datos"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-500' : ''}`} />
                    </button>

                    {modifiedIds.size > 0 && (
                        <button
                            onClick={handleGuardarTodos}
                            disabled={savingAll}
                            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-all flex items-center gap-2 active:scale-95"
                        >
                            <Save className={`w-4 h-4 ${savingAll ? 'animate-spin' : ''}`} />
                            Guardar Cambios ({modifiedIds.size})
                        </button>
                    )}
                </div>
            </div>

            {/* Metrics Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4 mb-6">
                <div className="bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
                        <Package className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Productos</p>
                        <p className="text-xl font-bold text-slate-800 dark:text-slate-100 tabular-nums">{productos.length.toLocaleString()}</p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                        <CheckCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Con Stock ({porcentajeContado}%)</p>
                        <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{totalConStock.toLocaleString()}</p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
                        <Clock className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">En Cero (Pendientes)</p>
                        <p className="text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">{totalStockCero.toLocaleString()}</p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                    <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                        <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Modificados en Sesión</p>
                        <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">{modifiedIds.size}</p>
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm mb-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    {/* Search Input */}
                    <div className="md:col-span-5 relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Buscar por código (ej. PER-716...), nombre o descripción..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
                        />
                    </div>

                    {/* Categoría */}
                    <div className="md:col-span-3">
                        <select
                            value={selectedCategoria}
                            onChange={(e) => { setSelectedCategoria(e.target.value); setCurrentPage(1); }}
                            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-all"
                        >
                            <option value="">Todas las Categorías ({categorias.length})</option>
                            {categorias.map(c => (
                                <option key={c.id} value={c.id}>{c.nombre}</option>
                            ))}
                        </select>
                    </div>

                    {/* Marca */}
                    <div className="md:col-span-2">
                        <select
                            value={selectedMarca}
                            onChange={(e) => { setSelectedMarca(e.target.value); setCurrentPage(1); }}
                            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-all"
                        >
                            <option value="">Todas las Marcas</option>
                            {marcas.map(m => (
                                <option key={m.id} value={m.id}>{m.nombre}</option>
                            ))}
                        </select>
                    </div>

                    {/* Estado Filter */}
                    <div className="md:col-span-2">
                        <select
                            value={filtroEstado}
                            onChange={(e) => { setFiltroEstado(e.target.value); setCurrentPage(1); }}
                            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-all"
                        >
                            <option value="todos">Todos los Estados</option>
                            <option value="pendientes">Solo en Cero (Pendientes)</option>
                            <option value="contados">Ya con Stock (&gt; 0)</option>
                            <option value="modificados">Modificados en sesión</option>
                        </select>
                    </div>
                </div>

                {/* Quick Hint Bar */}
                <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Mostrando:</span>
                        <span>{productosFiltrados.length} de {productos.length} productos</span>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono">Enter</kbd> Guardar & Bajar
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono">↓ / ↑</kbd> Navegar filas
                        </span>
                        <div className="flex items-center gap-1 ml-2">
                            <span>Filas:</span>
                            <select
                                value={pageSize}
                                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                className="bg-transparent font-bold text-slate-700 dark:text-slate-300 outline-none"
                            >
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={200}>200</option>
                                <option value={1000}>1000</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Table Container */}
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col flex-1">
                {loading ? (
                    <div className="p-16 text-center text-slate-400">
                        <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mx-auto mb-3" />
                        <p className="font-medium text-sm text-slate-500">Cargando catálogo de productos...</p>
                    </div>
                ) : paginatedProductos.length === 0 ? (
                    <div className="p-16 text-center text-slate-400">
                        <Package className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                        <p className="font-bold text-base text-slate-700 dark:text-slate-300">No se encontraron productos</p>
                        <p className="text-xs text-slate-400 mt-1">Prueba cambiando los términos de búsqueda o los filtros seleccionados.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto custom-scrollbar flex-1">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold text-[11px] sticky top-0 z-10 backdrop-blur-sm">
                                    <th className="py-3 px-4 w-12 text-center">#</th>
                                    <th className="py-3 px-4 w-36">Código</th>
                                    <th className="py-3 px-4 min-w-[240px]">Producto / Descripción</th>
                                    <th className="py-3 px-4 w-32">Categoría</th>
                                    <th className="py-3 px-4 w-28 text-right">P. Venta</th>
                                    <th className="py-3 px-4 w-28 text-center bg-slate-100/50 dark:bg-slate-800/30">Stock Sistema</th>
                                    <th className="py-3 px-4 w-44 text-center bg-emerald-50/50 dark:bg-emerald-950/20 font-extrabold text-emerald-800 dark:text-emerald-300">
                                        Conteo Físico (Input)
                                    </th>
                                    <th className="py-3 px-4 w-24 text-center">Diferencia</th>
                                    <th className="py-3 px-4 w-28 text-center">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {paginatedProductos.map((p, idx) => {
                                    const globalIndex = (currentPage - 1) * pageSize + idx + 1;
                                    const stockActual = Number(p.stockActual || 0);
                                    const countValue = conteos[p.id] !== undefined ? conteos[p.id] : stockActual;
                                    const numericCount = Number(countValue);
                                    const diff = isNaN(numericCount) ? 0 : numericCount - stockActual;
                                    const isModified = modifiedIds.has(p.id);
                                    const status = saveStatus[p.id];
                                    const unidadInfo = getUnidadInfo(p);

                                    return (
                                        <tr 
                                            key={p.id} 
                                            className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                                                isModified ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                                            } ${status === 'saved' ? 'bg-emerald-50/30 dark:bg-emerald-950/20' : ''}`}
                                        >
                                            {/* Index */}
                                            <td className="py-3 px-4 text-center tabular-nums text-slate-400 text-xs">
                                                {globalIndex}
                                            </td>

                                            {/* Código */}
                                            <td className="py-3 px-4">
                                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-slate-200 dark:border-slate-700">
                                                    {p.codigo || 'S/C'}
                                                </span>
                                            </td>

                                            {/* Nombre / Descripción */}
                                            <td className="py-3 px-4">
                                                <div className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2 flex-wrap">
                                                    <span>{p.nombreCorto}</span>
                                                    {unidadInfo.isEmpaque && (
                                                        <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10.5px] font-black uppercase tracking-wider ${unidadInfo.badgeClass}`} title={unidadInfo.labelLargo}>
                                                            {unidadInfo.icono} {unidadInfo.label}
                                                        </span>
                                                    )}
                                                </div>
                                                {p.descripcion && p.descripcion !== p.nombreCorto && (
                                                    <div className="text-xs mt-1 font-medium text-slate-400 dark:text-slate-500 line-clamp-1">
                                                        {p.descripcion}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Categoría */}
                                            <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                                                <span className="px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-[11px] rounded-full font-bold border border-indigo-100 dark:border-indigo-500/20">
                                                    {p.categoriaNombre || 'General'}
                                                </span>
                                            </td>

                                            {/* Precio Venta */}
                                            <td className="py-3 px-4 text-right">
                                                <div className="font-bold text-blue-700 dark:text-blue-400 text-base leading-tight tabular-nums whitespace-nowrap">
                                                    S/ {Number(p.precioVenta || 0).toFixed(2)}
                                                </div>
                                                <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                                    / {unidadInfo.nombre}
                                                </div>
                                            </td>

                                            {/* Stock en Sistema */}
                                            <td className="py-3 px-4 text-center tabular-nums bg-slate-50/50 dark:bg-slate-800/20">
                                                <span className={`px-2 py-0.5 rounded font-bold ${
                                                    stockActual > 0 
                                                        ? 'text-slate-700 dark:text-slate-300' 
                                                        : 'text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                                                }`}>
                                                    {stockActual} {p.unidadAbreviatura || 'UND'}
                                                </span>
                                            </td>

                                            {/* Input Conteo Físico */}
                                            <td className="py-2 px-3 text-center bg-emerald-50/30 dark:bg-emerald-950/10">
                                                <div className="relative inline-flex items-center justify-center w-full">
                                                    <input
                                                        ref={(el) => { inputRefs.current[idx] = el; }}
                                                        type="number"
                                                        step="any"
                                                        min="0"
                                                        value={countValue}
                                                        onChange={(e) => handleConteoChange(p.id, e.target.value)}
                                                        onKeyDown={(e) => handleKeyDown(e, p, idx)}
                                                        className={`w-32 px-3 py-1.5 text-center tabular-nums font-bold text-sm rounded-xl border outline-none transition-all shadow-inner ${
                                                            isModified
                                                                ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-100 ring-2 ring-amber-400/20'
                                                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                                                        }`}
                                                        placeholder="0"
                                                    />
                                                </div>
                                            </td>

                                            {/* Diferencia */}
                                            <td className="py-3 px-4 text-center tabular-nums text-xs font-bold">
                                                {diff > 0 && (
                                                    <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full">
                                                        +{diff}
                                                    </span>
                                                )}
                                                {diff < 0 && (
                                                    <span className="text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-full">
                                                        {diff}
                                                    </span>
                                                )}
                                                {diff === 0 && (
                                                    <span className="text-slate-400 dark:text-slate-600">
                                                        = 0
                                                    </span>
                                                )}
                                            </td>

                                            {/* Acción */}
                                            <td className="py-2.5 px-4 text-center">
                                                {status === 'saving' ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-bold">
                                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                                        Guardando...
                                                    </span>
                                                ) : status === 'saved' ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-bold">
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        Guardado
                                                    </span>
                                                ) : (
                                                    <button
                                                        onClick={() => handleGuardarFila(p, idx + 1)}
                                                        className={`px-3 py-1 text-[11px] font-bold rounded-lg border transition-all ${
                                                            isModified
                                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent shadow-sm'
                                                                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                        }`}
                                                    >
                                                        {isModified ? 'Guardar' : 'Reajustar'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination Footer */}
                {!loading && productosFiltrados.length > 0 && (
                    <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                        <div className="text-slate-500 dark:text-slate-400">
                            Página <span className="font-bold text-slate-700 dark:text-slate-200">{currentPage}</span> de <span className="font-bold text-slate-700 dark:text-slate-200">{totalPages}</span> ({productosFiltrados.length} productos filtrados)
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent flex items-center gap-1 transition-all"
                            >
                                <ChevronLeft className="w-4 h-4" /> Anterior
                            </button>

                            <button
                                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                disabled={currentPage === totalPages}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent flex items-center gap-1 transition-all"
                            >
                                Siguiente <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Network Connection Modal */}
            {showNetworkInfo && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/20 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-indigo-600 text-white rounded-2xl shadow-md shadow-indigo-600/20">
                                    <Laptop className="w-6 h-6" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Conectar Laptop Secundaria</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Trabajo colaborativo sobre la misma base de datos</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowNetworkInfo(false)}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-6 space-y-4 text-xs text-slate-600 dark:text-slate-300">
                            <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60">
                                <p className="font-bold text-emerald-800 dark:text-emerald-300 text-sm mb-1">
                                    URL de Acceso para la Laptop:
                                </p>
                                <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700 font-mono text-sm text-emerald-700 dark:text-emerald-400 font-bold select-all">
                                    <span>http://192.168.1.38:5173</span>
                                    <button 
                                        onClick={() => {
                                            navigator.clipboard.writeText('http://192.168.1.38:5173');
                                            toast.success("URL copiada al portapapeles");
                                        }}
                                        className="text-xs bg-emerald-100 dark:bg-emerald-900/60 hover:bg-emerald-200 dark:hover:bg-emerald-800 text-emerald-800 dark:text-emerald-200 px-2.5 py-1 rounded-lg font-sans font-semibold transition-all"
                                    >
                                        Copiar
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <p className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">Pasos para la persona con la Laptop:</p>
                                <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed text-slate-600 dark:text-slate-400">
                                    <li>Conectarse al <strong>mismo Wi-Fi</strong> o cable de red de la ferretería.</li>
                                    <li>Abrir Google Chrome o Microsoft Edge en la laptop.</li>
                                    <li>Escribir en la barra de direcciones: <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono font-bold text-indigo-600 dark:text-indigo-400">http://192.168.1.38:5173</code></li>
                                    <li>Iniciar sesión en el ERP e ingresar a <strong>Inventario &gt; Conteo Rápido / Stock</strong>.</li>
                                    <li>¡Listo! Cada cantidad guardada se registra inmediatamente en la base de datos central sin pisar los datos de la PC principal.</li>
                                </ol>
                            </div>

                            <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] flex gap-2 items-start">
                                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                                <div>
                                    <strong>Nota de Firewall:</strong> Si la laptop no carga la página, asegúrate de haber permitido el acceso en el Firewall de Windows en esta PC principal para los puertos 5173 y 8080.
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-end">
                            <button
                                onClick={() => setShowNetworkInfo(false)}
                                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-md shadow-indigo-500/20"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ConteoRapidoScreen;
