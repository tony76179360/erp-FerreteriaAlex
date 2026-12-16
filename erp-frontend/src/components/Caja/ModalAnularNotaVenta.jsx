import React, { useState, useEffect } from 'react';
import { X, Ban, Search, AlertTriangle, CheckCircle2, RotateCcw, Package, DollarSign, User, Calendar, Loader2 } from 'lucide-react';
import { getPagedVentas, getVentaById, anularNotaVenta } from '../../services/VentaService';
import { toast } from 'sonner';

const MOTIVOS_PREDEFINIDOS = [
    'Devolución de producto por el cliente',
    'Solicitud de cambio por Factura',
    'Error en el cobro / digitación',
    'Pedido cancelado antes de entrega',
    'Otro motivo'
];

const ModalAnularNotaVenta = ({ isOpen, onClose, ventaPreseleccionadaId = null, onSuccess }) => {
    const [busqueda, setBusqueda] = useState('');
    const [ventasRecientes, setVentasRecientes] = useState([]);
    const [loadingVentas, setLoadingVentas] = useState(false);
    const [selectedVenta, setSelectedVenta] = useState(null);
    const [loadingDetalle, setLoadingDetalle] = useState(false);
    const [motivo, setMotivo] = useState(MOTIVOS_PREDEFINIDOS[0]);
    const [motivoPersonalizado, setMotivoPersonalizado] = useState('');
    const [procesando, setProcesando] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setMotivo(MOTIVOS_PREDEFINIDOS[0]);
            setMotivoPersonalizado('');
            if (ventaPreseleccionadaId) {
                cargarVentaPorId(ventaPreseleccionadaId);
            } else {
                setSelectedVenta(null);
                cargarNotasDeVenta();
            }
        }
    }, [isOpen, ventaPreseleccionadaId]);

    const cargarNotasDeVenta = async (query = '') => {
        setLoadingVentas(true);
        try {
            const resp = await getPagedVentas(0, 15, {
                tipoComprobante: 'NOTA_VENTA',
                search: query
            });
            // Filtrar solo las que no estén anuladas
            const noAnuladas = (resp.content || []).filter(v => v.estado !== 'ANULADO' && v.estado !== 'ANULADA');
            setVentasRecientes(noAnuladas);
        } catch (error) {
            console.error('Error cargando notas de venta:', error);
            toast.error('Error al consultar notas de venta');
        } finally {
            setLoadingVentas(false);
        }
    };

    const cargarVentaPorId = async (id) => {
        setLoadingDetalle(true);
        try {
            const data = await getVentaById(id);
            setSelectedVenta(data);
        } catch (error) {
            console.error('Error cargando detalle de venta:', error);
            toast.error('No se pudo obtener el detalle de la venta');
        } finally {
            setLoadingDetalle(false);
        }
    };

    const handleSelectVenta = (venta) => {
        cargarVentaPorId(venta.id);
    };

    const handleSearch = (e) => {
        const val = e.target.value;
        setBusqueda(val);
        cargarNotasDeVenta(val);
    };

    const handleConfirmarAnulacion = async () => {
        if (!selectedVenta) return;

        const motivoFinal = motivo === 'Otro motivo' ? motivoPersonalizado : motivo;
        if (!motivoFinal || !motivoFinal.trim()) {
            toast.error('Por favor ingresa un motivo de anulación');
            return;
        }

        setProcesando(true);
        try {
            await anularNotaVenta(selectedVenta.id, motivoFinal.trim());
            toast.success(`Nota de Venta ${selectedVenta.numeroComprobante || ''} anulada exitosamente. Stock retornado a inventario.`);
            onSuccess?.();
            onClose();
        } catch (error) {
            console.error('Error al anular:', error);
            toast.error(error.response?.data?.message || error.response?.data || error.message || 'Error al anular la nota de venta');
        } finally {
            setProcesando(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Modal Header */}
                <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-rose-50/50 dark:bg-rose-950/20">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-sm">
                            <RotateCcw className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                                Anulación de Nota de Venta / Devolución
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Reincorpora stock y asienta el egreso en la caja diaria
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
                    {!selectedVenta ? (
                        /* Selector de Venta */
                        <div className="space-y-4">
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                                <input
                                    type="text"
                                    placeholder="Buscar por número (ej. V001-00000001) o cliente..."
                                    value={busqueda}
                                    onChange={handleSearch}
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                                    autoFocus
                                />
                            </div>

                            <div className="space-y-2">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                    Notas de Venta Recientes
                                </p>
                                {loadingVentas ? (
                                    <div className="py-8 text-center text-slate-400 flex items-center justify-center gap-2">
                                        <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
                                        <span className="text-sm">Buscando comprobantes...</span>
                                    </div>
                                ) : ventasRecientes.length === 0 ? (
                                    <div className="py-8 text-center text-slate-400">
                                        <p className="text-sm">No se encontraron notas de venta para anular</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                                        {ventasRecientes.map((v) => (
                                            <div
                                                key={v.id}
                                                onClick={() => handleSelectVenta(v)}
                                                className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/60 bg-white dark:bg-slate-800/40 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 cursor-pointer transition-all flex items-center justify-between group"
                                            >
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-bold text-sm text-slate-800 dark:text-slate-200">
                                                            {v.numeroComprobante || `NV #${v.id}`}
                                                        </span>
                                                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                                                            {v.medioPago || 'EFECTIVO'}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                        {v.clienteNombre || 'Cliente Venta Rápida'} • {v.fecha ? new Date(v.fecha).toLocaleDateString('es-PE') : ''}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-mono font-extrabold text-base text-slate-900 dark:text-slate-100">
                                                        S/ {Number(v.total || 0).toFixed(2)}
                                                    </p>
                                                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        Seleccionar →
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        /* Detalle de Venta Seleccionada y Confirmación */
                        <div className="space-y-5">
                            {/* Resumen Card */}
                            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-black text-lg text-slate-900 dark:text-slate-100">
                                            {selectedVenta.numeroComprobante || `NV #${selectedVenta.id}`}
                                        </span>
                                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                            {selectedVenta.estadoPago || 'PAGADO'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        Cliente: <span className="font-semibold text-slate-700 dark:text-slate-200">{selectedVenta.clienteNombre || 'Cliente General'}</span>
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Fecha: {selectedVenta.fecha ? new Date(selectedVenta.fecha).toLocaleString('es-PE') : ''}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Monto a Devolver</span>
                                    <p className="font-mono font-black text-2xl text-rose-600 dark:text-rose-400">
                                        S/ {Number(selectedVenta.total || 0).toFixed(2)}
                                    </p>
                                    {!ventaPreseleccionadaId && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedVenta(null)}
                                            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold mt-1"
                                        >
                                            Cambiar comprobante
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Productos que retornarán al stock */}
                            <div>
                                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <Package className="w-4 h-4 text-indigo-500" />
                                    Productos que reingresarán al stock:
                                </p>
                                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                                    <table className="w-full text-left">
                                        <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">
                                            <tr>
                                                <th className="p-2.5">Producto</th>
                                                <th className="p-2.5 text-center">Cant. a Devolver</th>
                                                <th className="p-2.5 text-right">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                                            {(selectedVenta.detalles || []).map((det, idx) => (
                                                <tr key={idx}>
                                                    <td className="p-2.5 font-medium">{det.productoNombre}</td>
                                                    <td className="p-2.5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                                                        +{det.cantidad}
                                                    </td>
                                                    <td className="p-2.5 text-right font-mono">
                                                        S/ {Number(det.subtotal || 0).toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Motivo de anulación */}
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    Motivo de la Anulación:
                                </label>
                                <select
                                    value={motivo}
                                    onChange={(e) => setMotivo(e.target.value)}
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                                >
                                    {MOTIVOS_PREDEFINIDOS.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                                {motivo === 'Otro motivo' && (
                                    <input
                                        type="text"
                                        placeholder="Describe el motivo de la anulación..."
                                        value={motivoPersonalizado}
                                        onChange={(e) => setMotivoPersonalizado(e.target.value)}
                                        className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                                    />
                                )}
                            </div>

                            {/* Alerta de impacto en Caja y Stock */}
                            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs flex gap-3">
                                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <p className="font-bold">Efectos inmediatos de esta operación:</p>
                                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                                        <li>Se repondrá el stock de los productos devueltos al inventario físico.</li>
                                        <li>Se asentará un <strong>EGRESO de S/ {Number(selectedVenta.total || 0).toFixed(2)}</strong> en tu caja diaria abierta para que el efectivo físico cuadre exactamente.</li>
                                        <li>Si vas a emitir una <strong>Factura</strong> por este pedido, puedes emitirla a continuación; el nuevo ingreso compensará el egreso dejando la caja perfectamente cuadrada.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end items-center gap-3 bg-slate-50/50 dark:bg-slate-900/50">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={procesando}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 font-bold text-xs transition-all disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    {selectedVenta && (
                        <button
                            type="button"
                            onClick={handleConfirmarAnulacion}
                            disabled={procesando}
                            className="bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-rose-500/25 flex items-center gap-2 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
                        >
                            {procesando ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Anulando comprobante...</span>
                                </>
                            ) : (
                                <>
                                    <Ban className="w-4 h-4" />
                                    <span>Confirmar Anulación & Devolución</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ModalAnularNotaVenta;
