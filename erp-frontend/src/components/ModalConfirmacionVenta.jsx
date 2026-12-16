import React from 'react';
import ReactDOM from 'react-dom';
import { 
    X, 
    CheckCircle2, 
    User, 
    Building2, 
    CreditCard, 
    Calendar, 
    Receipt, 
    FileText, 
    ShieldCheck, 
    Loader2, 
    ArrowRight, 
    Tag,
    AlertCircle
} from 'lucide-react';
import { getClienteDocumentoInfo } from '../utils/clienteDocumentoUtils';
import { MIN_FACTURA_SOLES } from '../utils/facturaUtils';

const METODOS_PAGO_INFO = {
    'EFECTIVO': { label: 'Efectivo', desc: 'Pago en caja física', img: '/img/pagos/efectivo.png' },
    'TRANSFERENCIA': { label: 'BCP Transferencia', desc: 'Depósito / Transferencia', img: '/img/pagos/bcp.png' },
    'YAPE': { label: 'Yape', desc: 'Billetera digital móvil', img: '/img/pagos/yape.png' },
    'PLIN': { label: 'Plin', desc: 'Billetera digital móvil', img: '/img/pagos/plin.png' }
};

const COMPROBANTE_CONFIG = {
    'BOLETA': {
        nombre: 'Boleta de Venta Electrónica',
        badge: 'BOLETA',
        colorClass: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
    },
    'FACTURA': {
        nombre: 'Factura Electrónica',
        badge: 'FACTURA',
        colorClass: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
    },
    'NOTA_VENTA': {
        nombre: 'Nota de Venta',
        badge: 'NOTA DE VENTA',
        colorClass: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
    }
};

const ModalConfirmacionVenta = ({
    isOpen,
    onClose,
    onConfirm,
    isProcessing = false,
    datosVenta
}) => {
    if (!isOpen || !datosVenta) return null;

    const {
        tipoComprobante = 'BOLETA',
        condicionPago = 'CONTADO',
        metodoPago = 'EFECTIVO',
        diasCredito,
        fechaVencimiento,
        cliente,
        clienteNombre,
        numeroGuia,
        ordenCompra,
        observaciones,
        carrito = [],
        subtotal = 0,
        igv = 0,
        total = 0,
        aumentoTotal = 0,
        descuentoTotal = 0,
        retencionIgv = 0,
        totalNeto = total
    } = datosVenta;

    const comprobanteInfo = COMPROBANTE_CONFIG[tipoComprobante] || COMPROBANTE_CONFIG['BOLETA'];
    const metodoInfo = METODOS_PAGO_INFO[metodoPago] || { label: metodoPago, desc: 'Medio de pago', img: null };
    const esCredito = condicionPago === 'CREDITO';
    const esFactura = tipoComprobante === 'FACTURA';
    const facturaInvalida = esFactura && Number(totalNeto || 0) < MIN_FACTURA_SOLES;

    // Precio unitario visible: producto base + accesorios (sin aumento ni descuento).
    // Solo presentación: los montos del comprobante vienen de item.subtotal.
    const getAccesoriosUnitario = (item) => {
        const cant = parseFloat(item.cantidad) || 0;
        const accTotal = (item.accesorios || []).reduce((s, a) => s + (Number(a.subtotal) || 0), 0);
        return cant > 0 ? accTotal / cant : 0;
    };

    const getPrecioUnitarioConAccesorios = (item) => {
        const base = Number(item.precioBase !== undefined ? item.precioBase : item.precioUnitario) || 0;
        return base + getAccesoriosUnitario(item);
    };

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                
                {/* Header del Modal */}
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/80 dark:bg-slate-850/80 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-blue-500/20">
                            <Receipt className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                                    Confirmar Emisión de Venta
                                </h2>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${comprobanteInfo.colorClass}`}>
                                    {comprobanteInfo.badge}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Verifique los datos antes de emitir y generar el comprobante
                            </p>
                        </div>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose} 
                        disabled={isProcessing}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-xl transition-colors shadow-2xs border border-slate-200 dark:border-slate-700 cursor-pointer disabled:opacity-50"
                        title="Cerrar y modificar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Contenido Principal con Scroll */}
                <div className="p-5 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                    
                    {/* Tarjetas de Información: Cliente y Pago (2 columnas en desktop) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        
                        {/* Tarjeta: Cliente y Comprobante */}
                        <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                                {cliente?.tipoDocumento === 'RUC' ? (
                                    <Building2 className="w-3.5 h-3.5 text-blue-500" />
                                ) : (
                                    <User className="w-3.5 h-3.5 text-blue-500" />
                                )}
                                <span>Datos del Cliente</span>
                            </div>
                            <div>
                                <div className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate" title={clienteNombre}>
                                    {clienteNombre || 'Cliente Varios (Público General)'}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    {(() => {
                                        const docInfo = getClienteDocumentoInfo(cliente?.numeroDocumento, cliente?.tipoDocumento);
                                        return (
                                            <span className="font-mono font-medium">
                                                {docInfo.tieneDocumento ? `${docInfo.tipo}: ${docInfo.numeroMostrar}` : 'Sin comprobante nominal (Clientes Varios)'}
                                            </span>
                                        );
                                    })()}
                                    {cliente?.esAgenteRetencion && (
                                        <span className="bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-1.5 py-0.2 text-[10px] font-bold rounded">
                                            Agente Retención
                                        </span>
                                    )}
                                </div>
                                {cliente?.direccion && (
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-1">
                                        {cliente.direccion}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Tarjeta: Forma y Medio de Pago */}
                        <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                                    <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Forma de Pago</span>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    esCredito 
                                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' 
                                        : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                }`}>
                                    {esCredito ? 'A CRÉDITO' : 'AL CONTADO'}
                                </span>
                            </div>

                            {esCredito ? (
                                <div className="space-y-1">
                                    <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5" />
                                        <span>
                                            Vence: <strong className="font-bold">{fechaVencimiento || 'No especificada'}</strong>
                                            {diasCredito !== undefined && diasCredito !== null && (
                                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded ml-1.5">
                                                    ({diasCredito} {parseInt(diasCredito, 10) === 1 ? 'día' : 'días'})
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                        Estado: Pendiente de cobro
                                    </p>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2.5">
                                    {metodoInfo.img ? (
                                        <img 
                                            src={metodoInfo.img} 
                                            alt={metodoInfo.label} 
                                            className="w-7 h-7 object-contain rounded-md shrink-0 drop-shadow-2xs bg-white dark:bg-slate-800 p-0.5" 
                                        />
                                    ) : (
                                        <div className="w-7 h-7 rounded-md bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center font-bold text-xs">
                                            S/
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                                            {metodoInfo.label}
                                        </div>
                                        <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                            {metodoInfo.desc}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Datos Adicionales Factura SUNAT (Guía de Remisión / Orden de Compra / Observaciones) */}
                    {(numeroGuia || ordenCompra || observaciones) && (
                        <div className="bg-blue-50/80 dark:bg-blue-950/40 p-3.5 rounded-2xl border border-blue-200/80 dark:border-blue-800/60 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 font-bold text-blue-900 dark:text-blue-300">
                                    <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                    <span>Datos SUNAT (Factura Electrónica)</span>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                                    UBL 2.1
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                {numeroGuia && (
                                    <div>
                                        <span className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                                            Guía de Remisión:
                                        </span>
                                        <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800 inline-block mt-0.5">
                                            {numeroGuia}
                                        </span>
                                    </div>
                                )}
                                {ordenCompra && (
                                    <div>
                                        <span className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                                            Orden de Compra:
                                        </span>
                                        <span className="font-mono font-bold text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-700 inline-block mt-0.5">
                                            {ordenCompra}
                                        </span>
                                    </div>
                                )}
                                {observaciones && (
                                    <div className={(numeroGuia || ordenCompra) ? "sm:col-span-2" : "sm:col-span-2"}>
                                        <span className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                                            Observaciones para SUNAT:
                                        </span>
                                        <p className="text-slate-700 dark:text-slate-300 font-medium text-xs mt-0.5 leading-snug">
                                            {observaciones}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Lista de Productos y Accesorios */}
                    <div className="bg-white dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                                <Tag className="w-3.5 h-3.5 text-blue-500" />
                                Productos ({carrito.length} {carrito.length === 1 ? 'ítem' : 'ítems'})
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                Cantidad total: {carrito.reduce((s, i) => s + (parseFloat(i.cantidad) || 0), 0)} unids.
                            </span>
                        </div>

                        <div className="max-h-52 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
                            {carrito.map((item, idx) => {
                                const cant = parseFloat(item.cantidad) || 0;
                                const pUnit = getPrecioUnitarioConAccesorios(item);
                                const accUnit = getAccesoriosUnitario(item);
                                const aum = parseFloat(item.aumento) || 0;
                                const desc = parseFloat(item.descuento) || 0;

                                return (
                                    <div key={item.productoId || idx} className="p-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-extrabold text-blue-600 dark:text-blue-400 text-xs font-mono bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded">
                                                        {cant}x
                                                    </span>
                                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                                                        {item.productoNombre}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400 font-mono">
                                                    <span>{item.productoCodigo}</span>
                                                    <span>•</span>
                                                    <span>P. Unit: S/ {pUnit.toFixed(2)}</span>
                                                    {accUnit > 0 && (
                                                        <span className="text-blue-500 dark:text-blue-400 font-sans font-medium">
                                                            (+S/ {accUnit.toFixed(2)} acc.)
                                                        </span>
                                                    )}
                                                    {aum > 0 && (
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-sans font-medium">
                                                            (+S/ {aum.toFixed(2)} aum.)
                                                        </span>
                                                    )}
                                                    {desc > 0 && (
                                                        <span className="text-rose-500 dark:text-rose-400 font-sans font-medium">
                                                            (-S/ {desc.toFixed(2)} dscto.)
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Detalle de accesorios combinados */}
                                                {item.accesorios && item.accesorios.length > 0 && (
                                                    <div className="mt-1.5 pl-3 border-l-2 border-blue-300 dark:border-blue-700 space-y-0.5">
                                                        {item.accesorios.map(acc => (
                                                            <div key={acc.productoId} className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                                                                <span>+ {acc.cantidad}x {acc.productoNombre}</span>
                                                                <span className="font-mono">S/ {(acc.subtotal || (acc.precioUnitario * acc.cantidad)).toFixed(2)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="text-right shrink-0">
                                                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 font-mono">
                                                    S/ {(parseFloat(item.subtotal) || 0).toFixed(2)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Desglose de Totales y Total Destacado */}
                    <div className="bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-2">
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <div className="flex justify-between">
                                <span>Subtotal (Gravadas):</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">
                                    S/ {subtotal.toFixed(2)}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span>IGV (18%):</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">
                                    S/ {igv.toFixed(2)}
                                </span>
                            </div>

                            {aumentoTotal > 0 && (
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                    <span>Flete / Aumento:</span>
                                    <span className="font-semibold font-mono">+ S/ {aumentoTotal.toFixed(2)}</span>
                                </div>
                            )}

                            {descuentoTotal > 0 && (
                                <div className="flex justify-between text-rose-500 dark:text-rose-400">
                                    <span>Descuento aplicado:</span>
                                    <span className="font-semibold font-mono">- S/ {descuentoTotal.toFixed(2)}</span>
                                </div>
                            )}

                            {retencionIgv > 0 && (
                                <div className="flex justify-between text-rose-500 dark:text-rose-400 col-span-2">
                                    <span>Retención IGV (3% Agente de Retención):</span>
                                    <span className="font-semibold font-mono">- S/ {retencionIgv.toFixed(2)}</span>
                                </div>
                            )}
                        </div>

                        <div className="h-px bg-slate-200 dark:bg-slate-700 my-2"></div>

                        <div className="flex items-center justify-between">
                            <div>
                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                    {retencionIgv > 0 ? 'Total Neto a Cobrar' : 'Monto Total'}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    Incluye todos los impuestos (IGV)
                                </span>
                            </div>
                            <div className="text-right">
                                <span className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 tracking-tight font-mono">
                                    S/ {totalNeto.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {facturaInvalida && (
                        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                            <span>
                                <strong>Factura mínima S/ {MIN_FACTURA_SOLES.toFixed(2)}.</strong> Ajusta el monto o cambia el comprobante a BOLETA o NOTA DE VENTA.
                            </span>
                        </div>
                    )}
                </div>

                {/* Footer de Acciones */}
                <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-850/80 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row justify-end items-center gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isProcessing}
                        className="w-full sm:w-auto px-5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 shadow-2xs transition-all text-xs cursor-pointer disabled:opacity-50"
                    >
                        Modificar Venta
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isProcessing || carrito.length === 0 || facturaInvalida}
                        className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        {isProcessing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Emitiendo Comprobante...</span>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Confirmar y Emitir Venta</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default ModalConfirmacionVenta;
