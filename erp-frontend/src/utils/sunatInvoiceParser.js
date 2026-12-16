import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';

// Configurar worker de pdfjs con URL segura
if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '4.0.379'}/build/pdf.worker.min.mjs`;
}

// Función para normalizar texto para comparación
export const normalizeText = (text) => {
    if (!text) return '';
    return text.toString()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remueve tildes
        .replace(/[^a-z0-9\s]/g, " ") // Solo letras y numeros
        .replace(/\s+/g, " ")
        .trim();
};

// Algoritmo de emparejamiento inteligente de productos
export const findBestProductMatch = (itemCode, description, prodsList) => {
    if (!prodsList || prodsList.length === 0) return { product: null, score: 0 };

    const normDesc = normalizeText(description);
    const normCode = normalizeText(itemCode);

    let bestMatch = null;
    let highestScore = 0;

    for (const prod of prodsList) {
        const normProdCode = normalizeText(prod.codigo);
        const normProdBar = normalizeText(prod.codigoBarras);
        const normProdName = normalizeText(prod.nombreCorto);
        const normProdDesc = normalizeText(prod.descripcion);

        // 1. Coincidencia exacta de código
        if (normCode && (normCode === normProdCode || normCode === normProdBar)) {
            return { product: prod, score: 100 };
        }

        // 2. Código contenido
        if (normCode && normCode.length >= 3 && normProdCode.includes(normCode)) {
            if (95 > highestScore) {
                highestScore = 95;
                bestMatch = prod;
            }
            continue;
        }

        // 3. Coincidencia exacta de nombre
        if (normDesc && normDesc === normProdName) {
            return { product: prod, score: 98 };
        }

        // 4. Token matching (palabras clave y números)
        const xmlTokens = normDesc.split(' ').filter(w => w.length >= 3 || (!isNaN(w) && w.length >= 1));
        if (normCode && normCode.length >= 2) {
            normCode.split(/[-_/\s]+/).forEach(t => {
                if (t.length >= 2) xmlTokens.push(t);
            });
        }

        if (xmlTokens.length === 0) continue;

        const prodFullText = `${normProdName} ${normProdCode} ${normProdDesc}`;
        let matches = 0;
        let numberMatches = 0;
        let numberTotal = 0;

        xmlTokens.forEach(token => {
            const isNum = !isNaN(token);
            if (isNum) numberTotal++;

            if (prodFullText.includes(token)) {
                matches++;
                if (isNum) numberMatches++;
            }
        });

        let score = (matches / xmlTokens.length) * 80;
        // Bonificación si los números coinciden exactamente (ej: 4 1/2, 100, etc.)
        if (numberTotal > 0 && numberMatches === numberTotal) {
            score += 15;
        }

        if (score > highestScore) {
            highestScore = score;
            bestMatch = prod;
        }
    }

    return { product: bestMatch, score: Math.round(highestScore) };
};

// Parser XML para UBL 2.1 de SUNAT
export const parseSunatXML = (xmlText) => {
    // 1. Limpiar prefijos de namespaces para consulta robusta
    const cleanText = xmlText
        .replace(/<(?:[a-zA-Z0-9_-]+:)/g, '<')
        .replace(/<\/(?:[a-zA-Z0-9_-]+:)/g, '</');

    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(cleanText, "text/xml");

    // Verificar si hay errores de parseo
    const parserError = xmlDoc.querySelector("parsererror");
    if (parserError) {
        throw new Error("El archivo XML no tiene un formato válido: " + parserError.textContent);
    }

    const getText = (selector, parent = xmlDoc) => {
        const el = parent.querySelector(selector);
        return el ? el.textContent.trim() : '';
    };

    const getFloat = (selector, parent = xmlDoc) => {
        const val = getText(selector, parent);
        if (!val) return 0;
        const num = parseFloat(val.replace(/,/g, ''));
        return isNaN(num) ? 0 : num;
    };

    // Tipo de comprobante
    const invoiceTypeCode = getText("InvoiceTypeCode") || '01';
    let tipoComprobante = 'FACTURA';
    if (invoiceTypeCode === '03') tipoComprobante = 'BOLETA';
    else if (invoiceTypeCode === '07') tipoComprobante = 'NOTA_CREDITO';

    // Serie y correlativo (cbc:ID)
    let numeroDoc = getText("ID");
    if (!numeroDoc) {
        // Buscar primer nodo ID hijo de root
        const root = xmlDoc.documentElement;
        for (const child of root.children) {
            if (child.nodeName === 'ID') {
                numeroDoc = child.textContent.trim();
                break;
            }
        }
    }

    // Fechas
    const fechaEmision = getText("IssueDate") || new Date().toISOString().split('T')[0];
    let fechaVencimiento = getText("DueDate");
    
    // Moneda
    const moneda = getText("DocumentCurrencyCode") || 'PEN';

    // Cliente (AccountingCustomerParty)
    const customerParty = xmlDoc.querySelector("AccountingCustomerParty");
    let clienteRucDni = '';
    let clienteRazonSocial = '';
    let clienteDireccion = '';

    if (customerParty) {
        const rucNode = customerParty.querySelector("Party PartyIdentification ID") || 
                        customerParty.querySelector("PartyIdentification ID") ||
                        customerParty.querySelector("CustomerAssignedAccountID");
        clienteRucDni = rucNode ? rucNode.textContent.trim() : '';

        const nameNode = customerParty.querySelector("PartyLegalEntity RegistrationName") ||
                         customerParty.querySelector("PartyName Name") ||
                         customerParty.querySelector("RegistrationName");
        clienteRazonSocial = nameNode ? nameNode.textContent.trim() : '';

        const dirNode = customerParty.querySelector("PostalAddress AddressLine Line") ||
                        customerParty.querySelector("AddressLine Line") ||
                        customerParty.querySelector("Line");
        clienteDireccion = dirNode ? dirNode.textContent.trim() : '';
    }

    // Condición de Pago y Vencimiento (PaymentTerms)
    const paymentTermsList = xmlDoc.querySelectorAll("PaymentTerms");
    let condicionPago = 'CONTADO';
    let montoPendiente = 0;
    const cuotas = [];

    paymentTermsList.forEach(pt => {
        const paymentMeansId = getText("PaymentMeansID", pt);
        const amount = getFloat("Amount", pt);
        const dueDate = getText("PaymentDueDate", pt);

        if (paymentMeansId && paymentMeansId.toLowerCase().includes('credit')) {
            condicionPago = 'CREDITO';
        }
        if (paymentMeansId && paymentMeansId.toLowerCase().startsWith('cuota')) {
            cuotas.push({
                cuota: paymentMeansId,
                monto: amount,
                fechaVencimiento: dueDate
            });
            if (dueDate && !fechaVencimiento) {
                fechaVencimiento = dueDate;
            }
        }
        if (amount > 0 && !montoPendiente) {
            montoPendiente = amount;
        }
    });

    if (cuotas.length > 0) {
        condicionPago = 'CREDITO';
    }

    // Totales
    const total = getFloat("LegalMonetaryTotal PayableAmount") || getFloat("PayableAmount");
    let subtotal = getFloat("LegalMonetaryTotal LineExtensionAmount") || getFloat("LineExtensionAmount") || getFloat("TaxableAmount");
    let igv = getFloat("TaxTotal TaxAmount") || getFloat("TaxAmount");

    if (total > 0 && subtotal === 0) {
        subtotal = Math.round((total / 1.18) * 100) / 100;
        igv = Math.round((total - subtotal) * 100) / 100;
    }

    // Si no se encontró fechaVencimiento, poner por defecto 30 días posteriores a emisión
    if (!fechaVencimiento) {
        try {
            const d = new Date(fechaEmision + 'T12:00:00');
            d.setDate(d.getDate() + 30);
            fechaVencimiento = d.toISOString().split('T')[0];
        } catch {
            fechaVencimiento = new Date().toISOString().split('T')[0];
        }
    }

    // Ítems de la factura (InvoiceLine o CreditNoteLine)
    const lineNodes = xmlDoc.querySelectorAll("InvoiceLine, CreditNoteLine, DebitNoteLine");
    const items = [];

    lineNodes.forEach((line, idx) => {
        const qty = getFloat("InvoicedQuantity", line) || getFloat("CreditedQuantity", line) || getFloat("DebitedQuantity", line) || 1;
        const desc = getText("Item Description", line) || getText("Description", line) || `Ítem ${idx + 1}`;
        const itemCode = getText("Item SellersItemIdentification ID", line) || 
                         getText("Item StandardItemIdentification ID", line) || 
                         getText("SellersItemIdentification ID", line) || '';
        
        // En UBL de SUNAT:
        // PricingReference > AlternativeConditionPrice > PriceAmount es el Precio de Venta Unitario CON IGV (redondo, ej: 140.00)
        // Price > PriceAmount es el Valor Unitario SIN IGV (ej: 118.644068)
        let precioConIgv = getFloat("PricingReference AlternativeConditionPrice PriceAmount", line) || 
                           getFloat("AlternativeConditionPrice PriceAmount", line);
        let valorUnitario = getFloat("Price PriceAmount", line) || getFloat("PriceAmount", line);

        let precioUnit = precioConIgv ? (Math.round(precioConIgv * 100) / 100) : 0;
        if (!precioUnit && valorUnitario) {
            precioUnit = Math.round(valorUnitario * 1.18 * 100) / 100;
        }
        const lineTotal = getFloat("LineExtensionAmount", line);
        if (!precioUnit && lineTotal && qty > 0) {
            precioUnit = Math.round((lineTotal / qty) * 1.18 * 100) / 100;
        }

        const subtotalConIgv = Math.round(qty * (precioUnit || 0) * 100) / 100;

        items.push({
            id: idx + 1,
            cantidad: qty,
            descripcion: desc,
            codigo: itemCode,
            precioUnitario: precioUnit || 0,
            subtotal: subtotalConIgv,
            descontarStock: true, // Default true según solicitud
            productoId: null,
            productoNombre: '',
            stockActual: null
        });
    });

    // Si no se capturaron líneas pero hay total
    if (items.length === 0 && total > 0) {
        items.push({
            id: 1,
            cantidad: 1,
            descripcion: 'PRODUCTOS SEGÚN ' + (tipoComprobante || 'COMPROBANTE') + ' ' + (numeroDoc || ''),
            codigo: '',
            precioUnitario: subtotal || total,
            subtotal: subtotal || total,
            descontarStock: true,
            productoId: null,
            productoNombre: '',
            stockActual: null
        });
    }

    return {
        tipoComprobante,
        numeroComprobante: numeroDoc,
        fechaEmision,
        fechaVencimiento,
        moneda,
        condicionPago,
        cuotas,
        cliente: {
            numeroDocumento: clienteRucDni,
            razonSocial: clienteRazonSocial,
            direccion: clienteDireccion
        },
        montos: {
            subtotal,
            igv,
            total,
            montoPendiente: montoPendiente || total
        },
        items,
        fuente: 'XML'
    };
};

// Parser PDF para Comprobantes Electrónicos del Portal SOL de SUNAT
export const parseSunatPDF = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;

    const lines = [];

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        // Agrupar items por línea basándonos en coordenada Y
        let lastY = null;
        let lineStr = '';
        
        for (const item of textContent.items) {
            const currentY = Math.round(item.transform[5]);
            if (lastY !== null && Math.abs(currentY - lastY) > 4) {
                if (lineStr.trim()) lines.push(lineStr.trim());
                lineStr = '';
            }
            lineStr += (lineStr ? ' ' : '') + item.str;
            lastY = currentY;
        }
        if (lineStr.trim()) lines.push(lineStr.trim());
    }

    const fullText = lines.join('\n');

    // 1. Tipo de comprobante
    let tipoComprobante = 'FACTURA';
    if (/BOLETA\s+ELECTR[ÓO]NICA/i.test(fullText)) {
        tipoComprobante = 'BOLETA';
    } else if (/NOTA\s+DE\s+CR[ÉE]DITO/i.test(fullText)) {
        tipoComprobante = 'NOTA_CREDITO';
    }

    // 2. Serie y Correlativo
    let numeroComprobante = '';
    const numDocMatch = fullText.match(/([EFB]\d{3}\s*[-–]\s*\d{1,8})/i) ||
                        fullText.match(/(?:N°|Nro\.?|Número)\s*:\s*([EFB]\d{3}\s*[-–]\s*\d{1,8})/i);
    if (numDocMatch) {
        numeroComprobante = numDocMatch[1].replace(/\s+/g, '').replace('–', '-');
    }

    // 3. Cliente: RUC o DNI y Razón Social
    let clienteRucDni = '';
    let clienteRazonSocial = '';
    let clienteDireccion = '';

    // Buscar RUC de 11 dígitos o DNI de 8 dígitos
    // Evitar capturar el RUC propio de la ferretería si aparece primero
    const rucMatches = [...fullText.matchAll(/RUC\s*:\s*(\d{11})/gi)];
    if (rucMatches.length > 1) {
        // El segundo RUC suele ser el del cliente
        clienteRucDni = rucMatches[1][1];
    } else if (rucMatches.length === 1) {
        // Si hay solo uno y no es el emisor conocido, o buscamos por "Doc. Identidad"
        clienteRucDni = rucMatches[0][1];
    }

    if (!clienteRucDni) {
        const dniMatch = fullText.match(/(?:DNI|Doc\.?\s*Identidad)\s*:\s*(\d{8})/i);
        if (dniMatch) clienteRucDni = dniMatch[1];
    }

    // Razón Social / Señor(es)
    const nameMatch = fullText.match(/(?:Señor\(es\)|Señor\s*\(es\)|Cliente)\s*:\s*([^\n\r]+)/i);
    if (nameMatch) {
        clienteRazonSocial = nameMatch[1].trim();
    }

    // Dirección
    const dirMatch = fullText.match(/(?:Dirección\s*del\s*Cliente|Dirección)\s*:\s*([^\n\r]+)/i);
    if (dirMatch) {
        clienteDireccion = dirMatch[1].trim();
    }

    // 4. Fechas (formato DD/MM/AAAA o DD-MM-AAAA)
    const parseFechaStr = (str) => {
        if (!str) return null;
        const parts = str.split(/[\/\-]/);
        if (parts.length === 3) {
            const d = parts[0].padStart(2, '0');
            const m = parts[1].padStart(2, '0');
            const y = parts[2];
            return `${y}-${m}-${d}`;
        }
        return null;
    };

    let fechaEmision = '';
    let fechaVencimiento = '';

    const fecEmisMatch = fullText.match(/(?:Fecha\s*de\s*Emisión|Fecha\s*Emisión)\s*:\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i);
    if (fecEmisMatch) {
        fechaEmision = parseFechaStr(fecEmisMatch[1]);
    } else {
        fechaEmision = new Date().toISOString().split('T')[0];
    }

    const fecVencMatch = fullText.match(/(?:Fecha\s*de\s*Vencimiento|Vencimiento)\s*:\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i);
    if (fecVencMatch) {
        fechaVencimiento = parseFechaStr(fecVencMatch[1]);
    } else {
        // Buscar fecha en cuotas (ej: "1 18/10/2026 500.00")
        const cuotaMatch = fullText.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s+[\d,]+\.\d{2}\b/);
        if (cuotaMatch) {
            fechaVencimiento = parseFechaStr(cuotaMatch[1]);
        } else {
            try {
                const d = new Date(fechaEmision + 'T12:00:00');
                d.setDate(d.getDate() + 30);
                fechaVencimiento = d.toISOString().split('T')[0];
            } catch {
                fechaVencimiento = new Date().toISOString().split('T')[0];
            }
        }
    }

    // 5. Condición de Pago
    let condicionPago = 'CONTADO';
    if (/Al\s*Cr[ée]dito|Cr[ée]dito/i.test(fullText)) {
        condicionPago = 'CREDITO';
    }

    // 6. Totales
    const parseMonto = (pattern) => {
        const m = fullText.match(pattern);
        if (m && m[1]) {
            const clean = m[1].replace(/,/g, '');
            const num = parseFloat(clean);
            return isNaN(num) ? 0 : num;
        }
        return 0;
    };

    const total = parseMonto(/(?:Importe\s*Total|Total\s*a\s*Pagar|Total)\s*[:\s]*(?:S\/?|\$)?\s*([\d,]+\.\d{2})/i);
    let subtotal = parseMonto(/(?:Op\.\s*Gravada|Operaciones\s*Gravadas|Sub\s*Total|Valor\s*de\s*Venta|Valor\s*Venta)\s*[:\s]*(?:S\/?|\$)?\s*([\d,]+\.\d{2})/i);
    let igv = parseMonto(/(?:I\.?G\.?V\.?|IGV\s*\(18%\))\s*[:\s]*(?:S\/?|\$)?\s*([\d,]+\.\d{2})/i);

    if (total > 0 && subtotal === 0) {
        subtotal = Math.round((total / 1.18) * 100) / 100;
        igv = Math.round((total - subtotal) * 100) / 100;
    }

    // 7. Extraer líneas de productos desde las líneas de texto
    const items = [];
    let inItemSection = false;

    // Patrón 1: Cantidad [Unidad de Medida] Descripción Precios (1 o 2 importes al final)
    // ej SUNAT SOL: 1.00 UNIDAD VALVULA ESFERICA 2 WALMAX 118.644068
    // ej Facturador: 1.00 NIU VALVULA ESFERICA 10.00 10.00
    const itemRegex1 = /^(\d+(?:\.\d+)?)\s+(UNIDAD(?:ES)?|UND|UNID|NIU|PZA|MTR|METRO|KG|KGM|KILOGRAMO|ZZ|LBR|GLN|DOC|PAR|CJ|CJA|MLL|[A-Z]{2,10})\s+(.+?)\s+([\d,]+(?:\.\d+)?)(?:\s+([\d,]+(?:\.\d+)?))?$/i;

    // Patrón 2: N° Ítem + Cantidad + [Unidad] + Descripción + Precios
    // ej: 1 1.00 UNIDAD VALVULA ESFERICA 118.644068
    const itemRegex2 = /^\d+\s+(\d+(?:\.\d+)?)\s+(UNIDAD(?:ES)?|UND|UNID|NIU|PZA|MTR|METRO|KG|KGM|KILOGRAMO|ZZ|LBR|GLN|DOC|PAR|CJ|CJA|MLL|[A-Z]{2,10})\s+(.+?)\s+([\d,]+(?:\.\d+)?)(?:\s+([\d,]+(?:\.\d+)?))?$/i;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Detectar encabezado de tabla de ítems
        if (/(?:Cantidad\s+Unidad|Cant\.?\s+Unid|Descripción|Valor\s*Unitario)/i.test(line) && /Cantidad/i.test(line)) {
            inItemSection = true;
            continue;
        }

        // Detectar fin de tabla de ítems
        if (inItemSection && /(?:Valor\s*de\s*Venta|Sub\s*Total|Importe\s*Total|Op\.\s*Gravada|SON:|Total\s*a\s*Pagar|Información\s*del\s*crédito)/i.test(line)) {
            inItemSection = false;
        }

        // 1. Probar patrones estándar con Unidad de Medida
        const match = line.match(itemRegex1) || line.match(itemRegex2);
        if (match) {
            const qty = parseFloat(match[1]) || 1;
            const unidad = match[2];
            let desc = match[3].trim();
            const num1 = parseFloat(match[4].replace(/,/g, '')) || 0;
            const num2 = match[5] ? parseFloat(match[5].replace(/,/g, '')) : null;

            // El Portal SUNAT muestra 'Valor Unitario' sin IGV.
            // Para obtener el precio comercial redondo con IGV de venta y cobranza, se multiplica por 1.18.
            let precioUnit = num1;
            if (num1 > 0) {
                precioUnit = Math.round(num1 * 1.18 * 100) / 100;
            }
            const sub = Math.round(qty * precioUnit * 100) / 100;

            items.push({
                id: items.length + 1,
                cantidad: qty,
                descripcion: desc,
                codigo: '',
                precioUnitario: precioUnit,
                subtotal: sub,
                descontarStock: true,
                productoId: null,
                productoNombre: '',
                stockActual: null
            });
            continue;
        }

        // 2. Soporte para líneas dentro de la sección de ítems (sin unidad de medida estándar)
        if (inItemSection) {
            const matchB = line.match(/^(\d+(?:\.\d+)?)\s+(.+?)\s+([\d,]+(?:\.\d+)?)(?:\s+([\d,]+(?:\.\d+)?))?$/i);
            if (matchB && !/^(?:Total|Sub|IGV|Op|SON|Fecha|RUC|N[°º]|Valor|Anticipos|Descuentos|ISC|Otros|Monto|Importe)/i.test(matchB[2])) {
                const qty = parseFloat(matchB[1]) || 1;
                let desc = matchB[2].trim();
                const num1 = parseFloat(matchB[3].replace(/,/g, '')) || 0;

                let precioUnit = num1;
                if (num1 > 0) {
                    precioUnit = Math.round(num1 * 1.18 * 100) / 100;
                }
                const sub = Math.round(qty * precioUnit * 100) / 100;

                items.push({
                    id: items.length + 1,
                    cantidad: qty,
                    descripcion: desc,
                    codigo: '',
                    precioUnitario: precioUnit,
                    subtotal: sub,
                    descontarStock: true,
                    productoId: null,
                    productoNombre: '',
                    stockActual: null
                });
            } else if (items.length > 0 && !/^(?:Valor|Sub|Total|IGV|SON|Importe|Fecha|RUC|N[°º]|Anticipos|Descuentos)/i.test(line)) {
                // Posible texto de continuación de descripción multilinea
                items[items.length - 1].descripcion += ' ' + line;
            }
        }
    }

    // Si no se capturaron líneas individuales de la tabla, añadir al menos una línea con el total
    if (items.length === 0 && total > 0) {
        items.push({
            id: 1,
            cantidad: 1,
            descripcion: 'PRODUCTOS SEGÚN FACTURA ' + (numeroComprobante || ''),
            codigo: '',
            precioUnitario: subtotal || total,
            subtotal: subtotal || total,
            descontarStock: true,
            productoId: null,
            productoNombre: '',
            stockActual: null
        });
    }

    return {
        tipoComprobante,
        numeroComprobante,
        fechaEmision,
        fechaVencimiento,
        moneda: /USD|\$|D[óo]lares/i.test(fullText) ? 'USD' : 'PEN',
        condicionPago,
        cuotas: [],
        cliente: {
            numeroDocumento: clienteRucDni,
            razonSocial: clienteRazonSocial,
            direccion: clienteDireccion
        },
        montos: {
            subtotal,
            igv,
            total,
            montoPendiente: total
        },
        items,
        fuente: 'PDF'
    };
};

// Parser para archivos ZIP de SUNAT (que contienen el XML original de la factura)
export const parseSunatZip = async (file) => {
    const zip = await JSZip.loadAsync(file);
    const xmlFileName = Object.keys(zip.files).find(name => name.toLowerCase().endsWith('.xml'));
    if (!xmlFileName) {
        throw new Error("El archivo .ZIP no contiene ningún comprobante .XML emitido por SUNAT");
    }
    const xmlText = await zip.files[xmlFileName].async('text');
    const result = parseSunatXML(xmlText);
    result.fuente = 'XML (ZIP)';
    return result;
};
