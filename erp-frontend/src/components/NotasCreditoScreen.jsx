import React, { useState, useEffect } from 'react';
import { Search, RefreshCw, Eye, Printer, Ban, X, Download, Calendar, User, FileText, CheckCircle2, AlertOctagon, Clock, Receipt } from 'lucide-react';
import NotaCreditoService from '../services/NotaCreditoService';
import NcPrintTemplate from './NcPrintTemplate';
import NcPrintTicketTemplate from './NcPrintTicketTemplate';
import ComunicacionesModal from './ComunicacionesModal';
import { MessageCircle, Mail } from 'lucide-react';
import { toast } from 'sonner';

const NotasCreditoScreen = () => {
    const [notas, setNotas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');
    const [ncSeleccionada, setNcSeleccionada] = useState(null);
    const [ncImprimir, setNcImprimir] = useState(null);
    const [ncImprimirTicket, setNcImprimirTicket] = useState(null);

    const [showComunicacionesModal, setShowComunicacionesModal] = useState(false);
    const [comunicacionType, setComunicacionType] = useState('WHATSAPP');

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await NotaCreditoService.listar();
            setNotas(res.data || []);
        } catch (error) {
            console.error("Error al cargar notas de crédito", error);
            toast.error("Error al cargar notas de crédito");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const notasFiltradas = notas.filter(n => 
        (n.clienteNombre?.toLowerCase().includes(busqueda.toLowerCase()) || 
         n.numeroDocumento?.toLowerCase().includes(busqueda.toLowerCase()) ||
         n.documentoModificado?.toLowerCase().includes(busqueda.toLowerCase()))
    );

    return (
        <div className="p-8 min-h-screen bg-gray-50/50 dark:bg-slate-950 flex flex-col relative transition-colors duration-300">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        Notas de Crédito Electrónicas
                        <span className="bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400 text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">
                            SUNAT UBL 2.1
                        </span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 font-medium">Gestión y emisión de devoluciones, descuentos y anulaciones tributarias</p>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 mb-6 flex gap-4 items-center justify-between">
                <div className="relative flex-1 group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    </div>
                    <input
                        type="text"
                        placeholder="Buscar por cliente, Nº de Nota de Crédito o comprobante de referencia..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400"
                    />
                </div>
                
                <button 
                    onClick={loadData} 
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-sm flex items-center gap-2 text-xs font-bold"
                    title="Actualizar listado"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
                    <span className="hidden sm:inline">Refrescar</span>
                </button>
            </div>

            {/* Listado */}
            {loading ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-medium text-sm text-slate-500">Consultando notas de crédito...</p>
                </div>
            ) : (
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/60 dark:border-slate-800 overflow-hidden flex flex-col flex-1">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                                    <th className="p-4">Fecha Emisión</th>
                                    <th className="p-4">Nº Nota de Crédito</th>
                                    <th className="p-4">Cliente Afectado</th>
                                    <th className="p-4 text-right">Monto Anulado/Devuelto</th>
                                    <th className="p-4 text-center">Estado SUNAT</th>
                                    <th className="p-4 text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                                {notasFiltradas.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="p-16 text-center text-slate-400">
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                                                    <Receipt className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <p className="text-base font-bold text-slate-700 dark:text-slate-200">No hay notas de crédito registradas</p>
                                                <p className="text-xs text-slate-400 mt-1">Las notas de crédito se generan desde el historial de ventas para anular o devolver ítems.</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    notasFiltradas.map((nc) => (
                                        <tr key={nc.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50 hover:shadow-md dark:hover:bg-slate-800/50 transition-all duration-300 group hover:-translate-y-0.5">
                                            <td className="p-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                                                    <Calendar className="w-4 h-4 text-slate-400" />
                                                    <span>{new Date(nc.fechaEmision).toLocaleDateString('es-PE')}</span>
                                                </div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap">
                                                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 px-2.5 py-1 rounded-md text-xs font-bold font-mono border border-rose-200/50 dark:border-rose-900/50">
                                                    {nc.numeroDocumento}
                                                </span>
                                                <p className="text-[11px] text-slate-400 font-mono mt-1">Ref: {nc.documentoModificado}</p>
                                            </td>
                                            <td className="p-4">
                                                <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                                    {nc.clienteNombre}
                                                </div>
                                                <div className="text-xs text-slate-400 font-mono mt-0.5">
                                                    DOC: {nc.clienteDocumento || '-'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right whitespace-nowrap">
                                                <span className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400">
                                                    S/ {nc.total?.toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center whitespace-nowrap">
                                                <div className="flex justify-center items-center">
                                                    {nc.estadoSunat ? (
                                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border ${
                                                            nc.estadoSunat === 'ACEPTADO' 
                                                            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20' 
                                                            : nc.estadoSunat === 'RECHAZADO' || nc.estadoSunat === 'EXCEPCION'
                                                            ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20' 
                                                            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                                                        }`} title={nc.mensajeCdr || ''}>
                                                            {nc.estadoSunat === 'ACEPTADO' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                                                            {(nc.estadoSunat === 'RECHAZADO' || nc.estadoSunat === 'EXCEPCION') && <AlertOctagon className="w-3 h-3 text-rose-500" />}
                                                            {nc.estadoSunat}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 font-medium">Local</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4 whitespace-nowrap text-center">
                                                <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                    <button 
                                                        onClick={() => setNcSeleccionada(nc)} 
                                                        className="p-2 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-500 dark:hover:text-white rounded-lg transition-all shadow-sm" 
                                                        title="Ver detalle completo"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    <button 
                                                        onClick={() => setNcImprimirTicket(nc)} 
                                                        className="p-2 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-600 hover:text-white dark:hover:bg-purple-500 dark:hover:text-white rounded-lg transition-all shadow-sm" 
                                                        title="Imprimir Ticket Térmico"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal de Detalle */}
            {ncSeleccionada && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200/60 dark:border-slate-800">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-rose-950/20">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                    <Ban className="w-5 h-5 text-rose-600" />
                                    Nota de Crédito {ncSeleccionada.numeroDocumento}
                                </h3>
                                <p className="text-xs text-slate-400 font-mono mt-0.5">
                                    Generada el {new Date(ncSeleccionada.fechaEmision).toLocaleDateString('es-PE')}
                                </p>
                            </div>
                            <button
                                onClick={() => setNcSeleccionada(null)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="grid grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800 text-sm">
                                <div className="space-y-3">
                                    <div>
                                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Cliente Destino</h4>
                                        <p className="font-bold text-slate-900 dark:text-slate-100">{ncSeleccionada.clienteNombre}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">RUC/DNI: {ncSeleccionada.clienteDocumento || '-'}</p>
                                    </div>
                                    <div>
                                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Comprobante Modificado</h4>
                                        <p className="text-xs text-slate-700 dark:text-slate-300 font-mono font-bold">{ncSeleccionada.documentoModificado}</p>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div>
                                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Motivo de Emisión</h4>
                                        <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">{ncSeleccionada.motivoDescripcion}</p>
                                        <p className="text-[10px] text-slate-400 font-mono">Código Tipo: {ncSeleccionada.codigoMotivo}</p>
                                    </div>
                                    <div>
                                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Total Anulado</h4>
                                        <p className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400">S/ {ncSeleccionada.total?.toFixed(2)}</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div>
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Detalle de Productos Afectados</h4>
                                <div className="border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 uppercase font-semibold">
                                            <tr>
                                                <th className="px-4 py-2.5 text-left">Producto</th>
                                                <th className="px-4 py-2.5 text-right">Cant.</th>
                                                <th className="px-4 py-2.5 text-right">P. Unitario</th>
                                                <th className="px-4 py-2.5 text-right">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {ncSeleccionada.detalles?.map(d => (
                                                <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100 font-medium">
                                                        {d.productoNombre} <span className="text-slate-400 font-mono text-[10px]">({d.productoCodigo})</span>
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">{d.cantidad}</td>
                                                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">S/ {d.precioUnitario?.toFixed(2)}</td>
                                                    <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">S/ {d.subtotal?.toFixed(2)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Estado y Respuesta SUNAT</h4>
                                <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-4 border border-slate-200/60 dark:border-slate-800">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase ${
                                            ncSeleccionada.estadoSunat === 'ACEPTADO' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 
                                            ncSeleccionada.estadoSunat === 'RECHAZADO' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                                            'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                        }`}>
                                            {ncSeleccionada.estadoSunat}
                                        </span>
                                    </div>
                                    {ncSeleccionada.mensajeCdr && (
                                        <p className="text-xs text-slate-600 dark:text-slate-300 font-mono bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 whitespace-pre-wrap break-words">
                                            {ncSeleccionada.mensajeCdr}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => { setComunicacionType('WHATSAPP'); setShowComunicacionesModal(true); }}
                                    className="px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 text-xs font-bold rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-all flex items-center gap-1.5"
                                >
                                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                </button>
                                <button 
                                    onClick={() => { setComunicacionType('EMAIL'); setShowComunicacionesModal(true); }}
                                    className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5"
                                >
                                    <Mail className="w-3.5 h-3.5" /> Correo
                                </button>
                            </div>
                            <button
                                onClick={() => setNcSeleccionada(null)}
                                className="px-5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {ncImprimir && (
                <NcPrintTemplate 
                    nc={ncImprimir} 
                    onCerrar={() => setNcImprimir(null)} 
                />
            )}
            {ncImprimirTicket && (
                <NcPrintTicketTemplate 
                    nc={ncImprimirTicket} 
                    onCerrar={() => setNcImprimirTicket(null)} 
                />
            )}

            <ComunicacionesModal 
                isOpen={showComunicacionesModal} 
                onClose={() => setShowComunicacionesModal(false)} 
                venta={ncSeleccionada} 
                type={comunicacionType} 
            />
        </div>
    );
};

export default NotasCreditoScreen;
