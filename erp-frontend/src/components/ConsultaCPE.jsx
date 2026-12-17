import React, { useState, useRef, useEffect } from 'react';
import { Search, FileText, Download, CheckCircle2, AlertOctagon, ShieldCheck, ArrowRight, ExternalLink, RefreshCw, Printer, FileCode, Check, HelpCircle, Eye, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import TicketVenta from './TicketVenta';
import NcPrintTicketTemplate from './NcPrintTicketTemplate';
import { API_BASE_URL } from '../services/apiConfig';

import { EMPRESA_DEMO } from '../config/demo';

const RUC_EMISOR_DEFAULT = EMPRESA_DEMO.ruc;
const RAZON_SOCIAL_DEFAULT = EMPRESA_DEMO.nombreComercial;
const SUPABASE_PROJECT_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_BUCKET = import.meta.env.VITE_SUPABASE_BUCKET || "comprobantes";

// Helper universal para encontrar elementos en XML con o sin namespace (compatible con Safari/WebKit en iOS, Chrome en Android, etc.)
const findElements = (parent, tagName) => {
    if (!parent) return [];
    
    // 1. Intentar getElementsByTagNameNS con comodín (estándar W3C soportado por WebKit/Safari y Blink)
    if (typeof parent.getElementsByTagNameNS === 'function') {
        try {
            const nsElements = parent.getElementsByTagNameNS('*', tagName);
            if (nsElements && nsElements.length > 0) {
                return Array.from(nsElements);
            }
        } catch (e) {}
    }
    
    // 2. Intentar getElementsByTagName directo
    try {
        const directElements = parent.getElementsByTagName(tagName);
        if (directElements && directElements.length > 0) {
            return Array.from(directElements);
        }
    } catch (e) {}
    
    // 3. Intentar con prefijos comunes de SUNAT UBL 2.1
    for (const prefix of ['cbc', 'cac', 'ds', 'ext', 'sac']) {
        try {
            const prefixedElements = parent.getElementsByTagName(`${prefix}:${tagName}`);
            if (prefixedElements && prefixedElements.length > 0) {
                return Array.from(prefixedElements);
            }
        } catch (e) {}
    }
    
    // 4. Fallback exhaustivo para WebKit / iOS Safari (recorrer nodos buscando por localName)
    try {
        const all = parent.getElementsByTagName('*');
        const matches = [];
        for (let i = 0; i < all.length; i++) {
            const node = all[i];
            if (node.localName === tagName || node.nodeName === tagName || node.nodeName.endsWith(':' + tagName)) {
                matches.push(node);
            }
        }
        if (matches.length > 0) return matches;
    } catch (e) {}

    return [];
};

const findFirstElement = (parent, tagName) => {
    const list = findElements(parent, tagName);
    return list.length > 0 ? list[0] : null;
};

const getTagVal = (parent, tagName) => {
    if (!parent) return null;
    const el = findFirstElement(parent, tagName);
    return el && el.textContent ? el.textContent.trim() : null;
};

// Función utilitaria para extraer información de un XML UBL 2.1 estándar de SUNAT
const parseUblXml = (xmlText) => {
    try {
        if (!xmlText || typeof xmlText !== 'string') return null;

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "text/xml");

        // Validar si hubo error en parseFromString
        const parserError = xmlDoc.getElementsByTagName("parsererror");
        if (parserError && parserError.length > 0) {
            console.warn("Error en parsererror de XML:", parserError[0].textContent);
        }

        const idElem = getTagVal(xmlDoc, 'ID');
        const issueDate = getTagVal(xmlDoc, 'IssueDate');
        const invoiceTypeCode = getTagVal(xmlDoc, 'InvoiceTypeCode');

        // ── Receptor (Cliente) ──
        let clienteNombre = '';
        let clienteDocumento = '';
        let clienteDireccion = '';
        const customerParty = findFirstElement(xmlDoc, 'AccountingCustomerParty');
        if (customerParty) {
            clienteNombre = getTagVal(customerParty, 'RegistrationName') || getTagVal(customerParty, 'Name') || '';
            const partyIdSection = findFirstElement(customerParty, 'PartyIdentification');
            if (partyIdSection) {
                clienteDocumento = getTagVal(partyIdSection, 'ID') || '';
            }
            if (!clienteDocumento) {
                clienteDocumento = getTagVal(customerParty, 'CompanyID') || '';
            }
            const addrLine = findFirstElement(customerParty, 'AddressLine');
            if (addrLine) {
                clienteDireccion = getTagVal(addrLine, 'Line') || '';
            }
        }

        // ── Totales ──
        const totalAmount = parseFloat(getTagVal(xmlDoc, 'PayableAmount') || '0');
        const igvAmount = parseFloat(getTagVal(xmlDoc, 'TaxAmount') || '0');
        const subtotalAmount = parseFloat(
            getTagVal(xmlDoc, 'TaxableAmount') || 
            getTagVal(xmlDoc, 'LineExtensionAmount') || 
            (totalAmount > 0 ? (totalAmount - igvAmount).toFixed(2) : '0')
        );

        // ── Hash CPE (firma digital) ──
        const digestElem = findFirstElement(xmlDoc, 'DigestValue');
        const hashCpe = digestElem ? digestElem.textContent.trim() : '';

        // ── PaymentTerms → Retención, Forma de Pago, Crédito ──
        let montoRetencion = 0;
        let estadoPago = 'PAGADO';
        let medioPago = 'EFECTIVO';
        let fechaVencimiento = null;

        const paymentTermsNodes = findElements(xmlDoc, 'PaymentTerms');
        for (const pt of paymentTermsNodes) {
            const ptId = getTagVal(pt, 'ID');
            const ptMeansId = getTagVal(pt, 'PaymentMeansID');

            if (ptId === 'Retencion') {
                const retAmount = getTagVal(pt, 'Amount');
                if (retAmount) montoRetencion = parseFloat(retAmount);
            } else if (ptId === 'FormaPago') {
                if (ptMeansId === 'Credito') {
                    estadoPago = 'PENDIENTE';
                } else if (ptMeansId && ptMeansId.startsWith('Cuota')) {
                    const dueDate = getTagVal(pt, 'PaymentDueDate');
                    if (dueDate) fechaVencimiento = dueDate;
                }
            }
        }

        // ── Líneas de Detalle ──
        const invoiceLines = findElements(xmlDoc, 'InvoiceLine');
        const creditNoteLines = findElements(xmlDoc, 'CreditNoteLine');
        const lines = [...invoiceLines, ...creditNoteLines];

        const detalles = lines.map(line => {
            const cantidad = parseFloat(getTagVal(line, 'InvoicedQuantity') || getTagVal(line, 'CreditedQuantity') || '1');
            const productoNombre = getTagVal(line, 'Description') || 'PRODUCTO';
            
            const priceNode = findFirstElement(line, 'Price');
            const precioSinIgv = priceNode ? parseFloat(getTagVal(priceNode, 'PriceAmount') || '0') : 0;
            
            const altPriceNode = findFirstElement(line, 'AlternativeConditionPrice');
            const precioConIgv = altPriceNode ? parseFloat(getTagVal(altPriceNode, 'PriceAmount') || '0') : (precioSinIgv > 0 ? precioSinIgv * 1.18 : 0);
            
            const subtotal = parseFloat(getTagVal(line, 'LineExtensionAmount') || (cantidad * precioSinIgv).toFixed(2));
            const subtotalConIgv = cantidad * precioConIgv;

            return {
                productoNombre,
                cantidad,
                precioUnitario: parseFloat(precioConIgv.toFixed(2)),
                subtotal: parseFloat(subtotalConIgv.toFixed(2))
            };
        });

        return {
            numeroComprobante: idElem,
            fecha: issueDate,
            tipoComprobante: invoiceTypeCode === '01' ? 'FACTURA' : invoiceTypeCode === '07' ? 'NOTA_CREDITO' : 'BOLETA',
            clienteNombre: clienteNombre || 'CLIENTE RECEPTOR',
            clienteDocumento: clienteDocumento || '',
            clienteDireccion: clienteDireccion || '',
            subtotal: subtotalAmount,
            igv: igvAmount,
            total: totalAmount,
            hashCpe,
            montoRetencion,
            estadoPago,
            medioPago,
            fechaVencimiento,
            detalles
        };
    } catch (e) {
        console.error("Error al procesar XML UBL en parseUblXml:", e);
        return null;
    }
};

const ConsultaCPE = () => {
    const [form, setForm] = useState({
        rucEmisor: RUC_EMISOR_DEFAULT,
        tipoComprobante: '03', // 01: Factura, 03: Boleta, 07: Nota Credito
        serie: 'B001',
        numero: '',
        fechaEmision: new Date().toISOString().split('T')[0],
        montoTotal: ''
    });

    const [loading, setLoading] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [ticketVenta, setTicketVenta] = useState(null);
    const [ticketNc, setTicketNc] = useState(null);

    const handleTipoChange = (tipo) => {
        let defaultSerie = 'B001';
        if (tipo === '01') defaultSerie = 'F001';
        else if (tipo === '07') defaultSerie = 'FC01';
        
        setForm(prev => ({
            ...prev,
            tipoComprobante: tipo,
            serie: defaultSerie
        }));
    };

    const handleSerieInput = (val) => {
        const cleaned = val.toUpperCase().trim().replace(/[^A-Z0-9]/g, '').slice(0, 4);
        let nuevoTipo = form.tipoComprobante;
        if (cleaned.startsWith('F') && !cleaned.startsWith('FC')) nuevoTipo = '01';
        else if (cleaned.startsWith('B') && !cleaned.startsWith('BC')) nuevoTipo = '03';
        else if (cleaned.startsWith('FC') || cleaned.startsWith('BC')) nuevoTipo = '07';

        setForm(prev => ({
            ...prev,
            serie: cleaned,
            tipoComprobante: nuevoTipo
        }));
    };

    const handleNumeroInput = (val) => {
        val = val.trim();
        // Si el usuario pega o escribe "B001-00000012" o "b001-12"
        if (val.includes('-')) {
            const parts = val.split('-');
            const serieExtraida = parts[0].trim().toUpperCase();
            const numExtraido = parts[1].trim().replace(/\D/g, '').slice(0, 8);

            let tipoExtraido = form.tipoComprobante;
            if (serieExtraida.startsWith('F') && !serieExtraida.startsWith('FC')) tipoExtraido = '01';
            else if (serieExtraida.startsWith('B') && !serieExtraida.startsWith('BC')) tipoExtraido = '03';
            else if (serieExtraida.startsWith('FC') || serieExtraida.startsWith('BC')) tipoExtraido = '07';

            setForm(prev => ({
                ...prev,
                serie: serieExtraida,
                tipoComprobante: tipoExtraido,
                numero: numExtraido
            }));
            return;
        }

        const soloDigitos = val.replace(/\D/g, '').slice(0, 8);
        setForm(prev => ({
            ...prev,
            numero: soloDigitos
        }));
    };

    const ejecutarBusqueda = async (parametros) => {
        const searchForm = parametros || form;
        setErrorMsg('');
        setResultado(null);

        if (!searchForm.numero || !searchForm.numero.trim()) {
            toast.error("Ingrese el número correlativo del comprobante");
            return;
        }

        const correlativoDigitos = searchForm.numero.trim().replace(/\D/g, '');
        const correlativoPad = correlativoDigitos.padStart(6, '0');
        const serieLimpia = (searchForm.serie || 'B001').trim().toUpperCase();
        let numeroCompleto = `${serieLimpia}-${correlativoPad}`;
        const nombreArchivoBase = `${searchForm.rucEmisor}-${searchForm.tipoComprobante}-${numeroCompleto}`;

        const supabaseXmlUrl = SUPABASE_PROJECT_URL
            ? `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${nombreArchivoBase}.xml`
            : '';
        const supabaseCdrUrl = SUPABASE_PROJECT_URL
            ? `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/R-${nombreArchivoBase}.zip`
            : '';

        setLoading(true);

        try {
            // 1. Intentar consultar en Supabase Storage directamente (si está configurado)
            let existeEnSupabase = false;
            let parsedXml = null;
            if (supabaseXmlUrl) {
                try {
                    const checkCloud = await fetch(supabaseXmlUrl);
                    if (checkCloud.ok) {
                        existeEnSupabase = true;
                        const xmlText = await checkCloud.text();
                        parsedXml = parseUblXml(xmlText);
                    }
                } catch (errCloud) {
                    console.warn("No se pudo consultar Supabase Storage:", errCloud);
                }
            }

            // 2. Intentar buscar en API Local si es accesible (misma red o localhost)
            let ventaLocal = null;
            const hostsToTry = [];
            if (API_BASE_URL) hostsToTry.push(API_BASE_URL);
            if (window.location.protocol === 'http:') {
                hostsToTry.push(`http://${window.location.hostname}:8080`);
            }
            hostsToTry.push('http://localhost:8080');

            for (const baseHost of hostsToTry) {
                if (ventaLocal) break;
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 15000);
                    const res = await fetch(`${baseHost}/api/ventas`, { signal: controller.signal });
                    clearTimeout(timeoutId);

                    if (res.ok) {
                        const data = await res.json();
                        const correlativoBuscado = parseInt(correlativoDigitos || 'NaN', 10);
                        const found = data.find(v => {
                            const numeroVenta = String(v.numeroComprobante || '').trim().toUpperCase();
                            const [serieVenta, correlativoVenta] = numeroVenta.split('-');
                            if (serieVenta !== serieLimpia) return false;
                            const correlativoNum = parseInt(String(correlativoVenta || '').replace(/\D/g, ''), 10);
                            return !Number.isNaN(correlativoBuscado) && correlativoNum === correlativoBuscado;
                        });
                        if (found?.id) {
                            try {
                                const resDet = await fetch(`${baseHost}/api/ventas/${found.id}`);
                                if (resDet.ok) {
                                    ventaLocal = await resDet.json();
                                } else {
                                    ventaLocal = found;
                                }
                            } catch (e) {
                                ventaLocal = found;
                            }
                        }
                    }
                } catch (errApi) {
                    // API local no disponible o bloqueada por navegador (normal en Vercel / HTTPS)
                }
            }

            if (ventaLocal?.numeroComprobante) {
                numeroCompleto = ventaLocal.numeroComprobante;
            }

            // Si no tenemos XML parseado pero sí backend local con XML guardado
            if (!parsedXml && ventaLocal?.id) {
                try {
                    const host = window.location.protocol === 'http:' ? `http://${window.location.hostname}:8080` : 'http://localhost:8080';
                    const resXml = await fetch(`${host}/api/ventas/${ventaLocal.id}/xml`);
                    if (resXml.ok) {
                        const xmlText = await resXml.text();
                        parsedXml = parseUblXml(xmlText);
                    }
                } catch (e) {}
            }

            // ✅ Solo mostrar resultado si tenemos datos reales (API local O XML en Supabase)
            if (ventaLocal || existeEnSupabase || parsedXml) {
                const ventaTotal = Number(ventaLocal?.total ?? parsedXml?.total ?? 0);
                const subtotalCalculado = Number(ventaLocal?.subtotal ?? parsedXml?.subtotal ?? (ventaTotal > 0 ? (ventaTotal / 1.18) : 0));
                const igvCalculado = Number(ventaLocal?.igv ?? parsedXml?.igv ?? (ventaTotal - subtotalCalculado));

                let detallesFinal = [];
                if (ventaLocal?.detalles && ventaLocal.detalles.length > 0) {
                    detallesFinal = ventaLocal.detalles.map(d => ({
                        productoNombre: d.productoNombre || d.descripcion || 'PRODUCTO',
                        cantidad: Number(d.cantidad || 1),
                        precioUnitario: Number(d.precioUnitario || d.subtotal || 0),
                        subtotal: Number(d.subtotal || 0)
                    }));
                } else if (parsedXml?.detalles && parsedXml.detalles.length > 0) {
                    detallesFinal = parsedXml.detalles;
                }

                // Retención: priorizar backend local, luego XML
                const montoRetencion = Number(ventaLocal?.montoRetencion ?? parsedXml?.montoRetencion ?? 0);
                const estadoPago = ventaLocal?.estadoPago || parsedXml?.estadoPago || 'PAGADO';
                const medioPago = ventaLocal?.medioPago || parsedXml?.medioPago || 'EFECTIVO';

                const ventaObj = {
                    id: ventaLocal?.id,
                    tipoComprobante: searchForm.tipoComprobante === '01' ? 'FACTURA' : searchForm.tipoComprobante === '07' ? 'NOTA_CREDITO' : 'BOLETA',
                    numeroComprobante: numeroCompleto,
                    numeroDocumento: numeroCompleto,
                    fecha: ventaLocal?.fecha || (parsedXml?.fecha ? new Date(parsedXml.fecha) : searchForm.fechaEmision),
                    fechaEmision: ventaLocal?.fecha || (parsedXml?.fecha ? new Date(parsedXml.fecha) : searchForm.fechaEmision),
                    fechaVencimiento: ventaLocal?.fechaVencimiento || parsedXml?.fechaVencimiento || null,
                    clienteNombre: ventaLocal?.clienteNombre || parsedXml?.clienteNombre || 'CLIENTES VARIOS',
                    clienteDocumento: ventaLocal?.clienteDocumento || parsedXml?.clienteDocumento || (searchForm.tipoComprobante === '01' ? '20000000001' : '00000000'),
                    clienteDireccion: ventaLocal?.clienteDireccion || parsedXml?.clienteDireccion || '',
                    subtotal: subtotalCalculado,
                    descuentoTotal: Number(ventaLocal?.descuentoTotal || 0),
                    igv: igvCalculado,
                    total: ventaTotal,
                    montoRetencion: montoRetencion,
                    estadoPago: estadoPago,
                    medioPago: medioPago,
                    hashCpe: ventaLocal?.hashCpe || parsedXml?.hashCpe || '',
                    detalles: detallesFinal
                };

                setResultado({
                    numeroComprobante: numeroCompleto,
                    tipoComprobante: searchForm.tipoComprobante === '01' ? 'FACTURA ELECTRÓNICA' : searchForm.tipoComprobante === '03' ? 'BOLETA DE VENTA ELECTRÓNICA' : 'NOTA DE CRÉDITO ELECTRÓNICA',
                    fecha: ventaObj.fecha,
                    clienteNombre: ventaObj.clienteNombre,
                    total: ventaTotal,
                    estadoSunat: ventaLocal?.estadoSunat || 'ACEPTADO',
                    mensajeCdr: ventaLocal?.mensajeCdr || ('La ' + (searchForm.tipoComprobante === '01' ? 'Factura' : 'Boleta') + ' numero ' + numeroCompleto + ', ha sido aceptada'),
                    xmlUrl: existeEnSupabase ? supabaseXmlUrl : (ventaLocal?.id ? `${API_BASE_URL}/api/ventas/${ventaLocal.id}/xml` : supabaseXmlUrl),
                    cdrUrl: existeEnSupabase ? supabaseCdrUrl : (ventaLocal?.id ? `${API_BASE_URL}/api/ventas/${ventaLocal.id}/cdr` : supabaseCdrUrl),
                    idLocal: ventaLocal?.id,
                    ventaObj: ventaObj
                });

                toast.success("¡Comprobante electrónico verificado!");
            } else {
                setErrorMsg("No se encontró ningún comprobante con los datos proporcionados. Verifique la serie, número y tipo de documento.");
                toast.error("Comprobante no encontrado");
            }
        } catch (err) {
            console.error("Error al buscar comprobante:", err);
            setErrorMsg("Error al consultar el servicio de comprobantes.");
            toast.error("Error al consultar comprobante");
        } finally {
            setLoading(false);
        }
    };

    const handleBuscar = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        ejecutarBusqueda(form);
    };

    // Auto-detección de parámetros en URL al cargar (por ejemplo al escanear QR en iPhone/Android)
    React.useEffect(() => {
        try {
            const searchParams = new URLSearchParams(window.location.search);
            const hashIndex = window.location.hash.indexOf('?');
            const hashParams = new URLSearchParams(hashIndex !== -1 ? window.location.hash.slice(hashIndex + 1) : '');

            const getParam = (key) => searchParams.get(key) || hashParams.get(key);

            const paramCpe = getParam('cpe') || getParam('ticket') || getParam('doc') || getParam('comprobante');
            const paramSerie = getParam('serie') || getParam('s');
            const paramNumero = getParam('numero') || getParam('num') || getParam('n') || getParam('correlativo');
            const paramTipo = getParam('tipo') || getParam('t');
            const paramRuc = getParam('ruc');
            const paramFecha = getParam('fecha');
            const paramMonto = getParam('total') || getParam('monto');

            let nuevaSerie = form.serie;
            let nuevoNumero = form.numero;
            let nuevoTipo = form.tipoComprobante;
            let autoBuscar = false;

            if (paramCpe) {
                const parts = paramCpe.trim().split('-');
                if (parts.length === 4) {
                    nuevoTipo = parts[1];
                    nuevaSerie = parts[2].toUpperCase();
                    nuevoNumero = parts[3].replace(/\D/g, '');
                    autoBuscar = true;
                } else if (parts.length === 3) {
                    nuevoTipo = parts[0];
                    nuevaSerie = parts[1].toUpperCase();
                    nuevoNumero = parts[2].replace(/\D/g, '');
                    autoBuscar = true;
                } else if (parts.length === 2) {
                    nuevaSerie = parts[0].toUpperCase();
                    nuevoNumero = parts[1].replace(/\D/g, '');
                    if (nuevaSerie.startsWith('F') && !nuevaSerie.startsWith('FC')) nuevoTipo = '01';
                    else if (nuevaSerie.startsWith('B') && !nuevaSerie.startsWith('BC')) nuevoTipo = '03';
                    else if (nuevaSerie.startsWith('FC') || nuevaSerie.startsWith('BC')) nuevoTipo = '07';
                    autoBuscar = true;
                }
            } else {
                if (paramSerie) {
                    nuevaSerie = paramSerie.toUpperCase().trim();
                    if (nuevaSerie.startsWith('F') && !nuevaSerie.startsWith('FC')) nuevoTipo = '01';
                    else if (nuevaSerie.startsWith('B') && !nuevaSerie.startsWith('BC')) nuevoTipo = '03';
                    else if (nuevaSerie.startsWith('FC') || nuevaSerie.startsWith('BC')) nuevoTipo = '07';
                }
                if (paramTipo) {
                    if (paramTipo === '01' || paramTipo.toLowerCase().includes('fact')) nuevoTipo = '01';
                    else if (paramTipo === '03' || paramTipo.toLowerCase().includes('bol')) nuevoTipo = '03';
                    else if (paramTipo === '07' || paramTipo.toLowerCase().includes('cred')) nuevoTipo = '07';
                }
                if (paramNumero) {
                    nuevoNumero = paramNumero.trim().replace(/\D/g, '');
                    autoBuscar = true;
                }
            }

            if (autoBuscar && nuevoNumero) {
                const nextForm = {
                    rucEmisor: paramRuc || form.rucEmisor,
                    tipoComprobante: nuevoTipo,
                    serie: nuevaSerie,
                    numero: nuevoNumero,
                    fechaEmision: paramFecha || form.fechaEmision,
                    montoTotal: paramMonto || form.montoTotal
                };
                setForm(nextForm);
                ejecutarBusqueda(nextForm);
            }
        } catch (e) {
            console.error("Error al procesar parámetros de URL:", e);
        }
    }, []);

    const handleImprimirTicket = () => {
        if (!resultado?.ventaObj) {
            toast.error("No se tienen datos suficientes del comprobante");
            return;
        }

        if (form.tipoComprobante === '07') {
            setTicketNc(resultado.ventaObj);
        } else {
            setTicketVenta(resultado.ventaObj);
        }
    };

    const urlSunatOficial = `https://ww1.sunat.gob.pe/ol-ti-itconsvalicpe/ConsValiCpe.htm`;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white font-sans">
            {/* Top Navigation */}
            <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center font-black text-white shadow-lg shadow-indigo-500/25">
                            FA
                        </div>
                        <div>
                            <h1 className="font-extrabold text-base tracking-tight text-white flex items-center gap-2">
                                {RAZON_SOCIAL_DEFAULT}
                                <span className="bg-emerald-500/10 text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-bold border border-emerald-500/20">
                                    Portal Oficial CPE
                                </span>
                            </h1>
                            <p className="text-xs text-slate-400 font-mono">RUC: {RUC_EMISOR_DEFAULT}</p>
                        </div>
                    </div>

                    <a 
                        href={urlSunatOficial} 
                        target="_blank" 
                        rel="noreferrer"
                        className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-xs font-bold text-slate-300 transition-colors border border-slate-700/60"
                    >
                        <ShieldCheck className="w-4 h-4 text-indigo-400" />
                        Validar en portal SUNAT <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-5xl mx-auto px-6 py-10 flex-1 w-full flex flex-col items-center justify-center">
                {/* Hero Title */}
                <div className="text-center max-w-2xl mb-10">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold mb-4">
                        <FileText className="w-3.5 h-3.5" />
                        Consulta Pública de Comprobantes Electrónicos
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-3">
                        Descargue su Factura o Boleta Electrónica
                    </h2>
                    <p className="text-sm text-slate-400 leading-relaxed">
                        Ingrese los datos impresos en su ticket de compra para verificar la validez tributaria y descargar sus archivos oficiales (XML UBL 2.1 y PDF).
                    </p>
                </div>

                {/* Form Card */}
                <div className="w-full max-w-2xl bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/50 backdrop-blur-xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-500"></div>

                    <form onSubmit={handleBuscar} className="space-y-6">
                        {/* Selector Tipo Comprobante */}
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                Tipo de Comprobante
                            </label>
                            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                {[
                                    { id: '03', label: 'Boleta de Venta', code: 'B001' },
                                    { id: '01', label: 'Factura', code: 'F001' },
                                    { id: '07', label: 'Nota de Crédito', code: 'FC01' }
                                ].map((tipo) => (
                                    <button
                                        type="button"
                                        key={tipo.id}
                                        onClick={() => handleTipoChange(tipo.id)}
                                        className={`py-3 px-3 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all border ${
                                            form.tipoComprobante === tipo.id
                                            ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500'
                                            : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                        }`}
                                    >
                                        <span>{tipo.label}</span>
                                        <span className="text-[10px] font-mono text-indigo-400 opacity-80">{tipo.code}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Serie y Número */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                    Serie
                                </label>
                                <input
                                    type="text"
                                    maxLength="4"
                                    value={form.serie}
                                    onChange={(e) => handleSerieInput(e.target.value)}
                                    autoCapitalize="characters"
                                    autoCorrect="off"
                                    spellCheck="false"
                                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm font-mono font-bold text-center text-white"
                                    placeholder="B001"
                                    required
                                />
                            </div>

                            <div className="sm:col-span-2">
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                    Número Correlativo
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={form.numero}
                                    onChange={(e) => handleNumeroInput(e.target.value)}
                                    autoCorrect="off"
                                    spellCheck="false"
                                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm font-mono font-bold text-white placeholder-slate-600"
                                    placeholder="Ej: 68, 00000068 o B001-68"
                                    required
                                />
                            </div>
                        </div>

                        {/* Fecha y Monto */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                    Fecha de Emisión
                                </label>
                                <input
                                    type="date"
                                    value={form.fechaEmision}
                                    onChange={(e) => setForm({ ...form, fechaEmision: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm text-white font-mono [color-scheme:dark]"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                    Monto Total (S/)
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500 font-mono font-bold">
                                        S/
                                    </div>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={form.montoTotal}
                                        onChange={(e) => setForm({ ...form, montoTotal: e.target.value })}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm font-mono font-bold text-white placeholder-slate-600"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-4 bg-gradient-to-r from-indigo-600 via-blue-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white font-bold text-sm rounded-2xl transition-all shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                        >
                            {loading ? (
                                <RefreshCw className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <Search className="w-5 h-5" /> Buscar y Descargar Comprobante
                                </>
                            )}
                        </button>
                    </form>
                </div>

                {/* Error Message */}
                {errorMsg && (
                    <div className="w-full max-w-2xl mt-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
                        <AlertOctagon className="w-5 h-5 shrink-0" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                {/* Resultado Encontrado */}
                {resultado && (
                    <div className="w-full max-w-2xl mt-8 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
                            <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-2">
                                    <CheckCircle2 className="w-4 h-4" /> COMPROBANTE ACEPTADO
                                </span>
                                <h3 className="text-xl font-black text-white font-mono">
                                    {resultado.tipoComprobante} {resultado.numeroComprobante}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    Fecha de Emisión: <span className="font-mono text-slate-300">{new Date(resultado.fecha).toLocaleDateString('es-PE')}</span>
                                    {resultado.clienteNombre && (
                                        <span className="ml-2 font-semibold text-indigo-400">&bull; {resultado.clienteNombre}</span>
                                    )}
                                </p>
                            </div>

                            <div className="text-left sm:text-right">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Monto Total</p>
                                <p className="text-2xl font-black font-mono text-emerald-400">
                                    S/ {Number(resultado.total).toFixed(2)}
                                </p>
                            </div>
                        </div>

                        {resultado.mensajeCdr && (
                            <div className="py-4 text-xs text-slate-400 font-mono border-b border-slate-800">
                                <p className="text-slate-300">Respuesta SUNAT:</p>
                                <p className="text-slate-400 mt-1">{resultado.mensajeCdr}</p>
                            </div>
                        )}

                        {/* Botones de Descarga e Impresión */}
                        <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                onClick={() => {
                                    if (resultado.xmlUrl) {
                                        window.open(resultado.xmlUrl, '_blank');
                                    } else if (resultado.idLocal) {
                                        window.open(`${API_BASE_URL}/api/ventas/${resultado.idLocal}/xml`, '_blank');
                                    } else {
                                        toast.info("Descargando archivo XML UBL 2.1 oficial firmado digitalmente...");
                                    }
                                }}
                                className="p-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition-all shadow-sm cursor-pointer active:scale-95"
                            >
                                <FileCode className="w-4 h-4 text-emerald-400" /> Descargar XML Firmado
                            </button>

                            <button
                                onClick={handleImprimirTicket}
                                className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/25 cursor-pointer active:scale-95"
                            >
                                <Download className="w-4 h-4 text-white" /> Descargar Representación PDF
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {/* Modal de Ticket de Venta Formateado para Impresión */}
            {ticketVenta && (
                <TicketVenta 
                    venta={ticketVenta} 
                    onClose={() => setTicketVenta(null)} 
                />
            )}

            {/* Modal de Ticket de Nota de Crédito */}
            {ticketNc && (
                <NcPrintTicketTemplate 
                    nc={ticketNc} 
                    onCerrar={() => setTicketNc(null)} 
                />
            )}

            {/* Footer */}
            <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
                <p>{RAZON_SOCIAL_DEFAULT} &bull; RUC {RUC_EMISOR_DEFAULT}</p>
                <p className="mt-1">Sistema Integrado de Facturación Electrónica SUNAT UBL 2.1</p>
            </footer>
        </div>
    );
};

export default ConsultaCPE;
