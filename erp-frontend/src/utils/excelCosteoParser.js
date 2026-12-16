import * as XLSX from 'xlsx';

const normalizeText = (val) => {
  if (val === null || val === undefined) return '';
  return String(val)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

const parseNumeric = (val) => {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const cleaned = String(val)
    .replace(/S\/|\$|USD|PEN|\s/gi, '')
    .replace(/,/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
};

const formatExcelDate = (val) => {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number' && val > 30000 && val < 70000) {
    const dateObj = XLSX.SSF.parse_date_code(val);
    if (dateObj) {
      const d = String(dateObj.d).padStart(2, '0');
      const m = String(dateObj.m).padStart(2, '0');
      const y = dateObj.y;
      return `${d}/${m}/${y}`;
    }
  }
  return String(val).trim();
};

/**
 * Lee un archivo .xlsx/.xlsm/.xls y devuelve un arreglo de tablas de costeo detectadas
 * con sus parámetros exactos (IGV, Dólar, Ganancia) y todas sus filas.
 */
export const parseExcelTablasCosteo = async (file) => {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: 'array', cellDates: false });

  return parseWorkbookTablasCosteo(workbook);
};

export const parseWorkbookTablasCosteo = (workbook) => {
  const tablasDetectadas = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!rows || rows.length < 2) continue;

    // Si la hoja no menciona IGV en su cabecera (ej. CAMPORSAL, ARDILES, DINA), su factor IGV en la fórmula es 1.00
    let factorIgv = 1.0;
    let tipoCambio = 1.0;
    let factorGanancia = 1.4;
    let tieneDolarExplicito = false;

    // 1. Escanear las primeras 20 filas buscando parámetros IGV, DÓLAR, GANANCIA
    const maxScanRow = Math.min(rows.length, 20);
    for (let r = 0; r < maxScanRow; r++) {
      const row = rows[r] || [];
      for (let c = 0; c < Math.min(row.length, 25); c++) {
        const label = normalizeText(row[c]);
        if (!label) continue;

        const rightVal = parseNumeric(row[c + 1]);
        const belowVal = rows[r + 1] ? parseNumeric(rows[r + 1][c]) : null;

        if (label === 'IGV' || label === '%IGV') {
          const candidate =
            rightVal !== null && rightVal >= 1 && rightVal <= 2
              ? rightVal
              : belowVal !== null && belowVal >= 1 && belowVal <= 2
              ? belowVal
              : null;
          if (candidate !== null) factorIgv = candidate;
        } else if (
          label === 'DOLAR' ||
          label === 'PRECIO DOLAR' ||
          label === 'TIPO DE CAMBIO' ||
          label === 'TC' ||
          label === 'T.C.' ||
          label === 'USD'
        ) {
          const candidate =
            rightVal !== null && rightVal >= 1 && rightVal <= 10
              ? rightVal
              : belowVal !== null && belowVal >= 1 && belowVal <= 10
              ? belowVal
              : null;
          if (candidate !== null) {
            tipoCambio = candidate;
            if (candidate > 1.05) tieneDolarExplicito = true;
          }
        } else if (
          label === 'GANANCIA' ||
          label === '%GANANCIA' ||
          label === '% GANANCIA' ||
          label === 'GAN' ||
          label === 'GAN.' ||
          label === 'MARGEN'
        ) {
          let candidate =
            rightVal !== null && rightVal > 0
              ? rightVal
              : belowVal !== null && belowVal > 0
              ? belowVal
              : null;
          if (candidate !== null) {
            if (candidate > 10 && candidate <= 200) {
              candidate = 1 + candidate / 100;
            }
            if (candidate >= 1.0 && candidate <= 5.0) {
              factorGanancia = candidate;
            }
          }
        }
      }
    }

    // 2. Detectar la fila de cabeceras de la tabla (CANTIDAD / DESCRIPCION / PRECIO)
    let headerRowIndex = -1;
    let colFecha = -1;
    let colCodigo = -1;
    let colCantidad = -1;
    let colDescripcion = -1;
    let colPrecioLote = -1;

    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const row = rows[r] || [];
      let tempDesc = -1;
      let tempCant = -1;
      let tempFecha = -1;
      let tempCodigo = -1;
      let tempPrecio = -1;

      for (let c = 0; c < row.length; c++) {
        const cellText = normalizeText(row[c]);
        if (!cellText) continue;

        if (
          tempDesc === -1 &&
          (cellText.includes('DESCRIP') || cellText === 'PRODUCTO' || cellText === 'ARTICULO')
        ) {
          tempDesc = c;
        } else if (tempCant === -1 && cellText.includes('CANT')) {
          tempCant = c;
        } else if (tempFecha === -1 && cellText.includes('FECHA')) {
          tempFecha = c;
        } else if (tempCodigo === -1 && cellText.includes('CODIGO')) {
          tempCodigo = c;
        }
      }

      if (tempDesc !== -1 && (tempCant !== -1 || row.length >= tempDesc + 2)) {
        headerRowIndex = r;
        colDescripcion = tempDesc;
        colCantidad = tempCant;
        colFecha = tempFecha;
        colCodigo = tempCodigo;

        // Buscar la primera columna de precio inmediatamente a la derecha de DESCRIPCION
        for (let c = tempDesc + 1; c < row.length; c++) {
          const h = normalizeText(row[c]);
          if (
            h.includes('PRECIO') ||
            h.includes('P. TOTAL') ||
            h.includes('P.TOTAL') ||
            h.includes('COSTO') ||
            h.includes('PRECIO 1') ||
            h.includes('PRECIO1') ||
            h.includes('IMPORTE') ||
            h.includes('VALOR')
          ) {
            tempPrecio = c;
            break;
          }
        }
        if (tempPrecio === -1 && tempDesc + 1 < row.length) {
          tempPrecio = tempDesc + 1;
        }
        colPrecioLote = tempPrecio;
        break;
      }
    }

    // Fallback para hojas como TAPIA que no tienen fila de títulos pero tienen filas [cantidad, fecha, descripcion, precioLote...]
    if (headerRowIndex === -1) {
      for (let r = 0; r < Math.min(rows.length, 10); r++) {
        const row = rows[r] || [];
        const c0 = parseNumeric(row[0]);
        const c2 = typeof row[2] === 'string' ? row[2].trim() : '';
        const c3 = parseNumeric(row[3]);
        if (c0 !== null && c0 > 0 && c2.length >= 4 && c3 !== null && c3 > 0) {
          headerRowIndex = r - 1;
          colCantidad = 0;
          colFecha = 1;
          colDescripcion = 2;
          colPrecioLote = 3;
          break;
        }
      }
    }

    if (colDescripcion === -1) {
      continue;
    }

    // 3. Extraer todas las filas de productos de la hoja
    const items = [];
    for (let r = Math.max(0, headerRowIndex + 1); r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;

      const rawDesc = row[colDescripcion];
      const desc = rawDesc !== null && rawDesc !== undefined ? String(rawDesc).trim() : '';
      if (!desc || normalizeText(desc) === 'DESCRIPCION' || normalizeText(desc) === 'TOTAL') {
        continue;
      }

      const cantVal = colCantidad !== -1 ? parseNumeric(row[colCantidad]) : 1;
      const cantidad = cantVal !== null && cantVal > 0 ? cantVal : 1;

      const precioVal = colPrecioLote !== -1 ? parseNumeric(row[colPrecioLote]) : 0;
      const precioLote = precioVal !== null && precioVal >= 0 ? precioVal : 0;

      const fechaCompra = colFecha !== -1 ? formatExcelDate(row[colFecha]) : '';
      const codigoProveedor =
        colCodigo !== -1 && row[colCodigo] !== null && row[colCodigo] !== undefined
          ? String(row[colCodigo]).trim()
          : '';

      items.push({
        fechaCompra,
        cantidad,
        descripcionProveedor: desc,
        codigoProveedor: codigoProveedor || undefined,
        precioLote
      });
    }

    if (items.length > 0) {
      tablasDetectadas.push({
        nombre: sheetName.trim(),
        moneda: tieneDolarExplicito ? 'USD' : 'PEN',
        factorIgv,
        tipoCambio,
        factorGanancia,
        tipoRedondeo: 'ENTERO_SUPERIOR',
        costoIncluyeIgv: true,
        autoSincronizar: true,
        items
      });
    }
  }

  return tablasDetectadas;
};

/**
 * Exporta una tabla de costeo a un archivo Excel (.xlsx).
 */
export const exportTablaCosteoToExcel = (tabla) => {
  if (!tabla) return;
  const wb = XLSX.utils.book_new();

  const headerRows = [
    ['TABLA DE COSTEO:', tabla.nombre, '', 'IGV', Number(tabla.factorIgv || 1.18), 'DÓLAR', Number(tabla.tipoCambio || 1), 'GANANCIA', Number(tabla.factorGanancia || 1.4)],
    [],
    ['FECHA', 'CANTIDAD', 'DESCRIPCION', 'CODIGO ERP', 'PRECIO LOTE', 'COSTO UNIT. (S/)', 'P. CALCULADO', 'REDONDEO (P. VENTA S/)', 'FACTURA', 'RUC PROVEEDOR', 'PROVEEDOR', 'MONEDA FACTURA', 'TC FACTURA']
  ];

  const dataRows = (tabla.items || []).map((item) => [
    item.fechaCompra || '',
    Number(item.cantidad || 1),
    item.descripcionProveedor || '',
    item.productoCodigo || 'SIN VINCULAR',
    Number(item.precioLote || 0),
    Number(item.costoUnitarioSoles || 0),
    Number(item.precioCalculado || 0),
    Number(item.precioRedondeado || 0),
    item.numeroFactura || '',
    item.proveedorRuc || '',
    item.proveedorNombre || '',
    item.monedaFactura || '',
    item.tipoCambioFactura ?? ''
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 10 },
    { wch: 52 },
    { wch: 16 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 35 },
    { wch: 15 },
    { wch: 12 }
  ];

  const safeSheetName = (tabla.nombre || 'Costeo').substring(0, 31).replace(/[\\/?*[\]]/g, '');
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  XLSX.writeFile(wb, `Tabla_Costeo_${safeSheetName}.xlsx`);
};
