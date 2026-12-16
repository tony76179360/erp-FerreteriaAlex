import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Tag, Search, Layers, CheckCircle2, XCircle, Sliders } from 'lucide-react';
import { getAtributos, createAtributo, updateAtributo, deleteAtributo } from '../services/AtributoService';
import { toast } from 'sonner';

const AtributoList = () => {
    const [atributos, setAtributos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentItem, setCurrentItem] = useState({ nombre: '', activo: true });
    const [searchTerm, setSearchTerm] = useState('');
    const [filterEstado, setFilterEstado] = useState('todos');

    useEffect(() => {
        cargarAtributos();
    }, []);

    const cargarAtributos = async () => {
        setCargando(true);
        try {
            const data = await getAtributos();
            setAtributos(data);
        } catch (error) {
            toast.error("Error al cargar atributos");
        } finally {
            setCargando(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setCurrentItem({
            ...currentItem,
            [name]: type === 'checkbox' ? checked : value
        });
    };

    const openSlideOverForCreate = () => {
        setCurrentItem({ nombre: '', activo: true });
        setIsEditing(false);
        setIsSlideOverOpen(true);
    };

    const openSlideOverForEdit = (atributo) => {
        setCurrentItem(atributo);
        setIsEditing(true);
        setIsSlideOverOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await updateAtributo(currentItem.id, currentItem);
                toast.success("Atributo actualizado correctamente");
            } else {
                await createAtributo(currentItem);
                toast.success("Atributo creado con éxito");
            }
            setIsSlideOverOpen(false);
            cargarAtributos();
        } catch (error) {
            toast.error("Error al guardar atributo");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Estás seguro de que deseas desactivar este atributo?")) {
            try {
                await deleteAtributo(id);
                toast.success("Atributo desactivado");
                cargarAtributos();
            } catch (error) {
                toast.error("Error al eliminar atributo");
            }
        }
    };

    const filteredAtributos = atributos.filter(a => {
        const matchesSearch = a.nombre.toLowerCase().includes(searchTerm.toLowerCase());
        let matchesEst = true;
        if (filterEstado === 'activo') matchesEst = a.activo === true;
        if (filterEstado === 'inactivo') matchesEst = a.activo === false;
        return matchesSearch && matchesEst;
    });

    return (
        <div className="p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Atributos Dinámicos
                        <span className="bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {filteredAtributos.length}
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Configura las propiedades variables de los productos (Material, Rosca, Diámetro, Voltaje)</p>
                </div>
                <button 
                    onClick={openSlideOverForCreate}
                    className="group flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white px-5 py-3 rounded-xl shadow-lg shadow-amber-500/25 font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
                >
                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" /> Nuevo Atributo
                </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-amber-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por nombre de atributo..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-amber-500/15 focus:border-amber-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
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
                                ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm' 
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
                    <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando atributos...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">ID</th>
                                    <th className="p-4 font-semibold">Nombre del Atributo</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredAtributos.map((atributo) => (
                                    <tr key={atributo.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4 font-mono font-bold text-slate-400 dark:text-slate-500 text-xs">#{atributo.id}</td>
                                        <td className="p-4 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                                            <div className="p-2 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
                                                <Sliders className="w-4 h-4" />
                                            </div>
                                            {atributo.nombre}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${atributo.activo ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                {atributo.activo ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-slate-400" />}
                                                {atributo.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button 
                                                    onClick={() => openSlideOverForEdit(atributo)}
                                                    className="p-2 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Editar"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(atributo.id)}
                                                    className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Desactivar"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredAtributos.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <Layers className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron atributos</p>
                                                <p className="text-xs text-slate-400 mt-1">Crea un nuevo atributo o modifica el filtro de búsqueda.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SlideOver */}
            {isSlideOverOpen && (
                <div className="fixed inset-0 z-50 overflow-hidden">
                    <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity" onClick={() => setIsSlideOverOpen(false)} />
                    <div className="absolute inset-y-0 right-0 w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 border-l border-slate-200/80 dark:border-slate-800">
                        {/* Header */}
                        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 to-amber-950 dark:from-slate-950 dark:to-slate-900 border-b border-slate-800 flex items-center justify-between shadow-sm">
                            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2.5">
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                {isEditing ? 'Editar Atributo' : 'Nuevo Atributo'}
                            </h2>
                            <button onClick={() => setIsSlideOverOpen(false)} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-all active:scale-95">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                            <form id="atributo-form" onSubmit={handleSave} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombre del Atributo *</label>
                                    <input 
                                        type="text" 
                                        name="nombre" 
                                        value={currentItem.nombre} 
                                        onChange={handleInputChange} 
                                        className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-amber-500/15 focus:border-amber-500 outline-none transition-all dark:text-slate-100 font-bold"
                                        required 
                                        placeholder="Ej. Material, Diámetro, Rosca, Voltaje..."
                                    />
                                </div>

                                <div className="bg-slate-50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                                    <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 shadow-sm border border-emerald-200 dark:border-emerald-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                                        <div className="relative flex-shrink-0">
                                            <input 
                                                type="checkbox" 
                                                id="activo" 
                                                name="activo" 
                                                checked={currentItem.activo} 
                                                onChange={handleInputChange} 
                                                className="sr-only" 
                                            />
                                            <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.activo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                            <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.activo ? 'left-[22px]' : 'left-[2px]'}`}></div>
                                        </div>
                                        <div>
                                            <p className={`font-bold text-sm ${currentItem.activo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>Atributo Activo</p>
                                            <p className="text-[13px] text-slate-500">Permite asociar este atributo a los productos.</p>
                                        </div>
                                    </label>
                                </div>
                            </form>
                        </div>

                        {/* Footer */}
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md flex gap-3">
                            <button onClick={() => setIsSlideOverOpen(false)} className="flex-1 py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 font-bold transition-all shadow-sm text-sm">
                                Cancelar
                            </button>
                            <button type="submit" form="atributo-form" className="flex-1 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white py-3 px-4 rounded-xl font-bold transition-all shadow-lg shadow-amber-500/25 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 text-sm">
                                {isEditing ? 'Actualizar' : 'Guardar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AtributoList;
