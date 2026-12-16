import React, { useState, useEffect } from 'react';
import { 
    X, Layers, Search, CheckCircle2, Clock, AlertTriangle, 
    FileText, Building2, Receipt, Calendar, DollarSign, 
    CheckSquare, Square, ChevronDown, ChevronUp, Printer, 
    Eye, Loader2, Sparkles, User, ArrowRight, ShieldCheck
} from 'lucide-react';
import { 
    getClientesConNotasPendientes, 
    getNotasPendientesPorCliente, 
    consolidarNotasVenta,
    getVentaById
} from '../services/VentaService';
import { toast } from 'sonner';
import { EMPRESA_DEMO } from '../config/demo';
import { esFacturaBajoMinimo, MSJ_FACTURA_MINIMO, MIN_FACTURA_SOLES } from '../utils/facturaUtils';
import { getDefaultsConsolidacion } from '../utils/consolidacionDefaults';

export default function ModalFacturacionConsolidada({ 
    isOpen, 
    onClose, 
    onSuccess, 
    clientePreseleccionado = null,
    onVerVenta,
    onImprimirVenta
}) {
    // Clientes y selección
    const [clientes, setClientes] = useState([]);
    const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
    const [loadingClientes, setLoadingClientes] = useState(false);
    const [busquedaCliente, setBusquedaCliente] = useState('');

    // Notas de venta del cliente
    const [notas, setNotas] = useState([]);
    const [loadingNotas, setLoadingNotas] = useState(false);
    const [selectedNotaIds, setSelectedNotaIds] = useState(new Set());
    const [expandedNotaIds, setExpandedNotaIds] = useState(new Set());

    // Configuración de Factura
    const [tipoComprobante, setTipoComprobante] = useState('FACTURA');
    const [condicionPago, setCondicionPago] = useState('CREDITO');
    const [medioPago, setMedioPago] = useState('EFECTIVO');
    const [diasCredito, setDiasCredito] = useState(30);
    const [agrupamiento, setAgrupamiento] = useState('AGRUPADO');
    const [observacionesExtra, setObservacionesExtra] = useState('');
    const [procesando, setProcesando] = useState(false);

    // Resultado de éxito
    const [facturaEmitida, setFacturaEmitida] = useState(null);
    const documentoClienteSeleccionado = clienteSeleccionado?.numeroDocumento;

    // Solo precargar al abrir o cambiar de cliente; no sobrescribir lo que edite el usuario.
    useEffect(() => {
        if (!isOpen) return;
        const defaults = getDefaultsConsolidacion(documentoClienteSeleccionado);
        setDiasCredito(defaults.diasCredito);
        setObservacionesExtra(defaults.observacionesExtra);
    }, [isOpen, documentoClienteSeleccionado]);

    // Cargar clientes con notas pendientes al abrir
    useEffect(() => {
        if (isOpen) {
            setFacturaEmitida(null);
            setCondicionPago('CREDITO');
            setMedioPago('EFECTIVO');
            cargarClientes();
        }
    }, [isOpen]);

    // Preseleccionar cliente si viene como prop
    useEffect(() => {
        if (clientePreseleccionado && isOpen) {
            setClienteSeleccionado(clientePreseleccionado);
            cargarNotasCliente(clientePreseleccionado.id);
        }
    }, [clientePreseleccionado, isOpen]);

    const cargarClientes = async () => {
        setLoadingClientes(true);
        try {
            const data = await getClientesConNotasPendientes();
            setClientes(data || []);
            // Si no hay cliente seleccionado pero sólo hay 1 cliente con notas, preseleccionarlo
            if (!clienteSeleccionado && data && data.length === 1) {
                seleccionarCliente(data[0]);
            }
        } catch (error) {
            console.error('Error cargando clientes con notas pendientes:', error);
            toast.error('No se pudo cargar la lista de clientes con notas pendientes');
        } finally {
            setLoadingClientes(false);
        }
    };

    const cargarNotasCliente = async (clienteId) => {
        setLoadingNotas(true);
        try {
            const data = await getNotasPendientesPorCliente(clienteId);
            setNotas(data || []);
            // Por defecto seleccionar todas las notas pendientes
            const todosIds = new Set((data || []).map(n => n.id));
            setSelectedNotaIds(todosIds);
            // Sugerir el medio de pago usado en las notas (evita que quede como Efectivo)
            const medioSugerido = (data || [])
                .map(n => (n.medioPago || '').toUpperCase())
                .find(m => m && m !== 'CREDITO' && m !== 'CONTADO');
            if (medioSugerido) setMedioPago(medioSugerido);
        } catch (error) {
            console.error('Error cargando notas de venta del cliente:', error);
            toast.error('Error al cargar las notas de venta del cliente');
        } finally {
            setLoadingNotas(false);
        }
    };

    const seleccionarCliente = (cliente) => {
        setClienteSeleccionado(cliente);
        // Validar tipo de documento: Si no es RUC, cambiar por defecto a BOLETA
        if (cliente.tipoDocumento === 'RUC') {
            setTipoComprobante('FACTURA');
        } else {
            setTipoComprobante('BOLETA');
        }
        cargarNotasCliente(cliente.id);
    };

    const toggleSelectNota = (id) => {
        const next = new Set(selectedNotaIds);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        setSelectedNotaIds(next);
    };

    const toggleSelectAll = () => {
        if (selectedNotaIds.size === notas.length) {
            setSelectedNotaIds(new Set());
        } else {
            setSelectedNotaIds(new Set(notas.map(n => n.id)));
        }
    };

    const toggleExpandNota = (id) => {
        const next = new Set(expandedNotaIds);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        setExpandedNotaIds(next);
    };

    // Cálculos en vivo de las notas seleccionadas
    const notasSeleccionadas = notas.filter(n => selectedNotaIds.has(n.id));
    const totalMonto = notasSeleccionadas.reduce((acc, n) => acc + (Number(n.total) || 0), 0);
    const subtotalCalculado = totalMonto / 1.18;
    const igvCalculado = totalMonto - subtotalCalculado;

    // Conteo de ítems totales
    const totalItems = notasSeleccionadas.reduce((acc, n) => acc + (n.detalles?.length || 0), 0);

    // Clientes filtrados por buscador
    const clientesFiltrados = clientes.filter(c => {
        const term = busquedaCliente.toLowerCase();
        return (c.nombre || '').toLowerCase().includes(term) || 
               (c.numeroDocumento || '').includes(term);
    });

    const handleEmitirFacturaConsolidada = async () => {
        if (!clienteSeleccionado) {
            toast.warning('Por favor selecciona un cliente');
            return;
        }

        if (selectedNotaIds.size === 0) {
            toast.warning('Debes marcar al menos una Nota de Venta para facturar');
            return;
        }

        if (tipoComprobante === 'FACTURA' && clienteSeleccionado.tipoDocumento !== 'RUC') {
            toast.error('Para emitir FACTURA el cliente debe tener RUC (11 dígitos). Cambia a Boleta o asigna un RUC.');
            return;
        }

        if (esFacturaBajoMinimo(tipoComprobante, totalMonto)) {
            toast.error(MSJ_FACTURA_MINIMO);
            return;
        }

        setProcesando(true);
        try {
            const payload = {
                clienteId: clienteSeleccionado.id,
                notaVentaIds: Array.from(selectedNotaIds),
                tipoComprobante,
                condicionPago,
                medioPago,
                diasCredito: condicionPago === 'CREDITO' ? Number(diasCredito) : null,
                agrupamiento,
                observaciones: observacionesExtra
            };

            const response = await consolidarNotasVenta(payload);
            setFacturaEmitida(response);
            toast.success(`¡${tipoComprobante} ${response.numeroComprobante || ''} emitida con éxito!`);
            
            if (onSuccess) {
                onSuccess(response);
            }
        } catch (error) {
            console.error('Error al consolidar notas:', error);
            const msg = error.response?.data?.message || error.response?.data || error.message || 'Error al procesar la consolidación';
            toast.error('No se pudo emitir la factura consolidada: ' + msg);
        } finally {
            setProcesando(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
                
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-50 via-white to-slate-50 dark:from-slate-900/50 dark:via-slate-900 dark:to-slate-900/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                            <Layers className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                                    Facturación Consolidada de Notas de Venta
                                </h2>
                                <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
                                    Cierre Mensual
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Agrupa despachos acumulados en 1 sola Factura Electrónica SUNAT sin duplicar la salida de inventario
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">

                    {/* VISTA DE ÉXITO TRAS EMISIÓN */}
                    {facturaEmitida ? (
                        <div className="py-8 px-4 text-center max-w-lg mx-auto space-y-5 animate-in zoom-in-95 duration-200">
                            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                                <CheckCircle2 className="w-9 h-9" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                                    ¡Factura Consolidada Emitida!
                                </h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                    Se ha emitido el comprobante oficial y las notas de venta asociadas han quedado canjeadas.
                                </p>
                            </div>

                            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 text-left space-y-2 text-xs">
                                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                                    <span className="text-slate-500">Comprobante SUNAT:</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100 font-mono text-sm">
                                        {facturaEmitida.tipoComprobante} {facturaEmitida.numeroComprobante}
                                    </span>
                                </div>
                                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                                    <span className="text-slate-500">Cliente:</span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                                        {facturaEmitida.clienteNombre || clienteSeleccionado?.nombre}
                                    </span>
                                </div>
                                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                                    <span className="text-slate-500">Notas de Venta Canjeadas:</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {selectedNotaIds.size} notas agrupadas
                                    </span>
                                </div>
                                <div className="flex justify-between py-1 text-sm font-bold pt-2">
                                    <span className="text-slate-700 dark:text-slate-300">Total Facturado:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-mono text-base">
                                        S/ {Number(facturaEmitida.total || 0).toFixed(2)}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                                {onVerVenta && (
                                    <button
                                        onClick={() => {
                                            onClose();
                                            onVerVenta(facturaEmitida.id);
                                        }}
                                        className="px-4 py-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-colors flex items-center gap-2"
                                    >
                                        <Eye className="w-4 h-4" /> Ver Detalle Factura
                                    </button>
                                )}
                                {onImprimirVenta && (
                                    <button
                                        onClick={() => {
                                            onClose();
                                            onImprimirVenta(facturaEmitida.id, 'A4');
                                        }}
                                        className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-2 shadow-sm"
                                    >
                                        <Printer className="w-4 h-4" /> Imprimir Factura A4
                                    </button>
                                )}
                                <button
                                    onClick={onClose}
                                    className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors"
                                >
                                    Cerrar
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* VISTA PRINCIPAL DE CONSOLIDACIÓN */
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

                            {/* COLUMNA IZQUIERDA (7 cols): Selección de Cliente y Notas */}
                            <div className="lg:col-span-7 space-y-4">
                                
                                {/* 1. SELECTOR DE CLIENTE */}
                                <div className="bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wider">
                                            <Building2 className="w-4 h-4 text-indigo-500" />
                                            1. Cliente con Notas Acumuladas
                                        </label>
                                        {clienteSeleccionado && (
                                            <button 
                                                onClick={() => {
                                                    setClienteSeleccionado(null);
                                                    setNotas([]);
                                                    setSelectedNotaIds(new Set());
                                                }}
                                                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                                            >
                                                Cambiar cliente
                                            </button>
                                        )}
                                    </div>

                                    {!clienteSeleccionado ? (
                                        <div className="space-y-3">
                                            <div className="relative">
                                                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                                                <input
                                                    type="text"
                                                    placeholder="Buscar por RUC o Razón Social..."
                                                    value={busquedaCliente}
                                                    onChange={(e) => setBusquedaCliente(e.target.value)}
                                                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-indigo-500"
                                                />
                                            </div>

                                            {loadingClientes ? (
                                                <div className="py-6 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                                                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                                    Cargando clientes con notas pendientes...
                                                </div>
                                            ) : clientesFiltrados.length === 0 ? (
                                                <div className="py-6 text-center text-slate-400 bg-white dark:bg-slate-900/60 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4">
                                                    <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                                        No hay clientes con Notas de Venta pendientes de cobro para facturar.
                                                    </p>
                                                    <p className="text-[11px] text-slate-400 mt-1">
                                                        Al emitir Notas de Venta por cobrar (a crédito) en el POS para tus clientes recurrentes, aparecerán aquí para el cierre mensual.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="max-h-48 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                                                    {clientesFiltrados.map(c => (
                                                        <div
                                                            key={c.id}
                                                            onClick={() => seleccionarCliente(c)}
                                                            className="p-3 bg-white dark:bg-slate-900 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 rounded-xl border border-slate-200/80 dark:border-slate-800 cursor-pointer transition-all flex items-center justify-between group"
                                                        >
                                                            <div>
                                                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                                                                    {c.nombre}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                                                                    <span>{c.tipoDocumento || 'DOC'}: {c.numeroDocumento}</span>
                                                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                                                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                                                                        {c.cantidadNotas} {c.cantidadNotas === 1 ? 'nota' : 'notas'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
                                                                    S/ {Number(c.totalAcumulado || 0).toFixed(2)}
                                                                </div>
                                                                <span className="text-[10px] text-slate-400 font-medium">acumulado</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 flex items-center justify-center font-bold text-sm">
                                                    {clienteSeleccionado.tipoDocumento === 'RUC' ? 'RUC' : 'CLI'}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-xs text-slate-800 dark:text-slate-100">
                                                        {clienteSeleccionado.nombre}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400 font-mono">
                                                        {clienteSeleccionado.tipoDocumento}: {clienteSeleccionado.numeroDocumento}
                                                        {clienteSeleccionado.direccion && (
                                                            <span className="ml-2 text-slate-400 truncate max-w-xs inline-block align-bottom">
                                                                • {clienteSeleccionado.direccion}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                Seleccionado
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* 2. LISTADO DE NOTAS DE VENTA DEL CLIENTE */}
                                {clienteSeleccionado && (
                                    <div className="bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wider">
                                                <Receipt className="w-4 h-4 text-emerald-500" />
                                                2. Notas de Venta Pendientes de Cobro ({notas.length})
                                            </label>
                                            {notas.length > 0 && (
                                                <button
                                                    onClick={toggleSelectAll}
                                                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                                                >
                                                    {selectedNotaIds.size === notas.length ? (
                                                        <>
                                                            <CheckSquare className="w-3.5 h-3.5" /> Desmarcar todas
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Square className="w-3.5 h-3.5" /> Seleccionar todas
                                                        </>
                                                    )}
                                                </button>
                                            )}
                                        </div>

                                        {loadingNotas ? (
                                            <div className="py-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                                                <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                                                Cargando comprobantes...
                                            </div>
                                        ) : notas.length === 0 ? (
                                            <div className="py-6 text-center text-slate-400 text-xs bg-white dark:bg-slate-900 rounded-xl p-4">
                                                Este cliente no tiene Notas de Venta pendientes de cobro para facturar.
                                            </div>
                                        ) : (
                                            <div className="max-h-80 overflow-y-auto space-y-2 custom-scrollbar pr-1">
                                                {notas.map(n => {
                                                    const isChecked = selectedNotaIds.has(n.id);
                                                    const isExpanded = expandedNotaIds.has(n.id);
                                                    return (
                                                        <div 
                                                            key={n.id}
                                                            className={`p-3 bg-white dark:bg-slate-900 rounded-xl border transition-all ${
                                                                isChecked 
                                                                    ? 'border-emerald-300 dark:border-emerald-800/80 shadow-sm bg-emerald-50/20 dark:bg-emerald-950/20' 
                                                                    : 'border-slate-200 dark:border-slate-800 opacity-60'
                                                            }`}
                                                        >
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center gap-3">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        onChange={() => toggleSelectNota(n.id)}
                                                                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                                                    />
                                                                    <div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-100">
                                                                                {n.numeroComprobante || `ID: ${n.id}`}
                                                                            </span>
                                                                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                                                                <Calendar className="w-3 h-3" />
                                                                                {new Date(n.fecha).toLocaleDateString('es-PE')}
                                                                            </span>
                                                                        </div>
                                                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                                            {n.detalles?.length || 0} productos incluidos
                                                                            {n.observaciones && ` • ${n.observaciones}`}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div className="flex items-center gap-3">
                                                                    <div className="text-right">
                                                                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                                                                            S/ {Number(n.total || 0).toFixed(2)}
                                                                        </div>
                                                                        <div className="flex items-center justify-end gap-1.5 mt-0.5">
                                                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                                                                Por Cobrar
                                                                            </span>
                                                                            <span className="text-[10px] text-slate-400 font-medium">
                                                                                {n.medioPago || 'Crédito'}
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    <button
                                                                        onClick={() => toggleExpandNota(n.id)}
                                                                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
                                                                        title="Ver detalle de productos"
                                                                    >
                                                                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Desplegable de productos de esta nota */}
                                                            {isExpanded && n.detalles && n.detalles.length > 0 && (
                                                                <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-[11px] space-y-1 bg-slate-50/50 dark:bg-slate-800/30 p-2 rounded-lg">
                                                                    {n.detalles.map((d, idx) => (
                                                                        <div key={idx} className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                                                                            <span className="truncate max-w-[280px]">
                                                                                <span className="font-bold text-slate-800 dark:text-slate-200">{Number(d.cantidad || 0)}x</span> {d.productoNombre}
                                                                            </span>
                                                                            <span className="font-mono font-medium">
                                                                                S/ {Number(d.subtotal || (d.cantidad * d.precioUnitario) || 0).toFixed(2)}
                                                                            </span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* COLUMNA DERECHA (5 cols): Configuración de Factura y Totalizador */}
                            <div className="lg:col-span-5 space-y-4">
                                
                                {/* CONFIGURACIÓN DE FACTURA */}
                                <div className="bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3.5">
                                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                                        3. Configuración de Factura SUNAT
                                    </label>

                                    {/* Tipo de Comprobante */}
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                            Comprobante a emitir
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setTipoComprobante('FACTURA')}
                                                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                                    tipoComprobante === 'FACTURA'
                                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                <Building2 className="w-3.5 h-3.5" /> Factura Electrónica
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTipoComprobante('BOLETA')}
                                                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                                    tipoComprobante === 'BOLETA'
                                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                <FileText className="w-3.5 h-3.5" /> Boleta de Venta
                                            </button>
                                        </div>
                                    </div>

                                    {/* Condición y Medio de Pago */}
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                                Condición de Pago
                                            </label>
                                            <select
                                                value={condicionPago}
                                                onChange={(e) => setCondicionPago(e.target.value)}
                                                className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none focus:border-indigo-500"
                                            >
                                                <option value="CREDITO">Crédito</option>
                                                <option value="CONTADO">Contado</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                                Medio de Pago
                                            </label>
                                            <select
                                                value={medioPago}
                                                onChange={(e) => setMedioPago(e.target.value)}
                                                className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none focus:border-indigo-500"
                                            >
                                                <option value="EFECTIVO">Efectivo</option>
                                                <option value="TRANSFERENCIA">Transferencia</option>
                                                <option value="YAPE">Yape</option>
                                                <option value="PLIN">Plin</option>
                                                <option value="TARJETA">Tarjeta</option>
                                                <option value="CHEQUE">Cheque</option>
                                            </select>
                                        </div>

                                        {condicionPago === 'CREDITO' && (
                                            <div className="col-span-2">
                                                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                                    Días de Crédito
                                                </label>
                                                <select
                                                    value={diasCredito}
                                                    onChange={(e) => setDiasCredito(e.target.value)}
                                                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none focus:border-indigo-500"
                                                >
                                                    <option value={15}>15 días</option>
                                                    <option value={30}>30 días (Fin de Mes)</option>
                                                    <option value={45}>45 días</option>
                                                    <option value={60}>60 días</option>
                                                </select>
                                            </div>
                                        )}
                                    </div>

                                    {/* Modo de detalle */}
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                            Presentación de Ítems en la Factura
                                        </label>
                                        <div className="space-y-1.5 text-xs">
                                            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                <input
                                                    type="radio"
                                                    name="agrupamiento"
                                                    value="AGRUPADO"
                                                    checked={agrupamiento === 'AGRUPADO'}
                                                    onChange={() => setAgrupamiento('AGRUPADO')}
                                                    className="text-indigo-600 focus:ring-indigo-500"
                                                />
                                                <div>
                                                    <div className="font-bold text-slate-800 dark:text-slate-200">
                                                        Agrupar productos iguales (Recomendado)
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">
                                                        Suma cantidades de productos repetidos en una sola fila
                                                    </div>
                                                </div>
                                            </label>

                                            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                <input
                                                    type="radio"
                                                    name="agrupamiento"
                                                    value="DETALLADO"
                                                    checked={agrupamiento === 'DETALLADO'}
                                                    onChange={() => setAgrupamiento('DETALLADO')}
                                                    className="text-indigo-600 focus:ring-indigo-500"
                                                />
                                                <div>
                                                    <div className="font-bold text-slate-800 dark:text-slate-200">
                                                        Detallado con número de nota
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">
                                                        Mantiene cada fila indicando a qué Nota de Venta pertenece
                                                    </div>
                                                </div>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Observaciones */}
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                            Observaciones extras (Opcional)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Ej. Cierre mes Octubre / O.C. 4500..."
                                            value={observacionesExtra}
                                            onChange={(e) => setObservacionesExtra(e.target.value)}
                                            className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                </div>

                                {/* TOTALIZADOR Y BOTÓN DE EMISIÓN */}
                                <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-900 text-white p-5 rounded-2xl shadow-xl space-y-4">
                                    <div className="flex items-center justify-between pb-3 border-b border-white/10">
                                        <span className="text-xs text-indigo-200 font-semibold flex items-center gap-1.5">
                                            <Receipt className="w-4 h-4 text-emerald-400" />
                                            Liquidación a Facturar
                                        </span>
                                        <span className="text-xs bg-white/10 px-2.5 py-0.5 rounded-full font-bold">
                                            {selectedNotaIds.size} {selectedNotaIds.size === 1 ? 'nota' : 'notas'} marcadas
                                        </span>
                                    </div>

                                    <div className="space-y-1.5 text-xs text-slate-300">
                                        <div className="flex justify-between">
                                            <span>Subtotal (Op. Gravada):</span>
                                            <span className="font-mono text-white font-semibold">
                                                S/ {subtotalCalculado.toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>I.G.V. (18%):</span>
                                            <span className="font-mono text-white font-semibold">
                                                S/ {igvCalculado.toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-baseline pt-2 border-t border-white/10 text-white">
                                            <span className="text-sm font-bold">Total Oficial:</span>
                                            <span className="text-2xl font-black font-mono text-emerald-400">
                                                S/ {totalMonto.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>

                                    {esFacturaBajoMinimo(tipoComprobante, totalMonto) && (
                                        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 flex items-start gap-2 text-[11px] text-amber-200">
                                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                            <span>
                                                <strong>Factura mínima S/ {MIN_FACTURA_SOLES.toFixed(2)}.</strong> Selecciona más notas o cambia el comprobante a BOLETA.
                                            </span>
                                        </div>
                                    )}

                                    {/* Alerta de protección de inventario */}
                                    <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-3 flex items-start gap-2 text-[11px] text-emerald-200">
                                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <span>
                                            <strong>Inventario Protegido:</strong> El stock de estos productos <strong>no se volverá a descontar</strong> porque ya salió cuando se emitió cada Nota de Venta.
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={procesando || selectedNotaIds.size === 0 || !clienteSeleccionado || esFacturaBajoMinimo(tipoComprobante, totalMonto)}
                                        onClick={handleEmitirFacturaConsolidada}
                                        className="w-full py-3.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-500/30 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {procesando ? (
                                            <>
                                                <Loader2 className="w-5 h-5 animate-spin" />
                                                Procesando y firmando con SUNAT...
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-5 h-5" />
                                                Emitir {tipoComprobante} Consolidada (S/ {totalMonto.toFixed(2)})
                                            </>
                                        )}
                                    </button>
                                </div>

                            </div>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex justify-between items-center text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-slate-400" />
                        {EMPRESA_DEMO.nombreComercial} • Módulo de Ventas & Facturación Electrónica
                    </span>
                    <button
                        onClick={onClose}
                        className="font-bold text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"
                    >
                        Cerrar
                    </button>
                </div>

            </div>
        </div>
    );
}

