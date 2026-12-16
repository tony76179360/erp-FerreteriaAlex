import { useEffect, useState } from 'react';
import { getUnidades, createUnidad, updateUnidad, deleteUnidad } from '../services/UnidadService';
import { Edit2, Trash2, Plus, PackageOpen, Search, Layers, CheckCircle2, XCircle, Scale } from 'lucide-react';
import SlideOver from './SlideOver';
import { toast } from 'sonner';

const UnidadList = () => {
    const [unidades, setUnidades] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState({ nombre: '', abreviatura: '', activo: true });
    const [isEditing, setIsEditing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterEstado, setFilterEstado] = useState('todos');

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getUnidades();
            setUnidades(data);
        } catch (error) {
            toast.error("Hubo un problema al cargar las unidades de medida");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const openSlideOverForCreate = () => {
        setCurrentItem({ nombre: '', abreviatura: '', activo: true });
        setIsEditing(false);
        setIsSlideOverOpen(true);
    };

    const openSlideOverForEdit = (unidad) => {
        setCurrentItem(unidad);
        setIsEditing(true);
        setIsSlideOverOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await updateUnidad(currentItem.id, currentItem);
                toast.success("Presentación actualizada correctamente");
            } else {
                await createUnidad(currentItem);
                toast.success("Presentación creada con éxito");
            }
            setIsSlideOverOpen(false);
            cargarDatos();
        } catch (error) {
            toast.error("Ocurrió un error al guardar la presentación");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Estás seguro de que deseas desactivar esta presentación?")) {
            try {
                await deleteUnidad(id);
                toast.success("Presentación desactivada");
                cargarDatos();
            } catch (error) {
                toast.error("Error al desactivar la presentación");
            }
        }
    };

    const filteredUnidades = unidades.filter(u => {
        const matchesSearch = u.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              (u.abreviatura && u.abreviatura.toLowerCase().includes(searchTerm.toLowerCase()));
        let matchesEst = true;
        if (filterEstado === 'activo') matchesEst = u.activo === true;
        if (filterEstado === 'inactivo') matchesEst = u.activo === false;
        return matchesSearch && matchesEst;
    });

    return (
        <div className="p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Unidades y Presentaciones
                        <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {filteredUnidades.length}
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Unidades base de medida y embalaje (Kilos, Metros, Cajas, Galones)</p>
                </div>
                <button 
                    onClick={openSlideOverForCreate}
                    className="group flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white px-5 py-3 rounded-xl shadow-lg shadow-emerald-500/25 font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
                >
                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" /> Nueva Presentación
                </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por nombre o abreviatura (ej: KG, MT)..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center self-end md:self-auto">
                    {[
                        { id: 'todos', label: 'Todos' },
                        { id: 'activo', label: 'Activos' },
                        { id: 'inactivo', label: 'Inactivos' }
                    ].map(estado => (
                        <button
                            key={estado.id}
                            onClick={() => setFilterEstado(estado.id)}
                            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                                filterEstado === estado.id 
                                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' 
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                            {estado.label}
                        </button>
                    ))}
                </div>
            </div>
            
            {/* Table */}
            {cargando ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                    <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando unidades...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">ID</th>
                                    <th className="p-4 font-semibold">Presentación / Nombre</th>
                                    <th className="p-4 font-semibold">Abreviatura</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredUnidades.map((unidad) => (
                                    <tr key={unidad.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4 font-mono font-bold text-slate-400 dark:text-slate-500 text-xs">#{unidad.id}</td>
                                        <td className="p-4 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                                            <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                                                <Scale className="w-4 h-4" />
                                            </div>
                                            {unidad.nombre}
                                        </td>
                                        <td className="p-4">
                                            <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1 rounded-lg text-xs font-bold font-mono border border-slate-200 dark:border-slate-700">
                                                {unidad.abreviatura || '-'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${unidad.activo ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                {unidad.activo ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-slate-400" />}
                                                {unidad.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button 
                                                    onClick={() => openSlideOverForEdit(unidad)}
                                                    className="p-2 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Editar"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(unidad.id)}
                                                    className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Desactivar"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredUnidades.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <Layers className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron presentaciones</p>
                                                <p className="text-xs text-slate-400 mt-1">Crea una nueva presentación o modifica el filtro de búsqueda.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <SlideOver 
                isOpen={isSlideOverOpen} 
                onClose={() => setIsSlideOverOpen(false)}
                title={isEditing ? "Editar Presentación" : "Nueva Presentación"}
            >
                <form onSubmit={handleSave} className="space-y-5">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombre de la Presentación *</label>
                        <input 
                            type="text" 
                            required
                            placeholder="Ej. Caja x 100, Galón, Unidad, Kilo..."
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all dark:text-slate-100 font-bold"
                            value={currentItem.nombre}
                            onChange={(e) => setCurrentItem({...currentItem, nombre: e.target.value})}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Abreviatura / Símbolo</label>
                        <input 
                            type="text" 
                            placeholder="Ej. CX100, GL, UN, KG, MT"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all dark:text-slate-100 font-bold uppercase font-mono"
                            value={currentItem.abreviatura || ''}
                            onChange={(e) => setCurrentItem({...currentItem, abreviatura: e.target.value})}
                        />
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 shadow-sm border border-emerald-200 dark:border-emerald-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                            <div className="relative flex-shrink-0">
                                <input 
                                    type="checkbox" 
                                    checked={currentItem.activo} 
                                    onChange={(e) => setCurrentItem({...currentItem, activo: e.target.checked})} 
                                    className="sr-only" 
                                />
                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.activo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.activo ? 'left-[22px]' : 'left-[2px]'}`}></div>
                            </div>
                            <div>
                                <p className={`font-bold text-sm ${currentItem.activo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>Presentación Activa</p>
                                <p className="text-[13px] text-slate-500">Permite asociar productos a esta unidad de medida.</p>
                            </div>
                        </label>
                    </div>
                    
                    <div className="pt-4 flex gap-3">
                        <button 
                            type="button"
                            onClick={() => setIsSlideOverOpen(false)}
                            className="flex-1 py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 font-bold transition-all shadow-sm text-sm"
                        >
                            Cancelar
                        </button>
                        <button 
                            type="submit"
                            className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-3 px-4 rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/25 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 text-sm"
                        >
                            {isEditing ? 'Actualizar' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </SlideOver>
        </div>
    );
};

export default UnidadList;
