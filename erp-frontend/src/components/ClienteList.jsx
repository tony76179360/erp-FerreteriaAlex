import { useEffect, useState } from 'react';
import { getClientes, createSocioNegocio, updateSocioNegocio, deleteSocioNegocio } from '../services/SocioNegocioService';
import { Edit2, Trash2, Plus, Users, Search, Phone, Mail, MapPin, Building2, User, CheckCircle2, XCircle, ShieldCheck, Layers } from 'lucide-react';
import SlideOver from './SlideOver';
import { toast } from 'sonner';

const ClienteList = () => {
    const [clientes, setClientes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState({
        codigo: '',
        tipoPersona: 'PN',
        tipoDocumento: 'DNI',
        numeroDocumento: '',
        nombres: '',
        apellidos: '',
        razonSocial: '',
        direccion: '',
        telefono: '',
        correo: '',
        esProveedor: false,
        esCliente: true,
        esAgenteRetencion: false,
        activo: true
    });
    const [isEditing, setIsEditing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterEstado, setFilterEstado] = useState('todos');
    const [filterTipoPersona, setFilterTipoPersona] = useState('todos');

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const data = await getClientes();
            setClientes(data);
        } catch (error) {
            toast.error("Hubo un problema al cargar los clientes");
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
            tipoPersona: 'PN',
            tipoDocumento: 'DNI',
            numeroDocumento: '',
            nombres: '',
            apellidos: '',
            razonSocial: '',
            direccion: '',
            telefono: '',
            correo: '',
            esProveedor: false,
            esCliente: true,
            esAgenteRetencion: false,
            activo: true
        });
        setIsEditing(false);
        setIsSlideOverOpen(true);
    };

    const openSlideOverForEdit = (cliente) => {
        setCurrentItem({
            ...cliente,
            tipoPersona: cliente.tipoPersona || 'PN',
            tipoDocumento: cliente.tipoDocumento || 'DNI'
        });
        setIsEditing(true);
        setIsSlideOverOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await updateSocioNegocio(currentItem.id, currentItem);
                toast.success("Cliente actualizado correctamente");
            } else {
                await createSocioNegocio(currentItem);
                toast.success("Cliente creado con éxito");
            }
            setIsSlideOverOpen(false);
            cargarDatos();
        } catch (error) {
            toast.error("Ocurrió un error al guardar el cliente");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Estás seguro de que deseas desactivar este cliente?")) {
            try {
                await deleteSocioNegocio(id);
                toast.success("Cliente desactivado");
                cargarDatos();
            } catch (error) {
                toast.error("Error al desactivar el cliente");
            }
        }
    };

    const handleReactivar = async (cliente) => {
        try {
            await updateSocioNegocio(cliente.id, { ...cliente, activo: true });
            toast.success("Cliente reactivado exitosamente");
            cargarDatos();
        } catch (error) {
            toast.error("Error al reactivar el cliente");
        }
    };

    const getNombreMostrar = (cli) => {
        if (cli.razonSocial) return cli.razonSocial;
        return `${cli.nombres || ''} ${cli.apellidos || ''}`.trim();
    };

    const filteredClientes = clientes.filter(c => {
        const nombreCompleto = getNombreMostrar(c).toLowerCase();
        const doc = (c.numeroDocumento || '').toLowerCase();
        const cod = (c.codigo || '').toLowerCase();
        const term = searchTerm.toLowerCase();

        const matchesSearch = nombreCompleto.includes(term) || doc.includes(term) || cod.includes(term);
        
        let matchesEst = true;
        if (filterEstado === 'activo') matchesEst = c.activo === true;
        if (filterEstado === 'inactivo') matchesEst = c.activo === false;

        let matchesTipo = true;
        if (filterTipoPersona === 'PN') matchesTipo = c.tipoPersona === 'PN';
        if (filterTipoPersona === 'PJ') matchesTipo = c.tipoPersona === 'PJ';

        return matchesSearch && matchesEst && matchesTipo;
    });

    return (
        <div className="p-8 relative min-h-screen bg-gray-50/50 dark:bg-slate-950 transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Cartera de Clientes
                        <span className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            {filteredClientes.length}
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Gestión integral de clientes (Personas Naturales y Empresas)</p>
                </div>
                <button
                    onClick={openSlideOverForCreate}
                    className="group flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-3 rounded-xl shadow-lg shadow-blue-500/25 font-bold transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
                >
                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" /> Nuevo Cliente
                </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative flex-1 w-full group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        placeholder="Buscar por nombre, documento o código..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all text-sm font-medium dark:text-slate-200 placeholder-slate-400"
                    />
                </div>
                
                <div className="flex flex-wrap gap-2 w-full md:w-auto self-end md:self-auto">
                    {/* Filter Tipo Persona */}
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 items-center">
                        {[
                            { id: 'todos', label: 'Todos' },
                            { id: 'PN', label: 'Natural' },
                            { id: 'PJ', label: 'Jurídica' }
                        ].map(tipo => (
                            <button
                                key={tipo.id}
                                onClick={() => setFilterTipoPersona(tipo.id)}
                                className={`px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                                    filterTipoPersona === tipo.id 
                                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' 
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
                                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' 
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
                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando clientes...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                                    <th className="p-4 font-semibold">Código</th>
                                    <th className="p-4 font-semibold">Documento</th>
                                    <th className="p-4 font-semibold">Cliente / Razón Social</th>
                                    <th className="p-4 font-semibold">Contacto</th>
                                    <th className="p-4 font-semibold text-center">Estado</th>
                                    <th className="p-4 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {filteredClientes.map((cliente) => (
                                    <tr key={cliente.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                        <td className="p-4">
                                            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-slate-200 dark:border-slate-700">
                                                {cliente.codigo || `CLI-${cliente.id}`}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-md text-xs font-bold font-mono border border-blue-200/50 dark:border-blue-500/20">
                                                    {cliente.tipoDocumento}
                                                </span>
                                                <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono text-xs">
                                                    {cliente.numeroDocumento}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-xl ${cliente.tipoPersona === 'PJ' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'}`}>
                                                    {cliente.tipoPersona === 'PJ' ? <Building2 className="w-4 h-4" /> : <User className="w-4 h-4" />}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                        {getNombreMostrar(cliente)}
                                                    </div>
                                                    {cliente.esAgenteRetencion && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                                                            <ShieldCheck className="w-3 h-3 text-amber-500" /> Agente de Retención (3%)
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-xs font-medium text-slate-500 dark:text-slate-400 space-y-1">
                                            {cliente.telefono && (
                                                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                                                    <span>{cliente.telefono}</span>
                                                </div>
                                            )}
                                            {cliente.correo && (
                                                <div className="flex items-center gap-1.5 text-slate-500">
                                                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                                                    <span className="truncate max-w-[180px]">{cliente.correo}</span>
                                                </div>
                                            )}
                                            {!cliente.telefono && !cliente.correo && (
                                                <span className="text-slate-400 italic">Sin datos de contacto</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cliente.activo ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                {cliente.activo ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-slate-400" />}
                                                {cliente.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                <button
                                                    onClick={() => openSlideOverForEdit(cliente)}
                                                    className="p-2 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Editar"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                {cliente.activo ? (
                                                    <button
                                                        onClick={() => handleDelete(cliente.id)}
                                                        className="p-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                        title="Desactivar"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => handleReactivar(cliente)}
                                                        className="p-2 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white rounded-lg transition-all shadow-sm"
                                                        title="Reactivar Cliente"
                                                    >
                                                        <CheckCircle2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredClientes.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-16 text-center">
                                            <div className="flex flex-col items-center justify-center text-slate-400">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <Users className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-600 dark:text-slate-300">No se encontraron clientes</p>
                                                <p className="text-xs text-slate-400 mt-1">Ajusta los filtros o registra un nuevo cliente.</p>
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
                title={isEditing ? "Editar Cliente" : "Nuevo Cliente"}
            >
                <form onSubmit={handleSave} className="space-y-5">
                    {/* Tipo Persona Segmented Toggle */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Tipo de Persona</label>
                        <div className="p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex gap-1">
                            <button
                                type="button"
                                onClick={() => setCurrentItem({ ...currentItem, tipoPersona: 'PN', tipoDocumento: 'DNI' })}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                    currentItem.tipoPersona === 'PN'
                                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <User className="w-4 h-4" /> Persona Natural
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentItem({ ...currentItem, tipoPersona: 'PJ', tipoDocumento: 'RUC' })}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                    currentItem.tipoPersona === 'PJ'
                                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <Building2 className="w-4 h-4" /> Persona Jurídica
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Código</label>
                            <input
                                type="text"
                                required
                                placeholder="Ej: CLI-001"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold font-mono"
                                value={currentItem.codigo}
                                onChange={(e) => setCurrentItem({ ...currentItem, codigo: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Tipo Documento</label>
                            <select
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold"
                                value={currentItem.tipoDocumento}
                                onChange={(e) => setCurrentItem({ ...currentItem, tipoDocumento: e.target.value })}
                            >
                                <option value="DNI">DNI</option>
                                <option value="RUC">RUC</option>
                                <option value="CE">Carnet Extranjería (CE)</option>
                                <option value="PAS">Pasaporte</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nº de Documento *</label>
                        <input
                            type="text"
                            required
                            placeholder="Ej. 10000001"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold font-mono"
                            value={currentItem.numeroDocumento}
                            onChange={(e) => setCurrentItem({ ...currentItem, numeroDocumento: e.target.value })}
                        />
                    </div>

                    {currentItem.tipoPersona === 'PJ' ? (
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Razón Social *</label>
                            <input
                                type="text"
                                required={currentItem.tipoPersona === 'PJ'}
                                placeholder="Ej. Constructora del Sur S.A.C."
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold"
                                value={currentItem.razonSocial}
                                onChange={(e) => setCurrentItem({ ...currentItem, razonSocial: e.target.value })}
                            />
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombres *</label>
                                <input
                                    type="text"
                                    required={currentItem.tipoPersona === 'PN'}
                                    placeholder="Ej. Carlos Alberto"
                                    className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold"
                                    value={currentItem.nombres}
                                    onChange={(e) => setCurrentItem({ ...currentItem, nombres: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Apellidos *</label>
                                <input
                                    type="text"
                                    required={currentItem.tipoPersona === 'PN'}
                                    placeholder="Ej. Pérez Demo"
                                    className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-bold"
                                    value={currentItem.apellidos}
                                    onChange={(e) => setCurrentItem({ ...currentItem, apellidos: e.target.value })}
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Dirección</label>
                        <input
                            type="text"
                            placeholder="Ej. Av. Los Próceres 124, Lima"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium"
                            value={currentItem.direccion}
                            onChange={(e) => setCurrentItem({ ...currentItem, direccion: e.target.value })}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">Teléfono</label>
                            <input
                                type="text"
                                placeholder="Ej. 987654321"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium"
                                value={currentItem.telefono}
                                onChange={(e) => setCurrentItem({ ...currentItem, telefono: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                Correo(s) <span className="text-xs font-normal text-slate-400">(Separe con coma si son varios)</span>
                            </label>
                            <input
                                type="text"
                                placeholder="facturacion@empresa.com, pagos@empresa.com"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all dark:text-slate-100 font-medium"
                                value={currentItem.correo}
                                onChange={(e) => setCurrentItem({ ...currentItem, correo: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Toggles */}
                    <div className="bg-slate-50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 space-y-2">
                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.activo ? 'bg-emerald-50 dark:bg-emerald-500/10 shadow-sm border border-emerald-200 dark:border-emerald-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                            <div className="relative flex-shrink-0">
                                <input
                                    id="activo"
                                    type="checkbox"
                                    className="sr-only"
                                    checked={currentItem.activo}
                                    onChange={(e) => setCurrentItem({ ...currentItem, activo: e.target.checked })}
                                />
                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.activo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.activo ? 'left-[22px]' : 'left-[2px]'}`}></div>
                            </div>
                            <div>
                                <p className={`font-bold text-sm ${currentItem.activo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>Cliente Activo</p>
                                <p className="text-[13px] text-slate-500">Permite emitir comprobantes a este cliente.</p>
                            </div>
                        </label>

                        <label className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl transition-all ${currentItem.esAgenteRetencion ? 'bg-amber-50 dark:bg-amber-500/10 shadow-sm border border-amber-200 dark:border-amber-500/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'}`}>
                            <div className="relative flex-shrink-0">
                                <input
                                    id="esAgenteRetencion"
                                    type="checkbox"
                                    className="sr-only"
                                    checked={currentItem.esAgenteRetencion}
                                    onChange={(e) => setCurrentItem({ ...currentItem, esAgenteRetencion: e.target.checked })}
                                />
                                <div className={`w-11 h-6 rounded-full transition-colors ${currentItem.esAgenteRetencion ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 shadow transition-transform ${currentItem.esAgenteRetencion ? 'left-[22px]' : 'left-[2px]'}`}></div>
                            </div>
                            <div>
                                <p className={`font-bold text-sm ${currentItem.esAgenteRetencion ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>Agente de Retención</p>
                                <p className="text-[13px] text-slate-500">Aplica la retención del 3% en sus facturas.</p>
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
                            className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 px-4 rounded-xl font-bold transition-all shadow-lg shadow-blue-500/25 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 text-sm"
                        >
                            {isEditing ? 'Actualizar' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </SlideOver>
        </div>
    );
};

export default ClienteList;
