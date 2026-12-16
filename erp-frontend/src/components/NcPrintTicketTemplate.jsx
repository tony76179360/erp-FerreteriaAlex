import { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Printer, X, Download, Loader2, FileCode } from 'lucide-react';
import { EMPRESA_DEMO, CONSULTA_URL } from '../config/demo';
import { getConfiguracionSunat } from '../services/SunatConfigService';
import NotaCreditoService from '../services/NotaCreditoService';
import { toast } from 'sonner';
import QRCode from 'react-qr-code';


const NcPrintTicketTemplate = ({ nc, onCerrar }) => {
    const [empresa, setEmpresa] = useState(null);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const ticketRef = useRef(null);

    useEffect(() => {
        const fetchEmpresa = async () => {
            try {
                const data = await getConfiguracionSunat();
                setEmpresa(data);
            } catch (error) {
                console.error("Error al obtener configuración de empresa:", error);
                // Fallback default empresa
                setEmpresa({ ...EMPRESA_DEMO });
            }
        };
        fetchEmpresa();
    }, []);

    const nombreArchivo = 'Nota de Credito Demo';

    useEffect(() => {
        const prevTitle = document.title;
        document.title = nombreArchivo;
        return () => {
            document.title = prevTitle;
        };
    }, []);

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
                onCerrar();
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
    }, [onCerrar]);

    if (!nc || !empresa) return null;

    // Datos del QR según formato SUNAT
    const partesNum = (nc.numeroDocumento || '').split('-');
    const serie = partesNum[0] || '';
    const numero = partesNum[1] || '';
    const fechaEmision = nc.fechaEmision ? new Date(nc.fechaEmision).toISOString().split('T')[0] : '';
    const docDestinatario = nc.clienteDocumento || '';
    const tipoDocDestinatario = docDestinatario.length === 11 ? '6' : '1'; 
    
    const qrData = `${empresa.ruc}|07|${serie}|${numero}|${(nc.igv || 0).toFixed(2)}|${(nc.total || 0).toFixed(2)}|${fechaEmision}|${tipoDocDestinatario}|${docDestinatario}|${nc.hashCpe || ''}|`;

    const handleImprimir = () => {
        setTimeout(() => {
            window.print();
        }, 80);
    };

    const handleDescargarPdf = async () => {
        const element = ticketRef.current;
        if (!element) return;
        try {
            setGeneratingPdf(true);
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
            const imgWidth = 80; // mm
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: [imgWidth, Math.max(imgHeight, 100)]
            });

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
            pdf.save(`${nombreArchivo}.pdf`);
        } catch (err) {
            console.error("Error al descargar PDF de NC:", err);
            try { window.print(); } catch { /* ignore */ }
        } finally {
            setGeneratingPdf(false);
            document.querySelectorAll('iframe[id*="html2pdf"], .html2pdf__container').forEach(el => el.remove());
        }
    };

    const modalContent = (
        <div 
            onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
            className="print-portal-container fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm overflow-y-auto cursor-pointer"
        >
            <div 
                onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
                className="min-h-full w-full py-8 px-4 flex items-start justify-center print:py-0 print:px-0 cursor-pointer"
            >
                {/* Layout: Ticket + Buttons al costado */}
                <div className="flex items-start gap-4 print:block cursor-default" onClick={(e) => e.stopPropagation()}>
                    
                    {/* Ticket Container */}
                    <div 
                        ref={ticketRef}
                        className="print-target bg-white rounded-xl shadow-2xl p-6 sm:p-8 w-[350px] max-w-full relative print:shadow-none print:w-[80mm] print:p-2 print:m-0 shrink-0"
                        style={{ fontFamily: "'Courier New', Courier, monospace" }}
                    >
                        {/* Header */}
                        <div className="text-center mb-6">
                            <h1 className="text-2xl font-black mb-1 uppercase tracking-tighter">{EMPRESA_DEMO.nombreComercial}</h1>
                            <p className="text-xs text-gray-600 uppercase font-semibold">RUC: {empresa.ruc}</p>
                            <p className="text-xs text-gray-600 uppercase">{empresa.direccion}</p>
                            
                            <div className="border-t-2 border-dashed border-gray-300 my-4"></div>
                            
                            <h2 className="text-lg font-bold uppercase tracking-widest text-center">NOTA DE CRÉDITO<br/>ELECTRÓNICA</h2>
                            <p className="text-xl font-bold mt-1">{nc.numeroDocumento}</p>
                        </div>

                        {/* Info Básica */}
                        <div className="text-xs mb-4 space-y-1">
                            <div className="flex justify-between">
                                <span className="font-semibold text-gray-500">FECHA:</span>
                                <span className="font-bold">{new Date(nc.fechaEmision).toLocaleString('es-PE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-semibold text-gray-500">CLIENTE:</span>
                                <span className="font-bold text-right truncate max-w-[180px] uppercase">{nc.clienteNombre}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-semibold text-gray-500">{docDestinatario.length === 11 ? 'RUC:' : 'DNI:'}</span>
                                <span className="font-bold">{nc.clienteDocumento}</span>
                            </div>
                        </div>

                        <div className="border-t-2 border-dashed border-gray-300 my-4"></div>
                        
                        <div className="text-xs mb-4 space-y-2">
                            <div>
                                <span className="font-semibold text-gray-500 block mb-0.5">DOC. MODIFICADO:</span>
                                <span className="font-bold block uppercase">{nc.documentoModificado}</span>
                            </div>
                            <div>
                                <span className="font-semibold text-gray-500 block mb-0.5">MOTIVO ({nc.codigoMotivo}):</span>
                                <span className="font-bold block uppercase">{nc.motivoDescripcion}</span>
                            </div>
                        </div>

                        <div className="border-t-2 border-dashed border-gray-300 my-4"></div>

                        {/* Items */}
                        <table className="w-full text-xs mb-4">
                            <thead>
                                <tr className="border-b-2 border-dashed border-gray-300 text-gray-500">
                                    <th className="text-left font-semibold pb-2">CANT</th>
                                    <th className="text-left font-semibold pb-2 pl-2">DESCRIPCIÓN</th>
                                    <th className="text-right font-semibold pb-2">TOTAL</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {nc.detalles?.map((det, i) => (
                                    <tr key={i}>
                                        <td className="py-3 font-bold align-top">{Number(det.cantidad).toFixed(2)}</td>
                                        <td className="py-3 pl-2">
                                            <div className="font-bold uppercase leading-tight">{det.productoNombre}</div>
                                            <div className="text-gray-500 mt-0.5 text-[10px]">PU: S/ {Number(det.precioUnitario).toFixed(2)}</div>
                                        </td>
                                        <td className="py-3 text-right font-bold align-top">S/ {Number(det.subtotal).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div className="border-t-2 border-dashed border-gray-300 my-4"></div>

                        {/* Totales */}
                        <div className="text-xs space-y-1">
                            <div className="flex justify-between font-semibold text-gray-600">
                                <span>SUBTOTAL:</span>
                                <span>S/ {(nc.subtotal || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between font-semibold text-gray-600">
                                <span>IGV (18%):</span>
                                <span>S/ {(nc.igv || 0).toFixed(2)}</span>
                            </div>
                            <div className="border-t border-gray-200 my-2"></div>
                            <div className="flex justify-between font-black text-lg">
                                <span>TOTAL:</span>
                                <span>S/ {(nc.total || 0).toFixed(2)}</span>
                            </div>
                        </div>

                        {/* QR y Footer */}
                        <div className="flex flex-col items-center justify-center mt-6">
                            <div className="bg-white p-2 rounded-lg inline-block mb-3 border border-gray-200">
                                <QRCode value={qrData} size={110} level="M" />
                            </div>
                            
                            {nc.hashCpe && (
                                <p className="text-[9px] text-gray-500 font-mono break-all text-center px-4 mb-2">Hash: {nc.hashCpe}</p>
                            )}

                            <div className="text-[10px] text-gray-600 font-medium max-w-[260px] text-center leading-tight space-y-1">
                                <p className="uppercase font-bold text-gray-800">
                                    Representación impresa de la Nota de Crédito Electrónica
                                </p>
                                <p className="text-[9.5px]">
                                    Puede consultar su comprobante de pago electrónico en:<br/>
                                    <span className="font-bold text-gray-900 break-all">{CONSULTA_URL}</span>
                                </p>
                            </div>
                            
                            <p className="font-bold text-xs uppercase text-center mt-3">
                                ¡GRACIAS POR SU COMPRA!
                            </p>
                        </div>
                    </div>

                    {/* Buttons al costado del ticket */}
                    <div className="flex flex-col gap-3 sticky top-8 print:hidden">
                        <button
                            onClick={handleImprimir}
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                        >
                            <Printer className="w-5 h-5" />
                            Imprimir Ticket
                        </button>
                        <button
                            onClick={handleDescargarPdf}
                            disabled={generatingPdf}
                            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                            {generatingPdf ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Download className="w-5 h-5" />
                            )}
                            Descargar PDF
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (nc?.id) {
                                    toast.info(`Descargando XML de NC ${nc.numeroComprobante || ''}...`);
                                    NotaCreditoService.downloadXML(nc.id, `${nc.numeroComprobante || 'NC'}.xml`);
                                } else {
                                    toast.error("No se encontró el ID de la Nota de Crédito para descargar XML");
                                }
                            }}
                            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                            title="Descargar archivo XML oficial de Nota de Crédito"
                        >
                            <FileCode className="w-5 h-5" />
                            Descargar XML
                        </button>
                        <button
                            onClick={onCerrar}
                            className="flex items-center gap-2 bg-white hover:bg-gray-100 text-gray-800 px-5 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
            
            <style>{`
                @media print {
                    /* Usar visibility: hidden en lugar de display: none sobre #root para evitar que Chrome congele los eventos de click del mouse */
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
                    .print-target {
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
                    @page {
                        margin: 2mm 0;
                        size: auto;
                    }
                }
            `}</style>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

export default NcPrintTicketTemplate;
