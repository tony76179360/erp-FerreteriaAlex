import React, { useRef, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { Download, Printer, Edit3, X, Loader2, FileText, CheckCircle2, Building2, MessageCircle, Mail, XCircle, Clock } from 'lucide-react';
import logo from '../assets/logo-demo.svg';
import { EMPRESA_DEMO, CONSULTA_URL } from '../config/demo';
import yapeLogo from '../assets/yape.png';
import bcpLogo from '../assets/bcp.png';
import ComunicacionesModal from './ComunicacionesModal';
import { getConfiguracionSunat } from '../services/SunatConfigService';
import { cambiarEstadoCotizacion } from '../services/CotizacionService';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { imprimirElementoHtml } from '../utils/printUtils';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import { toast } from 'sonner';

const CotizacionPrintTemplate = ({ cotizacion, onCerrar, onEditar, autoDownload = false }) => {
    const printAreaRef = useRef(null);
    const [generandoPdf, setGenerandoPdf] = useState(false);
    const [showComunicacionesModal, setShowComunicacionesModal] = useState(false);
    const [comunicacionType, setComunicacionType] = useState('WHATSAPP');
    const [estadoDoc, setEstadoDoc] = useState(cotizacion?.estado || 'PENDIENTE');
    const [actualizandoEstado, setActualizandoEstado] = useState(false);
    const [empresa, setEmpresa] = useState({ ...EMPRESA_DEMO });

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const data = await getConfiguracionSunat();
                if (data && data.ruc) {
                    setEmpresa(prev => ({
                        ...prev,
                        ...data,
                        nombreComercial: data.nombreComercial || prev.nombreComercial,
                        direccion: data.direccion || prev.direccion,
                        telefono: data.telefono || prev.telefono,
                        correo: data.correo || data.email || prev.correo
                    }));
                }
            } catch (err) {
                // Mantener datos por defecto
            }
        };
        fetchConfig();
    }, []);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onCerrar();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onCerrar]);

    const handlePrint = () => {
        if (printAreaRef.current) {
            imprimirElementoHtml(printAreaRef.current, {
                title: `Cotizacion_${cotizacion?.numeroDocumento || 'Proforma'}`,
                formato: 'A4',
                padding: '16mm 18mm'
            });
        } else {
            window.print();
        }
    };

    const generarPdfA4 = async () => {
        if (!printAreaRef.current) return null;
        const html2canvas = (await import('html2canvas-pro')).default;
        const { jsPDF } = await import('jspdf');

        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        const canvas = await html2canvas(printAreaRef.current, {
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
        pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, Math.min(imgHeight, 297));
        return pdf;
    };

    const handleDescargarPdf = async () => {
        try {
            setGenerandoPdf(true);
            const pdf = await generarPdfA4();
            if (!pdf) return;
            const fileName = `Cotizacion_${cotizacion.numeroDocumento || 'Proforma'}.pdf`.replace(/[\/\\:*?"<>|]/g, '_');
            pdf.save(fileName);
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
        const pdf = await generarPdfA4();
        if (!pdf) throw new Error("No se pudo generar el documento PDF");
        return pdf.output('blob');
    };

    useEffect(() => {
        if (autoDownload) {
            const timer = setTimeout(() => {
                handleDescargarPdf();
            }, 350);
            return () => clearTimeout(timer);
        }
    }, [autoDownload]);

    const handleCambiarEstadoDoc = async (nuevo) => {
        if (!cotizacion?.id || actualizandoEstado) return;
        setActualizandoEstado(true);
        try {
            await cambiarEstadoCotizacion(cotizacion.id, nuevo);
            setEstadoDoc(nuevo);
            cotizacion.estado = nuevo;
            if (nuevo === 'ACEPTADA') toast.success(`Cotización marcada como ACEPTADA`);
            else if (nuevo === 'RECHAZADA') toast.error(`Cotización marcada como RECHAZADA`);
            else toast.info(`Cotización marcada como PENDIENTE`);
        } catch (error) {
            toast.error("Error al actualizar el estado");
        } finally {
            setActualizandoEstado(false);
        }
    };

    if (!cotizacion) return null;

    const formatNumber = (num) => {
        return Number(num || 0).toFixed(2);
    };

    // Llenar detalles hasta tener un mínimo de 10 filas para igualar el formato de proforma
    const detalles = [...(cotizacion.detalles || [])];
    while (detalles.length < 10) {
        detalles.push({ isEmpty: true });
    }

    const modalContent = (
        <div 
            onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
            className="cotizacion-modal-overlay fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md overflow-y-auto flex flex-col items-center py-6 px-4 print:p-0 print:bg-white print:static"
        >
            {/* BARRA SUPERIOR DE ACCIONES (FLOTANTE / TOOLBAR) */}
            <header 
                onClick={(e) => e.stopPropagation()}
                className="cotizacion-modal-header sticky top-2 z-[100000] mb-6 flex flex-wrap items-center justify-between gap-4 bg-slate-900/95 border border-slate-700/80 shadow-2xl px-5 py-3 rounded-2xl w-full max-w-5xl backdrop-blur-xl text-white print:hidden transition-all"
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-600/30 text-indigo-400 rounded-xl border border-indigo-500/30">
                        <FileText className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm sm:text-base text-white tracking-wide">
                                Cotización {cotizacion.numeroDocumento || 'S/N'}
                            </span>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                estadoDoc === 'ACEPTADA'
                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                    : estadoDoc === 'RECHAZADA'
                                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                                    : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                            }`}>
                                {estadoDoc}
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                            {cotizacion.clienteNombre || 'CLIENTE VARIOS'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {/* Botones de Aceptar / Rechazar */}
                    {estadoDoc !== 'ACEPTADA' && (
                        <button
                            type="button"
                            disabled={actualizandoEstado}
                            onClick={() => handleCambiarEstadoDoc('ACEPTADA')}
                            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold rounded-xl text-xs transition-all border border-emerald-500/30 active:scale-95 cursor-pointer disabled:opacity-50"
                            title="Marcar cotización como Aceptada"
                        >
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>Aceptar</span>
                        </button>
                    )}
                    {estadoDoc !== 'RECHAZADA' && (
                        <button
                            type="button"
                            disabled={actualizandoEstado}
                            onClick={() => handleCambiarEstadoDoc('RECHAZADA')}
                            className="flex items-center gap-1.5 px-3 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold rounded-xl text-xs transition-all border border-rose-500/30 active:scale-95 cursor-pointer disabled:opacity-50"
                            title="Marcar cotización como Rechazada"
                        >
                            <XCircle className="w-4 h-4 text-rose-400" />
                            <span>Rechazar</span>
                        </button>
                    )}
                    {estadoDoc !== 'PENDIENTE' && (
                        <button
                            type="button"
                            disabled={actualizandoEstado}
                            onClick={() => handleCambiarEstadoDoc('PENDIENTE')}
                            className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold rounded-xl text-xs transition-all border border-amber-500/30 active:scale-95 cursor-pointer disabled:opacity-50"
                            title="Revertir cotización a Pendiente"
                        >
                            <Clock className="w-4 h-4 text-amber-400" />
                            <span>Pendiente</span>
                        </button>
                    )}
                    {onEditar && (
                        <button
                            type="button"
                            onClick={() => {
                                onCerrar();
                                onEditar(cotizacion);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold rounded-xl text-xs transition-all border border-amber-500/30 active:scale-95 cursor-pointer"
                            title="Editar esta cotización"
                        >
                            <Edit3 className="w-4 h-4" />
                            <span>Editar</span>
                        </button>
                    )}

                    {/* Botón WhatsApp */}
                    <button
                        type="button"
                        onClick={() => {
                            setComunicacionType('WHATSAPP');
                            setShowComunicacionesModal(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold rounded-xl text-xs transition-all border border-emerald-500/30 active:scale-95 cursor-pointer"
                        title="Enviar cotización por WhatsApp"
                    >
                        <MessageCircle className="w-4 h-4 text-emerald-400" />
                        <span>WhatsApp</span>
                    </button>

                    {/* Botón Correo */}
                    <button
                        type="button"
                        onClick={() => {
                            setComunicacionType('EMAIL');
                            setShowComunicacionesModal(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-bold rounded-xl text-xs transition-all border border-sky-500/30 active:scale-95 cursor-pointer"
                        title="Enviar cotización por Correo Electrónico"
                    >
                        <Mail className="w-4 h-4 text-sky-400" />
                        <span>Correo</span>
                    </button>

                    {/* Botón Descargar PDF */}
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

                    {/* Botón Imprimir */}
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/30 active:scale-95 cursor-pointer"
                        title="Imprimir cotización"
                    >
                        <Printer className="w-4 h-4" />
                        <span>Imprimir</span>
                    </button>

                    {/* Botón Cerrar */}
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

            {/* CONTENEDOR DE LA HOJA (DOCUMENTO A4) */}
            <div 
                onClick={(e) => e.stopPropagation()}
                className="cotizacion-sheet-wrapper w-full flex justify-center print:block print:w-full print:m-0"
            >
                <div 
                    ref={printAreaRef}
                    className="print-area font-sans bg-white shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] rounded-sm print:rounded-none print:shadow-none mx-auto text-slate-900 border border-slate-200/90 print:border-none print:m-0"
                    style={{ 
                        width: '210mm', 
                        minHeight: '297mm', 
                        padding: '16mm 18mm',
                        boxSizing: 'border-box'
                    }}
                >
                    {/* CABECERA MODELO FACTURA: LOGO / EMPRESA / RECUADRO COTIZACIÓN */}
                    <div className="flex justify-between items-center gap-4 mb-4 pb-3 border-b border-slate-200">
                        {/* Lado Izquierdo: Logotipo y Datos de la Empresa */}
                        <div className="w-[58%] flex gap-4 items-center">
                            <div className="w-24 sm:w-28 shrink-0 flex items-center justify-center">
                                <img 
                                    src={logo} 
                                    alt="Ferretería Demo" 
                                    className="max-h-24 max-w-full object-contain" 
                                />
                            </div>
                            <div className="space-y-0.5">
                                <h1 className="text-sm font-black text-slate-950 uppercase tracking-tight leading-snug">
                                    {empresa.razonSocial}
                                </h1>
                                <p className="text-xs font-bold text-red-600 uppercase tracking-wide">
                                    {empresa.nombreComercial}
                                </p>
                                <p className="text-[10px] text-slate-600 leading-tight">
                                    {empresa.direccion}
                                </p>
                                <div className="text-[10px] text-slate-500 pt-0.5 space-x-2">
                                    <span><strong>Telf:</strong> {empresa.telefono}</span>
                                    <span><strong>Email:</strong> {empresa.correo}</span>
                                </div>
                            </div>
                        </div>

                        {/* Lado Derecho: Recuadro Oficial Cotización */}
                        <div className="w-[38%] border-2 border-slate-900 rounded-2xl text-center py-3 px-2 bg-white shrink-0 shadow-2xs">
                            <h2 className="text-sm font-black text-slate-900 tracking-wider">
                                R.U.C. N° {empresa.ruc}
                            </h2>
                            <div className="bg-slate-100 my-1.5 py-1 px-1 border-y border-slate-300">
                                <h3 className="text-xs font-black uppercase text-slate-900 tracking-wide">
                                    COTIZACIÓN
                                </h3>
                            </div>
                            <h2 className="text-base font-bold text-slate-950 tracking-widest font-mono">
                                {cotizacion.numeroDocumento || 'N° - 000000'}
                            </h2>
                        </div>
                    </div>

                    {/* DATOS GENERALES DE LA COTIZACIÓN */}
                    <table className="w-full border-collapse border border-black mb-4 text-xs font-bold">
                        <tbody>
                            <tr>
                                <td className="border border-black p-1.5 bg-gray-100 w-[15%] text-slate-800">Cliente</td>
                                <td className="border border-black p-1.5 text-center text-slate-900 uppercase w-[35%]">{cotizacion.clienteNombre || 'CLIENTE VARIOS'}</td>
                                <td className="border border-black p-1.5 bg-gray-100 w-[15%] text-slate-800">Fecha</td>
                                <td className="border border-black p-1.5 text-center w-[35%] text-slate-900">
                                    {cotizacion.fecha ? new Date(cotizacion.fecha).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''}
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black p-1.5 bg-gray-100 text-slate-800">Ruc / Dni</td>
                                <td className="border border-black p-1.5 text-center font-mono text-slate-900">{cotizacion.clienteDocumento || '-'}</td>
                                <td className="border border-black p-1.5 bg-gray-100 text-slate-800">Atención</td>
                                <td className="border border-black p-1.5 text-center text-slate-900 uppercase">{cotizacion.atencion || '-'}</td>
                            </tr>
                        </tbody>
                    </table>

                    {/* DETALLES DE PRODUCTOS */}
                    <table className="w-full border-collapse border border-black text-xs text-center font-bold">
                        <thead>
                            <tr className="bg-gray-100 text-slate-800">
                                <th className="border border-black p-1.5 w-10">it.</th>
                                <th className="border border-black p-1.5 text-left pl-3">Descripción</th>
                                <th className="border border-black p-1.5 w-14">Unid</th>
                                <th className="border border-black p-1.5 w-16">Cantidad</th>
                                <th className="border border-black p-1.5 w-24">Precio Unit</th>
                                <th className="border border-black p-1.5 w-24">Valor Venta</th>
                            </tr>
                        </thead>
                        <tbody>
                            {detalles.map((det, index) => {
                                if (det.isEmpty) {
                                    return (
                                        <tr key={`empty-${index}`} className="h-6">
                                            <td className="border border-black p-1 text-slate-500 font-normal">{index + 1}</td>
                                            <td className="border border-black p-1"></td>
                                            <td className="border border-black p-1"></td>
                                            <td className="border border-black p-1"></td>
                                            <td className="border border-black p-1"></td>
                                            <td className="border border-black p-1 text-right pr-2 text-slate-400 font-normal font-mono">0.00</td>
                                        </tr>
                                    );
                                }
                                
                                return (
                                    <tr key={det.id || index} className="h-6">
                                        <td className="border border-black p-1 font-semibold">{index + 1}</td>
                                        <td className="border border-black p-1 text-left pl-3 uppercase font-semibold text-slate-900">{formatearDescripcionComprobante(det.productoNombre)}</td>
                                        <td className="border border-black p-1 uppercase font-semibold">{obtenerAbreviaturaUnidad(det)}</td>
                                        <td className="border border-black p-1 font-mono">{det.cantidad}</td>
                                        <td className="border border-black p-1 font-mono text-right pr-2">{formatNumber(det.precioUnitario)}</td>
                                        <td className="border border-black p-1 font-mono text-right pr-2">{formatNumber(det.total || det.subtotal)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* PIE DE PÁGINA: CONDICIONES Y TOTALES */}
                    {(() => {
                        const tieneDescuento = Number(cotizacion.descuento || 0) > 0;
                        const rowSpanTotales = 3 + (tieneDescuento ? 1 : 0);

                        return (
                            <table className="w-full border-collapse border border-black mt-0 text-xs font-bold">
                                <tbody>
                                    <tr>
                                        <td rowSpan={rowSpanTotales} className="border border-black p-2 align-top w-[65%] text-slate-800">
                                            <div className="mb-1 text-slate-900 underline font-extrabold">Condiciones de Venta:</div>
                                            <div className="mb-1 font-normal text-[11px] text-slate-600">Los precios son en soles</div>
                                            <div className="mb-1">Plazo de entrega: <span className="font-normal text-slate-700">{cotizacion.plazoEntrega || 'Inmediato'}</span></div>
                                            <div className="mb-1">Forma de Pago: <span className="font-normal text-slate-700">{cotizacion.formaPago || 'Al Contado'}</span></div>
                                            <div className="mb-1">Validez de Oferta: <span className="font-normal text-slate-700">{cotizacion.validezOferta || '5 Días'}</span></div>
                                            {cotizacion.observaciones && (
                                                <div className="mb-1">Observaciones: <span className="font-normal text-slate-700">{cotizacion.observaciones}</span></div>
                                            )}
                                        </td>
                                        <td className="border border-black p-2 text-center bg-gray-100 w-[20%] text-slate-800">Valor de Venta</td>
                                        <td className="border border-black p-2 text-right w-6 border-r-0 font-mono">S/</td>
                                        <td className="border-t border-b border-black p-2 text-right border-l-0 font-mono text-slate-900 font-extrabold pr-2 w-[15%]">
                                            {formatNumber(cotizacion.subtotal)}
                                        </td>
                                    </tr>
                                    {tieneDescuento && (
                                        <tr>
                                            <td className="border border-black p-2 text-center bg-gray-100 text-slate-800">Descuento</td>
                                            <td className="border border-black p-2 text-right w-6 border-r-0 font-mono">S/</td>
                                            <td className="border-t border-b border-black p-2 text-right border-l-0 font-mono text-rose-800 font-extrabold pr-2">
                                                -{formatNumber(cotizacion.descuento)}
                                            </td>
                                        </tr>
                                    )}
                                    <tr>
                                        <td className="border border-black p-2 text-center bg-gray-100 text-slate-800">I.G.V {cotizacion.porcentajeIgv || 18}%</td>
                                        <td className="border border-black p-2 text-right w-6 border-r-0 font-mono">S/</td>
                                        <td className="border-t border-b border-black p-2 text-right border-l-0 font-mono text-slate-900 font-extrabold pr-2">
                                            {formatNumber(cotizacion.igv)}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td className="border border-black p-2 text-center bg-gray-100 text-slate-900 font-black">TOTAL VENTA</td>
                                        <td className="border border-black p-2 text-right w-6 border-r-0 font-mono font-black text-slate-900">S/</td>
                                        <td className="border-t border-b border-black p-2 text-right border-l-0 font-mono text-slate-900 font-black text-sm pr-2">
                                            {formatNumber(cotizacion.total)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        );
                    })()}

                    {/* SECCIÓN DE CUENTAS BANCARIAS Y MEDIOS DE PAGO */}
                    <div className="mt-3 border border-black rounded-lg p-2.5 bg-slate-50/70 text-slate-900">
                        <div className="flex justify-between items-start gap-4">
                            {/* Lado Izquierdo: "PARA PAGOS:" arriba, y debajo Yape y BCP */}
                            <div className="flex flex-col">
                                <span className="text-[11px] font-black text-slate-900 uppercase tracking-wide mb-1.5">
                                    Para Pagos:
                                </span>
                                <div className="flex items-center gap-3 flex-wrap">
                                    {/* Yape */}
                                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-300 shadow-2xs">
                                        <img 
                                            src={yapeLogo} 
                                            alt="Yape" 
                                            className="h-6 w-auto object-contain" 
                                        />
                                        <div className="leading-tight">
                                            <span className="text-[10px] text-purple-700 font-extrabold uppercase block tracking-wider">Yape</span>
                                            <span className="font-mono font-black text-slate-950 text-xs sm:text-sm">999 000 111</span>
                                        </div>
                                    </div>

                                    {/* BCP */}
                                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-300 shadow-2xs">
                                        <img 
                                            src={bcpLogo} 
                                            alt="BCP" 
                                            className="h-5 w-auto object-contain" 
                                        />
                                        <div className="leading-tight">
                                            <span className="text-[10px] text-blue-900 font-extrabold uppercase block tracking-wider">Cuenta BCP</span>
                                            <span className="font-mono font-black text-slate-950 text-xs sm:text-sm tracking-wide">000 - 0000000 - 0 - 00</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Lado Derecho: Titular de Cuenta */}
                            <div className="text-right shrink-0 pt-0.5">
                                <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider mb-0.5">
                                    Titular de Cuenta:
                                </span>
                                <span className="font-black text-slate-950 text-xs tracking-tight uppercase whitespace-nowrap">
                                    A NOMBRE: {EMPRESA_DEMO.razonSocial}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de Comunicaciones (WhatsApp / Correo) */}
            <ComunicacionesModal
                isOpen={showComunicacionesModal}
                onClose={() => setShowComunicacionesModal(false)}
                venta={{
                    ...cotizacion,
                    tipoComprobante: 'COTIZACION',
                    numeroComprobante: cotizacion.numeroDocumento || 'Proforma'
                }}
                type={comunicacionType}
                onGeneratePdfBlob={handleGenerarPdfBlob}
                documentoNombre={`Cotizacion_${cotizacion.numeroDocumento || 'Proforma'}`}
            />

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
                    .cotizacion-modal-overlay {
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
                    .cotizacion-modal-header,
                    .print-hidden,
                    header {
                        display: none !important;
                    }
                    .cotizacion-sheet-wrapper {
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
                        width: 210mm !important;
                        max-width: 100% !important;
                        min-height: 297mm !important;
                        margin: 0 auto !important;
                        padding: 16mm 18mm !important;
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

export default CotizacionPrintTemplate;
