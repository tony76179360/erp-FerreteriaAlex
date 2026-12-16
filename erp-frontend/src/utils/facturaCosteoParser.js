// Importes del proveedor en su moneda original. El IGV se aplica una sola vez al costear.
export const parseImporteFactura = (value) => {
  let text = String(value ?? '').replace(/[^\d,.-]/g, '');
  if (text.includes(',') && text.includes('.')) {
    text = text.lastIndexOf(',') > text.lastIndexOf('.')
      ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '');
  } else if (text.includes(',')) {
    text = /,\d{1,2}$/.test(text) ? text.replace(',', '.') : text.replace(/,/g, '');
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : 0;
};

export const parseFacturaCosteoXML = (text) => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('El XML no es válido.');
  const root = doc.documentElement;
  if (root.localName !== 'Invoice') throw new Error('Selecciona el XML de una factura, no un CDR, guía o nota de crédito.');
  const nodes = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  const direct = (node, name) => Array.from(node.children).find(child => child.localName === name);
  const value = (node, name) => nodes(node, name)[0]?.textContent.trim() || '';
  const supplier = nodes(root, 'AccountingSupplierParty')[0];
  if (!supplier) throw new Error('El XML no contiene los datos del proveedor.');
  const ruc = value(supplier, 'PartyIdentification')
    || value(supplier, 'CustomerAssignedAccountID');
  const items = nodes(root, 'InvoiceLine').map(line => {
    const cantidad = parseImporteFactura(value(line, 'InvoicedQuantity'));
    const item = nodes(line, 'Item')[0];
    const codeNode = item && (nodes(item, 'SellersItemIdentification')[0] || nodes(item, 'StandardItemIdentification')[0]);
    const neto = direct(line, 'LineExtensionAmount');
    if (!neto || cantidad <= 0) throw new Error('Una línea del XML no tiene cantidad o importe neto válido.');
    const precioLote = parseImporteFactura(neto.textContent);
    const impuestos = Array.from(line.children).filter(n => n.localName === 'TaxTotal')
      .reduce((sum, tax) => sum + parseImporteFactura(direct(tax, 'TaxAmount')?.textContent), 0);
    return {
      descripcionProveedor: item ? value(item, 'Description') : '',
      codigoProveedor: codeNode ? value(codeNode, 'ID') : '',
      cantidad, precioLote,
      importeTotalFactura: Number((precioLote + impuestos).toFixed(4)),
      factorIgvFactura: precioLote > 0 ? Number(((precioLote + impuestos) / precioLote).toFixed(8)) : 1,
      productoId: null
    };
  });
  if (!items.length) throw new Error('La factura XML no contiene productos.');
  return {
    proveedorRuc: ruc.replace(/\s/g, ''),
    proveedorNombre: value(supplier, 'RegistrationName') || value(supplier, 'Name'),
    numero: direct(root, 'ID')?.textContent.trim() || '',
    fecha: direct(root, 'IssueDate')?.textContent.trim() || '',
    moneda: direct(root, 'DocumentCurrencyCode')?.textContent.trim() || 'PEN',
    items, texto: '', fuente: 'XML'
  };
};

// PDF/OCR: solo proponer filas reconocibles; nunca convertir el total de la factura en un producto.
export const parseFacturaCosteoTexto = (texto) => {
  const lines = texto.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const ruc = texto.match(/R\.?\s*U\.?\s*C\.?\s*[:.-]?\s*(\d{11})/i)?.[1] || '';
  const numero = texto.match(/\b([FE][A-Z0-9]{3})\s*[-–]\s*(\d{1,8})\b/i);
  const fechaIso = texto.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const fechaLocal = texto.match(/(?:emisi[oó]n\s*:?\s*)?(\d{1,2})[/-](\d{1,2})[/-](20\d{2})/i);
  const fecha = fechaIso ? fechaIso[0] : fechaLocal
    ? `${fechaLocal[3]}-${fechaLocal[2].padStart(2, '0')}-${fechaLocal[1].padStart(2, '0')}` : '';
  const nombre = lines.find(line => /\b(S\.?A\.?C\.?|S\.?R\.?L\.?|E\.?I\.?R\.?L\.?)\b/i.test(line)
    && !/cliente|señor|adquiriente/i.test(line)) || '';
  // "Valor unitario" es sin impuestos; "Precio unitario" generalmente los incluye.
  const sinIgv = /valor\s*unit|sin\s*i\.?g\.?v/i.test(texto);
  const factor = /exonerad|inafect/i.test(texto) && !/gravada[^\n]*[1-9]/i.test(texto) ? 1 : 1.18;
  const number = '[\\d.,]+';
  const unidad = '(?:UNIDADES|UNIDAD|UND|UNID|NIU|PZA|MTR|METROS?|KG|KGM|GLN|DOC|PAR|CJ|CJA|MLL|ZZ)';
  const pattern = new RegExp(`^(?:\\d+\\s+)?(${number})\\s+${unidad}\\s+(.+?)\\s+(${number})(?:\\s+(${number}))?$`, 'i');
  const items = [];
  for (const line of lines) {
    const match = line.match(pattern);
    if (!match) continue;
    const cantidad = parseImporteFactura(match[1]);
    const unit = parseImporteFactura(match[3]);
    const total = match[4] ? parseImporteFactura(match[4]) : cantidad * unit;
    if (cantidad <= 0 || !/[a-záéíóúñ]/i.test(match[2])) continue;
    items.push({
      cantidad, descripcionProveedor: match[2], codigoProveedor: '',
      precioLote: sinIgv ? total : total / factor,
      importeTotalFactura: Number((sinIgv ? total * factor : total).toFixed(4)),
      factorIgvFactura: factor, productoId: null
    });
  }
  return {
    proveedorRuc: ruc, proveedorNombre: nombre.slice(0, 200),
    numero: numero ? `${numero[1].toUpperCase()}-${numero[2]}` : '',
    fecha, moneda: /\bUSD\b|D[ÓO]LARES|US\$/i.test(texto) ? 'USD' : 'PEN',
    items, texto, fuente: 'LECTURA DE TEXTO'
  };
};

export const leerFacturaCosteo = async (file, onProgress = () => {}) => {
  const extension = file.name.split('.').pop().toLowerCase();
  if (extension === 'xml') return parseFacturaCosteoXML(await file.text());
  let worker;
  const reconocer = async (image) => {
    if (!worker) {
      onProgress('Preparando lectura de imagen (la primera vez descarga el idioma español)…');
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker('spa', 1, {
        logger: message => {
          if (message.status === 'recognizing text') onProgress(`Leyendo imagen: ${Math.round(message.progress * 100)}%`);
        }
      });
    }
    return (await worker.recognize(image)).data.text;
  };
  try {
    let texto = '';
    if (extension === 'pdf') {
      const pdfjs = await import('pdfjs-dist');
      const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      try {
        for (let n = 1; n <= pdf.numPages; n++) {
          onProgress(`Leyendo PDF: página ${n} de ${pdf.numPages}…`);
          const page = await pdf.getPage(n);
          const content = await page.getTextContent();
          const rows = [];
          for (const item of content.items.filter(item => item.str?.trim())) {
            const y = item.transform[5];
            let row = rows.find(row => Math.abs(row.y - y) < 3);
            if (!row) { row = { y, items: [] }; rows.push(row); }
            row.items.push({ x: item.transform[4], text: item.str });
          }
          let pageText = rows.sort((a, b) => b.y - a.y)
            .map(row => row.items.sort((a, b) => a.x - b.x).map(item => item.text).join(' ')).join('\n');
          if (pageText.replace(/\s/g, '').length < 40) {
            const viewport = page.getViewport({ scale: 2 });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
            pageText = await reconocer(canvas);
            canvas.width = 0;
            canvas.height = 0;
          }
          texto += pageText + '\n';
          page.cleanup();
        }
      } finally { await pdf.destroy(); }
    } else if (file.type.startsWith('image/') || /^(png|jpe?g|webp|bmp|tiff?)$/.test(extension)) {
      texto = await reconocer(file);
    } else {
      throw new Error('Selecciona una factura XML, PDF o una imagen JPG, PNG o WEBP.');
    }
    if (!texto.trim()) throw new Error('No se pudo leer texto. Prueba con una imagen más nítida o con el XML.');
    return parseFacturaCosteoTexto(texto);
  } finally { if (worker) await worker.terminate(); }
};
