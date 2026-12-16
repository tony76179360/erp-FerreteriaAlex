import React, { useState, useEffect, useMemo } from 'react';
import { 
    Search, Filter, RefreshCw, HandCoins, CheckCircle, Clock, 
    ChevronDown, ChevronUp, User, DollarSign, ArrowUpRight, 
    Receipt, CheckCircle2, X, Wallet, ShieldCheck, Eye, 
    FileText, Calendar, ArrowDownLeft, Building2, CreditCard, 
    Sparkles, AlertCircle, History, Layers
} from 'lucide-react';
import { getVentas, getVentaById, cobrarVenta } from '../services/VentaService';
import ComprobantePrintTemplate from './ComprobantePrintTemplate';
import ModalImportarFacturaExterna from './ModalImportarFacturaExterna';
import { toast } from 'sonner';

const CuentasPorCobrar = () => {
    const [todasVentas, setTodasVentas] = useState([]);
    const [ventasPendientes, setVentasPendientes] = useState([]);
    const [ventasCobradas, setVentasCobradas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalImportarOpen, setModalImportarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('pendientes'); // 'pendientes' | 'historial'
    const [busqueda, setBusqueda] = useState('');
    const [filtroMedioPago, setFiltroMedioPago] = useState('TODOS');
    const [filtroPeriodo, setFiltroPeriodo] = useState('TODOS'); // 'TODOS' | 'HOY' | 'SEMANA' | 'MES'
    const [procesandoCobro, setProcesandoCobro] = useState(null);
    const [clienteExpandido, setClienteExpandido] = useState(null);
    const [subTabCliente, setSubTabCliente] = useState({}); // { [clienteId]: 'pendientes' | 'cobrados' }
    const [ventaParaCobrar, setVentaParaCobrar] = useState(null);
    const [medioPagoCobro, setMedioPagoCobro] = useState('EFECTIVO');
    const [ventaParaVer, setVentaParaVer] = useState(null);
    const [cargandoDetalleId, setCargandoDetalleId] = useState(null);

    const handleVerDocumento = async (venta) => {
        setCargandoDetalleId(venta.id);
        try {
            const ventaCompleta = await getVentaById(venta.id);
            setVentaParaVer(ventaCompleta || venta);
        } catch (error) {
            console.error("Error al obtener detalle de venta para visualizar comprobante:", error);
            toast.error("No se pudo cargar el detalle completo, mostrando datos generales.");
            setVentaParaVer(venta);
        } finally {
            setCargandoDetalleId(null);
        }
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getVentas();
            setTodasVentas(data);
            const ventasVigentes = data.filter(v => v.estado !== 'ANULADO' && v.estado !== 'ANULADA');
            
            // 1. Deudas activas pendientes (excluir comprobantes ya consolidados en factura oficial)
            const deudas = ventasVigentes.filter(v =>
                (v.estadoPago === 'PENDIENTE' || v.estadoPago === 'PARCIAL') &&
                v.estadoFacturacion !== 'FACTURADO' &&
                !v.facturaConsolidadaId
            );
            setVentasPendientes(deudas);

            // 2. Ventas a crédito cobradas o ventas con cobranza registrada (excluir canjeadas)
            const cobradas = ventasVigentes.filter(v =>
                v.estadoPago === 'PAGADO' &&
                v.estadoFacturacion !== 'FACTURADO' &&
                !v.facturaConsolidadaId && (
                    v.fechaVencimiento != null || 
                    (v.observaciones && (v.observaciones.toLowerCase().includes('crédit') || v.observaciones.toLowerCase().includes('credito')))
                )
            ).sort((a, b) => new Date(b.fechaPago || b.fecha) - new Date(a.fechaPago || a.fecha));
            setVentasCobradas(cobradas);
        } catch (error) {
            console.error("Error al cargar cuentas por cobrar", error);
            toast.error("Error al cargar cuentas por cobrar");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Helper de fechas
    const hoy = new Date();
    const esHoy = (fechaStr) => {
        if (!fechaStr) return false;
        const d = new Date(fechaStr);
        return d.getFullYear() === hoy.getFullYear() && 
               d.getMonth() === hoy.getMonth() && 
               d.getDate() === hoy.getDate();
    };

    const esUltimos7Dias = (fechaStr) => {
        if (!fechaStr) return false;
        const d = new Date(fechaStr);
        const diffDays = (hoy - d) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays <= 7;
    };

    const esEsteMes = (fechaStr) => {
        if (!fechaStr) return false;
        const d = new Date(fechaStr);
        return d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth();
    };

    // KPIs Calculados
    const deudaTotalGlobal = useMemo(() => {
        return ventasPendientes.reduce((sum, v) => sum + (v.total || 0), 0);
    }, [ventasPendientes]);

    const cobrosHoy = useMemo(() => {
        return ventasCobradas.filter(v => esHoy(v.fechaPago || v.fecha));
    }, [ventasCobradas]);

    const totalCobradoHoy = useMemo(() => {
        return cobrosHoy.reduce((sum, v) => sum + (v.total || 0), 0);
    }, [cobrosHoy]);

    const totalCobradoHistorico = useMemo(() => {
        return ventasCobradas.reduce((sum, v) => sum + (v.total || 0), 0);
    }, [ventasCobradas]);

    // Agrupar deudas por cliente
    const deudasPorCliente = useMemo(() => {
        return Object.values(ventasPendientes.reduce((acc, venta) => {
            const clienteId = venta.clienteId || 'varios';
            const clienteNombre = venta.clienteNombre || 'CLIENTE VARIOS';
            const clienteDocumento = venta.clienteDocumento || '';
            if (!acc[clienteId]) {
                acc[clienteId] = {
                    clienteId,
                    clienteNombre,
                    clienteDocumento,
                    totalDeuda: 0,
                    documentos: []
                };
            }
            acc[clienteId].totalDeuda += venta.total;
            acc[clienteId].documentos.push(venta);
            return acc;
        }, {}));
    }, [ventasPendientes]);

    // Obtener cobrados de un cliente en específico
    const getCobradosCliente = (clienteId) => {
        return ventasCobradas.filter(v => (v.clienteId || 'varios') === clienteId);
    };

    // Filtrar clientes deudores en la pestaña Pendientes
    const clientesFiltrados = useMemo(() => {
        return deudasPorCliente.filter(c => 
            c.clienteNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
            (c.clienteDocumento && c.clienteDocumento.includes(busqueda)) ||
            c.documentos.some(d => d.numeroComprobante?.toLowerCase().includes(busqueda.toLowerCase()))
        );
    }, [deudasPorCliente, busqueda]);

    // Filtrar cobros en la pestaña Historial
    const cobrosFiltrados = useMemo(() => {
        return ventasCobradas.filter(v => {
            // Buscador
            const matchBusqueda = 
                (v.clienteNombre && v.clienteNombre.toLowerCase().includes(busqueda.toLowerCase())) ||
                (v.clienteDocumento && v.clienteDocumento.includes(busqueda)) ||
                (v.numeroComprobante && v.numeroComprobante.toLowerCase().includes(busqueda.toLowerCase()));
            if (!matchBusqueda) return false;

            // Filtro medio de pago
            if (filtroMedioPago !== 'TODOS') {
                if (v.medioPago !== filtroMedioPago) return false;
            }

            // Filtro periodo
            if (filtroPeriodo === 'HOY') {
                if (!esHoy(v.fechaPago || v.fecha)) return false;
            } else if (filtroPeriodo === 'SEMANA') {
                if (!esUltimos7Dias(v.fechaPago || v.fecha)) return false;
            } else if (filtroPeriodo === 'MES') {
                if (!esEsteMes(v.fechaPago || v.fecha)) return false;
            }

            return true;
        });
    }, [ventasCobradas, busqueda, filtroMedioPago, filtroPeriodo]);

    const totalCobradoFiltrado = useMemo(() => {
        return cobrosFiltrados.reduce((sum, v) => sum + (v.total || 0), 0);
    }, [cobrosFiltrados]);

    const toggleExpandir = (id) => {
        if (clienteExpandido === id) setClienteExpandido(null);
        else setClienteExpandido(id);
    };

    const handleCobrar = (venta) => {
        setVentaParaCobrar(venta);
        setMedioPagoCobro(venta.medioPago || 'EFECTIVO');
    };

    const handleConfirmarCobro = async () => {
        if (!ventaParaCobrar) return;
        setProcesandoCobro(ventaParaCobrar.id);
        try {
            await cobrarVenta(ventaParaCobrar.id, medioPagoCobro);
            toast.success(`¡Cobro de S/ ${ventaParaCobrar.total.toFixed(2)} registrado e ingresado a caja exitosamente!`);
            setVentaParaCobrar(null);
            await loadData();
        } catch (error) {
            toast.error("Error al registrar el cobro de la venta");
            console.error(error);
        } finally {
            setProcesandoCobro(null);
        }
    };

    const getMedioPagoBadge = (medio) => {
        switch (medio) {
            case 'TRANSFERENCIA':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        <span>🏦</span> Transferencia
                    </span>
                );
            case 'YAPE':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        <span>📱</span> Yape / Plin
                    </span>
                );
            case 'TARJETA':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <span>💳</span> Tarjeta
                    </span>
                );
            case 'EFECTIVO':
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <span>💵</span> Efectivo
                    </span>
                );
        }
    };

    return (
        <div className="p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Cuentas por Cobrar
                        <span className="bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400 text-xs px-3 py-1 rounded-full font-bold shadow-xs">
                            {deudasPorCliente.length} Clientes con Deuda
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">
                        Control de créditos otorgados, vencimientos, amortizaciones e historial de pagos
                    </p>
                </div>

                {/* KPI Cards */}
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    {/* Cartera Pendiente Total */}
                    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-4 py-3 rounded-2xl border border-rose-200/70 dark:border-rose-900/50 shadow-xs flex items-center gap-3 flex-1 sm:flex-initial">
                        <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                            <Clock className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cartera Pendiente</p>
                            <p className="text-lg font-black font-mono text-rose-600 dark:text-rose-400">
                                S/ {deudaTotalGlobal.toFixed(2)}
                            </p>
                        </div>
                    </div>

                    {/* Cobrado Hoy */}
                    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-4 py-3 rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 shadow-xs flex items-center gap-3 flex-1 sm:flex-initial">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-1.5">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cobrado Hoy</p>
                                {cobrosHoy.length > 0 && (
                                    <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 text-[9px] px-1.5 py-0.2 rounded-full font-bold">
                                        {cobrosHoy.length} hoy
                                    </span>
                                )}
                            </div>
                            <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                                S/ {totalCobradoHoy.toFixed(2)}
                            </p>
                        </div>
                    </div>

                    {/* Total Recuperado Histórico */}
                    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-4 py-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-xs flex items-center gap-3 flex-1 sm:flex-initial">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                            <HandCoins className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Recuperado</p>
                            <p className="text-lg font-black font-mono text-indigo-600 dark:text-indigo-400">
                                S/ {totalCobradoHistorico.toFixed(2)}
                            </p>
                        </div>
                    </div>
                </div>
            </div>



            {/* Selector de Pestañas Principales y Botón de Importación */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6 border-b border-slate-200/80 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setActiveTab('pendientes')}
                        className={`px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2.5 cursor-pointer ${
                            activeTab === 'pendientes'
                                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                                : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800'
                        }`}
                    >
                        <Clock className="w-4 h-4" />
                        <span>Cartera Pendiente</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-extrabold ${
                            activeTab === 'pendientes' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                        }`}>
                            {deudasPorCliente.length}
                        </span>
                    </button>

                    <button
                        onClick={() => setActiveTab('historial')}
                        className={`px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2.5 cursor-pointer ${
                            activeTab === 'historial'
                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                                : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800'
                        }`}
                    >
                        <History className="w-4 h-4" />
                        <span>Historial de Cobros Realizados</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-extrabold ${
                            activeTab === 'historial' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        }`}>
                            {ventasCobradas.length}
                        </span>
                    </button>
                </div>

                {/* Botón de Importar Factura Externa */}
                <button
                    type="button"
                    onClick={() => setModalImportarOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-md shadow-indigo-600/25 transition-all cursor-pointer active:scale-95 shrink-0"
                    title="Cargar XML o PDF de comprobantes emitidos en el portal de SUNAT"
                >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>Importar Factura Externa (XML / PDF)</span>
                </button>
            </div>

            {/* Buscador y Filtros */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-4 rounded-2xl shadow-xs border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="relative flex-1 group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Search className="w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    </div>
                    <input
                        type="text"
                        placeholder="Buscar por cliente, RUC/DNI o comprobante..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-3 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400"
                    />
                </div>

                {/* Filtros específicos si está en la pestaña Historial */}
                {activeTab === 'historial' && (
                    <div className="flex flex-wrap items-center gap-2">
                        {/* Selector Medio de Pago */}
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            {[
                                { id: 'TODOS', label: 'Todos' },
                                { id: 'TRANSFERENCIA', label: '🏦 Transf.' },
                                { id: 'EFECTIVO', label: '💵 Efectivo' },
                                { id: 'YAPE', label: '📱 Yape' },
                            ].map(op => (
                                <button
                                    key={op.id}
                                    onClick={() => setFiltroMedioPago(op.id)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                        filtroMedioPago === op.id
                                            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                                    }`}
                                >
                                    {op.label}
                                </button>
                            ))}
                        </div>

                        {/* Selector Período */}
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            {[
                                { id: 'TODOS', label: 'Todos' },
                                { id: 'HOY', label: 'Hoy' },
                                { id: 'SEMANA', label: '7 Días' },
                                { id: 'MES', label: 'Este Mes' },
                            ].map(p => (
                                <button
                                    key={p.id}
                                    onClick={() => setFiltroPeriodo(p.id)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                        filtroPeriodo === p.id
                                            ? 'bg-emerald-600 text-white shadow-2xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <button 
                    onClick={loadData} 
                    className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-xs flex items-center gap-2 text-xs font-bold shrink-0"
                    title="Actualizar listado"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
                    <span>Refrescar</span>
                </button>
            </div>

            {/* CONTENIDO PRINCIPAL SEGÚN PESTAÑA */}
            {loading ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando cuentas por cobrar y cobranzas...</p>
                </div>
            ) : activeTab === 'pendientes' ? (
                /* TAB 1: CARTERA PENDIENTE (AGRUPADA POR CLIENTE) */
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-xs border border-slate-200/60 dark:border-slate-800 overflow-hidden flex flex-col flex-1">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                                    <th className="p-4 w-12 text-center"></th>
                                    <th className="p-4">Cliente Deudor</th>
                                    <th className="p-4 text-center">Documentos Pendientes</th>
                                    <th className="p-4 text-right">Deuda Total Acumulada</th>
                                    <th className="p-4 text-right">Detalle</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {clientesFiltrados.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="p-16 text-center text-slate-400">
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mb-3">
                                                    <CheckCircle2 className="w-8 h-8" />
                                                </div>
                                                <p className="text-base font-bold text-slate-700 dark:text-slate-200">¡Cartera 100% al día!</p>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    No se encontraron comprobantes pendientes de pago con los filtros actuales.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    clientesFiltrados.map((cliente) => {
                                        const cobradosCliente = getCobradosCliente(cliente.clienteId);
                                        const totalCobradoCli = cobradosCliente.reduce((sum, c) => sum + (c.total || 0), 0);
                                        const currentSubTab = subTabCliente[cliente.clienteId] || 'pendientes';

                                        return (
                                            <React.Fragment key={cliente.clienteId}>
                                                <tr 
                                                    className={`hover:bg-indigo-50/40 dark:hover:bg-slate-800/50 transition-colors group cursor-pointer ${clienteExpandido === cliente.clienteId ? 'bg-indigo-50/60 dark:bg-indigo-950/20' : ''}`}
                                                    onClick={() => toggleExpandir(cliente.clienteId)}
                                                >
                                                    <td className="p-4 text-slate-400 dark:text-slate-500 text-center">
                                                        {clienteExpandido === cliente.clienteId ? (
                                                            <ChevronUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mx-auto" />
                                                        ) : (
                                                            <ChevronDown className="w-5 h-5 group-hover:text-indigo-500 mx-auto transition-colors" />
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                                                                <User className="w-4 h-4" />
                                                            </div>
                                                            <div>
                                                                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                                    {cliente.clienteNombre}
                                                                </p>
                                                                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                                                                    {cliente.clienteDocumento && (
                                                                        <span>RUC/DNI: {cliente.clienteDocumento}</span>
                                                                    )}
                                                                    <span>ID: {cliente.clienteId}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-4 text-center">
                                                        <div className="inline-flex items-center gap-2">
                                                            <span className="bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 py-1 px-3 rounded-full text-xs font-bold border border-rose-200 dark:border-rose-800">
                                                                {cliente.documentos.length} pendiente(s)
                                                            </span>
                                                            {cobradosCliente.length > 0 && (
                                                                <span className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 py-1 px-2.5 rounded-full text-[11px] font-bold border border-emerald-200 dark:border-emerald-800">
                                                                    {cobradosCliente.length} cobrado(s)
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <span className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400">
                                                            S/ {cliente.totalDeuda.toFixed(2)}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); toggleExpandir(cliente.clienteId); }}
                                                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-all border border-indigo-200/50 dark:border-indigo-800/40"
                                                        >
                                                            {clienteExpandido === cliente.clienteId ? 'Ocultar Detalle' : 'Ver Comprobantes'}
                                                        </button>
                                                    </td>
                                                </tr>

                                                {/* Fila expandida con pestañas internas: Pendientes vs Cobrados */}
                                                {clienteExpandido === cliente.clienteId && (
                                                    <tr>
                                                        <td colSpan="5" className="p-0 border-b border-slate-200/60 dark:border-slate-800">
                                                            <div className="bg-slate-50/80 dark:bg-slate-900/60 p-6 pl-12 shadow-inner border-y border-slate-200/60 dark:border-slate-800">
                                                                
                                                                {/* Sub-pestañas internas del cliente */}
                                                                <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSubTabCliente(prev => ({ ...prev, [cliente.clienteId]: 'pendientes' }))}
                                                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                                                                                currentSubTab === 'pendientes'
                                                                                    ? 'bg-rose-600 text-white shadow-xs'
                                                                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                                                            }`}
                                                                        >
                                                                            <Clock className="w-3.5 h-3.5" />
                                                                            Pendientes de Cobro ({cliente.documentos.length}) • S/ {cliente.totalDeuda.toFixed(2)}
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSubTabCliente(prev => ({ ...prev, [cliente.clienteId]: 'cobrados' }))}
                                                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                                                                                currentSubTab === 'cobrados'
                                                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                                                            }`}
                                                                        >
                                                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                                                            Historial Cobrado ({cobradosCliente.length}) • S/ {totalCobradoCli.toFixed(2)}
                                                                        </button>
                                                                    </div>
                                                                    <span className="text-xs text-slate-500 font-medium">
                                                                        Cliente: <strong className="text-slate-700 dark:text-slate-200">{cliente.clienteNombre}</strong>
                                                                    </span>
                                                                </div>

                                                                {/* VISTA 1: COMPROBANTES PENDIENTES */}
                                                                {currentSubTab === 'pendientes' && (
                                                                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 overflow-hidden shadow-2xs">
                                                                        <table className="w-full text-left border-collapse text-xs">
                                                                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                                                                                <tr>
                                                                                    <th className="p-3">Fecha Emisión</th>
                                                                                    <th className="p-3">Vencimiento</th>
                                                                                    <th className="p-3">Tipo & Número</th>
                                                                                    <th className="p-3 text-right">Monto Total</th>
                                                                                    <th className="p-3 text-center">Estado Pago</th>
                                                                                    <th className="p-3 text-right">Acción</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                                {cliente.documentos.map(venta => (
                                                                                    <tr key={venta.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="p-3 font-mono text-slate-600 dark:text-slate-400">
                                                                                            {new Date(venta.fecha).toLocaleDateString('es-PE')}
                                                                                        </td>
                                                                                        <td className="p-3 font-mono text-slate-500 dark:text-slate-400">
                                                                                            {venta.fechaVencimiento ? new Date(venta.fechaVencimiento).toLocaleDateString('es-PE') : 'A convenir'}
                                                                                        </td>
                                                                                        <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleVerDocumento(venta)}
                                                                                                disabled={cargandoDetalleId === venta.id}
                                                                                                className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition-colors cursor-pointer group"
                                                                                                title="Clic para ver el documento completo"
                                                                                            >
                                                                                                <span className="text-slate-400 font-normal group-hover:text-indigo-500 transition-colors">{venta.tipoComprobante}</span>
                                                                                                <span className="group-hover:underline underline-offset-2">{venta.numeroComprobante}</span>
                                                                                                {(venta.numeroComprobante?.startsWith('E') || venta.observaciones?.toLowerCase().includes('sunat') || venta.observaciones?.toLowerCase().includes('externa')) && (
                                                                                                    <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 text-[9px] px-1.5 py-0.5 rounded font-bold border border-indigo-200/60 dark:border-indigo-800 shrink-0" title="Comprobante externo emitido en Portal SUNAT">
                                                                                                        Portal SUNAT
                                                                                                    </span>
                                                                                                )}
                                                                                                {venta.numeroGuia && (
                                                                                                    <span className="bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 text-[9px] px-1.5 py-0.5 rounded font-bold border border-blue-200/60 dark:border-blue-800 shrink-0 font-mono" title={`Guía de Remisión: ${venta.numeroGuia}`}>
                                                                                                        Guía: {venta.numeroGuia}
                                                                                                    </span>
                                                                                                )}
                                                                                                {venta.ordenCompra && (
                                                                                                    <span className="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 text-[9px] px-1.5 py-0.5 rounded font-bold border border-amber-200/60 dark:border-amber-800 shrink-0 font-mono" title={`Orden de Compra: ${venta.ordenCompra}`}>
                                                                                                        O/C: {venta.ordenCompra}
                                                                                                    </span>
                                                                                                )}
                                                                                                <Eye className="w-3.5 h-3.5 text-indigo-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                                                                                            </button>
                                                                                        </td>
                                                                                        <td className="p-3 text-right font-extrabold font-mono text-rose-600 dark:text-rose-400">
                                                                                            S/ {venta.total.toFixed(2)}
                                                                                        </td>
                                                                                        <td className="p-3 text-center">
                                                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                                                                <Clock className="w-2.5 h-2.5" /> Pendiente
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="p-3 text-right whitespace-nowrap">
                                                                                            <div className="flex items-center justify-end gap-2">
                                                                                                <button 
                                                                                                    type="button"
                                                                                                    onClick={() => handleVerDocumento(venta)}
                                                                                                    disabled={cargandoDetalleId === venta.id}
                                                                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/50 dark:border-indigo-800/40 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
                                                                                                    title="Ver comprobante, PDF e imprimir"
                                                                                                >
                                                                                                    {cargandoDetalleId === venta.id ? (
                                                                                                        <><RefreshCw className="w-3.5 h-3.5 animate-spin" /><span>Cargando...</span></>
                                                                                                    ) : (
                                                                                                        <><Eye className="w-3.5 h-3.5" /><span>Ver Documento</span></>
                                                                                                    )}
                                                                                                </button>
                                                                                                <button 
                                                                                                    type="button"
                                                                                                    onClick={() => handleCobrar(venta)}
                                                                                                    disabled={procesandoCobro === venta.id}
                                                                                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-xs shadow-emerald-500/20 disabled:opacity-50 cursor-pointer active:scale-95"
                                                                                                    title="Registrar cobro total"
                                                                                                >
                                                                                                    {procesandoCobro === venta.id ? (
                                                                                                        <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Procesando...</>
                                                                                                    ) : (
                                                                                                        <><HandCoins className="w-3.5 h-3.5" /> Cobrar Total</>
                                                                                                    )}
                                                                                                </button>
                                                                                            </div>
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}

                                                                {/* VISTA 2: COMPROBANTES COBRADOS DE ESTE CLIENTE */}
                                                                {currentSubTab === 'cobrados' && (
                                                                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 overflow-hidden shadow-2xs">
                                                                        {cobradosCliente.length === 0 ? (
                                                                            <div className="p-8 text-center text-slate-400">
                                                                                <p className="text-sm font-semibold">No hay cobros previos registrados para este cliente.</p>
                                                                            </div>
                                                                        ) : (
                                                                            <table className="w-full text-left border-collapse text-xs">
                                                                                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                                                                                    <tr>
                                                                                        <th className="p-3">Fecha & Hora Cobro</th>
                                                                                        <th className="p-3">Emisión Original</th>
                                                                                        <th className="p-3">Comprobante</th>
                                                                                        <th className="p-3">Medio de Pago</th>
                                                                                        <th className="p-3 text-right">Monto Cobrado</th>
                                                                                        <th className="p-3 text-center">Estado</th>
                                                                                        <th className="p-3 text-right">Acción</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                                    {cobradosCliente.map(venta => (
                                                                                        <tr key={venta.id} className="hover:bg-emerald-50/20 dark:hover:bg-slate-800/40 transition-colors">
                                                                                            <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                                                                                                <div className="flex items-center gap-1.5">
                                                                                                    <Calendar className="w-3 h-3 text-emerald-600" />
                                                                                                    <span>
                                                                                                        {venta.fechaPago 
                                                                                                            ? new Date(venta.fechaPago).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                                                                                                            : new Date(venta.fecha).toLocaleDateString('es-PE')}
                                                                                                    </span>
                                                                                                    {esHoy(venta.fechaPago || venta.fecha) && (
                                                                                                        <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[9px] px-1.5 py-0.2 rounded-md font-extrabold uppercase">
                                                                                                            Hoy
                                                                                                        </span>
                                                                                                    )}
                                                                                                </div>
                                                                                            </td>
                                                                                            <td className="p-3 font-mono text-slate-500 dark:text-slate-400">
                                                                                                {new Date(venta.fecha).toLocaleDateString('es-PE')}
                                                                                            </td>
                                                                                            <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => handleVerDocumento(venta)}
                                                                                                    disabled={cargandoDetalleId === venta.id}
                                                                                                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition-colors cursor-pointer group"
                                                                                                >
                                                                                                    <span className="text-slate-400 font-normal">{venta.tipoComprobante}</span>
                                                                                                    <span className="group-hover:underline">{venta.numeroComprobante}</span>
                                                                                                    <Eye className="w-3.5 h-3.5 text-indigo-500 opacity-60 group-hover:opacity-100" />
                                                                                                </button>
                                                                                            </td>
                                                                                            <td className="p-3">
                                                                                                {getMedioPagoBadge(venta.medioPago)}
                                                                                            </td>
                                                                                            <td className="p-3 text-right font-extrabold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                                                                                                S/ {venta.total.toFixed(2)}
                                                                                            </td>
                                                                                            <td className="p-3 text-center">
                                                                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                                                                    <CheckCircle className="w-2.5 h-2.5" /> Pagado
                                                                                                </span>
                                                                                            </td>
                                                                                            <td className="p-3 text-right">
                                                                                                <button 
                                                                                                    type="button"
                                                                                                    onClick={() => handleVerDocumento(venta)}
                                                                                                    disabled={cargandoDetalleId === venta.id}
                                                                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/50 dark:border-indigo-800/40 transition-all cursor-pointer shadow-2xs active:scale-95"
                                                                                                >
                                                                                                    <Eye className="w-3.5 h-3.5" />
                                                                                                    <span>Ver Documento</span>
                                                                                                </button>
                                                                                            </td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                /* TAB 2: HISTORIAL DE COBROS REALIZADOS (GLOBAL CRONOLÓGICO) */
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-xs border border-slate-200/60 dark:border-slate-800 overflow-hidden flex flex-col flex-1">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                                    <th className="p-4">Fecha & Hora Cobro</th>
                                    <th className="p-4">Comprobante</th>
                                    <th className="p-4">Cliente</th>
                                    <th className="p-4">Medio de Pago</th>
                                    <th className="p-4 text-right">Monto Cobrado</th>
                                    <th className="p-4 text-center">Estado</th>
                                    <th className="p-4 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {cobrosFiltrados.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="p-16 text-center text-slate-400">
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-full flex items-center justify-center mb-3">
                                                    <History className="w-8 h-8" />
                                                </div>
                                                <p className="text-base font-bold text-slate-700 dark:text-slate-200">No se encontraron cobros registrados</p>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    Prueba cambiando los filtros de búsqueda, medio de pago o período.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    cobrosFiltrados.map((venta) => (
                                        <tr key={venta.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="p-4 font-mono">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                                                    <div>
                                                        <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                                                            {venta.fechaPago 
                                                                ? new Date(venta.fechaPago).toLocaleDateString('es-PE')
                                                                : new Date(venta.fecha).toLocaleDateString('es-PE')}
                                                        </span>
                                                        <span className="text-[11px] text-slate-400">
                                                            {venta.fechaPago 
                                                                ? new Date(venta.fechaPago).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                                                                : ''}
                                                        </span>
                                                    </div>
                                                    {esHoy(venta.fechaPago || venta.fecha) && (
                                                        <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] px-2 py-0.5 rounded-full font-bold ml-1">
                                                            Hoy
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                                                <button
                                                    type="button"
                                                    onClick={() => handleVerDocumento(venta)}
                                                    disabled={cargandoDetalleId === venta.id}
                                                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition-colors cursor-pointer group"
                                                    title="Clic para ver el comprobante completo"
                                                >
                                                    <span className="text-slate-400 font-normal">{venta.tipoComprobante}</span>
                                                    <span className="group-hover:underline underline-offset-2">{venta.numeroComprobante}</span>
                                                    <Eye className="w-3.5 h-3.5 text-indigo-500 opacity-60 group-hover:opacity-100" />
                                                </button>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center font-bold text-xs shrink-0">
                                                        <User className="w-3.5 h-3.5" />
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                                                            {venta.clienteNombre || 'CLIENTE VARIOS'}
                                                        </p>
                                                        {venta.clienteDocumento && (
                                                            <p className="text-[11px] text-slate-400 font-mono">
                                                                RUC/DNI: {venta.clienteDocumento}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                {getMedioPagoBadge(venta.medioPago)}
                                            </td>
                                            <td className="p-4 text-right">
                                                <span className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                                                    S/ {venta.total.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                    <CheckCircle className="w-3 h-3" /> Pagado
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button 
                                                    type="button"
                                                    onClick={() => handleVerDocumento(venta)}
                                                    disabled={cargandoDetalleId === venta.id}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200/50 dark:border-indigo-800/40 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
                                                    title="Ver documento completo"
                                                >
                                                    {cargandoDetalleId === venta.id ? (
                                                        <><RefreshCw className="w-3 h-3 animate-spin" /><span>Cargando...</span></>
                                                    ) : (
                                                        <><Eye className="w-3.5 h-3.5" /><span>Ver Documento</span></>
                                                    )}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer de resumen en el Historial */}
                    {cobrosFiltrados.length > 0 && (
                        <div className="bg-slate-50/80 dark:bg-slate-800/50 p-4 border-t border-slate-200/60 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs">
                            <span className="text-slate-500 font-medium">
                                Mostrando <strong>{cobrosFiltrados.length}</strong> cobro(s) registrado(s)
                            </span>
                            <div className="flex items-center gap-3">
                                <span className="font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                                    Total Cobrado en Vista:
                                </span>
                                <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                                    S/ {totalCobradoFiltrado.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Modal de Registro de Cobro */}
            {ventaParaCobrar && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-5">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                                    <HandCoins className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-base text-slate-800 dark:text-slate-100">
                                        Registrar Cobro de Venta
                                    </h3>
                                    <p className="text-xs text-slate-400 font-mono">
                                        {ventaParaCobrar.tipoComprobante} {ventaParaCobrar.numeroComprobante}
                                    </p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setVentaParaCobrar(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Tarjeta de Monto */}
                        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 text-center space-y-1">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                                Monto Total a Cobrar
                            </span>
                            <div className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                                S/ {ventaParaCobrar.total.toFixed(2)}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                                Cliente: <span className="font-bold text-slate-700 dark:text-slate-200">{ventaParaCobrar.clienteNombre || 'CLIENTE'}</span>
                            </div>
                        </div>

                        {/* Selección de Medio de Pago */}
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                ¿Cómo canceló el cliente?
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    { id: 'EFECTIVO', label: 'Efectivo', icon: '💵' },
                                    { id: 'YAPE', label: 'Yape / Plin', icon: '📱' },
                                    { id: 'TRANSFERENCIA', label: 'Transferencia', icon: '🏦' },
                                    { id: 'TARJETA', label: 'Tarjeta Déb./Créd.', icon: '💳' },
                                ].map(m => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setMedioPagoCobro(m.id)}
                                        className={`p-3 rounded-xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                                            medioPagoCobro === m.id
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-500/20'
                                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <span className="text-base">{m.icon}</span>
                                        <span>{m.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Info de ingreso a caja */}
                        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 p-3 rounded-xl flex items-start gap-2.5 text-xs text-blue-800 dark:text-blue-300">
                            <Wallet className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                            <div>
                                <span className="font-bold block">Ingreso inmediato a Caja Diaria</span>
                                El monto de S/ {ventaParaCobrar.total.toFixed(2)} se asentará en la caja abierta de hoy ({medioPagoCobro}) y se reflejará como ingreso del turno en el Dashboard y en el Historial de Cobros.
                            </div>
                        </div>

                        {/* Botones de acción */}
                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setVentaParaCobrar(null)}
                                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmarCobro}
                                disabled={procesandoCobro === ventaParaCobrar.id}
                                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 font-bold text-xs text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
                            >
                                {procesandoCobro === ventaParaCobrar.id ? (
                                    <><RefreshCw className="w-4 h-4 animate-spin" /> Registrando...</>
                                ) : (
                                    <><CheckCircle className="w-4 h-4" /> Confirmar Cobro</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Vista de Comprobante con Barra de Opciones Flotante */}
            {ventaParaVer && (
                <ComprobantePrintTemplate
                    venta={ventaParaVer}
                    onCerrar={() => setVentaParaVer(null)}
                    onCobrar={(v) => {
                        setVentaParaVer(null);
                        handleCobrar(v);
                    }}
                />
            )}

            {/* Modal de Importación de Facturas Externas SUNAT */}
            <ModalImportarFacturaExterna
                isOpen={modalImportarOpen}
                onClose={() => setModalImportarOpen(false)}
                onSuccess={loadData}
            />
        </div>
    );
};

export default CuentasPorCobrar;
