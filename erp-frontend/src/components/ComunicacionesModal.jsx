import React, { useState, useEffect } from 'react';
import { X, Send, Mail, MessageCircle, FileText, CheckCircle2, Paperclip, FileCode, User, Phone } from 'lucide-react';
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import axios from 'axios';
import { API_BASE_URL } from '../services/apiConfig';
import { getClienteByNumeroDocumento, actualizarContactoCliente } from '../services/ClienteService';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { getClienteDocumentoInfo, getClienteNombreImpresion } from '../utils/clienteDocumentoUtils';
import { EMPRESA_DEMO, CONSULTA_URL } from '../config/demo';

const ComunicacionesModal = ({ isOpen, onClose, venta, type = 'WHATSAPP', onGeneratePdfBlob, documentoNombre }) => {
    const [target, setTarget] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [sugerencias, setSugerencias] = useState([]);
    const [guardarEnCliente, setGuardarEnCliente] = useState(true);
    const [clienteDoc, setClienteDoc] = useState('');
    const [clienteNom, setClienteNom] = useState('');

    const numDoc = documentoNombre || (venta ? (venta.numeroComprobante || venta.numeroDocumento || 'Comprobante') : 'Comprobante');
    
    const getTipo = () => {
        if (!venta) return 'VENTA';
        let tipo = (venta.tipoComprobante || '').toUpperCase();
        if (!tipo) {
            if (numDoc.startsWith('COT') || numDoc.toLowerCase().includes('cotiza') || numDoc.startsWith('N°') || numDoc.startsWith('Nº')) tipo = 'COTIZACION';
            else if (numDoc.startsWith('FC') || numDoc.startsWith('BC')) tipo = 'NOTA_CREDITO';
            else if (numDoc.startsWith('F')) tipo = 'FACTURA';
            else if (numDoc.startsWith('B')) tipo = 'BOLETA';
            else tipo = 'VENTA';
        }
        return tipo;
    };

    const tipoDocKey = getTipo();
    const esElectronico = tipoDocKey !== 'NOTA_VENTA' && tipoDocKey !== 'COTIZACION';
    const cleanFileName = (documentoNombre || `${tipoDocKey === 'COTIZACION' ? 'Cotizacion' : tipoDocKey}_${numDoc}`).replace(/[\/\\:*?"<>|]/g, '_');

    React.useEffect(() => {
        if (isOpen && venta) {
            const doc = (venta.clienteDocumento || '').trim();
            const nom = (venta.clienteNombre || '').trim();
            setClienteDoc(doc);
            setClienteNom(nom);

            const isGenerico = !doc || doc === '00000000' || doc.length < 8;
            setGuardarEnCliente(!isGenerico);

            const procesarContactos = (texto) => {
                if (!texto) return [];
                return texto
                    .split(/[,;|\/]+/)
                    .map(s => s.trim())
                    .filter(s => s.length > 0);
            };

            const rawContact = type === 'WHATSAPP' ? (venta.clienteTelefono || '') : (venta.clienteCorreo || '');
            let items = procesarContactos(rawContact);

            if (items.length > 0) {
                setSugerencias(items);
                setTarget(type === 'EMAIL' ? items.join(', ') : items[0]);
            } else {
                setTarget('');
                setSugerencias([]);
            }

            // Si no venía en el comprobante y el cliente no es genérico, buscar directamente por RUC/DNI en el backend
            if (items.length === 0 && !isGenerico) {
                getClienteByNumeroDocumento(doc).then(cli => {
                    if (cli) {
                        const contactoRemoto = type === 'WHATSAPP' ? (cli.telefono || '') : (cli.correo || '');
                        const itemsRemotos = procesarContactos(contactoRemoto);
                        if (itemsRemotos.length > 0) {
                            setSugerencias(itemsRemotos);
                            setTarget(type === 'EMAIL' ? itemsRemotos.join(', ') : itemsRemotos[0]);
                            if (type === 'WHATSAPP') venta.clienteTelefono = contactoRemoto;
                            else venta.clienteCorreo = contactoRemoto;
                        }
                    }
                }).catch(err => {
                    console.warn("No se pudo obtener contacto del cliente por documento:", err);
                });
            }

            const tipoDoc = tipoDocKey === 'COTIZACION' ? 'Cotización'
                          : tipoDocKey === 'FACTURA' ? 'Factura Electrónica'
                          : tipoDocKey === 'BOLETA' ? 'Boleta Electrónica'
                          : tipoDocKey === 'NOTA_VENTA' ? 'Nota de Venta'
                          : tipoDocKey === 'NOTA_CREDITO' ? 'Nota de Crédito'
                          : (tipoDocKey.charAt(0).toUpperCase() + tipoDocKey.slice(1).toLowerCase());

            const totalMonto = (venta.total !== undefined && venta.total !== null)
                ? Number(venta.total).toFixed(2)
                : '0.00';

            setMensaje(`Hola, adjunto su ${tipoDoc} por el monto de S/ ${totalMonto}.\nGracias`);
            setSuccess(false);
        }
    }, [isOpen, venta, type, tipoDocKey]);

    if (!isOpen || !venta) return null;

    const generarPdfBlob = async () => {
        // Calculate dynamic height based on number of items
        const numItems = venta.detalles?.length || 0;
        const pageHeight = Math.max(225, 175 + (numItems * 14) + 45);
        
        const doc = new jsPDF({
            unit: 'mm',
            format: [80, pageHeight] // 80mm width ticket
        });
        
        doc.setFont("courier", "normal");
        
        let y = 10;
        
        // Header
        doc.setFont("courier", "bold");
        doc.setFontSize(14);
        doc.text(EMPRESA_DEMO.nombreComercial, 40, y, { align: "center" });
        y += 5;
        doc.setFontSize(8);
        doc.text(`RUC: ${EMPRESA_DEMO.ruc}`, 40, y, { align: "center" });
        y += 4;
        const dirLines = doc.splitTextToSize(EMPRESA_DEMO.direccion, 68);
        doc.text(dirLines, 40, y, { align: "center" });
        y += (dirLines.length * 3.5) + 2;
        doc.text("------------------------------------------", 40, y, { align: "center" });
        y += 6;
        
        // Title
        const isFactura = tipoDocKey === 'FACTURA';
        const isBoleta = tipoDocKey === 'BOLETA';
        const isNotaCredito = tipoDocKey === 'NOTA_CREDITO';
        const isNotaVenta = !isFactura && !isBoleta && !isNotaCredito;

        const titulo = isFactura ? 'FACTURA ELECTRONICA'
                     : isBoleta ? 'BOLETA ELECTRONICA'
                     : isNotaCredito ? 'NOTA DE CREDITO'
                     : 'NOTA DE VENTA';

        doc.setFontSize(10);
        doc.setFont("courier", "bold");
        doc.text(titulo, 40, y, { align: "center" });
        y += 6;
        doc.setFontSize(11);
        doc.text(numDoc, 40, y, { align: "center" });
        y += 6;
        doc.setFontSize(8);
        doc.setFont("courier", "normal");
        doc.text("------------------------------------------", 40, y, { align: "center" });
        y += 6;
        
        // Info
        const fechaVal = venta.fecha || venta.fechaEmision || new Date();
        const fechaFormateada = new Date(fechaVal).toLocaleString('es-PE', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: true
        });
        doc.text(`FECHA:   ${fechaFormateada}`, 5, y);
        y += 4;
        
        let clienteNom = getClienteNombreImpresion(venta);
        if (clienteNom.length > 20) clienteNom = clienteNom.substring(0, 20) + '...';
        if (clienteNom) {
            doc.text(`CLIENTE: ${clienteNom}`, 5, y);
            y += 4;
        }
        const infoDoc = getClienteDocumentoInfo(venta.clienteDocumento, venta.clienteTipoDocumento, isFactura);
        if (infoDoc.tieneDocumento) {
            doc.text(`${infoDoc.etiqueta.padEnd(9, ' ')}${infoDoc.numeroMostrar}`, 5, y);
            y += 4;
        }
        doc.text(`CAJERO:  ADMIN`, 5, y);
        y += 6;
        doc.text("------------------------------------------", 40, y, { align: "center" });
        y += 6;
        
        // Table Header
        doc.text("CANT DESCRIPCION                  TOTAL", 5, y);
        y += 4;
        doc.text("------------------------------------------", 40, y, { align: "center" });
        y += 6;
        
        // Items
        venta.detalles?.forEach(det => {
            if (det.esAccesorio) return;
            doc.setFont("courier", "bold");
            
            const prodName = formatearDescripcionComprobante(det.productoNombre || '');
            const descLines = doc.splitTextToSize(prodName, 45);
            
            doc.text(det.cantidad.toString(), 5, y);
            doc.text(descLines, 14, y);
            doc.text(`S/ ${det.subtotal?.toFixed(2)}`, 75, y, { align: "right" });
            
            y += (descLines.length * 4);
            
            doc.setFont("courier", "normal");
            doc.text(`PU: S/ ${det.precioUnitario?.toFixed(2)}`, 14, y);
            y += 6;
        });
        
        doc.text("------------------------------------------", 40, y, { align: "center" });
        y += 6;
        
        // Totals
        const total = venta.total || 0;
        const subtotal = (venta.subtotal !== undefined && venta.subtotal !== null) ? Number(venta.subtotal) : (total / 1.18);
        const igv = (venta.igv !== undefined && venta.igv !== null) ? Number(venta.igv) : (total - subtotal);
        
        if (!isNotaVenta) {
            doc.text(`SUBTOTAL:                      S/ ${subtotal.toFixed(2)}`, 5, y);
            y += 4;
            doc.text(`IGV (18%):                     S/ ${igv.toFixed(2)}`, 5, y);
            y += 4;
            doc.text("------------------------------------------", 40, y, { align: "center" });
            y += 6;
        }
        doc.setFont("courier", "bold");
        doc.setFontSize(12);
        doc.text(`TOTAL:             S/ ${total.toFixed(2)}`, 5, y);
        y += 7;

        if (venta.montoRetencion > 0) {
            doc.setFont("courier", "normal");
            doc.setFontSize(8);
            doc.text(`RET. IGV (3%):                -S/ ${Number(venta.montoRetencion).toFixed(2)}`, 5, y);
            y += 4;
            doc.setFont("courier", "bold");
            doc.setFontSize(11);
            doc.text(`NETO PAGO:         S/ ${(total - venta.montoRetencion).toFixed(2)}`, 5, y);
            y += 7;
        }
        
        // Footer
        doc.setFont("courier", "normal");
        doc.setFontSize(8);
        const formaPago = (venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL') ? 'CRÉDITO' : 'CONTADO';
        doc.text(`FORMA DE PAGO: ${formaPago}`, 40, y, { align: "center" });
        y += 4;
        doc.text(`MEDIO: ${venta.medioPago || 'EFECTIVO'}`, 40, y, { align: "center" });
        y += 7;
        
        // QR Code
        if (!isNotaVenta) {
            try {
                const fechaStr = (typeof fechaVal === 'string' ? fechaVal : (fechaVal instanceof Date ? fechaVal.toISOString() : String(fechaVal || ''))).substring(0, 10);
                const qrCodDoc = infoDoc.codigoSunat;
                const qrNumDoc = infoDoc.numeroMostrar === '-' ? '00000000' : infoDoc.numeroMostrar;
                const qrData = venta.hashCpe 
                    ? `${EMPRESA_DEMO.ruc}|${isFactura ? '01' : '03'}|${numDoc}|${igv.toFixed(2)}|${total.toFixed(2)}|${fechaStr}|${qrCodDoc}|${qrNumDoc}|${venta.hashCpe}|`
                    : `${EMPRESA_DEMO.ruc}|${isFactura ? '01' : '03'}|${numDoc}|${igv.toFixed(2)}|${total.toFixed(2)}|${fechaStr}|${qrCodDoc}|${qrNumDoc}|`;
                
                const qrDataUrl = await QRCode.toDataURL(qrData, { margin: 1, scale: 4 });
                doc.addImage(qrDataUrl, 'PNG', 26, y, 28, 28);
                y += 32;
            } catch (e) {
                console.error("Error drawing QR", e);
                y += 10;
            }
        }
        
        // Hash
        if (venta.hashCpe) {
            doc.setFont("courier", "normal");
            doc.setFontSize(7);
            const hashLines = doc.splitTextToSize(`Hash: ${venta.hashCpe}`, 70);
            doc.text(hashLines, 40, y, { align: "center" });
            y += (hashLines.length * 3.5) + 2;
        }

        // Representación Impresa
        doc.setFont("courier", "bold");
        doc.setFontSize(7.5);
        const nombreTipo = isFactura ? 'FACTURA ELECTRÓNICA' : (isBoleta ? 'BOLETA ELECTRÓNICA' : (isNotaCredito ? 'NOTA DE CRÉDITO' : 'NOTA DE VENTA'));
        const repLines = doc.splitTextToSize(`REPRESENTACIÓN IMPRESA DE LA ${nombreTipo}`, 70);
        doc.text(repLines, 40, y, { align: "center" });
        y += (repLines.length * 3.5) + 2;

        // Consulta en portal
        if (!isNotaVenta) {
            doc.setFont("courier", "normal");
            doc.setFontSize(7.5);
            doc.text("Puede consultar su comprobante de pago", 40, y, { align: "center" });
            y += 3.5;
            doc.text("electrónico en:", 40, y, { align: "center" });
            y += 4;
            doc.setFont("courier", "bold");
            doc.setFontSize(7);
            const urlLines = doc.splitTextToSize(CONSULTA_URL, 70);
            doc.text(urlLines, 40, y, { align: "center" });
            y += (urlLines.length * 3.5) + 3;
        }

        // Política de devolución
        doc.setFont("courier", "italic");
        doc.setFontSize(7);
        const polLines = doc.splitTextToSize("* No se aceptan cambios ni devoluciones pasadas las 48h.", 70);
        doc.text(polLines, 40, y, { align: "center" });
        y += (polLines.length * 3.5) + 3;

        // Agradecimiento
        doc.setFont("courier", "bold");
        doc.setFontSize(9);
        doc.text("¡GRACIAS POR SU COMPRA!", 40, y, { align: "center" });
        
        return doc.output('blob');
    };

    const handleWhatsApp = async () => {
        setLoading(true);
        try {
            let cleanPhone = (target || '').replace(/\D/g, '');
            if (cleanPhone.length === 9) {
                cleanPhone = '51' + cleanPhone;
            }

            const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(mensaje)}`;
            
            // Generate and download PDF
            const blob = onGeneratePdfBlob ? await onGeneratePdfBlob() : await generarPdfBlob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = `${cleanFileName}.pdf`;
            a.click();
            URL.revokeObjectURL(blobUrl);

            window.open(url, '_blank');

            // Auto-guardar en ficha del cliente si está habilitado
            if (guardarEnCliente && clienteDoc && clienteDoc !== '00000000' && target.trim()) {
                actualizarContactoCliente({
                    id: venta.clienteId,
                    numeroDocumento: clienteDoc,
                    telefono: target.trim(),
                    sobrescribir: false
                });
                venta.clienteTelefono = target.trim();
            }

            setSuccess(true);
            setTimeout(() => onClose(), 2000);
        } catch (error) {
            console.error('Error in WhatsApp', error);
            alert('Error al generar WhatsApp');
        } finally {
            setLoading(false);
        }
    };

    const handleEmail = async () => {
        setLoading(true);
        try {
            const pdfBlob = onGeneratePdfBlob ? await onGeneratePdfBlob() : await generarPdfBlob();

            let xmlBlob = null;
            let xmlFileName = `${numDoc}.xml`;

            // Para comprobantes electrónicos (Factura, Boleta, Nota de Crédito), descargar el XML oficial para adjuntarlo
            if (esElectronico && venta.id) {
                try {
                    let xmlUrl = `${API_BASE_URL}/api/ventas/${venta.id}/xml`;
                    if (tipoDocKey === 'NOTA_CREDITO' || tipoDocKey === 'NC') {
                        xmlUrl = `${API_BASE_URL}/api/notas-credito/${venta.id}/xml`;
                    }

                    const xmlRes = await axios.get(xmlUrl, { responseType: 'blob' });
                    if (xmlRes.status === 200 && xmlRes.data && xmlRes.data.size > 0) {
                        xmlBlob = xmlRes.data;
                        const disposition = xmlRes.headers['content-disposition'];
                        if (disposition && disposition.includes('filename=')) {
                            const match = disposition.match(/filename="?([^";]+)"?/);
                            if (match && match[1]) {
                                xmlFileName = match[1];
                            }
                        }
                    }
                } catch (xmlErr) {
                    console.warn('Aviso: XML no descargado en navegador, el backend resolverá desde el disco local:', xmlErr);
                }
            }

            const tipoDocAsunto = tipoDocKey === 'COTIZACION' ? 'Cotización'
                                : tipoDocKey === 'FACTURA' ? 'Factura Electrónica'
                                : tipoDocKey === 'BOLETA' ? 'Boleta Electrónica'
                                : tipoDocKey === 'NOTA_VENTA' ? 'Nota de Venta'
                                : tipoDocKey === 'NOTA_CREDITO' ? 'Nota de Crédito'
                                : 'Comprobante';

            const formData = new FormData();
            formData.append('destinatario', target);
            formData.append('asunto', `Envío de ${tipoDocAsunto} - ${numDoc}`);
            formData.append('mensaje', mensaje);
            formData.append('pdf', pdfBlob, `${cleanFileName}.pdf`);

            if (xmlBlob) {
                formData.append('xml', xmlBlob, xmlFileName);
            }
            if (venta.id) {
                formData.append('documentoId', venta.id);
            }
            formData.append('tipoComprobante', tipoDocKey);

            await axios.post(`${API_BASE_URL}/api/comunicaciones/enviar-correo`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });

            // Auto-guardar en ficha del cliente si está habilitado
            if (guardarEnCliente && clienteDoc && clienteDoc !== '00000000' && target.trim()) {
                actualizarContactoCliente({
                    id: venta.clienteId,
                    numeroDocumento: clienteDoc,
                    correo: target.trim(),
                    sobrescribir: false
                });
                venta.clienteCorreo = target.trim();
            }

            setSuccess(true);
            setTimeout(() => onClose(), 2000);
        } catch (error) {
            console.error('Error sending email', error);
            const msg = error.response?.data?.message || 'Verifique la configuración SMTP.';
            alert('Error al enviar el correo: ' + msg);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (type === 'WHATSAPP') {
            handleWhatsApp();
        } else {
            handleEmail();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-[100010] p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden relative">

                <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${type === 'WHATSAPP' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                            {type === 'WHATSAPP' ? <MessageCircle className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">
                                Enviar por {type === 'WHATSAPP' ? 'WhatsApp' : 'Correo'}
                            </h2>
                            <p className="text-xs text-gray-500">{numDoc}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-white rounded-lg transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {success ? (
                    <div className="p-12 flex flex-col items-center justify-center text-center">
                        <CheckCircle2 className="w-16 h-16 text-green-500 mb-4" />
                        <h3 className="text-xl font-bold text-gray-900 mb-2">¡Enviado con Éxito!</h3>
                        <p className="text-gray-500">
                            {type === 'WHATSAPP' 
                                ? 'Se descargó el PDF y se abrió WhatsApp Web.' 
                                : (esElectronico 
                                    ? 'El correo ha sido enviado con el PDF y XML adjuntos.' 
                                    : 'El correo ha sido enviado con el PDF adjunto.')}
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        {clienteDoc && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2 overflow-hidden pr-2">
                                    <span className="font-bold text-slate-800 shrink-0">Cliente:</span>
                                    <span className="text-slate-600 truncate font-medium">{clienteNom || 'Cliente'}</span>
                                </div>
                                <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold shrink-0">
                                    {clienteDoc}
                                </span>
                            </div>
                        )}

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="block text-sm font-semibold text-gray-700">
                                    {type === 'WHATSAPP' ? 'Número de Teléfono / Celular' : 'Correo(s) Electrónico(s)'}
                                </label>
                                {sugerencias.length > 1 && (
                                    <span className="text-[11px] text-blue-600 font-semibold">
                                        {sugerencias.length} contactos guardados
                                    </span>
                                )}
                            </div>
                            <input 
                                type="text"
                                value={target}
                                onChange={(e) => setTarget(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-xl shadow-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all text-sm font-medium"
                                placeholder={type === 'WHATSAPP' ? 'Ej: 999000111' : 'cliente@correo.com, otro@correo.com'}
                                required
                            />

                            {/* Chips de selección rápida de contactos reiterados */}
                            {sugerencias.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider block">
                                            {type === 'WHATSAPP' 
                                                ? 'Números registrados de este cliente:' 
                                                : 'Correos registrados (clic para incluir/excluir):'}
                                        </span>
                                        {type === 'EMAIL' && sugerencias.length > 1 && (
                                            <div className="flex items-center gap-2 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => setTarget(sugerencias.join(', '))}
                                                    className="text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
                                                >
                                                    ✓ Todos
                                                </button>
                                                <span className="text-gray-300">|</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setTarget('')}
                                                    className="text-gray-400 hover:text-gray-600 font-semibold hover:underline cursor-pointer"
                                                >
                                                    Limpiar
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {sugerencias.map((item, idx) => {
                                            const currentTargets = target
                                                .split(/[,;]+/)
                                                .map(s => s.trim().toLowerCase())
                                                .filter(Boolean);
                                            const isSelected = type === 'EMAIL'
                                                ? currentTargets.includes(item.toLowerCase())
                                                : target.trim() === item;

                                            const handleChipClick = () => {
                                                if (type === 'WHATSAPP') {
                                                    setTarget(item);
                                                } else {
                                                    // Toggle para EMAIL
                                                    const rawList = target
                                                        .split(/[,;]+/)
                                                        .map(s => s.trim())
                                                        .filter(Boolean);
                                                    const exists = rawList.some(e => e.toLowerCase() === item.toLowerCase());
                                                    if (exists) {
                                                        const filtered = rawList.filter(e => e.toLowerCase() !== item.toLowerCase());
                                                        setTarget(filtered.join(', '));
                                                    } else {
                                                        const appended = [...rawList, item];
                                                        setTarget(appended.join(', '));
                                                    }
                                                }
                                            };

                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={handleChipClick}
                                                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                                                        isSelected 
                                                            ? (type === 'WHATSAPP' 
                                                                ? 'bg-green-100 text-green-800 border-green-300 ring-1 ring-green-500 font-bold' 
                                                                : 'bg-blue-600 text-white border-blue-600 shadow-xs font-semibold ring-1 ring-blue-500')
                                                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                                                    }`}
                                                    title={type === 'EMAIL' 
                                                        ? (isSelected ? `Clic para excluir ${item}` : `Clic para incluir ${item}`) 
                                                        : `Clic para usar ${item}`}
                                                >
                                                    <span className="text-[11px]">
                                                        {type === 'WHATSAPP' 
                                                            ? '📱' 
                                                            : (isSelected ? '✓' : '+')}
                                                    </span>
                                                    <span>{item}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Checkbox para guardar o actualizar contacto */}
                            {clienteDoc && clienteDoc !== '00000000' && clienteDoc.length >= 8 && (
                                <div className="mt-2.5 flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-lg p-2">
                                    <input 
                                        type="checkbox"
                                        id="guardarContactoCheck"
                                        checked={guardarEnCliente}
                                        onChange={(e) => setGuardarEnCliente(e.target.checked)}
                                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                                    />
                                    <label htmlFor="guardarContactoCheck" className="text-xs text-gray-600 select-none cursor-pointer">
                                        Guardar este {type === 'WHATSAPP' ? 'número' : 'correo'} para futuras emisiones a este cliente (<span className="font-semibold text-gray-800 font-mono">{clienteDoc}</span>)
                                    </label>
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Mensaje</label>
                            <textarea 
                                rows="4"
                                value={mensaje}
                                onChange={(e) => setMensaje(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-xl shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                required
                            />
                        </div>
                        
                        {type === 'WHATSAPP' && (
                            <div className="bg-emerald-50 text-emerald-950 p-3.5 rounded-xl text-xs flex gap-3 items-start border border-emerald-200 shadow-xs">
                                <FileText className="w-5 h-5 mt-0.5 text-emerald-600 shrink-0" />
                                <div className="space-y-1.5 flex-1">
                                    <strong className="block font-bold text-emerald-900">Documento que se descargará para enviar:</strong>
                                    <div className="inline-flex items-center gap-1.5 bg-white border border-emerald-300 px-2.5 py-1 rounded-lg font-bold text-slate-800 font-mono text-[11px] shadow-xs">
                                        <FileText className="w-3.5 h-3.5 text-red-500" />
                                        {cleanFileName}.pdf
                                    </div>
                                    <p className="text-[11px] text-emerald-800 leading-relaxed">
                                        Al hacer clic en <strong>Enviar</strong>, se descargará automáticamente este PDF y se abrirá WhatsApp con el mensaje para adjuntarlo.
                                    </p>
                                </div>
                            </div>
                        )}

                        {type === 'EMAIL' && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-2">
                                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                    <Paperclip className="w-4 h-4 text-blue-600" />
                                    <span>Archivos adjuntos que se enviarán:</span>
                                </div>
                                <div className="flex flex-wrap gap-2 pt-0.5">
                                    <span className="inline-flex items-center gap-1.5 bg-white border border-red-200 px-2.5 py-1 rounded-lg font-semibold text-slate-700 shadow-sm">
                                        <FileText className="w-3.5 h-3.5 text-red-500" />
                                        {cleanFileName}.pdf
                                    </span>
                                    {esElectronico && (
                                        <span className="inline-flex items-center gap-1.5 bg-white border border-emerald-200 px-2.5 py-1 rounded-lg font-semibold text-slate-700 shadow-sm">
                                            <FileCode className="w-3.5 h-3.5 text-emerald-600" />
                                            {numDoc}.xml (Comprobante SUNAT)
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="pt-4 flex justify-end gap-3">
                            <button 
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50"
                            >
                                Cancelar
                            </button>
                            <button 
                                type="submit"
                                disabled={loading}
                                className={`px-4 py-2 text-sm font-medium text-white rounded-xl hover:opacity-90 disabled:opacity-50 flex items-center gap-2 ${type === 'WHATSAPP' ? 'bg-green-600' : 'bg-blue-600'}`}
                            >
                                {loading ? (
                                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                ) : (
                                    <Send className="w-4 h-4" />
                                )}
                                Enviar
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ComunicacionesModal;
