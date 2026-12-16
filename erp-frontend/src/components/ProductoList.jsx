import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, Power, X, Search, Package, Save, Filter, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { getProductos, createProducto, updateProducto, deleteProducto, desactivarProducto } from '../services/ProductoService';
import { getCategorias } from '../services/CategoriaService';
import { getMarcas } from '../services/MarcaService';
import { getUnidadesActivas } from '../services/UnidadService';
import { getAtributos } from '../services/AtributoService';
import { filterAndRankProductos } from '../utils/productSearch';
import { getUnidadInfo } from '../utils/unidadUtils';
import { toast } from 'sonner';

const ProductoList = () => {
    // Data
    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [marcas, setMarcas] = useState([]);
    const [unidades, setUnidades] = useState([]);
    const [atributosMaestros, setAtributosMaestros] = useState([]);
    
    // UI State
    const [loading, setLoading] = useState(true);
    const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [activeTab, setActiveTab] = useState('general');
    const [procesandoProducto, setProcesandoProducto] = useState(null);
    
    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategoria, setFilterCategoria] = useState('');
    const [filterMarca, setFilterMarca] = useState('');
    const [filterEstado, setFilterEstado] = useState('activo');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);

    const emptyProduct = {
        codigo: '',
        codigoBarras: '',
        nombreCorto: '',
        descripcion: '',
        categoriaId: '',
        marcaId: '',
        unidadId: '',
        ubicacion: '',
        precioVenta: 0,
        precioMayorista: 0,
        precioDistribuidor: 0,
        stockActual: 0,
        stockMinimo: 0,
        stockMaximo: 0,
        costoActual: 0,
        controlStock: true,
        permiteDecimal: false,
        afectoIgv: true,
        activo: true,
        atributos: [] // [{ atributoId, valor }]
    };

    const [currentItem, setCurrentItem] = useState(emptyProduct);

    useEffect(() => {
        cargarDatos();
    }, []);

    const cargarDatos = async () => {
        setLoading(true);
        try {
            const [prodRes, catRes, marRes, uniRes, atrRes] = await Promise.all([
                getProductos().catch(err => { console.error("Error productos:", err); return []; }),
                getCategorias().catch(err => { console.error("Error categorias:", err); return []; }),
                getMarcas().catch(err => { console.error("Error marcas:", err); return []; }),
                getUnidadesActivas().catch(err => { console.error("Error unidades:", err); return []; }),
                getAtributos().catch(err => { console.error("Error atributos:", err); return []; })
            ]);
            const sortAZ = (arr) => Array.isArray(arr) 
                ? [...arr].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }))
                : [];

            setProductos(Array.isArray(prodRes) ? prodRes : []);
            setCategorias(sortAZ(catRes));
            setMarcas(sortAZ(marRes));
            setUnidades(sortAZ(uniRes));
            setAtributosMaestros(sortAZ(Array.isArray(atrRes) ? atrRes.filter(a => a.activo) : []));
        } catch (error) {
            console.error("Error al cargar datos:", error);
            toast.error("Error al cargar datos del catálogo");
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setCurrentItem(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    // Tabs form
    const tabs = [
        { id: 'general', label: 'General' },
        { id: 'configuracion', label: 'Configuración' },
        { id: 'precios', label: 'Precios' },
        { id: 'atributos', label: 'Atributos' }
    ];

    const generarNombre = () => {
        let nombre = '';
        if (currentItem.categoriaId) {
            const cat = categorias.find(c => c.id == currentItem.categoriaId);
            if (cat) nombre += cat.nombre + ' ';
        }
        
        currentItem.atributos.forEach(attr => {
            if (attr.valor) {
                nombre += attr.valor + ' ';
            }
        });
        
        setCurrentItem(prev => ({ ...prev, nombreCorto: nombre.trim() }));
    };

    const generarCodigo = () => {
        const timestamp = new Date().getTime().toString().slice(-6);
        const prefix = currentItem.categoriaId ? 'PRD' : 'GEN';
        setCurrentItem(prev => ({ ...prev, codigo: `${prefix}-${timestamp}` }));
    };

    const addAtributoRow = () => {
        setCurrentItem(prev => ({
            ...prev,
            atributos: [...prev.atributos, { atributoId: '', valor: '', orden: prev.atributos.length + 1 }]
        }));
    };

    const removeAtributoRow = (index) => {
        setCurrentItem(prev => {
            const nuevos = [...prev.atributos];
            nuevos.splice(index, 1);
            return { ...prev, atributos: nuevos };
        });
    };

    const handleAtributoChange = (index, field, value) => {
        setCurrentItem(prev => {
            const nuevos = [...prev.atributos];
            nuevos[index][field] = value;
            return { ...prev, atributos: nuevos };
        });
    };

    const openSlideOverForCreate = () => {
        setCurrentItem(emptyProduct);
        setIsEditing(false);
        setActiveTab('general');
        setIsSlideOverOpen(true);
    };

    const openSlideOverForEdit = (producto) => {
        setCurrentItem({
            ...producto,
            categoriaId: producto.categoriaId || '',
            marcaId: producto.marcaId || '',
            unidadId: producto.unidadId || '',
            atributos: producto.atributos || []
        });
        setIsEditing(true);
        setActiveTab('general');
        setIsSlideOverOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...currentItem,
                categoriaId: currentItem.categoriaId ? parseInt(currentItem.categoriaId) : null,
                marcaId: currentItem.marcaId ? parseInt(currentItem.marcaId) : null,
                unidadId: currentItem.unidadId ? parseInt(currentItem.unidadId) : null,
                atributos: currentItem.atributos.filter(a => a.atributoId && a.valor)
            };
            
            if (isEditing) {
                await updateProducto(currentItem.id, payload);
            } else {
                await createProducto(payload);
            }
            setIsSlideOverOpen(false);
            cargarDatos();
            toast.success(isEditing ? "Producto actualizado exitosamente" : "Producto creado exitosamente");
        } catch (error) {
            toast.error("Ocurrió un error al guardar el producto.");
        }
    };

    const handleDelete = async (producto) => {
        if (procesandoProducto !== null || !window.confirm(`¿Eliminar definitivamente "${producto.nombreCorto}" (${producto.codigo})? Esta acción no se puede deshacer.`)) return;
        setProcesandoProducto(producto.id);
        try {
            await deleteProducto(producto.id);
            setProductos(prev => prev.filter(p => p.id !== producto.id));
            toast.success("Producto eliminado exitosamente");
        } catch (error) {
            toast.error(error.response?.data?.message || "Error al eliminar el producto");
        } finally {
            setProcesandoProducto(null);
        }
    };

    const handleDesactivar = async (producto) => {
        if (procesandoProducto !== null || !window.confirm(`¿Desactivar "${producto.nombreCorto}"? Podrás encontrarlo en el filtro Inactivos y volver a activarlo desde Editar.`)) return;
        setProcesandoProducto(producto.id);
        try {
            await desactivarProducto(producto.id);
            setProductos(prev => prev.map(p => p.id === producto.id ? { ...p, activo: false } : p));
            toast.success("Producto desactivado exitosamente");
        } catch (error) {
            toast.error(error.response?.data?.message || "Error al desactivar el producto");
        } finally {
            setProcesandoProducto(null);
        }
    };

    // Filter logic con buscador inteligente de ferretería
    const filteredProductos = useMemo(() => {
        let list = productos;
        if (filterCategoria) {
            list = list.filter(p => String(p.categoriaId) === String(filterCategoria));
        }
        if (filterMarca) {
            list = list.filter(p => String(p.marcaId) === String(filterMarca));
        }
        if (filterEstado === 'activo') {
            list = list.filter(p => p.activo === true);
        } else if (filterEstado === 'inactivo') {
            list = list.filter(p => p.activo === false);
        }
        if (searchTerm && searchTerm.trim()) {
            list = filterAndRankProductos(list, searchTerm);
        }
        return list;
    }, [productos, searchTerm, filterCategoria, filterMarca, filterEstado]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterCategoria, filterMarca, filterEstado, pageSize]);

    const totalItems = filteredProductos.length;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    useEffect(() => {
        setCurrentPage(prev => Math.min(prev, totalPages));
    }, [totalPages]);
    const paginatedProductos = useMemo(() => {
        const startIndex = (currentPage - 1) * pageSize;
        return filteredProductos.slice(startIndex, startIndex + pageSize);
    }, [filteredProductos, currentPage, pageSize]);

    const categoriasOrdenadas = useMemo(() => {
        return [...categorias].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
    }, [categorias]);

    const marcasOrdenadas = useMemo(() => {
        return [...marcas].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
    }, [marcas]);

    const unidadesOrdenadas = useMemo(() => {
        return [...unidades].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
    }, [unidades]);

    return (
        <div className="p-6 lg:p-8 relative min-h-screen bg-transparent transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h2 className="text-xl lg:text-2xl font-extrabold text-[#141418] dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Catálogo de Productos
                        <span className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 text-xs px-3 py-1 rounded-full font-bold shadow-2xs inline-flex items-center gap-1.5">
                            {loading ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                filteredProductos.length
                            )}
                        </span>
                    </h2>
                                    </div>
                <button 
                    onClick={openSlideOverForCreate}
                    className="group flex items-center gap-2 bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] px-6 py-3 rounded-full shadow-[0_8px_20px_rgba(20,20,24,0.2)] font-bold text-sm transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95 cursor-pointer"
                >
                    <Plus className="w-4.5 h-4.5 group-hover:rotate-90 transition-transform duration-300" /> Nuevo Producto
                </button>
            </div>

            {/* Filters Bar V18 */}
            <div className="bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl p-4 rounded-[26px] shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-slate-200/70 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row flex-wrap gap-3 items-center relative z-10">
                <div className="relative flex-1 min-w-[250px] group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-4.5 h-4.5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por código, nombre o atributo..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 dark:focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
                    <select value={filterCategoria} onChange={e => setFilterCategoria(e.target.value)} className="py-2.5 px-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-[#141418] dark:text-slate-200 outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 transition-all cursor-pointer">
                        <option value="">Todas las Categorías</option>
                        {categoriasOrdenadas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                    
                    <select value={filterMarca} onChange={e => setFilterMarca(e.target.value)} className="py-2.5 px-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-[#141418] dark:text-slate-200 outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 transition-all cursor-pointer">
                        <option value="">Todas las Marcas</option>
                        {marcasOrdenadas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                    </select>
                    
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-full flex gap-1 items-center overflow-hidden">
                        {[
                            { id: 'todos', label: 'Todos' },
                            { id: 'activo', label: 'Activos' },
                            { id: 'inactivo', label: 'Inactivos' }
                        ].map(estado => (
                            <button
                                key={estado.id}
                                onClick={() => setFilterEstado(estado.id)}
                                className={`px-4 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
                                    filterEstado === estado.id 
                                    ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-2xs' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-[#141418] dark:hover:text-slate-200'
                                }`}
                            >
                                {estado.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Table Bento V18 */}
            <div className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-[26px] shadow-[0_8px_30px_rgb(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/70 dark:border-slate-800/60 overflow-hidden">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                <th className="p-4 font-semibold">Código</th>
                                <th className="p-4 font-semibold">Producto</th>
                                <th className="p-4 font-semibold">Categoría / Marca</th>
                                <th className="p-4 font-semibold">Precio Venta</th>
                                <th className="p-4 font-semibold">Stock Actual</th>
                                <th className="p-4 font-semibold text-center">Estado</th>
                                <th className="p-4 font-semibold text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="p-16 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
                                            <p className="font-medium text-sm text-slate-500 dark:text-slate-400">Cargando catálogo de productos...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredProductos.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-16 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800/50 rounded-full flex items-center justify-center mb-4">
                                                <Package className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                                            </div>
                                            <p className="text-lg font-bold text-slate-600 dark:text-slate-300">No se encontraron productos</p>
                                            <p className="text-sm mt-1 font-medium text-slate-500">Ajusta los filtros o crea un nuevo producto para comenzar.</p>
                                            <button 
                                                onClick={cargarDatos}
                                                className="mt-4 px-5 py-2 bg-[#141418] text-white text-xs font-bold rounded-full transition-all inline-flex items-center gap-2 shadow-sm cursor-pointer"
                                            >
                                                <RefreshCw className="w-3.5 h-3.5" /> Reintentar Carga
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedProductos.map((prod) => (
                                    <tr key={prod.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-all duration-200 group">
                                        <td className="p-4">
                                            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-full text-xs font-bold font-mono border border-slate-200/80 dark:border-slate-700">{prod.codigo || '-'}</span>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-[#141418] dark:text-slate-100 text-sm flex items-center gap-2 flex-wrap">
                                                <span>{prod.nombreCorto}</span>
                                                {getUnidadInfo(prod).isEmpaque && (
                                                    <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-black uppercase tracking-wider ${getUnidadInfo(prod).badgeClass}`}>
                                                        {getUnidadInfo(prod).icono} {getUnidadInfo(prod).label}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-slate-400 dark:text-slate-500 text-xs mt-1 font-medium">{prod.codigoBarras || 'Sin cod. barras'}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-col gap-1.5 items-start">
                                                <span className="bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-blue-100 dark:border-blue-500/20">{prod.categoriaNombre || 'Sin Categoría'}</span>
                                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-slate-200/80 dark:border-slate-700">{prod.marcaNombre || 'Sin Marca'}</span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-extrabold text-[#141418] dark:text-white text-base leading-tight">
                                                S/ {Number(prod.precioVenta).toFixed(2)}
                                            </div>
                                            <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                                / {getUnidadInfo(prod).nombre}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${prod.stockActual <= (prod.stockMinimo || 0) ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20' : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'}`}>
                                                <div className={`w-1.5 h-1.5 rounded-full ${prod.stockActual <= (prod.stockMinimo || 0) ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`}></div>
                                                {prod.stockActual || 0} {prod.unidadNombre}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${prod.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                {prod.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button 
                                                    onClick={() => openSlideOverForEdit(prod)}
                                                    className="w-8 h-8 flex items-center justify-center text-[#141418] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-[#141418] hover:text-white dark:hover:bg-white dark:hover:text-[#141418] rounded-full transition-all shadow-2xs cursor-pointer"
                                                    title="Editar"
                                                    disabled={procesandoProducto !== null}
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                {prod.activo && (
                                                    <button
                                                        onClick={() => handleDesactivar(prod)}
                                                        disabled={procesandoProducto !== null}
                                                        className="w-8 h-8 flex items-center justify-center text-amber-600 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white rounded-full transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                                                        title="Desactivar producto"
                                                        aria-label={`Desactivar ${prod.nombreCorto}`}
                                                    >
                                                        <Power className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                <button 
                                                    onClick={() => handleDelete(prod)}
                                                    disabled={procesandoProducto !== null}
                                                    className="w-8 h-8 flex items-center justify-center text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white rounded-full transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                                                    title="Eliminar definitivamente"
                                                    aria-label={`Eliminar definitivamente ${prod.nombreCorto}`}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                {!loading && filteredProductos.length > 0 && (
                    <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs bg-slate-50/40 dark:bg-slate-900/40">
                        <div className="text-slate-500 dark:text-slate-400 font-medium">
                            Mostrando <span className="font-bold text-slate-700 dark:text-slate-200">{Math.min((currentPage - 1) * pageSize + 1, totalItems)}</span> a <span className="font-bold text-slate-700 dark:text-slate-200">{Math.min(currentPage * pageSize, totalItems)}</span> de <span className="font-bold text-slate-700 dark:text-slate-200">{totalItems}</span> productos
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2">
                                <span className="text-slate-500 dark:text-slate-400 font-medium">Por página:</span>
                                <select 
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                    className="py-1 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/20"
                                >
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                    <option value="200">200</option>
                                </select>
                            </div>

                            <div className="flex items-center gap-1.5">
                                <button
                                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                    disabled={currentPage === 1}
                                    className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent flex items-center gap-1 transition-all cursor-pointer"
                                >
                                    <ChevronLeft className="w-4 h-4" /> Anterior
                                </button>

                                <span className="px-3.5 py-1.5 font-bold text-[#141418] dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full shadow-2xs">
                                    {currentPage} / {totalPages}
                                </span>

                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                    disabled={currentPage === totalPages}
                                    className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent flex items-center gap-1 transition-all cursor-pointer"
                                >
                                    Siguiente <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* SlideOver Form */}
            {isSlideOverOpen && (
                <div className="fixed inset-0 z-50 overflow-hidden">
                    <div className="absolute inset-0 bg-gray-900/40 dark:bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setIsSlideOverOpen(false)} />
                    <div className="absolute inset-y-0 right-0 w-full max-w-2xl bg-white dark:bg-slate-900 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md">
                            <h2 className="text-xl font-extrabold text-[#141418] dark:text-slate-100 flex items-center gap-3">
                                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-blue-600 dark:text-blue-400">
                                    <Package className="w-5 h-5" />
                                </div>
                                {isEditing ? 'Editar Producto' : 'Nuevo Producto'}
                            </h2>
                            <button onClick={() => setIsSlideOverOpen(false)} className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Tabs */}
                        <div className="bg-slate-50/80 dark:bg-slate-900 px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex p-1 bg-slate-200/50 dark:bg-slate-800 rounded-full">
                                {tabs.map(tab => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex-1 py-2 text-xs font-bold rounded-full transition-all cursor-pointer ${
                                            activeTab === tab.id 
                                            ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-sm' 
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Form Content */}
                        <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900">
                            <form id="producto-form" onSubmit={handleSave} className="p-6">
                                
                                {/* TAB 1: GENERAL */}
                                <div className={activeTab === 'general' ? 'block space-y-6' : 'hidden'}>
                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Código</label>
                                        <div className="flex gap-2">
                                            <input type="text" name="codigo" value={currentItem.codigo} onChange={handleInputChange} className="flex-1 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium" placeholder="Ej. PRD-001" />
                                            <button type="button" onClick={generarCodigo} className="px-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition-all active:scale-95" title="Generar automáticamente">Auto</button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombre Corto *</label>
                                        <div className="flex gap-2">
                                            <input type="text" name="nombreCorto" value={currentItem.nombreCorto} onChange={handleInputChange} className="flex-1 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold" required placeholder="Ej. Perno Hexagonal Zincado 3/8" />
                                            <button type="button" onClick={generarNombre} className="px-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition-all active:scale-95" title="Generar a partir de Atributos">Auto</button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Categoría</label>
                                            <select name="categoriaId" value={currentItem.categoriaId} onChange={handleInputChange} className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium">
                                                <option value="">Seleccione...</option>
                                                {categoriasOrdenadas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Marca</label>
                                            <select name="marcaId" value={currentItem.marcaId} onChange={handleInputChange} className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium">
                                                <option value="">Seleccione...</option>
                                                {marcasOrdenadas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Unidad Base</label>
                                            <select name="unidadId" value={currentItem.unidadId} onChange={handleInputChange} className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium">
                                                <option value="">Seleccione...</option>
                                                {unidadesOrdenadas.map(u => <option key={u.id} value={u.id}>{u.nombre} ({u.abreviatura})</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Ubicación (Almacén)</label>
                                            <input type="text" name="ubicacion" value={currentItem.ubicacion} onChange={handleInputChange} className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium" placeholder="Ej. Estante A-1" />
                                        </div>
                                    </div>
                                </div>

                                {/* TAB 2: CONFIGURACIÓN */}
                                <div className={activeTab === 'configuracion' ? 'block space-y-6' : 'hidden'}>
                                    <div className="bg-slate-50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-2">
                                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.controlStock ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                                            <div className="relative flex-shrink-0">
                                                <input type="checkbox" name="controlStock" checked={currentItem.controlStock} onChange={handleInputChange} className="sr-only" />
                                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.controlStock ? 'bg-[#141418] dark:bg-[#9ae600]' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.controlStock ? 'left-[22px]' : 'left-[2px]'}`}></div>
                                            </div>
                                            <div>
                                                <p className={`font-bold text-sm ${currentItem.controlStock ? 'text-[#141418] dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>Controla Stock</p>
                                                <p className="text-[13px] text-slate-500">Valida existencias en las ventas (Kardex).</p>
                                            </div>
                                        </label>
                                        
                                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.permiteDecimal ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                                            <div className="relative flex-shrink-0">
                                                <input type="checkbox" name="permiteDecimal" checked={currentItem.permiteDecimal} onChange={handleInputChange} className="sr-only" />
                                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.permiteDecimal ? 'bg-[#141418] dark:bg-[#9ae600]' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.permiteDecimal ? 'left-[22px]' : 'left-[2px]'}`}></div>
                                            </div>
                                            <div>
                                                <p className={`font-bold text-sm ${currentItem.permiteDecimal ? 'text-[#141418] dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>Permite Decimales</p>
                                                <p className="text-[13px] text-slate-500">Habilita fraccionar cantidades (ej. 1.5 KG).</p>
                                            </div>
                                        </label>

                                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.afectoIgv ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                                            <div className="relative flex-shrink-0">
                                                <input type="checkbox" name="afectoIgv" checked={currentItem.afectoIgv} onChange={handleInputChange} className="sr-only" />
                                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.afectoIgv ? 'bg-[#141418] dark:bg-[#9ae600]' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.afectoIgv ? 'left-[22px]' : 'left-[2px]'}`}></div>
                                            </div>
                                            <div>
                                                <p className={`font-bold text-sm ${currentItem.afectoIgv ? 'text-[#141418] dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>Afecto a IGV</p>
                                                <p className="text-[13px] text-slate-500">El producto incluye impuestos en las ventas.</p>
                                            </div>
                                        </label>
                                        
                                        <div className="px-2 pt-2 pb-1 border-t border-slate-200 dark:border-slate-700/60 mt-1">
                                            <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 shadow-sm border border-emerald-200 dark:border-emerald-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                                                <div className="relative flex-shrink-0">
                                                    <input type="checkbox" name="activo" checked={currentItem.activo} onChange={handleInputChange} className="sr-only" />
                                                    <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.activo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                                    <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.activo ? 'left-[22px]' : 'left-[2px]'}`}></div>
                                                </div>
                                                <div>
                                                    <p className={`font-bold text-sm ${currentItem.activo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>Producto Activo</p>
                                                    <p className="text-[13px] text-slate-500">Permite comercializar el producto.</p>
                                                </div>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Alertas de Stock */}
                                    <div className="bg-amber-50 dark:bg-amber-900/10 p-5 rounded-2xl border border-amber-100 dark:border-amber-500/20 mt-4 space-y-4">
                                        <h4 className="font-semibold text-amber-900 dark:text-amber-500 mb-2">Alertas de Stock</h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-amber-900 dark:text-amber-500 mb-1">Stock Mínimo</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    step={currentItem.permiteDecimal ? "0.01" : "1"}
                                                    name="stockMinimo" 
                                                    value={currentItem.stockMinimo || ''} 
                                                    onChange={handleInputChange} 
                                                    className="w-full p-2.5 bg-white border border-amber-200 dark:border-amber-500/30 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all" 
                                                    placeholder="Ej. 10"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-amber-900 dark:text-amber-500 mb-1">Stock Máximo</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    step={currentItem.permiteDecimal ? "0.01" : "1"}
                                                    name="stockMaximo" 
                                                    value={currentItem.stockMaximo || ''} 
                                                    onChange={handleInputChange} 
                                                    className="w-full p-2.5 bg-white border border-amber-200 dark:border-amber-500/30 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all" 
                                                    placeholder="Ej. 100"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {!isEditing && (
                                        <div className="bg-blue-50 p-5 rounded-2xl border border-blue-100 mt-4 space-y-4">
                                            <h4 className="font-semibold text-blue-900 mb-2">Inventario Inicial (Opcional)</h4>
                                            <p className="text-xs text-blue-700 mb-4">Si el producto ya existe en tu tienda, ingresa su cantidad inicial. El sistema creará un registro de "Saldo Inicial" en el Kardex.</p>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-blue-900 mb-1">Stock Inicial</label>
                                                    <input 
                                                        type="number" 
                                                        min="0" 
                                                        step={currentItem.permiteDecimal ? "0.01" : "1"}
                                                        name="stockActual" 
                                                        value={currentItem.stockActual} 
                                                        onChange={handleInputChange} 
                                                        className="w-full p-2.5 bg-white border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 outline-none transition-all" 
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-blue-900 mb-1">Costo Unitario Inicial</label>
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-2.5 text-gray-500 text-sm">S/</span>
                                                        <input 
                                                            type="number" 
                                                            min="0" 
                                                            step="0.01" 
                                                            name="costoActual" 
                                                            value={currentItem.costoActual} 
                                                            onChange={handleInputChange} 
                                                            className="w-full pl-8 pr-3 p-2.5 bg-white border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 outline-none transition-all" 
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* TAB 3: PRECIOS */}
                                <div className={activeTab === 'precios' ? 'block space-y-6' : 'hidden'}>
                                    <div className="bg-blue-50/80 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-500/20 text-sm text-blue-800 dark:text-blue-300 flex gap-3 items-start">
                                        <div className="bg-white/60 dark:bg-blue-900/50 p-2 rounded-xl mt-0.5">
                                            <Package className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                        </div>
                                        <div>
                                            <p className="font-bold mb-1">Cálculo de Costos</p>
                                            <p className="opacity-90 leading-relaxed">El <strong>costo actual</strong> se calcula automáticamente mediante el módulo de compras (Costo Promedio). Aquí solo defines las listas de precios de venta.</p>
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div className="bg-slate-50 dark:bg-slate-800/30 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm relative overflow-hidden group hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors">
                                            <div className="absolute top-0 left-0 w-1.5 h-full bg-[#141418] dark:bg-blue-500 rounded-l-2xl"></div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Precio Público (Venta) *</label>
                                            <div className="relative">
                                                <span className="absolute left-4 top-3 text-slate-400 font-bold">S/</span>
                                                <input type="number" step="0.01" name="precioVenta" value={currentItem.precioVenta} onChange={handleInputChange} className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none font-bold text-slate-900 dark:text-slate-100 text-lg transition-all" required />
                                            </div>
                                        </div>
                                        
                                        <div className="bg-slate-50 dark:bg-slate-800/30 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm relative overflow-hidden group hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors">
                                            <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500 rounded-l-2xl"></div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Precio Mayorista</label>
                                            <div className="relative">
                                                <span className="absolute left-4 top-3 text-slate-400 font-bold">S/</span>
                                                <input type="number" step="0.01" name="precioMayorista" value={currentItem.precioMayorista} onChange={handleInputChange} className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none font-bold text-slate-900 dark:text-slate-100 text-lg transition-all" />
                                            </div>
                                        </div>
                                        
                                        <div className="bg-slate-50 dark:bg-slate-800/30 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm relative overflow-hidden group hover:border-slate-400 transition-colors">
                                            <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-400 rounded-l-2xl"></div>
                                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Precio Distribuidor</label>
                                            <div className="relative">
                                                <span className="absolute left-4 top-3 text-slate-400 font-bold">S/</span>
                                                <input type="number" step="0.01" name="precioDistribuidor" value={currentItem.precioDistribuidor} onChange={handleInputChange} className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none font-bold text-slate-900 dark:text-slate-100 text-lg transition-all" />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* TAB 4: ATRIBUTOS */}
                                <div className={activeTab === 'atributos' ? 'block space-y-5' : 'hidden'}>
                                    <div className="flex justify-between items-center mb-4">
                                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Añade propiedades dinámicas (Ej: Material, Diámetro, Rosca)</p>
                                        <button type="button" onClick={addAtributoRow} className="text-blue-600 dark:text-blue-400 font-bold text-xs hover:text-blue-800 dark:hover:text-blue-300 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-900/30 transition-all cursor-pointer">
                                            <Plus className="w-4 h-4" /> Agregar Fila
                                        </button>
                                    </div>
                                    
                                    {currentItem.atributos.length === 0 ? (
                                        <div className="text-center p-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-900/50">
                                            <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-slate-100 dark:border-slate-700">
                                                <Filter className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                                            </div>
                                            <p className="text-slate-700 dark:text-slate-300 font-bold mb-1">Sin atributos dinámicos</p>
                                            <p className="text-slate-500 text-sm mb-5">Este producto no tiene propiedades adicionales configuradas.</p>
                                            <button type="button" onClick={addAtributoRow} className="px-5 py-2.5 bg-[#141418] text-white rounded-full text-xs font-bold shadow-sm hover:bg-zinc-800 transition-all cursor-pointer">
                                                Comenzar a agregar
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {currentItem.atributos.map((attr, index) => (
                                                <div key={index} className="flex gap-3 items-center bg-slate-50 dark:bg-slate-800/30 p-2.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
                                                    <div className="flex-1">
                                                        <select 
                                                            value={attr.atributoId} 
                                                            onChange={e => handleAtributoChange(index, 'atributoId', e.target.value)}
                                                            className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 transition-all font-medium dark:text-slate-200"
                                                        >
                                                            <option value="">Seleccionar Atributo...</option>
                                                            {atributosMaestros.map(am => (
                                                                <option key={am.id} value={am.id}>{am.nombre}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="flex-1">
                                                        <input 
                                                            type="text" 
                                                            value={attr.valor} 
                                                            onChange={e => handleAtributoChange(index, 'valor', e.target.value)}
                                                            placeholder="Valor (Ej. Zincado, 1/2)"
                                                            className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 transition-all font-medium dark:text-slate-200 placeholder-slate-400"
                                                        />
                                                    </div>
                                                    <button type="button" onClick={() => removeAtributoRow(index)} className="p-3 text-rose-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:border-rose-200 dark:hover:border-rose-500/30 rounded-full transition-all shadow-sm">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </form>
                        </div>

                        {/* Footer */}
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md flex gap-4">
                            <button onClick={() => setIsSlideOverOpen(false)} className="flex-1 py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-full hover:bg-slate-50 dark:hover:bg-slate-700 font-bold text-sm transition-all shadow-2xs cursor-pointer">
                                Cancelar
                            </button>
                            <button type="submit" form="producto-form" className="flex-1 bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] py-3 px-4 rounded-full font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95 cursor-pointer">
                                <Save className="w-4.5 h-4.5" /> Guardar Producto
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProductoList;
