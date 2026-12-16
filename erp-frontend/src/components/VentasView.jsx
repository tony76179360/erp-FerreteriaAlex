import React, { useState, useEffect } from 'react';
import { Search, Plus, Filter, Eye, Printer, Layers, Copy, Ban, RefreshCw, X, ShoppingCart, Truck, Calendar, Clock, CreditCard, DollarSign, User, CheckCircle2, AlertOctagon, ArrowUpRight, ChevronRight, FileText, ChevronLeft, RotateCcw, Send, FileCode, Download } from 'lucide-react';
import { getVentas, getPagedVentas, getVentaById, downloadXML, downloadCDR, reenviarSunat, reintentarSunatPendientes } from '../services/VentaService';

import NotaCreditoService from '../services/NotaCreditoService';
import POSScreen from './POSScreen';
import TicketVenta from './TicketVenta';
import ComunicacionesModal from './ComunicacionesModal';
import ModalAnularNotaVenta from './Caja/ModalAnularNotaVenta';
import ModalFacturacionConsolidada from './ModalFacturacionConsolidada';
import { Share2, MessageCircle, Mail } from 'lucide-react';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { toast } from 'sonner';

const VentasView = ({ onNuevaVenta }) => {
    const [ventas, setVentas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');
    const [selectedVenta, setSelectedVenta] = useState(null);
    const [showDetalleModal, setShowDetalleModal] = useState(false);
    const [showTicket, setShowTicket] = useState(false);
    const [formatoImpresion, setFormatoImpresion] = useState('TICKET');
    const [ventaNotaConsolidada, setVentaNotaConsolidada] = useState(null);
    const [loadingNotaConsolidadaKey, setLoadingNotaConsolidadaKey] = useState(null);
    const [loadingDetalle, setLoadingDetalle] = useState(false);
    const [reenviandoId, setReenviandoId] = useState(null);
    const [reintentandoPendientes, setReintentandoPendientes] = useState(false);
    const [showConsolidacionModal, setShowConsolidacionModal] = useState(false);
    const [clienteConsolidacion, setClienteConsolidacion] = useState(null);

    // Filtros State
    const [showFiltros, setShowFiltros] = useState(false);
    const [filtros, setFiltros] = useState({
        fechaDesde: '',
        fechaHasta: '',
        tipoComprobante: '',
        medioPago: '',
        condicionPago: ''
    });

    // Paginación
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(1);



    // Nota Credito State
    const [showNcModal, setShowNcModal] = useState(false);
    const [ncForm, setNcForm] = useState({
        codigoMotivo: '07',
        motivoDescripcion: 'Devolución de la operación'
    });
    const [loadingNc, setLoadingNc] = useState(false);

    // Comunicaciones State
    const [showComunicacionesModal, setShowComunicacionesModal] = useState(false);
    const [comunicacionType, setComunicacionType] = useState('WHATSAPP');

    // Anular Nota de Venta State
    const [showAnularModal, setShowAnularModal] = useState(false);
    const [ventaToAnular, setVentaToAnular] = useState(null);

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getPagedVentas(page, 20, { ...filtros, search: busqueda });
            setVentas(data.content || []);
            setTotalPages(data.totalPages || 1);
        } catch (error) {
            console.error("Error al cargar ventas", error);
            toast.error("Error al cargar listado de comprobantes");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [page]);

    const handleSearch = (e) => {
        if (e.key === 'Enter') {
            setPage(0);
            loadData();
        }
    };

    const handleApplyFilters = () => {
        setPage(0);
        loadData();
    };

    const handleViewDetalle = async (id) => {
        setLoadingDetalle(true);
        setShowDetalleModal(true);
        try {
            const data = await getVentaById(id);
            setSelectedVenta(data);
        } catch (error) {
            console.error("Error al cargar detalle", error);
            toast.error("Error al obtener detalle de la venta");
        } finally {
            setLoadingDetalle(false);
        }
    };

    const handlePrintTicket = async (id) => {
        try {
            const data = await getVentaById(id);
            setSelectedVenta(data);
            setFormatoImpresion('TICKET');
            setShowTicket(true);
        } catch (error) {
            console.error("Error al cargar detalle para imprimir ticket", error);
            toast.error("Error al preparar ticket térmico");
        }
    };

    const handleVerNotaConsolidada = async (nota) => {
        const numero = nota?.numeroComprobante;
        const key = nota?.id ?? numero;
        if (!nota?.id && !numero) return;

        setLoadingNotaConsolidadaKey(key);
        try {
            let ventaNota;
            if (nota.id) {
                ventaNota = await getVentaById(nota.id);
            } else {
                // Fallback por si el backend aún no envía el ID de las notas consolidadas
                const res = await getPagedVentas(0, 20, { search: numero });
                const match = (res.content || []).find(v => v.numeroComprobante === numero);
                if (!match) throw new Error('Nota de venta no encontrada');
                ventaNota = await getVentaById(match.id);
            }
            setVentaNotaConsolidada(ventaNota);
        } catch (error) {
            console.error("Error al cargar nota de venta consolidada", error);
            toast.error(`No se pudo abrir la nota de venta ${numero || ''}`.trim());
        } finally {
            setLoadingNotaConsolidadaKey(null);
        }
    };

    const handleOpenNcModal = (venta) => {
        setSelectedVenta(venta);
        setShowNcModal(true);
    };

    const handleGenerarNc = async () => {
        setLoadingNc(true);
        try {
            await NotaCreditoService.generar(selectedVenta.id, ncForm.codigoMotivo, ncForm.motivoDescripcion);
            toast.success("Nota de Crédito emitida y stock retornado al inventario");
            setShowNcModal(false);
            loadData();
        } catch (error) {
            toast.error("Error al emitir nota de crédito: " + (error.response?.data || error.message));
        } finally {
            setLoadingNc(false);
        }
    };

    const handleReenviarSunat = async (venta) => {
        setReenviandoId(venta.id);
        try {
            const res = await reenviarSunat(venta.id);
            if (res.estadoSunat === 'ACEPTADO') {
                toast.success(`Comprobante ${venta.numeroComprobante || ''} ACEPTADO por SUNAT.`);
            } else if (res.estadoSunat === 'RECHAZADO') {
                toast.error(`Comprobante RECHAZADO por SUNAT: ${res.mensajeCdr || 'Consulte el detalle'}`);
            } else {
                toast.warning(`SUNAT respondió: ${res.mensajeCdr || res.estadoSunat}`);
            }
            loadData();
        } catch (error) {
            console.error('Error al reenviar a SUNAT:', error);
            const msg = error.response?.data?.message || 'Error al comunicarse con SUNAT';
            toast.error(msg);
        } finally {
            setReenviandoId(null);
        }
    };

    const tienePendientesSunat = ventas.some(v => 
        ['FACTURA', 'BOLETA'].includes(v.tipoComprobante) && 
        v.estado !== 'ANULADA' && v.estado !== 'ANULADO' && 
        (v.estadoSunat === 'EXCEPCION' || v.estadoSunat === 'PENDIENTE')
    );

    useEffect(() => {
        let interval = null;
        if (tienePendientesSunat) {
            // Auto-refrescar lista cada 30 segundos si hay facturas pendientes/excepción para capturar la resolución del servidor
            interval = setInterval(() => {
                loadData();
            }, 30000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [tienePendientesSunat, page]);

    const handleReintentarPendientes = async () => {
        setReintentandoPendientes(true);
        try {
            toast.info('Consultando y reintentando comprobantes con SUNAT...');
            const res = await reintentarSunatPendientes();
            if (res.totalProcesados > 0) {
                toast.success(`Se procesaron ${res.totalProcesados} comprobante(s) con SUNAT.`);
            } else {
                toast.info(res.mensaje || 'No hay comprobantes pendientes en este momento.');
            }
            await loadData();
        } catch (error) {
            console.error('Error al reintentar pendientes SUNAT:', error);
            toast.error('Error al consultar comprobantes con SUNAT');
        } finally {
            setReintentandoPendientes(false);
        }
    };

    return (
        <div className="p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Ventas & Facturación Electrónica
                    </h1>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        onClick={() => {
                            setClienteConsolidacion(null);
                            setShowConsolidacionModal(true);
                        }}
                        className="bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700/80 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-4 py-2.5 rounded-full transition-all font-bold text-xs shadow-2xs flex items-center gap-2 active:scale-95 cursor-pointer"
                        title="Agrupar Notas de Venta pendientes de tus clientes y emitir 1 sola Factura oficial"
                    >
                        <Layers className="w-4 h-4" />
                        <span>Facturar Notas Acumuladas</span>
                    </button>
                    <button
                        onClick={onNuevaVenta}
                        className="bg-[#141418] hover:bg-zinc-800 dark:bg-white dark:text-[#141418] dark:hover:bg-slate-100 text-white px-5 py-2.5 rounded-full transition-all font-bold text-xs shadow-[0_4px_14px_rgba(20,20,24,0.18)] flex items-center gap-2 active:scale-95 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nueva Venta / POS</span>
                    </button>
                </div>
            </div>

            {/* Filter & Action Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex flex-col gap-4">
                <div className="flex gap-4 items-center justify-between">
                    <div className="relative flex-1 group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Search className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        </div>
                        <input
                            type="text"
                            placeholder="Buscar por cliente, RUC/DNI o número de comprobante (Presiona Enter)..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            onKeyDown={handleSearch}
                            className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400"
                        />
                    </div>

                    <button
                        onClick={() => setShowFiltros(!showFiltros)}
                        className={`px-4 py-3 border rounded-xl transition-all flex items-center gap-2 text-xs font-bold shadow-sm ${
                            showFiltros 
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800' 
                            : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Filter className="w-4 h-4" /> Filtros Avanzados
                    </button>

                    {tienePendientesSunat && (
                        <button
                            onClick={handleReintentarPendientes}
                            disabled={reintentandoPendientes}
                            className="px-4 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl transition-all flex items-center gap-2 text-xs font-bold shadow-sm shadow-amber-500/20 active:scale-95 disabled:opacity-50 animate-pulse"
                            title="Consultar y reintentar comprobantes en excepción con SUNAT ahora"
                        >
                            <RefreshCw className={`w-4 h-4 ${reintentandoPendientes ? 'animate-spin' : ''}`} />
                            <span className="hidden sm:inline">Reintentar SUNAT</span>
                        </button>
                    )}

                    <button 
                        onClick={loadData} 
                        className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-sm flex items-center gap-2 text-xs font-bold" 
                        title="Actualizar listado"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
                        <span className="hidden sm:inline">Refrescar</span>
                    </button>
                </div>

                {/* Panel de Filtros Avanzados */}
                {showFiltros && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 animate-in fade-in duration-200">
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Fecha Desde</label>
                            <input
                                type="date"
                                value={filtros.fechaDesde}
                                onChange={(e) => setFiltros({ ...filtros, fechaDesde: e.target.value })}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 font-medium"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Fecha Hasta</label>
                            <input
                                type="date"
                                value={filtros.fechaHasta}
                                onChange={(e) => setFiltros({ ...filtros, fechaHasta: e.target.value })}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 font-medium"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Tipo Comprobante</label>
                            <select
                                value={filtros.tipoComprobante}
                                onChange={(e) => setFiltros({ ...filtros, tipoComprobante: e.target.value })}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 font-medium"
                            >
                                <option value="">Todos los tipos</option>
                                <option value="FACTURA">Factura Electrónica</option>
                                <option value="BOLETA">Boleta Electrónica</option>
                                <option value="TICKET">Ticket / Nota Venta</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Medio de Pago</label>
                            <select
                                value={filtros.medioPago}
                                onChange={(e) => setFiltros({ ...filtros, medioPago: e.target.value })}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 font-medium"
                            >
                                <option value="">Todos los medios</option>
                                <option value="EFECTIVO">Efectivo</option>
                                <option value="YAPE">Yape</option>
                                <option value="PLIN">Plin</option>
                                <option value="TARJETA">Tarjeta Débito / Crédito</option>
                                <option value="TRANSFERENCIA">Transferencia</option>
                            </select>
                        </div>
                        <div className="flex items-end">
                            <button
                                onClick={handleApplyFilters}
                                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors shadow-sm shadow-indigo-500/20"
                            >
                                Aplicar Filtros
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Listado de Ventas */}
            {loading ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Cargando historial de comprobantes...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800 overflow-hidden flex flex-col flex-1">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                                    <th className="p-4">Fecha & Hora</th>
                                    <th className="p-4">Comprobante</th>
                                    <th className="p-4">Cliente / Receptor</th>
                                    <th className="p-4 text-right">Total Cobrado</th>
                                    <th className="p-4 text-center">Estado SUNAT</th>
                                    <th className="p-4 text-center">Medio / Condición</th>
                                    <th className="p-4 text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {ventas.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="p-16 text-center text-slate-400">
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <ShoppingCart className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-700 dark:text-slate-200">No se encontraron ventas</p>
                                                <p className="text-xs text-slate-400 mt-1">Realiza una nueva venta desde el POS para registrar transacciones.</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    ventas.map((venta) => (
                                        <tr key={venta.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                            <td className="p-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
                                                    <Calendar className="w-4 h-4 text-slate-400" />
                                                    <span>{new Date(venta.fecha).toLocaleDateString('es-PE')}</span>
                                                </div>
                                                <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono mt-0.5 pl-6">
                                                    <Clock className="w-3 h-3" />
                                                    <span>{new Date(venta.fecha).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span className="font-mono font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                                                        {venta.tipoComprobante} {venta.numeroComprobante}
                                                    </span>
                                                    {venta.tipoComprobante === 'NOTA_VENTA' && (
                                                        venta.estadoFacturacion === 'FACTURADO' ? (
                                                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded">
                                                                ✓ Facturado
                                                            </span>
                                                        ) : (
                                                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded">
                                                                ⏳ Por Facturar
                                                            </span>
                                                        )
                                                    )}
                                                    {venta.esConsolidada && (
                                                        <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-1.5 py-0.5 rounded">
                                                            📑 Factura Consolidada
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                    {venta.clienteNombre || 'CLIENTE VARIOS'}
                                                </div>
                                                <div className="text-xs text-slate-400 font-mono mt-0.5">
                                                    {venta.clienteDocumento ? `DOC: ${venta.clienteDocumento}` : 'Venta Rápida'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right whitespace-nowrap">
                                                <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                                                    S/ {venta.total.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center whitespace-nowrap">
                                                <div className="flex flex-col items-center gap-1">
                                                    {venta.estado === 'ANULADA' || venta.estado === 'ANULADO' ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                                                            <Ban className="w-3 h-3" /> ANULADA
                                                        </span>
                                                    ) : venta.estadoSunat ? (
                                                        <span 
                                                            title={venta.mensajeCdr ? `SUNAT: ${venta.mensajeCdr}` : (venta.estadoSunat === 'PENDIENTE' ? 'En cola para sincronización con SUNAT en segundo plano' : `Estado SUNAT: ${venta.estadoSunat}`)}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border cursor-help ${
                                                            venta.estadoSunat === 'ACEPTADO' 
                                                            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20' 
                                                            : venta.estadoSunat === 'RECHAZADO' 
                                                            ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20' 
                                                            : venta.estadoSunat === 'PENDIENTE'
                                                            ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-500/20'
                                                            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                                                        }`}>
                                                            {venta.estadoSunat === 'ACEPTADO' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                                                            {venta.estadoSunat === 'RECHAZADO' && <AlertOctagon className="w-3 h-3 text-rose-500" />}
                                                            {venta.estadoSunat === 'PENDIENTE' && <Clock className="w-3 h-3 text-sky-500 animate-pulse" />}
                                                            {venta.estadoSunat === 'EXCEPCION' && <AlertOctagon className="w-3 h-3 text-amber-500" />}
                                                            {venta.estadoSunat}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                                            Local
                                                        </span>
                                                    )}
                                                    {venta.notaCreditoNumero && (
                                                        <span className="text-[10px] font-mono text-rose-600 font-bold">
                                                            NC: {venta.notaCreditoNumero}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4 text-center whitespace-nowrap">
                                                <div className="flex flex-col items-center gap-1">
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                        {venta.medioPago || 'EFECTIVO'}
                                                    </span>
                                                    {venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                            Crédito
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                                            Contado
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap text-center">
                                                <div className="flex justify-center items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                    <button 
                                                        onClick={() => handleViewDetalle(venta.id)} 
                                                        className="p-2 text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-all cursor-pointer" 
                                                        title="Ver Detalle"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    <button 
                                                        onClick={() => handlePrintTicket(venta.id)} 
                                                        className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all cursor-pointer" 
                                                        title="Imprimir Ticket Térmico"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                    {venta.estado !== 'ANULADA' && venta.estado !== 'ANULADO' && (
                                                        <button 
                                                            onClick={() => {
                                                                toast.info('Abriendo portal de SUNAT SOL para emisión de Guía de Remisión...');
                                                                window.open('https://e-menu.sunat.gob.pe/cl-ti-itmenu/MenuInternet.htm', '_blank');
                                                            }} 
                                                            className="p-2 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-all cursor-pointer" 
                                                            title="Emitir Guía de Remisión en Portal SUNAT (SOL)"
                                                        >
                                                            <Truck className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    {['FACTURA', 'BOLETA'].includes(venta.tipoComprobante) && venta.estado !== 'ANULADA' && venta.estado !== 'ANULADO' && venta.estadoSunat !== 'ACEPTADO' && (
                                                        <button 
                                                            onClick={() => handleReenviarSunat(venta)} 
                                                            disabled={reenviandoId === venta.id}
                                                            className="p-2 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-500 dark:hover:text-white rounded-lg transition-all shadow-2xs disabled:opacity-50" 
                                                            title="Reenviar a SUNAT"
                                                        >
                                                            <Send className={`w-4 h-4 ${reenviandoId === venta.id ? 'animate-spin text-blue-600' : ''}`} />
                                                        </button>
                                                    )}
                                                    {venta.estado !== 'ANULADA' && venta.estado !== 'ANULADO' && venta.estadoSunat === 'ACEPTADO' && (
                                                        <button 
                                                            onClick={() => handleOpenNcModal(venta)} 
                                                            className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-all cursor-pointer" 
                                                            title="Emitir Nota de Crédito"
                                                        >
                                                            <Ban className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    {(venta.tipoComprobante === 'NOTA_VENTA') && venta.estado !== 'ANULADA' && venta.estado !== 'ANULADO' && venta.estadoFacturacion !== 'FACTURADO' && (
                                                        <button 
                                                            onClick={() => {
                                                                setClienteConsolidacion(venta.clienteId ? { 
                                                                    id: venta.clienteId, 
                                                                    nombre: venta.clienteNombre, 
                                                                    numeroDocumento: venta.clienteDocumento, 
                                                                    tipoDocumento: venta.clienteTipoDocumento 
                                                                } : null);
                                                                setShowConsolidacionModal(true);
                                                            }} 
                                                            className="p-2 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-all cursor-pointer" 
                                                            title="Canjear / Facturar Notas de este cliente"
                                                        >
                                                            <Layers className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    {(venta.tipoComprobante === 'NOTA_VENTA' || venta.tipoComprobante === 'TICKET') && venta.estado !== 'ANULADA' && venta.estado !== 'ANULADO' && (
                                                        <button 
                                                            onClick={() => { setVentaToAnular(venta); setShowAnularModal(true); }} 
                                                            className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-all cursor-pointer" 
                                                            title="Anular Nota de Venta / Devolución"
                                                        >
                                                            <RotateCcw className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Controls */}
                    {!loading && totalPages > 1 && (
                        <div className="flex justify-between items-center px-6 py-4 bg-slate-50/50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Página <span className="font-bold text-slate-900 dark:text-slate-100">{page + 1}</span> de <span className="font-bold text-slate-900 dark:text-slate-100">{totalPages}</span>
                            </span>
                            <div className="flex gap-2">
                                <button
                                    disabled={page === 0}
                                    onClick={() => setPage(page - 1)}
                                    className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1"
                                >
                                    <ChevronLeft className="w-4 h-4" /> Anterior
                                </button>
                                <button
                                    disabled={page === totalPages - 1 || totalPages === 0}
                                    onClick={() => setPage(page + 1)}
                                    className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1"
                                >
                                    Siguiente <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}



            {/* Modal Nota Credito */}
            {showNcModal && selectedVenta && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200/60 dark:border-slate-800">
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-rose-50/50 dark:bg-rose-950/20">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl">
                                    <Ban className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Anular Venta</h2>
                                    <p className="text-xs text-slate-400 font-mono">Nota de Crédito para: {selectedVenta.numeroComprobante}</p>
                                </div>
                            </div>
                            <button onClick={() => setShowNcModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">Motivo SUNAT</label>
                                <select
                                    value={ncForm.codigoMotivo}
                                    onChange={(e) => setNcForm({ ...ncForm, codigoMotivo: e.target.value })}
                                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium outline-none focus:border-rose-500"
                                >
                                    <option value="01">01 - Anulación de la operación</option>
                                    <option value="02">02 - Anulación por error en el RUC</option>
                                    <option value="03">03 - Corrección por error en la descripción</option>
                                    <option value="04">04 - Descuento global</option>
                                    <option value="05">05 - Descuento por ítem</option>
                                    <option value="06">06 - Devolución total</option>
                                    <option value="07">07 - Devolución por ítem</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">Descripción del Motivo</label>
                                <textarea
                                    rows="3"
                                    value={ncForm.motivoDescripcion}
                                    onChange={(e) => setNcForm({ ...ncForm, motivoDescripcion: e.target.value })}
                                    className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium outline-none focus:border-rose-500"
                                    placeholder="Sustento formal de la anulación..."
                                ></textarea>
                            </div>

                            <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 p-3.5 rounded-2xl text-xs flex gap-2.5 border border-amber-200/60 dark:border-amber-800/40">
                                <div className="font-bold shrink-0">Regla de Negocio:</div>
                                <div>Al emitir esta Nota de Crédito, la venta se marcará como anulada y el stock de los productos regresará al inventario automáticamente.</div>
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex justify-end gap-3">
                            <button
                                onClick={() => setShowNcModal(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleGenerarNc}
                                disabled={loadingNc}
                                className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-md shadow-rose-500/20 disabled:opacity-50 flex items-center gap-2"
                            >
                                {loadingNc ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                                Emitir Nota de Crédito
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Detalle de Venta */}
            {showDetalleModal && selectedVenta && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200/60 dark:border-slate-800">
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-indigo-50/40 dark:bg-indigo-950/20 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 rounded-xl">
                                    <ShoppingCart className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Detalle de Comprobante</h2>
                                    <p className="text-xs text-slate-400 font-mono">{selectedVenta.tipoComprobante} {selectedVenta.numeroComprobante}</p>
                                </div>
                            </div>
                            <button onClick={() => setShowDetalleModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Contenido Modal */}
                        <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            {loadingDetalle ? (
                                <div className="flex flex-col items-center justify-center py-12">
                                    <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
                                    <p className="text-slate-500 text-xs font-medium">Cargando detalles de la venta...</p>
                                </div>
                            ) : selectedVenta ? (
                                <div className="space-y-6">
                                    {/* Info General */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                                            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Datos del Cliente</h3>
                                            <div className="space-y-1 text-xs">
                                                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">{selectedVenta.clienteNombre || 'CLIENTE VARIOS'}</p>
                                                <p className="text-slate-500 dark:text-slate-400 font-mono">Documento: {selectedVenta.clienteDocumento || '00000000'}</p>
                                            </div>
                                        </div>
                                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                                            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Datos de Operación</h3>
                                            <div className="space-y-1 text-xs">
                                                <p className="text-slate-700 dark:text-slate-300"><span className="font-bold">Fecha:</span> {new Date(selectedVenta.fecha).toLocaleString('es-PE')}</p>
                                                <p className="text-slate-700 dark:text-slate-300"><span className="font-bold">Medio de Pago:</span> {selectedVenta.medioPago || 'EFECTIVO'}</p>
                                                {selectedVenta.notasVentaConsolidadas?.length > 0 && (
                                                    <div className="text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                                        <span className="font-bold">Notas de venta consolidadas:</span>
                                                        {(selectedVenta.notasVentaConsolidadasDetalle?.length > 0
                                                            ? selectedVenta.notasVentaConsolidadasDetalle
                                                            : selectedVenta.notasVentaConsolidadas.map(n => ({ id: null, numeroComprobante: n }))
                                                        ).map((nota, idx, arr) => {
                                                            const key = nota.id ?? nota.numeroComprobante;
                                                            const cargando = loadingNotaConsolidadaKey === key;
                                                            return (
                                                                <span key={`${key}-${idx}`} className="inline-flex items-center gap-1">
                                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{nota.numeroComprobante}</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleVerNotaConsolidada(nota)}
                                                                        disabled={cargando}
                                                                        title={`Ver / imprimir nota de venta ${nota.numeroComprobante}`}
                                                                        className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors cursor-pointer disabled:opacity-50"
                                                                    >
                                                                        {cargando ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
                                                                    </button>
                                                                    {idx < arr.length - 1 && <span className="text-slate-400">,</span>}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                                {selectedVenta.numeroGuia && (
                                                    <p className="text-slate-700 dark:text-slate-300 font-mono"><span className="font-bold font-sans">Guía de Remisión:</span> <span className="font-bold text-indigo-600 dark:text-indigo-400">{selectedVenta.numeroGuia}</span></p>
                                                )}
                                                {selectedVenta.ordenCompra && (
                                                    <p className="text-slate-700 dark:text-slate-300 font-mono"><span className="font-bold font-sans">Orden de Compra:</span> <span className="font-bold text-amber-600 dark:text-amber-400">{selectedVenta.ordenCompra}</span></p>
                                                )}
                                                {selectedVenta.observaciones && (
                                                    <p className="text-slate-700 dark:text-slate-300"><span className="font-bold">Observaciones:</span> {selectedVenta.observaciones}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* SUNAT INFO */}
                                    {selectedVenta.estadoSunat && (
                                        <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-4 flex justify-between items-center">
                                            <div>
                                                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 uppercase tracking-wider">
                                                    Facturación Electrónica SUNAT
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                        selectedVenta.estadoSunat === 'ACEPTADO' 
                                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                                                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                                    }`}>
                                                        {selectedVenta.estadoSunat}
                                                    </span>
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-1">{selectedVenta.mensajeCdr || 'Comprobante validado localmente'}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Tabla de Detalles */}
                                    <div className="border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/60 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                                                <tr>
                                                    <th className="px-4 py-3">Producto / Presentación</th>
                                                    <th className="px-4 py-3 text-center">Cant.</th>
                                                    <th className="px-4 py-3 text-right">P. Unitario</th>
                                                    <th className="px-4 py-3 text-right">Subtotal</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                                                {selectedVenta.detalles?.map(det => (
                                                    <tr key={det.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                                                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{formatearDescripcionComprobante(det.productoNombre)}</td>
                                                        <td className="px-4 py-3 text-center font-mono text-slate-600 dark:text-slate-400">{det.cantidad}</td>
                                                        <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-400">S/ {det.precioUnitario.toFixed(2)}</td>
                                                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">S/ {det.subtotal.toFixed(2)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Totales */}
                                    <div className="flex justify-end">
                                        <div className="w-full md:w-64 space-y-2 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                                            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                                                <span>Subtotal</span>
                                                <span className="font-mono">S/ {selectedVenta.subtotal?.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                                                <span>IGV (18%)</span>
                                                <span className="font-mono">S/ {selectedVenta.igv?.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between font-extrabold text-base text-slate-900 dark:text-slate-100 pt-2 border-t border-slate-200 dark:border-slate-700">
                                                <span>Total</span>
                                                <span className="font-mono text-emerald-600 dark:text-emerald-400">S/ {selectedVenta.total.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        {/* Footer Modal */}
                        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex flex-wrap justify-between items-center gap-3 shrink-0">
                            <div className="flex flex-wrap gap-2">
                                {['FACTURA', 'BOLETA'].includes(selectedVenta.tipoComprobante) && (
                                    <>
                                        <button onClick={() => {
                                            toast.info(`Descargando XML de ${selectedVenta.numeroComprobante || 'comprobante'}...`);
                                            downloadXML(selectedVenta.id, `${selectedVenta.numeroComprobante}.xml`);
                                        }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-all cursor-pointer" title="Descargar XML Oficial">
                                            <FileCode className="w-3.5 h-3.5" /> Descargar XML
                                        </button>
                                        {selectedVenta.estadoSunat === 'ACEPTADO' && (
                                            <button onClick={() => {
                                                toast.info(`Descargando CDR de ${selectedVenta.numeroComprobante || 'comprobante'}...`);
                                                downloadCDR(selectedVenta.id, `R-${selectedVenta.numeroComprobante}.zip`);
                                            }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all cursor-pointer" title="Descargar CDR de SUNAT">
                                                <Download className="w-3.5 h-3.5" /> Descargar CDR
                                            </button>
                                        )}
                                    </>
                                )}
                                <button onClick={() => { setShowDetalleModal(false); setFormatoImpresion('TICKET'); setShowTicket(true); }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-500/20 rounded-xl hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-all cursor-pointer" title="Ver Ticket">
                                    <Printer className="w-3.5 h-3.5" /> Ticket
                                </button>
                                <button onClick={() => { setShowDetalleModal(false); setFormatoImpresion('A4'); setShowTicket(true); }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all cursor-pointer" title="Ver Formato A4">
                                    <FileText className="w-3.5 h-3.5" /> Formato A4
                                </button>
                                <button onClick={() => { setComunicacionType('WHATSAPP'); setShowComunicacionesModal(true); }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-all" title="Enviar por WhatsApp">
                                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                </button>
                                <button onClick={() => { setComunicacionType('EMAIL'); setShowComunicacionesModal(true); }} className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all" title="Enviar por Correo">
                                    <Mail className="w-3.5 h-3.5" /> Correo
                                </button>
                            </div>
                            <button onClick={() => { setShowDetalleModal(false); setSelectedVenta(null); }} className="px-5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Comunicaciones */}
            <ComunicacionesModal
                isOpen={showComunicacionesModal}
                onClose={() => setShowComunicacionesModal(false)}
                venta={selectedVenta}
                type={comunicacionType}
            />

            {/* Modal del Ticket / Formato A4 Moderno */}
            {showTicket && selectedVenta && (
                <TicketVenta
                    venta={selectedVenta}
                    initialFormat={formatoImpresion}
                    onClose={() => setShowTicket(false)}
                />
            )}

            {/* Visor de Nota de Venta Consolidada */}
            {ventaNotaConsolidada && (
                <TicketVenta
                    venta={ventaNotaConsolidada}
                    initialFormat="TICKET"
                    onClose={() => setVentaNotaConsolidada(null)}
                />
            )}

            {/* Modal Facturación Consolidada */}
            <ModalFacturacionConsolidada
                isOpen={showConsolidacionModal}
                onClose={() => setShowConsolidacionModal(false)}
                clientePreseleccionado={clienteConsolidacion}
                onSuccess={() => {
                    loadData();
                }}
                onVerVenta={(id) => handleViewDetalle(id)}
                onImprimirVenta={async (id, formato) => {
                    try {
                        const data = await getVentaById(id);
                        setSelectedVenta(data);
                        setFormatoImpresion(formato || 'A4');
                        setShowTicket(true);
                    } catch (e) {
                        toast.error('Error al preparar impresión');
                    }
                }}
            />

            {/* Modal Anular Nota de Venta */}
            <ModalAnularNotaVenta
                isOpen={showAnularModal}
                onClose={() => { setShowAnularModal(false); setVentaToAnular(null); }}
                ventaPreseleccionadaId={ventaToAnular?.id}
                onSuccess={() => loadData()}
            />
        </div>
    );
};

export default VentasView;
