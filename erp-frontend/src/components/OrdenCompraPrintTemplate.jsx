import React, { useRef, useState, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { Download, Printer, X, Loader2, FileText, MessageSquare, Building2, CheckCircle2 } from 'lucide-react';
import OrdenCompraA4Template from './OrdenCompraA4Template';
import { imprimirElementoHtml } from '../utils/printUtils';
import { toast } from 'sonner';

const OrdenCompraPrintTemplate = ({ orden, onCerrar, mostrarCodigoInicial, descargarAutomaticamente = false }) => {
    const a4Ref = useRef(null);
    const descargaAutomaticaIniciada = useRef(false);
    const descargaEnCurso = useRef(false);
    const [documentoListo, setDocumentoListo] = useState(false);
    const handleDocumentoListo = useCallback(() => setDocumentoListo(true), []);
    const [generandoPdf, setGenerandoPdf] = useState(false);
    const [mostrarCodigo, setMostrarCodigo] = useState(() => {
        if (typeof mostrarCodigoInicial === 'boolean') return mostrarCodigoInicial;
        if (typeof orden?.mostrarCodigo === 'boolean') return orden.mostrarCodigo;
        const provNom = (orden?.proveedorNombre || orden?.proveedor?.razonSocial || orden?.proveedor?.nombreRazonSocial || '').toUpperCase();
        return provNom.includes('HERRACOM') || provNom.includes('TRUPER');
    });

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onCerrar();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onCerrar]);

    const numDoc = orden?.numeroDocumento || 'OC-00001';
    const proveedorNom = orden?.proveedorNombre || orden?.proveedor?.razonSocial || orden?.proveedor?.nombreRazonSocial || 'Proveedor General';

    const handlePrint = () => {
        if (a4Ref.current) {
            imprimirElementoHtml(a4Ref.current, {
                title: `SolicitudCotizacion_${numDoc}`,
                formato: 'A4',
                padding: '12mm 15mm'
            });
        } else {
            window.print();
        }
    };

    const handleDescargarPdf = useCallback(async () => {
        if (descargaEnCurso.current) return;
        if (!a4Ref.current) {
            toast.error("No se encontró el elemento para generar el PDF");
            return;
        }

        try {
            descargaEnCurso.current = true;
            setGenerandoPdf(true);
            const html2canvas = (await import('html2canvas-pro')).default;
            const { jsPDF } = await import('jspdf');

            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            await document.fonts.ready;

            const canvas = await html2canvas(a4Ref.current, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            const imgWidth = 210;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            // Mantener la escala y agregar páginas para solicitudes extensas.
            const pageHeight = pdf.internal.pageSize.getHeight();
            for (let offset = 0; offset < imgHeight; offset += pageHeight) {
                if (offset > 0) pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, -offset, imgWidth, imgHeight);
            }
            pdf.save(`SolicitudCotizacion_${numDoc}.pdf`);
            toast.success("PDF generado y descargado correctamente");
        } catch (err) {
            console.error("Error al descargar PDF:", err);
            toast.error("No se pudo descargar el PDF. Intenta nuevamente con Descargar PDF o utiliza Imprimir.");
        } finally {
            descargaEnCurso.current = false;
            setGenerandoPdf(false);
        }
    }, [numDoc]);

    useEffect(() => {
        if (!descargarAutomaticamente || !documentoListo || !orden || descargaAutomaticaIniciada.current) return;
        descargaAutomaticaIniciada.current = true;
        void handleDescargarPdf();
    }, [descargarAutomaticamente, documentoListo, orden, handleDescargarPdf]);

    if (!orden) return null;

    const handleEnviarWhatsAppDirecto = () => {
        let texto = `*SOLICITUD DE COTIZACIÓN - FERRETERÍA DEMO*\n`;
        texto += `*Nro. Orden:* ${numDoc}\n`;
        texto += `*Proveedor:* ${proveedorNom}\n`;
        texto += `*Fecha:* ${new Date(orden.fechaEmision || new Date()).toLocaleDateString('es-PE')}\n\n`;
        texto += `Estimados, adjunto solicitud de cotización en PDF para los siguientes ítems:\n\n`;

        (orden.detalles || []).forEach((det, idx) => {
            const cod = (det.productoCodigo || det.codigo || det.codigoOriginal || '').trim();
            const codInfo = mostrarCodigo && cod ? ` [Cód: ${cod}]` : '';
            texto += `${idx + 1}. *${det.productoNombre}*${codInfo}\n   -> Cantidad: *${det.cantidad} ${det.unidadNombre || 'UND'}*\n`;
        });

        if (orden.observaciones) {
            texto += `\n*Nota:* ${orden.observaciones}\n`;
        }
        texto += `\nQuedamos a la espera de su cotización de precios y disponibilidad. ¡Muchas gracias!`;

        try { navigator.clipboard.writeText(texto); } catch (e) {}
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
        toast.info("Selecciona el chat y adjunta el PDF descargado con el botón de archivo de WhatsApp.");
    };

    const modalContent = (
        <div 
            onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
            className="orden-compra-modal-overlay fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md overflow-y-auto flex flex-col items-center py-6 px-4 print:p-0 print:bg-white print:static"
        >
            {/* BARRA SUPERIOR DE ACCIONES (FLOTANTE / TOOLBAR) */}
            <header 
                onClick={(e) => e.stopPropagation()}
                className="sticky top-2 z-[100000] mb-6 flex flex-wrap items-center justify-between gap-4 bg-slate-900/95 border border-slate-700/80 shadow-2xl px-5 py-3 rounded-2xl w-full max-w-5xl backdrop-blur-xl text-white print:hidden transition-all"
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-600/30 text-blue-400 rounded-xl border border-blue-500/30">
                        <FileText className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm sm:text-base text-white tracking-wide">
                                Solicitud de Cotización {numDoc}
                            </span>
                            <span className="bg-emerald-500/20 text-emerald-400 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                                {orden.estado || 'PENDIENTE'}
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                            {proveedorNom}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {/* Toggle Códigos (HERRACOM S.A.C) */}
                    <button
                        type="button"
                        onClick={() => setMostrarCodigo(!mostrarCodigo)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer select-none active:scale-95 ${
                            mostrarCodigo 
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm shadow-amber-500/10' 
                                : 'bg-slate-800/90 text-slate-400 border-slate-700 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                        title="Mostrar u ocultar códigos de producto en el PDF (Requerido para HERRACOM S.A.C)"
                    >
                        <span className={`w-3.5 h-3.5 rounded-md flex items-center justify-center text-[10px] font-black transition-colors ${
                            mostrarCodigo ? 'bg-amber-400 text-slate-950' : 'border border-slate-500'
                        }`}>
                            {mostrarCodigo ? '✓' : ''}
                        </span>
                        <span>Incluir Códigos {mostrarCodigo ? '(Sí)' : '(No)'}</span>
                    </button>

                    {/* Botón WhatsApp */}
                    <button
                        type="button"
                        onClick={handleEnviarWhatsAppDirecto}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-emerald-600/30 active:scale-95 cursor-pointer"
                        title="Abrir WhatsApp con el texto; adjunta el PDF descargado en el chat"
                    >
                        <MessageSquare className="w-4 h-4 text-emerald-100" />
                        <span>Enviar a WhatsApp</span>
                    </button>

                    {/* Botón Descargar PDF */}
                    <button
                        type="button"
                        onClick={handleDescargarPdf}
                        disabled={generandoPdf || !documentoListo}
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-blue-600/30 active:scale-95 disabled:opacity-50 cursor-pointer"
                        title="Descargar archivo PDF oficial"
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

                    {/* Botón Imprimir */}
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold rounded-xl text-xs transition-all border border-slate-600 active:scale-95 cursor-pointer"
                        title="Imprimir documento (Ctrl+P)"
                    >
                        <Printer className="w-4 h-4 text-slate-300" />
                        <span>Imprimir</span>
                    </button>

                    {/* Botón Cerrar */}
                    <button
                        type="button"
                        onClick={onCerrar}
                        className="p-2 bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 rounded-xl transition-all border border-slate-700 hover:border-rose-500/30 cursor-pointer"
                        title="Cerrar vista previa (Esc)"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </header>

            {/* CONTENEDOR DE LA PÁGINA A4 */}
            <main 
                onClick={(e) => e.stopPropagation()}
                className="orden-compra-sheet-wrapper w-full flex justify-center pb-12 print:p-0"
            >
                <div className="bg-white shadow-2xl rounded-sm border border-slate-200/50 print:border-none print:shadow-none overflow-hidden max-w-full">
                    <OrdenCompraA4Template ref={a4Ref} orden={orden} mostrarCodigo={mostrarCodigo} onReady={handleDocumentoListo} />
                </div>
            </main>

            {/* ESTILOS PARA IMPRESIÓN */}
            <style>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 0;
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
                    .orden-compra-modal-overlay {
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
                    header,
                    .print-hidden {
                        display: none !important;
                    }
                    .orden-compra-sheet-wrapper {
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        display: block !important;
                        overflow: visible !important;
                    }
                }
            `}</style>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default OrdenCompraPrintTemplate;
