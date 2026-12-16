import React, { useRef, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { Download, Printer, X, Loader2, FileText, Receipt, HandCoins, MessageCircle, Mail, Clock, CheckCircle2, FileCode } from 'lucide-react';
import QRCode from 'react-qr-code';
import logoFe from '../assets/logo-demo.svg';
import { EMPRESA_DEMO } from '../config/demo';
import FacturaA4Template from './FacturaA4Template';
import ComunicacionesModal from './ComunicacionesModal';
import { downloadXML } from '../services/VentaService';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { imprimirElementoHtml } from '../utils/printUtils';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import { getClienteDocumentoInfo, getClienteNombreImpresion } from '../utils/clienteDocumentoUtils';
import { toast } from 'sonner';

const ComprobantePrintTemplate = ({ venta, onCerrar, onCobrar, autoDownload = false, initialFormat = 'A4' }) => {
    const a4Ref = useRef(null);
    const ticketRef = useRef(null);
    const [formato, setFormato] = useState(initialFormat || 'A4');
    const [generandoPdf, setGenerandoPdf] = useState(false);
    const [showComunicacionesModal, setShowComunicacionesModal] = useState(false);
    const [comunicacionType, setComunicacionType] = useState('WHATSAPP');

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onCerrar();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onCerrar]);

    if (!venta) return null;

    const isFactura = venta?.tipoComprobante === 'FACTURA';
    const isBoleta = venta?.tipoComprobante === 'BOLETA';
    const isNotaVenta = !isFactura && !isBoleta;

    const getTipoComprobanteLabel = () => {
        if (isFactura) return 'Factura Electrónica';
        if (isBoleta) return 'Boleta de Venta';
        if (isNotaVenta) return 'Nota de Venta';
        return venta?.tipoComprobante || 'Comprobante';
    };

    const numDoc = venta?.numeroComprobante || '00000000';
    const nombreArchivo = `${isFactura ? 'Factura' : isBoleta ? 'Boleta' : 'Nota_Venta'}_${numDoc}_${formato}`;
    const infoDocCliente = getClienteDocumentoInfo(venta?.clienteDocumento, venta?.clienteTipoDocumento, isFactura);
    const clienteNombre = getClienteNombreImpresion(venta);

    const handlePrint = () => {
        const targetElement = formato === 'A4' ? a4Ref.current : ticketRef.current;
        if (targetElement) {
            imprimirElementoHtml(targetElement, {
                title: nombreArchivo,
                formato: formato,
                padding: formato === 'A4' ? '12mm 15mm' : '4px 6px'
            });
        } else {
            window.print();
        }
    };

    const generarPdfDoc = async (formatoAUsar = formato) => {
        const targetElement = formatoAUsar === 'A4' ? a4Ref.current : ticketRef.current;
        if (!targetElement) {
            toast.error("No se encontró el elemento para generar el PDF");
            return null;
        }

        try {
            const html2canvas = (await import('html2canvas-pro')).default;
            const { jsPDF } = await import('jspdf');

            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

            const canvas = await html2canvas(targetElement, {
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
            setGenerandoPdf(true);
            const pdf = await generarPdfDoc(formato);
            if (!pdf) return;
            pdf.save(`${nombreArchivo}.pdf`);
            toast.success("PDF descargado correctamente");
        } catch (err) {
            console.error("Error al descargar PDF:", err);
            toast.error("Error al generar el PDF. Abriendo impresión...");
            try { window.print(); } catch (e) { /* ignore */ }
        } finally {
            setGenerandoPdf(false);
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

    useEffect(() => {
        if (autoDownload) {
            const timer = setTimeout(() => {
                handleDescargarPdf();
            }, 350);
            return () => clearTimeout(timer);
        }
    }, [autoDownload]);

    const fechaFormateada = venta.fecha ? new Date(venta.fecha).toLocaleString('es-PE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    }) : '';

    const esCredito = venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL';
    const totalVenta = Number(venta.total || 0);

    const modalContent = (
        <div 
            onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
            className="comprobante-modal-overlay fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md overflow-y-auto flex flex-col items-center py-6 px-4 print:p-0 print:bg-white print:static"
        >
            {/* ── BARRA SUPERIOR DE ACCIONES (FLOTANTE / TOOLBAR) ── */}
            <header 
                onClick={(e) => e.stopPropagation()}
                className="comprobante-modal-header sticky top-2 z-[100000] mb-6 flex flex-wrap items-center justify-between gap-4 bg-slate-900/95 border border-slate-700/80 shadow-2xl px-5 py-3 rounded-2xl w-full max-w-4xl backdrop-blur-xl text-white print:hidden transition-all"
            >
                {/* Lado Izquierdo: Identificación del Documento */}
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-600/30 text-indigo-400 rounded-xl border border-indigo-500/30">
                        {formato === 'A4' ? <FileText className="w-5 h-5" /> : <Receipt className="w-5 h-5" />}
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm sm:text-base text-white tracking-wide">
                                {getTipoComprobanteLabel()} {numDoc}
                            </span>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                                venta.estadoPago === 'PAGADO'
                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                    : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                            }`}>
                                {venta.estadoPago === 'PAGADO' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                {venta.estadoPago === 'PENDIENTE' ? 'POR COBRAR' : (venta.estadoPago || 'PENDIENTE')}
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                            {venta.clienteNombre || 'CLIENTE VARIOS'} {venta.clienteDocumento ? `• Doc: ${venta.clienteDocumento}` : ''}
                        </p>
                    </div>
                </div>

                {/* Lado Derecho: Acciones y Formato */}
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {/* Selector de formato: A4 / Ticket */}
                    <div className="flex items-center bg-slate-800/90 rounded-xl p-1 border border-slate-700">
                        <button
                            type="button"
                            onClick={() => setFormato('A4')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                formato === 'A4'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                            title="Ver en formato Hoja A4"
                        >
                            <FileText className="w-3.5 h-3.5" />
                            <span>A4</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setFormato('TICKET')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                formato === 'TICKET'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                            title="Ver en formato Ticket térmico (80mm)"
                        >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Ticket</span>
                        </button>
                    </div>

                    {/* Botón Cobrar (si está pendiente y se pasó el callback) */}
                    {onCobrar && esCredito && (
                        <button
                            type="button"
                            onClick={() => {
                                onCerrar();
                                onCobrar(venta);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-emerald-600/30 active:scale-95 cursor-pointer"
                            title="Registrar cobro de este comprobante"
                        >
                            <HandCoins className="w-4 h-4" />
                            <span>Cobrar S/ {totalVenta.toFixed(2)}</span>
                        </button>
                    )}

                    {/* Enviar WhatsApp */}
                    <button
                        type="button"
                        onClick={() => { setComunicacionType('WHATSAPP'); setShowComunicacionesModal(true); }}
                        className="p-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-xl border border-emerald-500/30 transition-all active:scale-95 cursor-pointer"
                        title="Enviar por WhatsApp"
                    >
                        <MessageCircle className="w-4 h-4" />
                    </button>

                    {/* Enviar Correo */}
                    <button
                        type="button"
                        onClick={() => { setComunicacionType('EMAIL'); setShowComunicacionesModal(true); }}
                        className="p-2 bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 rounded-xl border border-sky-500/30 transition-all active:scale-95 cursor-pointer"
                        title="Enviar por Correo Electrónico"
                    >
                        <Mail className="w-4 h-4" />
                    </button>

                    {/* Descargar PDF */}
                    <button
                        type="button"
                        onClick={handleDescargarPdf}
                        disabled={generandoPdf}
                        className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-emerald-600/30 active:scale-95 disabled:opacity-50 cursor-pointer"
                        title="Descargar archivo PDF"
                    >
                        {generandoPdf ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Generando...</span>
                            </>
                        ) : (
                            <>
                                <Download className="w-4 h-4" />
                                <span>Descargar PDF</span>
                            </>
                        )}
                    </button>

                    {/* Descargar XML */}
                    {['FACTURA', 'BOLETA'].includes(venta?.tipoComprobante) && (
                        <button
                            type="button"
                            onClick={() => {
                                if (venta?.id) {
                                    toast.info(`Descargando XML de ${venta.numeroComprobante || 'comprobante'}...`);
                                    downloadXML(venta.id, `${venta.numeroComprobante || 'comprobante'}.xml`);
                                } else {
                                    toast.error("No se encontró el ID de la venta para descargar XML");
                                }
                            }}
                            className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-amber-600/30 active:scale-95 cursor-pointer"
                            title="Descargar archivo XML oficial (UBL 2.1)"
                        >
                            <FileCode className="w-4 h-4" />
                            <span>Descargar XML</span>
                        </button>
                    )}

                    {/* Imprimir */}
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/30 active:scale-95 cursor-pointer"
                        title="Imprimir documento"
                    >
                        <Printer className="w-4 h-4" />
                        <span>Imprimir</span>
                    </button>

                    {/* Cerrar */}
                    <button
                        type="button"
                        onClick={onCerrar}
                        className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer ml-1"
                        title="Cerrar vista previa (Esc)"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </header>

            {/* ── CONTENEDOR DEL DOCUMENTO ── */}
            <div 
                onClick={(e) => e.stopPropagation()}
                className="comprobante-sheet-wrapper w-full flex justify-center print:block print:w-full print:m-0"
            >
                {/* ── FORMATO A4 ── */}
                {formato === 'A4' && (
                    <div 
                        className="print-area font-sans bg-white shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] rounded-sm print:rounded-none print:shadow-none mx-auto text-slate-900 border border-slate-200/90 print:border-none print:m-0"
                        style={{ 
                            width: '210mm', 
                            minHeight: '297mm',
                            boxSizing: 'border-box'
                        }}
                    >
                        <FacturaA4Template ref={a4Ref} venta={venta} />
                    </div>
                )}

                {/* ── FORMATO TICKET 80mm ── */}
                {formato === 'TICKET' && (
                    <div 
                        ref={ticketRef}
                        className="print-area bg-white shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] rounded-xl print:rounded-none print:shadow-none mx-auto text-slate-900 border border-slate-200/90 px-4 py-3 w-[350px] max-w-full relative print:shadow-none print:w-[80mm] print:p-2 print:m-0 shrink-0"
                        style={{ fontFamily: "'Courier New', Courier, monospace" }}
                    >
                        {/* Cabecera Ticket */}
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
                            
                            <h2 className="text-lg font-bold uppercase tracking-widest">{getTipoComprobanteLabel()}</h2>
                            <p className="text-xl font-bold mt-1 font-mono">{numDoc}</p>
                        </div>

                        {/* Datos del Comprobante */}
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
                        </div>

                        <div className="border-t border-dashed border-gray-300 my-2"></div>

                        {/* Tabla de Productos */}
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
                                    {(venta.detalles || []).map((item, idx) => {
                                        if (item.esAccesorio) return null;
                                        const unidadAbrev = obtenerAbreviaturaUnidad(item);
                                        return (
                                            <tr key={idx} className="border-b border-gray-100 last:border-b-0">
                                                <td className="py-1 align-top font-bold whitespace-nowrap pr-2">
                                                    {item.cantidad ?? Number(item.cantidad || 0)}
                                                </td>
                                                <td className="py-1 align-top pr-2">
                                                    <div className="font-bold uppercase break-words text-wrap">{formatearDescripcionComprobante(item.productoNombre)}</div>
                                                    <div className="text-[10px] text-gray-500 font-medium">PU: S/ {Number(item.precioUnitario || 0).toFixed(2)} / {unidadAbrev}</div>
                                                </td>
                                                <td className="py-1 align-top text-right font-bold whitespace-nowrap">S/ {Number(item.subtotal || 0).toFixed(2)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="border-t border-dashed border-gray-300 my-2"></div>

                        {/* Totales */}
                        <div className="space-y-0.5 text-sm mb-3">
                            {!isNotaVenta && (
                                <>
                                    <div className="flex justify-between text-gray-600">
                                        <span className="font-semibold">SUBTOTAL:</span>
                                        <span className="font-bold">S/ {Number(venta.subtotal || 0).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span className="font-semibold">IGV (18%):</span>
                                        <span className="font-bold">S/ {Number(venta.igv || 0).toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between text-xl mt-2 pt-2 border-t border-gray-800">
                                <span className="font-black">TOTAL:</span>
                                <span className="font-black">S/ {totalVenta.toFixed(2)}</span>
                            </div>
                            {Number(venta.montoRetencion || 0) > 0 && (
                                <>
                                    <div className="flex justify-between text-gray-600 mt-2 text-sm">
                                        <span className="font-semibold">RET. IGV (3%):</span>
                                        <span className="font-bold">- S/ {Number(venta.montoRetencion || 0).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-xl mt-1 pt-1 border-t border-gray-800">
                                        <span className="font-black">NETO PAGO:</span>
                                        <span className="font-black">S/ {(totalVenta - Number(venta.montoRetencion || 0)).toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Información de Pago y Crédito */}
                        <div className="text-center text-xs text-gray-600 mb-2">
                            <p className="uppercase font-bold">{esCredito ? 'CRÉDITO' : 'CONTADO'} · {venta.medioPago || 'EFECTIVO'}</p>
                        </div>

                        {esCredito && (
                            <div className="border border-gray-400 p-1.5 text-[10px] mb-2 rounded-sm">
                                <div className="flex justify-between mb-1">
                                    <span className="text-gray-600">Neto pendiente:</span>
                                    <span className="font-bold">S/ {(totalVenta - Number(venta.montoRetencion || 0)).toFixed(2)}</span>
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
                                            <td className="font-bold text-right">S/ {(totalVenta - Number(venta.montoRetencion || 0)).toFixed(2)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Footer QR y Leyenda SUNAT */}
                        <div className="text-center flex flex-col items-center">
                            {!isNotaVenta && (
                                <div className="w-28 h-28 mb-1 p-1 bg-white border border-gray-200 rounded-lg">
                                    <QRCode
                                        value={`${EMPRESA_DEMO.ruc}|${isFactura ? '01' : '03'}|${numDoc}|${Number(venta.igv || 0).toFixed(2)}|${totalVenta.toFixed(2)}|${(typeof venta.fecha === 'string' ? venta.fecha : (venta.fecha instanceof Date ? venta.fecha.toISOString() : String(venta.fecha || ''))).substring(0, 10)}|${infoDocCliente.codigoSunat}|${infoDocCliente.numeroMostrar === '-' ? '00000000' : infoDocCliente.numeroMostrar}|${venta.hashCpe || ''}|`}
                                        size={104}
                                        level="M"
                                        className="w-full h-full"
                                    />
                                </div>
                            )}

                            <div className="text-[10px] text-gray-600 font-medium max-w-[260px] leading-tight space-y-1">
                                <p className="uppercase font-bold text-gray-800">
                                    Representación impresa de la {getTipoComprobanteLabel()}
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

            {/* ESTILOS PARA IMPRESIÓN */}
            <style>{`
                @media print {
                    @page {
                        size: ${formato === 'A4' ? 'A4 portrait' : 'auto'};
                        margin: ${formato === 'A4' ? '0' : '2mm 0'};
                    }
                    *, *::before, *::after {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    html, body {
                        background: #ffffff !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 100% !important;
                        height: auto !important;
                        overflow: visible !important;
                    }
                    #root {
                        display: none !important;
                    }
                    .comprobante-modal-overlay {
                        position: static !important;
                        inset: auto !important;
                        width: 100% !important;
                        height: auto !important;
                        min-height: auto !important;
                        background: #ffffff !important;
                        backdrop-filter: none !important;
                        -webkit-backdrop-filter: none !important;
                        overflow: visible !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        display: block !important;
                    }
                    .comprobante-modal-header,
                    .print-hidden,
                    header {
                        display: none !important;
                    }
                    .comprobante-sheet-wrapper {
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        display: block !important;
                        overflow: visible !important;
                    }
                    .print-area {
                        display: block !important;
                        visibility: visible !important;
                        position: relative !important;
                        left: auto !important;
                        top: auto !important;
                        width: ${formato === 'A4' ? '210mm' : '80mm'} !important;
                        max-width: ${formato === 'A4' ? '100%' : '80mm'} !important;
                        min-height: ${formato === 'A4' ? '297mm' : 'auto'} !important;
                        margin: 0 auto !important;
                        padding: ${formato === 'A4' ? '10mm 15mm' : '6px 10px'} !important;
                        box-shadow: none !important;
                        border: none !important;
                        background: #ffffff !important;
                        box-sizing: border-box !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                    .print-area * {
                        visibility: visible !important;
                    }
                }
            `}</style>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default ComprobantePrintTemplate;
