import React, { useRef, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { Printer, X, Download, Loader2, FileText, Receipt, MessageCircle, Mail, FileCode, CheckCircle2, Clock, AlertOctagon } from 'lucide-react';
import QRCode from 'react-qr-code';
import logoFe from '../assets/logo-demo.svg';
import { EMPRESA_DEMO, CONSULTA_URL } from '../config/demo';
import FacturaA4Template from './FacturaA4Template';
import ComunicacionesModal from './ComunicacionesModal';
import { downloadXML } from '../services/VentaService';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import { getClienteDocumentoInfo, getClienteNombreImpresion } from '../utils/clienteDocumentoUtils';
import { toast } from 'sonner';

const TicketVenta = ({ venta, onClose, initialFormat }) => {
    const ticketRef = useRef(null);
    const a4Ref = useRef(null);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [showComunicacionesModal, setShowComunicacionesModal] = useState(false);
    const [comunicacionType, setComunicacionType] = useState('WHATSAPP');

    const isFactura = venta?.tipoComprobante === 'FACTURA';
    const isBoleta = venta?.tipoComprobante === 'BOLETA';
    const isNotaVenta = !isFactura && !isBoleta;

    // Formato activo: 'TICKET' o 'A4'. Si viene initialFormat se respeta; sino, por defecto 'TICKET'
    const [formato, setFormato] = useState(() => {
        if (initialFormat) return initialFormat;
        return 'TICKET';
    });
    
    let tituloComprobante = 'BOLETA ELECTRÓNICA';
    if (isFactura) tituloComprobante = 'FACTURA ELECTRÓNICA';
    else if (isNotaVenta) tituloComprobante = 'NOTA DE VENTA';
    
    let nombreComprobanteResumen = 'Boleta Electrónica';
    if (isFactura) nombreComprobanteResumen = 'Factura Electrónica';
    else if (isNotaVenta) nombreComprobanteResumen = 'Nota de Venta';

    const numDoc = venta?.numeroComprobante || '00000000';
    const nombreArchivo = `${isFactura ? 'Factura' : isBoleta ? 'Boleta' : 'Comprobante'}_${numDoc}_${formato}`;
    const infoDocCliente = getClienteDocumentoInfo(venta?.clienteDocumento, venta?.clienteTipoDocumento, isFactura);
    const clienteNombre = getClienteNombreImpresion(venta);

    useEffect(() => {
        if (!nombreArchivo) return;
        const prevTitle = document.title;
        document.title = nombreArchivo;
        return () => {
            document.title = prevTitle;
        };
    }, [nombreArchivo]);

    // Listener para afterprint y tecla escape para evitar que Chrome congele los eventos del mouse
    useEffect(() => {
        const handleAfterPrint = () => {
            document.body.style.display = 'none';
            void document.body.offsetHeight;
            document.body.style.display = '';

            document.querySelectorAll('iframe[id*="html2pdf"], .html2pdf__container').forEach(el => el.remove());
        };

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('afterprint', handleAfterPrint);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('afterprint', handleAfterPrint);
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.display = 'none';
            void document.body.offsetHeight;
            document.body.style.display = '';
        };
    }, [onClose]);

    if (!venta) return null;

    const fechaFormateada = new Date(venta.fecha).toLocaleString('es-PE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });

    const handleImprimir = () => {
        setTimeout(() => {
            window.print();
        }, 80);
    };

    const generarPdfDoc = async (formatoAUsar = formato) => {
        const element = formatoAUsar === 'A4' ? a4Ref.current : ticketRef.current;
        if (!element) {
            console.error("No se encontró el elemento para generar PDF");
            return null;
        }
        try {
            const html2canvas = (await import('html2canvas-pro')).default;
            const { jsPDF } = await import('jspdf');
            
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);

            if (formatoAUsar === 'A4') {
                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });
                const imgWidth = 210;
                const pageHeight = 297;
                const imgHeight = (canvas.height * imgWidth) / canvas.width;

                if (imgHeight <= pageHeight) {
                    pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
                } else {
                    let heightLeft = imgHeight;
                    let position = 0;
                    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
                    heightLeft -= pageHeight;
                    while (heightLeft > 5) {
                        position -= pageHeight;
                        pdf.addPage();
                        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
                        heightLeft -= pageHeight;
                    }
                }
                return pdf;
            } else {
                const imgWidth = 80; // mm de ancho para ticketera
                const imgHeight = (canvas.height * imgWidth) / canvas.width;

                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: [imgWidth, Math.max(imgHeight, 100)]
                });

                pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
                return pdf;
            }
        } finally {
            document.querySelectorAll('iframe[id*="html2pdf"], .html2pdf__container').forEach(el => el.remove());
        }
    };

    const handleDescargarPdf = async () => {
        try {
            setGeneratingPdf(true);
            const pdf = await generarPdfDoc(formato);
            if (!pdf) return;
            pdf.save(`${nombreArchivo}.pdf`);
            toast.success("PDF descargado correctamente");
        } catch (err) {
            console.error("Error al descargar PDF:", err);
            try { window.print(); } catch { /* ignore */ }
        } finally {
            setGeneratingPdf(false);
            document.querySelectorAll('iframe[id*="html2pdf"], .html2pdf__container').forEach(el => el.remove());
        }
    };

    const handleGenerarPdfBlob = async () => {
        try {
            const pdf = await generarPdfDoc(formato);
            if (!pdf) throw new Error("No se pudo generar el documento PDF");
            return pdf.output('blob');
        } finally {
            document.querySelectorAll('iframe[id*="html2pdf"], .html2pdf__container').forEach(el => el.remove());
        }
    };

    const modalContent = (
        <div 
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
            className="print-portal-container fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm overflow-y-auto cursor-pointer"
        >
            <div 
                onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
                className="min-h-full w-full py-6 px-4 flex flex-col items-center justify-start print:py-0 print:px-0 cursor-pointer"
            >
                {/* ── BARRA SUPERIOR DE SELECTOR DE FORMATO (NO IMPRIMIBLE) ── */}
                <div 
                    onClick={(e) => e.stopPropagation()} 
                    className="mb-4 print:hidden flex flex-wrap items-center justify-center gap-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700 shadow-2xl z-20 cursor-default"
                >
                    <span className="text-xs font-bold text-slate-300 px-3 hidden sm:inline">
                        Formato de Comprobante:
                    </span>
                    <button
                        type="button"
                        onClick={() => setFormato('TICKET')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                            formato === 'TICKET'
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/40 scale-102'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <Receipt className="w-4 h-4" />
                        Ticket (80mm)
                    </button>
                    <button
                        type="button"
                        onClick={() => setFormato('A4')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                            formato === 'A4'
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/40 scale-102'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <FileText className="w-4 h-4" />
                        Formato A4 (Hoja Completa)
                    </button>
                </div>

                {/* ── ESTADO DE TRANSMISIÓN SUNAT (NO IMPRIMIBLE) ── */}
                {!isNotaVenta && (
                    <div 
                        onClick={(e) => e.stopPropagation()}
                        className="mb-4 print:hidden flex items-center justify-center cursor-default animate-fade-in"
                    >
                        {venta.estadoSunat === 'ACEPTADO' ? (
                            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 shadow-lg shadow-emerald-950/40">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                <span>SUNAT: Comprobante Aceptado (CDR Recibido)</span>
                            </div>
                        ) : venta.estadoSunat === 'RECHAZADO' ? (
                            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold text-rose-300 bg-rose-950/80 border border-rose-500/40 shadow-lg shadow-rose-950/40">
                                <AlertOctagon className="w-4 h-4 text-rose-400" />
                                <span>SUNAT: Comprobante Rechazado / Observado</span>
                            </div>
                        ) : (
                            <div 
                                title="El comprobante fue generado y firmado digitalmente con éxito (Hash válido). La constancia con SUNAT se sincronizará de forma automática."
                                className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold text-sky-200 bg-slate-900/90 border border-sky-500/40 shadow-lg shadow-sky-950/40"
                            >
                                <Clock className="w-4 h-4 text-sky-400 animate-pulse" />
                                <span>SUNAT: Sincronización en segundo plano (Firma válida)</span>
                            </div>
                        )}
                    </div>
                )}

                {/* ── CONTENEDOR PRINCIPAL: DOCUMENTO + BOTONES LATERALES ── */}
                <div className="flex flex-col lg:flex-row items-center lg:items-start gap-5 print:block cursor-default" onClick={(e) => e.stopPropagation()}>
                    
                    {/* ── 1. RENDERIZADO FORMATO TICKET ── */}
                    {formato === 'TICKET' && (
                        <div 
                            ref={ticketRef}
                            className="print-target print-target-ticket bg-white rounded-xl shadow-2xl px-4 py-3 w-[350px] max-w-full relative print:shadow-none print:w-[80mm] print:p-2 print:m-0 shrink-0"
                            style={{ fontFamily: "'Courier New', Courier, monospace" }}
                        >
                            {/* Header */}
                            <div className="text-center mb-2">
                                <img
                                    src={logoFe}
                                    alt="Ferretería Demo"
                                    className="block mx-auto max-w-full"
                                    style={{ width: '30mm', height: 'auto', transform: 'scaleX(1.38)' }}
                                />
                                <p className="text-xs text-gray-600 uppercase font-semibold">RUC: {EMPRESA_DEMO.ruc}</p>
                                <p className="text-xs text-gray-600 uppercase">{EMPRESA_DEMO.direccion}</p>
                                
                                <div className="border-t border-dashed border-gray-300 my-1"></div>
                                
                                <h2 className="text-lg font-bold uppercase tracking-widest">{tituloComprobante}</h2>
                                <p className="text-xl font-bold mt-1">{numDoc}</p>
                            </div>

                            {/* Info */}
                            <div className="text-xs mb-2 space-y-0.5">
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-500">FECHA:</span>
                                    <span className="font-bold">{fechaFormateada}</span>
                                </div>
                                {clienteNombre && <div className="flex justify-between">
                                    <span className="font-semibold text-gray-500">CLIENTE:</span>
                                    <span className="font-bold text-right truncate max-w-[180px]">{clienteNombre}</span>
                                </div>}
                                {infoDocCliente.tieneDocumento && <div className="flex justify-between">
                                    <span className="font-semibold text-gray-500">{infoDocCliente.etiqueta}</span>
                                    <span className="font-bold">{infoDocCliente.numeroMostrar}</span>
                                </div>}
                                {venta.numeroGuia && (
                                    <div className="flex justify-between">
                                        <span className="font-semibold text-gray-500">GUÍA:</span>
                                        <span className="font-bold uppercase font-mono">{venta.numeroGuia}</span>
                                    </div>
                                )}
                                {venta.ordenCompra && (
                                    <div className="flex justify-between">
                                        <span className="font-semibold text-gray-500">O/C:</span>
                                        <span className="font-bold uppercase font-mono">{venta.ordenCompra}</span>
                                    </div>
                                )}
                                {venta.observaciones && (
                                    <div className="text-[10px] text-gray-600 pt-0.5 border-t border-gray-200 mt-1">
                                        <span className="font-semibold text-gray-500">OBS: </span>
                                        <span>{venta.observaciones}</span>
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-dashed border-gray-300 my-2"></div>

                            {/* Items */}
                            <div className="mb-2">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-gray-200">
                                            <th className="text-left pb-1 pr-2 font-semibold text-gray-500 uppercase">Cant</th>
                                            <th className="text-left pb-1 font-semibold text-gray-500 uppercase">Descripción</th>
                                            <th className="text-right pb-1 font-semibold text-gray-500 uppercase">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {venta.detalles?.map((item, idx) => {
                                            if (item.esAccesorio) return null;
                                            const unidadAbrev = obtenerAbreviaturaUnidad(item);
                                            return (
                                                <React.Fragment key={idx}>
                                                    <tr>
                                                        <td className="py-1 align-top font-bold whitespace-nowrap pr-2">
                                                            {item.cantidad}
                                                        </td>
                                                        <td className="py-1 align-top pr-2">
                                                            <div className="font-bold uppercase break-words text-wrap">{formatearDescripcionComprobante(item.productoNombre)}</div>
                                                            <div className="text-[10px] text-gray-500 font-medium">PU: S/ {item.precioUnitario?.toFixed(2)} / {unidadAbrev}</div>
                                                        </td>
                                                        <td className="py-1 align-top text-right font-bold whitespace-nowrap">S/ {item.subtotal?.toFixed(2)}</td>
                                                    </tr>
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="border-t border-dashed border-gray-300 my-2"></div>

                            {/* Totals */}
                            <div className="space-y-0.5 text-sm mb-3">
                                {!isNotaVenta && (
                                    <>
                                        <div className="flex justify-between text-gray-600">
                                            <span className="font-semibold">SUBTOTAL:</span>
                                            <span className="font-bold">S/ {venta.subtotal?.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between text-gray-600">
                                            <span className="font-semibold">IGV (18%):</span>
                                            <span className="font-bold">S/ {venta.igv?.toFixed(2)}</span>
                                        </div>
                                    </>
                                )}
                                <div className="flex justify-between text-xl mt-2 pt-2 border-t border-gray-800">
                                    <span className="font-black">TOTAL:</span>
                                    <span className="font-black">S/ {venta.total?.toFixed(2)}</span>
                                </div>
                                {venta.montoRetencion > 0 && (
                                    <>
                                        <div className="flex justify-between text-gray-600 mt-2 text-sm">
                                            <span className="font-semibold">RET. IGV (3%):</span>
                                            <span className="font-bold">- S/ {venta.montoRetencion?.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between text-xl mt-1 pt-1 border-t border-gray-800">
                                            <span className="font-black">NETO PAGO:</span>
                                            <span className="font-black">S/ {(venta.total - venta.montoRetencion).toFixed(2)}</span>
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Payment */}
                            <div className="text-center text-xs text-gray-600 mb-2">
                                <p className="uppercase font-bold">{venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL' ? 'CRÉDITO' : 'CONTADO'} · {venta.medioPago || 'EFECTIVO'}</p>
                            </div>

                            {/* Información de Crédito */}
                            {(venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL') && (
                                <div className="border border-gray-400 p-1.5 text-[10px] mb-2 rounded-sm">
                                    <div className="flex justify-between mb-1">
                                        <span className="text-gray-600">Neto pendiente:</span>
                                        <span className="font-bold">S/ {((venta.total || 0) - (venta.montoRetencion || 0)).toFixed(2)}</span>
                                    </div>
                                    <table className="w-full text-[9px] text-center border-t border-gray-300 pt-1 mt-1">
                                        <thead>
                                            <tr className="text-gray-500 font-bold">
                                                <th className="pb-1">N° Cuota</th>
                                                <th className="pb-1">Vencimiento</th>
                                                <th className="pb-1 text-right">Monto</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="font-bold">1</td>
                                                <td className="font-bold">{venta.fechaVencimiento ? new Date(venta.fechaVencimiento).toLocaleDateString('es-PE') : 'A convenir'}</td>
                                                <td className="font-bold text-right">S/ {((venta.total || 0) - (venta.montoRetencion || 0)).toFixed(2)}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Información de Retención */}
                            {venta.montoRetencion > 0 && (
                                <div className="border border-gray-400 p-1.5 text-[10px] mb-2 rounded-sm">
                                    <p className="font-bold border-b border-gray-300 pb-1 mb-1 uppercase tracking-wide">Información de la retención</p>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-gray-600">Base Imponible:</span>
                                        <span className="font-bold">S/ {venta.total?.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-gray-600">Porcentaje:</span>
                                        <span className="font-bold">3.00%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Monto Retenido:</span>
                                        <span className="font-bold">S/ {venta.montoRetencion?.toFixed(2)}</span>
                                    </div>
                                </div>
                            )}

                            {/* Footer QR y Leyenda SUNAT */}
                            <div className="text-center flex flex-col items-center">
                                {!isNotaVenta && (
                                    <div className="w-28 h-28 mb-1 p-1 bg-white border border-gray-200 rounded-lg">
                                        <QRCode
                                            value={`${EMPRESA_DEMO.ruc}|${isFactura ? '01' : '03'}|${numDoc}|${venta.igv?.toFixed(2) || '0.00'}|${venta.total?.toFixed(2) || '0.00'}|${(typeof venta.fecha === 'string' ? venta.fecha : (venta.fecha instanceof Date ? venta.fecha.toISOString() : String(venta.fecha || ''))).substring(0, 10)}|${infoDocCliente.codigoSunat}|${infoDocCliente.numeroMostrar === '-' ? '00000000' : infoDocCliente.numeroMostrar}|${venta.hashCpe || ''}|`}
                                            size={104}
                                            level="M"
                                            className="w-full h-full"
                                        />
                                    </div>
                                )}

                                <div className="text-[10px] text-gray-600 font-medium max-w-[260px] leading-tight space-y-1">
                                    <p className="uppercase font-bold text-gray-800">
                                        Representación impresa de la {nombreComprobanteResumen}
                                    </p>
                                    {!isNotaVenta && (
                                        <p className="text-[9.5px]">
                                            Consulte su comprobante en:<br/>
                                            <span className="font-bold text-gray-900 break-all">{CONSULTA_URL}</span>
                                        </p>
                                    )}
                                </div>

                                <p className="mt-1 text-[9px] text-gray-500 font-semibold italic">
                                    * No se aceptan cambios ni devoluciones pasadas las 48h.
                                </p>
                                <p className="mt-1 font-black uppercase tracking-widest text-sm">
                                    ¡Gracias por su compra!
                                </p>
                            </div>
                        </div>
                    )}

                    {/* ── 2. RENDERIZADO FORMATO A4 ── */}
                    {formato === 'A4' && (
                        <div className="print-target print-target-a4 bg-white rounded-xl shadow-2xl max-w-full overflow-x-auto print:shadow-none print:m-0 print:p-0">
                            <FacturaA4Template ref={a4Ref} venta={venta} />
                        </div>
                    )}

                    {/* ── BOTONES DE ACCIÓN LATERALES (NO IMPRIMIBLES) ── */}
                    <div className="flex flex-row lg:flex-col gap-3 sticky top-8 print:hidden shrink-0">
                        <button
                            type="button"
                            onClick={handleImprimir}
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                        >
                            <Printer className="w-5 h-5" />
                            {formato === 'A4' ? 'Imprimir Factura A4' : 'Imprimir Ticket'}
                        </button>
                        <button
                            type="button"
                            onClick={() => { setComunicacionType('WHATSAPP'); setShowComunicacionesModal(true); }}
                            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                            title="Enviar por WhatsApp"
                        >
                            <MessageCircle className="w-5 h-5" />
                            WhatsApp
                        </button>
                        <button
                            type="button"
                            onClick={() => { setComunicacionType('EMAIL'); setShowComunicacionesModal(true); }}
                            className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                            title="Enviar por Correo Electrónico"
                        >
                            <Mail className="w-5 h-5" />
                            Correo
                        </button>
                        <button
                            type="button"
                            onClick={handleDescargarPdf}
                            disabled={generatingPdf}
                            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-800 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                            {generatingPdf ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Download className="w-5 h-5" />
                            )}
                            Descargar PDF
                        </button>
                        {!isNotaVenta && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (venta?.id) {
                                        toast.info(`Descargando XML de ${numDoc}...`);
                                        downloadXML(venta.id, `${isFactura ? 'Factura' : 'Boleta'}_${numDoc}.xml`);
                                    } else {
                                        toast.error("No se encontró el ID de la venta para descargar XML");
                                    }
                                }}
                                className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                                title="Descargar archivo XML oficial (UBL 2.1)"
                            >
                                <FileCode className="w-5 h-5" />
                                Descargar XML
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex items-center gap-2 bg-white hover:bg-gray-100 text-gray-800 px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                            Cerrar
                        </button>
                    </div>
                </div>

                {/* Modal de Comunicaciones (WhatsApp / Correo) */}
                <ComunicacionesModal
                    isOpen={showComunicacionesModal}
                    onClose={() => setShowComunicacionesModal(false)}
                    venta={venta}
                    type={comunicacionType}
                    onGeneratePdfBlob={handleGenerarPdfBlob}
                    documentoNombre={nombreArchivo}
                />
            </div>
            
            <style>{`
                @media print {
                    body * {
                        visibility: hidden !important;
                    }
                    .print-target, .print-target * {
                        visibility: visible !important;
                    }
                    .print-portal-container {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        height: auto !important;
                        background: transparent !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        overflow: visible !important;
                    }
                    .print-target-ticket {
                        display: block !important;
                        position: relative !important;
                        margin: 0 auto !important;
                        padding: 6px 10px !important;
                        width: 80mm !important;
                        max-width: 80mm !important;
                        box-shadow: none !important;
                        border: none !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        page-break-after: avoid !important;
                        page-break-before: avoid !important;
                    }
                    .print-target-a4 {
                        display: block !important;
                        position: relative !important;
                        margin: 0 auto !important;
                        padding: 0 !important;
                        width: 210mm !important;
                        max-width: 210mm !important;
                        box-shadow: none !important;
                        border: none !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                    @page {
                        margin: ${formato === 'A4' ? '10mm 12mm' : '2mm 0'};
                        size: ${formato === 'A4' ? 'A4 portrait' : 'auto'};
                    }
                }
            `}</style>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default TicketVenta;
