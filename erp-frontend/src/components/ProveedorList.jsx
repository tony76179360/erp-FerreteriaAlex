import { useEffect, useState } from 'react';
import { getProveedores, createSocioNegocio, updateSocioNegocio, deleteSocioNegocio } from '../services/SocioNegocioService';
import { Edit2, Trash2, Plus, Truck, Search, Phone, Mail, Building2, User, CheckCircle2, XCircle, Layers } from 'lucide-react';
import SlideOver from './SlideOver';
import { toast } from 'sonner';

const ProveedorList = () => {
    const [proveedores, setProveedores] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState({
        codigo: '',
        tipoPersona: 'PJ',
        tipoDocumento: 'RUC',
        numeroDocumento: '',
        nombres: '',
        apellidos: '',
        razonSocial: '',
        direccion: '',
        telefono: '',
        correo: '',
        esProveedor: true,
        esCliente: false,
        activo: true
    });
    const [isEditing, setIsEditing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterEstado, setFilterEstado] = useState('todos');
    const [filterTipoPersona, setFilterTipoPersona] = useState('todos');

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getProveedores();
            setProveedores(data);
        } catch (error) {
            toast.error("Hubo un problema al cargar los proveedores");
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const openSlideOverForCreate = () => {
        setCurrentItem({
            codigo: '',
            tipoPersona: 'PJ',
            tipoDocumento: 'RUC',
            numeroDocumento: '',
            nombres: '',
            apellidos: '',
            razonSocial: '',
            direccion: '',
            telefono: '',
            correo: '',
            esProveedor: true,
            esCliente: false,
            activo: true
        });
        setIsEditing(false);
        setIsSlideOverOpen(true);
    };

    const openSlideOverForEdit = (proveedor) => {
        setCurrentItem({
            ...proveedor,
            tipoPersona: proveedor.tipoPersona || 'PJ',
            tipoDocumento: proveedor.tipoDocumento || 'RUC'
        });
        setIsEditing(true);
        setIsSlideOverOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await updateSocioNegocio(currentItem.id, currentItem);
                toast.success("Proveedor actualizado correctamente");
            } else {
                await createSocioNegocio(currentItem);
                toast.success("Proveedor creado con éxito");
            }
            setIsSlideOverOpen(false);
            cargarDatos();
        } catch (error) {
            toast.error("Ocurrió un error al guardar el proveedor");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Estás seguro de que deseas desactivar este proveedor?")) {
            try {
                await deleteSocioNegocio(id);
                toast.success("Proveedor desactivado");
                cargarDatos();
            } catch (error) {
                toast.error("Error al desactivar el proveedor");
            }
        }
    };

    const handleReactivar = async (proveedor) => {
        try {
            await updateSocioNegocio(proveedor.id, { ...proveedor, activo: true });
            toast.success("Proveedor reactivado exitosamente");
            cargarDatos();
        } catch (error) {
            toast.error("Error al reactivar el proveedor");
        }
    };

    const getNombreMostrar = (prov) => {
        if (prov.razonSocial) return prov.razonSocial;
        return `${prov.nombres || ''} ${prov.apellidos || ''}`.trim();
    };

    const filteredProveedores = proveedores.filter(p => {
        const nombreCompleto = getNombreMostrar(p).toLowerCase();
        const doc = (p.numeroDocumento || '').toLowerCase();
        const cod = (p.codigo || '').toLowerCase();
        const term = searchTerm.toLowerCase();

        const matchesSearch = nombreCompleto.includes(term) || doc.includes(term) || cod.includes(term);
        
        let matchesEst = true;
        if (filterEstado === 'activo') matchesEst = p.activo === true;
        if (filterEstado === 'inactivo') matchesEst = p.activo === false;

        let matchesTipo = true;
        if (filterTipoPersona === 'PN') matchesTipo = p.tipoPersona === 'PN';
        if (filterTipoPersona === 'PJ') matchesTipo = p.tipoPersona === 'PJ';

        return matchesSearch && matchesEst && matchesTipo;
    });

    return (
        <div className="p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Red de Proveedores
                        <span className="bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {filteredProveedores.length}
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Socios estratégicos y distribuidores mayoristas</p>
                </div>
                <button 
                    onClick={openSlideOverForCreate}
                    className="group flex items-center gap-2 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800 text-white px-5 py-3 rounded-xl shadow-lg shadow-sky-500/25 font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
                >
                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" /> Nuevo Proveedor
                </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-sky-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar proveedor por razón social, RUC o código..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="flex flex-wrap gap-2 w-full md:w-auto self-end md:self-auto">
                    {/* Filter Tipo Persona */}
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center">
                        {[
                            { id: 'todos', label: 'Todos' },
                            { id: 'PJ', label: 'Empresas' },
                            { id: 'PN', label: 'Personas' }
                        ].map(tipo => (
                            <button
                                key={tipo.id}
                                onClick={() => setFilterTipoPersona(tipo.id)}
                                className={`px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                                    filterTipoPersona === tipo.id 
                                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                            >
                                {tipo.label}
                            </button>
                        ))}
                    </div>

                    {/* Filter Estado */}
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center">
                        {[
                            { id: 'todos', label: 'Todos' },
                            { id: 'activo', label: 'Activos' },
                            { id: 'inactivo', label: 'Inactivos' }
                        ].map(estado => (
                            <button
                                key={estado.id}
                                onClick={() => setFilterEstado(estado.id)}
                                className={`px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                                    filterEstado === estado.id 
                                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                            >
                                {estado.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            
            {/* Table */}
            {cargando ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                    <div className="w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando proveedores...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">Código</th>
                                    <th className="p-4 font-semibold">RUC / Documento</th>
                                    <th className="p-4 font-semibold">Proveedor / Razón Social</th>
                                    <th className="p-4 font-semibold">Contacto</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredProveedores.map((proveedor) => (
                                    <tr key={proveedor.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4">
                                            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-slate-200 dark:border-slate-700">
                                                {proveedor.codigo || `PRV-${proveedor.id}`}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-400 px-2 py-0.5 rounded-md text-xs font-bold font-mono border border-sky-200/50 dark:border-sky-500/20">
                                                    {proveedor.tipoDocumento}
                                                </span>
                                                <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono text-xs">
                                                    {proveedor.numeroDocumento}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-xl ${proveedor.tipoPersona === 'PJ' ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'}`}>
                                                    {proveedor.tipoPersona === 'PJ' ? <Building2 className="w-4 h-4" /> : <User className="w-4 h-4" />}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                        {getNombreMostrar(proveedor)}
                                                    </div>
                                                    {proveedor.direccion && (
                                                        <div className="text-slate-400 text-xs truncate max-w-xs mt-0.5">
                                                            {proveedor.direccion}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-xs font-medium text-slate-500 dark:text-slate-400 space-y-1">
                                            {proveedor.telefono && (
                                                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                                                    <span>{proveedor.telefono}</span>
                                                </div>
                                            )}
                                            {proveedor.correo && (
                                                <div className="flex items-center gap-1.5 text-slate-500">
                                                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                                                    <span className="truncate max-w-[180px]">{proveedor.correo}</span>
                                                </div>
                                            )}
                                            {!proveedor.telefono && !proveedor.correo && (
                                                <span className="text-slate-400 italic">Sin datos de contacto</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${proveedor.activo ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                {proveedor.activo ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-slate-400" />}
                                                {proveedor.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button 
                                                    onClick={() => openSlideOverForEdit(proveedor)}
                                                    className="p-2 text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-900/30 hover:bg-sky-600 hover:text-white dark:hover:bg-sky-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Editar"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                {proveedor.activo ? (
                                                    <button 
                                                        onClick={() => handleDelete(proveedor.id)}
                                                        className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                        title="Desactivar"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                ) : (
                                                    <button 
                                                        onClick={() => handleReactivar(proveedor)}
                                                        className="p-2 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                        title="Reactivar Proveedor"
                                                    >
                                                        <CheckCircle2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredProveedores.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <Truck className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron proveedores</p>
                                                <p className="text-xs text-slate-400 mt-1">Ajusta los filtros o registra un nuevo proveedor.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SlideOver Form */}
            <SlideOver 
                isOpen={isSlideOverOpen} 
                onClose={() => setIsSlideOverOpen(false)} 
                title={isEditing ? "Editar Proveedor" : "Nuevo Proveedor"}
            >
                <form onSubmit={handleSave} className="space-y-5">
                    {/* Tipo Persona Segmented Toggle */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Tipo de Proveedor</label>
                        <div className="p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex gap-1">
                            <button
                                type="button"
                                onClick={() => setCurrentItem({ ...currentItem, tipoPersona: 'PJ', tipoDocumento: 'RUC' })}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                    currentItem.tipoPersona === 'PJ'
                                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <Building2 className="w-4 h-4" /> Empresa (PJ)
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentItem({ ...currentItem, tipoPersona: 'PN', tipoDocumento: 'DNI' })}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                    currentItem.tipoPersona === 'PN'
                                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <User className="w-4 h-4" /> Persona Natural
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Código</label>
                            <input 
                                type="text" 
                                required
                                placeholder="Ej: PRV-001"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold font-mono"
                                value={currentItem.codigo}
                                onChange={(e) => setCurrentItem({...currentItem, codigo: e.target.value})}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Tipo Documento</label>
                            <select 
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold"
                                value={currentItem.tipoDocumento}
                                onChange={(e) => setCurrentItem({...currentItem, tipoDocumento: e.target.value})}
                            >
                                <option value="RUC">RUC</option>
                                <option value="DNI">DNI</option>
                                <option value="CE">Carnet Extranjería (CE)</option>
                                <option value="PAS">Pasaporte</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nº de Documento (RUC/DNI) *</label>
                        <input 
                            type="text" 
                            required
                            placeholder="Ej. 20123456789"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold font-mono"
                            value={currentItem.numeroDocumento}
                            onChange={(e) => setCurrentItem({...currentItem, numeroDocumento: e.target.value})}
                        />
                    </div>

                    {currentItem.tipoPersona === 'PJ' ? (
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Razón Social *</label>
                            <input 
                                type="text" 
                                required={currentItem.tipoPersona === 'PJ'}
                                placeholder="Ej. Distribuidora Ferretera Nacional S.A.C."
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold"
                                value={currentItem.razonSocial}
                                onChange={(e) => setCurrentItem({...currentItem, razonSocial: e.target.value})}
                            />
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombres *</label>
                                <input 
                                    type="text" 
                                    required={currentItem.tipoPersona === 'PN'}
                                    placeholder="Ej. Juan Carlos"
                                    className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold"
                                    value={currentItem.nombres}
                                    onChange={(e) => setCurrentItem({...currentItem, nombres: e.target.value})}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Apellidos *</label>
                                <input 
                                    type="text" 
                                    required={currentItem.tipoPersona === 'PN'}
                                    placeholder="Ej. Torres Vega"
                                    className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-bold"
                                    value={currentItem.apellidos}
                                    onChange={(e) => setCurrentItem({...currentItem, apellidos: e.target.value})}
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Dirección Fiscal / Almacén</label>
                        <input 
                            type="text" 
                            placeholder="Ej. Carretera Central Km 4.5, Ate"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-medium"
                            value={currentItem.direccion}
                            onChange={(e) => setCurrentItem({...currentItem, direccion: e.target.value})}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Teléfono / Celular</label>
                            <input 
                                type="text" 
                                placeholder="Ej. (01) 456-7890 / 998877665"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-medium"
                                value={currentItem.telefono}
                                onChange={(e) => setCurrentItem({...currentItem, telefono: e.target.value})}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Correo de Ventas / Contacto</label>
                            <input 
                                type="email" 
                                placeholder="ventas@proveedor.com"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 outline-none transition-all dark:text-slate-100 font-medium"
                                value={currentItem.correo}
                                onChange={(e) => setCurrentItem({...currentItem, correo: e.target.value})}
                            />
                        </div>
                    </div>

                    {/* Toggle Activo */}
                    <div className="bg-slate-50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 shadow-sm border border-emerald-200 dark:border-emerald-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                            <div className="relative flex-shrink-0">
                                <input
                                    id="activo"
                                    type="checkbox"
                                    className="sr-only"
                                    checked={currentItem.activo}
                                    onChange={(e) => setCurrentItem({...currentItem, activo: e.target.checked})}
                                />
                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.activo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.activo ? 'left-[22px]' : 'left-[2px]'}`}></div>
                            </div>
                            <div>
                                <p className={`font-bold text-sm ${currentItem.activo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>Proveedor Activo</p>
                                <p className="text-[13px] text-slate-500">Permite registrar compras y órdenes con este proveedor.</p>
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
                            className="flex-1 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800 text-white py-3 px-4 rounded-xl font-bold transition-all shadow-lg shadow-sky-500/25 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 text-sm"
                        >
                            {isEditing ? 'Actualizar' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </SlideOver>
        </div>
    );
};

export default ProveedorList;
