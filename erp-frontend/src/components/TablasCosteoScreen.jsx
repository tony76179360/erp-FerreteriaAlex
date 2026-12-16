import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import {
  Calculator,
  Plus,
  Upload,
  Download,
  Search,
  Trash2,
  Save,
  FileSpreadsheet,
  X,
  Check,
  Edit3,
  ArrowUpRight,
  ArrowDownRight,
  Equal,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  getTablasCosteo,
  getTablaCosteoById,
  createTablaCosteo,
  updateTablaCosteo,
  deleteTablaCosteo,
  saveItemCosteo,
  deleteItemCosteo,
  vincularProductoItem,
  importarTablasExcel
} from '../services/TablaCosteoService';
import { getProductosActivos } from '../services/ProductoService';
import { filterAndRankProductos } from '../utils/productSearch';
import { parseExcelTablasCosteo, exportTablaCosteoToExcel } from '../utils/excelCosteoParser';
import ImportarFacturaCosteoModal from './ImportarFacturaCosteoModal';
import { filtrarYOrdenarCosteoPorFecha } from '../utils/tablaCosteoFechas';

// Limpia abreviaturas de proveedores (ej. "AC.INOX" -> "INOX") para que coincida con nombres del ERP
const limpiarQueryProveedor = (texto) => {
  if (!texto) return '';
  return String(texto)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bAC\.?\s*INOX\.?\b/gi, 'INOX')
    .replace(/\bINOX\./gi, 'INOX')
    .replace(/\bGALV\./gi, 'GALV')
    .replace(/\bIND\./gi, 'INDUSTRIAL')
    .replace(/\bPROF\./gi, 'PROFESIONAL')
    .replace(/\s+/g, ' ')
    .trim();
};

const buscarProductosInteligente = (catalogo, query) => {
  if (!catalogo || catalogo.length === 0) return [];
  if (!query || !query.trim()) return catalogo.slice(0, 30);

  // 1. Búsqueda directa con el motor inteligente del módulo de Productos (soporta "VALVULA 2", "1/4x2", abreviaturas, etc.)
  let resultados = filterAndRankProductos(catalogo, query);
  if (resultados.length > 0) return resultados.slice(0, 30);

  // 2. Si la descripción del proveedor tenía "AC.INOX" u otra abreviatura con punto, probar versión limpia
  const queryLimpia = limpiarQueryProveedor(query);
  if (queryLimpia && queryLimpia !== query) {
    resultados = filterAndRankProductos(catalogo, queryLimpia);
    if (resultados.length > 0) return resultados.slice(0, 30);
  }

  // 3. Búsqueda flexible por palabras parciales (ej. "val esf 2")
  const tokens = queryLimpia
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["'']/g, '')
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length > 0) {
    const flexibles = catalogo.filter((p) => {
      const full = `${p.codigo || ''} ${p.nombreCorto || ''} ${p.descripcion || ''} ${p.marcaNombre || ''} ${p.categoriaNombre || ''}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/["'']/g, '');
      return tokens.every((t) => full.includes(t));
    });
    if (flexibles.length > 0) return flexibles.slice(0, 30);
  }

  return [];
};

// Cálculo local en vivo idéntico al backend y al Excel del usuario
const calcularValoresPreview = (
  cantidad,
  precioLote,
  factorIgv,
  tipoCambio,
  factorGanancia,
  tipoRedondeo = 'ENTERO_SUPERIOR',
  precioManual = null
) => {
  const cant = Number(cantidad) > 0 ? Number(cantidad) : 1;
  const lote = Number(precioLote) >= 0 ? Number(precioLote) : 0;
  const igv = Number(factorIgv) > 0 ? Number(factorIgv) : 1.18;
  const tc = Number(tipoCambio) > 0 ? Number(tipoCambio) : 1.0;
  const gan = Number(factorGanancia) > 0 ? Number(factorGanancia) : 1.4;

  const costoUnitSolesConIgv = (lote / cant) * tc * igv;
  const precioCalc = costoUnitSolesConIgv * gan;

  let redondeado = 0;
  if (precioManual !== null && precioManual !== '' && Number(precioManual) > 0) {
    redondeado = Number(precioManual);
  } else if (precioCalc > 0) {
    if (tipoRedondeo === 'MEDIO_SOL_SUPERIOR') {
      redondeado = Math.ceil((precioCalc - 0.00001) * 2) / 2;
    } else if (tipoRedondeo === 'ENTERO_CERCANO') {
      redondeado = Math.round(precioCalc);
    } else if (tipoRedondeo === 'EXACTO_2_DEC') {
      redondeado = Math.round(precioCalc * 100) / 100;
    } else {
      redondeado = Math.ceil(precioCalc - 0.00001);
    }
  }

  return {
    costoUnitarioSoles: costoUnitSolesConIgv,
    precioCalculado: precioCalc,
    precioRedondeado: redondeado
  };
};

const TablasCosteoScreen = () => {
  const [tablas, setTablas] = useState([]);
  const [activeTablaId, setActiveTablaId] = useState(null);
  const [activeTabla, setActiveTabla] = useState(null);
  const [catalogoErp, setCatalogoErp] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingTabla, setLoadingTabla] = useState(false);
  const [savingHeader, setSavingHeader] = useState(false);

  // Paginación rápida para tablas con miles de productos (ej. DINA DOC 3681 filas, FIORELLA 701 filas)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);

  // Paneles desplegables bajo demanda para mantener la vista limpia
  const [showFactoresPanel, setShowFactoresPanel] = useState(false);
  const [showAddRow, setShowAddRow] = useState(false);

  // Parámetros editables de la tabla activa
  const [headerForm, setHeaderForm] = useState({
    nombre: '',
    moneda: 'PEN',
    factorIgv: '1.18',
    tipoCambio: '1.00',
    factorGanancia: '1.40',
    tipoRedondeo: 'ENTERO_SUPERIOR'
  });

  // Filtros de filas
  const [searchTerm, setSearchTerm] = useState('');
  const [filterComparacion, setFilterComparacion] = useState('TODOS'); // TODOS, DIFERENTES, IGUALES
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  // Nueva fila rápida
  const [newRow, setNewRow] = useState({
    fechaCompra: new Date().toLocaleDateString('es-PE'),
    cantidad: '1',
    descripcionProveedor: '',
    precioLote: ''
  });

  // Edición en línea de filas existentes
  const [editingRowId, setEditingRowId] = useState(null);
  const [editRowData, setEditRowData] = useState({});
  const [itemAEliminar, setItemAEliminar] = useState(null);
  const [eliminandoFila, setEliminandoFila] = useState(false);
  const eliminarDialogRef = useRef(null);

  useEffect(() => {
    if (itemAEliminar) eliminarDialogRef.current?.showModal();
  }, [itemAEliminar]);

  // Modal Nueva Tabla
  const [showNewTablaModal, setShowNewTablaModal] = useState(false);
  const [newTablaForm, setNewTablaForm] = useState({
    nombre: '',
    moneda: 'PEN',
    factorIgv: '1.18',
    tipoCambio: '1.00',
    factorGanancia: '1.40',
    tipoRedondeo: 'ENTERO_SUPERIOR'
  });

  // Modal ligero para elegir con qué producto del ERP comparar (solo lectura)
  const [comparingItem, setComparingItem] = useState(null);
  const [prodSearchQuery, setProdSearchQuery] = useState('');

  // Modal Importar Excel
  const [excelPreviewModal, setExcelPreviewModal] = useState(false);
  const [detectedSheets, setDetectedSheets] = useState([]);
  const [selectedSheetNames, setSelectedSheetNames] = useState([]);
  const [importingExcel, setImportingExcel] = useState(false);
  const [showImportarFactura, setShowImportarFactura] = useState(false);

  const cargarTablas = async (selectId = null) => {
    try {
      setLoading(true);
      // Cargar el catálogo ERP en segundo plano para no bloquear la carga de las pestañas
      getProductosActivos()
        .then((prods) => setCatalogoErp(prods || []))
        .catch(() => {});

      const list = await getTablasCosteo();
      setTablas(list || []);
      const targetId = selectId || activeTablaId || (list && list.length > 0 ? list[0].id : null);
      if (targetId) {
        await seleccionarTabla(targetId);
      } else {
        setActiveTabla(null);
        setActiveTablaId(null);
      }
    } catch (err) {
      console.error('Error al cargar tablas de costeo:', err);
      toast.error('No se pudieron cargar las tablas de precios');
    } finally {
      setLoading(false);
    }
  };

  const seleccionarTabla = async (id) => {
    try {
      setActiveTablaId(id);
      setLoadingTabla(true);
      setCurrentPage(1);
      const data = await getTablaCosteoById(id);
      setActiveTabla(data);
      setHeaderForm({
        nombre: data.nombre || '',
        moneda: data.moneda || 'PEN',
        factorIgv: String(data.factorIgv ?? 1.18),
        tipoCambio: String(data.tipoCambio ?? 1.0),
        factorGanancia: String(data.factorGanancia ?? 1.4),
        tipoRedondeo: data.tipoRedondeo || 'ENTERO_SUPERIOR'
      });
      setEditingRowId(null);
    } catch (err) {
      console.error('Error al obtener detalle de tabla:', err);
      toast.error('Error al cargar los productos de la tabla');
    } finally {
      setLoadingTabla(false);
    }
  };

  useEffect(() => {
    cargarTablas();
  }, []);

  // Resultados instantáneos en el modal usando el mismo motor inteligente que el módulo de Productos
  const prodSearchResults = useMemo(() => {
    if (!comparingItem) return [];
    return buscarProductosInteligente(catalogoErp, prodSearchQuery);
  }, [comparingItem, catalogoErp, prodSearchQuery]);

  // Guardar parámetros de cabecera (IGV, Dólar, Ganancia) y recalcular precios reales de la hoja
  const handleGuardarParametrosTabla = async () => {
    if (!activeTabla) return;
    try {
      setSavingHeader(true);
      const payload = {
        ...activeTabla,
        nombre: headerForm.nombre.trim() || activeTabla.nombre,
        moneda: Number(headerForm.tipoCambio) > 1.05 ? 'USD' : headerForm.moneda,
        factorIgv: Number(headerForm.factorIgv) || 1.0,
        tipoCambio: Number(headerForm.tipoCambio) || 1.0,
        factorGanancia: Number(headerForm.factorGanancia) || 1.4,
        tipoRedondeo: headerForm.tipoRedondeo,
        autoSincronizar: false
      };
      const updated = await updateTablaCosteo(activeTabla.id, payload);
      setActiveTabla(updated);
      setTablas((prev) =>
        prev.map((t) =>
          t.id === updated.id ? { ...t, nombre: updated.nombre, totalItems: updated.totalItems } : t
        )
      );
      toast.success(`Precios reales de "${updated.nombre}" recalculados`);
    } catch (err) {
      console.error(err);
      toast.error('Error al actualizar los parámetros de la tabla');
    } finally {
      setSavingHeader(false);
    }
  };

  const handleCrearNuevaTabla = async (e) => {
    e.preventDefault();
    if (!newTablaForm.nombre.trim()) {
      toast.warning('Ingresa un nombre para la tabla (ej. TRUPER, FIORELLA)');
      return;
    }
    try {
      const created = await createTablaCosteo({
        nombre: newTablaForm.nombre.trim().toUpperCase(),
        moneda: Number(newTablaForm.tipoCambio) > 1.05 ? 'USD' : newTablaForm.moneda,
        factorIgv: Number(newTablaForm.factorIgv) || 1.0,
        tipoCambio: Number(newTablaForm.tipoCambio) || 1.0,
        factorGanancia: Number(newTablaForm.factorGanancia) || 1.4,
        tipoRedondeo: newTablaForm.tipoRedondeo,
        autoSincronizar: false
      });
      setShowNewTablaModal(false);
      setNewTablaForm({
        nombre: '',
        moneda: 'PEN',
        factorIgv: '1.18',
        tipoCambio: '1.00',
        factorGanancia: '1.40',
        tipoRedondeo: 'ENTERO_SUPERIOR'
      });
      toast.success(`Tabla "${created.nombre}" creada`);
      await cargarTablas(created.id);
    } catch (err) {
      console.error(err);
      toast.error('No se pudo crear la tabla');
    }
  };

  const handleEliminarTabla = async () => {
    if (!activeTabla) return;
    if (!window.confirm(`¿Estás seguro de eliminar la tabla "${activeTabla.nombre}"?`)) {
      return;
    }
    try {
      await deleteTablaCosteo(activeTabla.id);
      toast.success(`Tabla "${activeTabla.nombre}" eliminada`);
      await cargarTablas();
    } catch (err) {
      console.error(err);
      toast.error('No se pudo eliminar la tabla');
    }
  };

  const handleAgregarFila = async (e) => {
    if (e) e.preventDefault();
    if (!activeTabla) return;
    if (!newRow.descripcionProveedor.trim()) {
      toast.warning('Ingresa la descripción del producto');
      return;
    }
    try {
      const savedItem = await saveItemCosteo(activeTabla.id, {
        fechaCompra: newRow.fechaCompra,
        cantidad: Number(newRow.cantidad) > 0 ? Number(newRow.cantidad) : 1,
        descripcionProveedor: newRow.descripcionProveedor.trim().toUpperCase(),
        precioLote: Number(newRow.precioLote) || 0
      });

      setActiveTabla((prev) => ({
        ...prev,
        items: [...(prev.items || []), savedItem]
      }));
      setNewRow({
        fechaCompra: newRow.fechaCompra,
        cantidad: '1',
        descripcionProveedor: '',
        precioLote: ''
      });
      toast.success('Producto agregado a la tabla');
    } catch (err) {
      console.error(err);
      toast.error('Error al agregar la fila');
    }
  };

  const startEditRow = (item) => {
    setEditingRowId(item.id);
    setEditRowData({
      id: item.id,
      fechaCompra: item.fechaCompra || '',
      cantidad: String(item.cantidad ?? 1),
      descripcionProveedor: item.descripcionProveedor || '',
      codigoProveedor: item.codigoProveedor || '',
      factorGananciaCustom: item.factorGananciaCustom,
      precioLote: String(item.precioLote ?? 0),
      precioManual: item.precioManual ? String(item.precioManual) : ''
    });
  };

  const handleGuardarEdicionFila = async (itemId) => {
    if (!activeTabla) return;
    try {
      const updatedItem = await saveItemCosteo(activeTabla.id, {
        id: itemId,
        fechaCompra: editRowData.fechaCompra,
        cantidad: Number(editRowData.cantidad) > 0 ? Number(editRowData.cantidad) : 1,
        descripcionProveedor: editRowData.descripcionProveedor.trim(),
        codigoProveedor: editRowData.codigoProveedor,
        factorGananciaCustom: editRowData.factorGananciaCustom,
        precioLote: Number(editRowData.precioLote) || 0,
        precioManual: editRowData.precioManual !== '' ? Number(editRowData.precioManual) : null
      });

      setActiveTabla((prev) => ({
        ...prev,
        items: (prev.items || []).map((i) => (i.id === itemId ? updatedItem : i))
      }));
      setEditingRowId(null);
      toast.success('Precio real recalculado');
    } catch (err) {
      console.error(err);
      toast.error('Error al guardar cambios de la fila');
    }
  };

  const handleEliminarFila = async () => {
    if (!itemAEliminar || eliminandoFila) return;
    const itemId = itemAEliminar.id;
    setEliminandoFila(true);
    try {
      await deleteItemCosteo(itemId);
      setActiveTabla((prev) => ({
        ...prev,
        items: (prev.items || []).filter((i) => i.id !== itemId)
      }));
      toast.success('Fila eliminada');
      setItemAEliminar(null);
    } catch (err) {
      console.error(err);
      toast.error('Error al eliminar la fila');
    } finally {
      setEliminandoFila(false);
    }
  };

  // Elegir manualmente qué producto del ERP mostrar para comparar (sin alterar su precio en el ERP)
  const handleSeleccionarProductoComparacion = async (productoId) => {
    if (!comparingItem) return;
    try {
      const updatedItem = await vincularProductoItem(comparingItem.id, productoId);
      setActiveTabla((prev) => ({
        ...prev,
        items: (prev.items || []).map((i) => (i.id === updatedItem.id ? updatedItem : i))
      }));
      setComparingItem(null);
    } catch (err) {
      console.error(err);
      toast.error('No se pudo asignar el producto para comparación');
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const sheets = await parseExcelTablasCosteo(file);
      if (!sheets || sheets.length === 0) {
        toast.warning('No se encontraron tablas con columnas CANTIDAD / DESCRIPCION / PRECIO en el archivo Excel.');
        return;
      }
      setDetectedSheets(sheets);
      setSelectedSheetNames(sheets.map((s) => s.nombre));
      setExcelPreviewModal(true);
    } catch (err) {
      console.error('Error al leer Excel:', err);
      toast.error('No se pudo leer el archivo Excel');
    }
  };

  const handleConfirmarImportacionExcel = async () => {
    const tablasAImportar = detectedSheets.filter((s) => selectedSheetNames.includes(s.nombre));
    if (tablasAImportar.length === 0) {
      toast.warning('Selecciona al menos una pestaña para importar');
      return;
    }
    try {
      setImportingExcel(true);
      const imported = await importarTablasExcel(tablasAImportar, false, false);
      setExcelPreviewModal(false);
      toast.success(`Se importaron ${imported.length} tablas desde tu Excel correctamente`);
      await cargarTablas(imported[0]?.id);
    } catch (err) {
      console.error(err);
      toast.error('Ocurrió un error al importar las tablas de Excel');
    } finally {
      setImportingExcel(false);
    }
  };

  const previewNewRow = useMemo(() => {
    return calcularValoresPreview(
      newRow.cantidad,
      newRow.precioLote,
      headerForm.factorIgv,
      headerForm.tipoCambio,
      headerForm.factorGanancia,
      headerForm.tipoRedondeo
    );
  }, [newRow, headerForm]);

  const factorCompuesto = useMemo(() => {
    const igv = Number(headerForm.factorIgv) || 1.0;
    const tc = Number(headerForm.tipoCambio) || 1.0;
    return (igv * tc).toFixed(3);
  }, [headerForm.factorIgv, headerForm.tipoCambio]);

  // Índice O(1) instantáneo del catálogo ERP para no bloquear el navegador al abrir tablas con miles de filas
  const erpLookupMap = useMemo(() => {
    const byKey = new Map();
    if (!catalogoErp || catalogoErp.length === 0) return byKey;

    for (const p of catalogoErp) {
      if (p.codigo) {
        byKey.set(String(p.codigo).trim().toUpperCase(), p);
      }
      if (p.nombreCorto) {
        const cleanName = limpiarQueryProveedor(p.nombreCorto).toUpperCase();
        if (cleanName && !byKey.has(cleanName)) {
          byKey.set(cleanName, p);
        }
      }
    }
    return byKey;
  }, [catalogoErp]);

  // Enriquecer cada fila en O(1) (< 2ms para 3,680 filas) sin congelar la interfaz
  const enrichedItems = useMemo(() => {
    const list = activeTabla?.items || [];
    if (erpLookupMap.size === 0) return list;

    return list.map((item) => {
      if (item.productoPrecioVentaActual !== null && item.productoPrecioVentaActual !== undefined) {
        return item;
      }
      const codKey = item.codigoProveedor ? String(item.codigoProveedor).trim().toUpperCase() : '';
      const descKey = limpiarQueryProveedor(item.descripcionProveedor).toUpperCase();
      const match = (codKey && erpLookupMap.get(codKey)) || (descKey && erpLookupMap.get(descKey));
      if (match) {
        return {
          ...item,
          productoId: match.id,
          productoCodigo: match.codigo,
          productoNombreCorto: match.nombreCorto,
          productoPrecioVentaActual: match.precioVenta
        };
      }
      return item;
    });
  }, [activeTabla, erpLookupMap]);

  const matchedItems = useMemo(() => {
    const byStatus = enrichedItems.filter((item) => {
      if (filterComparacion === 'DIFERENTES') {
        if (item.productoPrecioVentaActual == null) return false;
        if (Math.abs(Number(item.productoPrecioVentaActual) - Number(item.precioRedondeado || 0)) < 0.01) return false;
      } else if (filterComparacion === 'IGUALES') {
        if (item.productoPrecioVentaActual == null) return false;
        if (Math.abs(Number(item.productoPrecioVentaActual) - Number(item.precioRedondeado || 0)) >= 0.01) return false;
      }
      return true;
    });

    if (!searchTerm || !searchTerm.trim()) {
      return byStatus;
    }

    // Usar el mismo motor inteligente del módulo de Productos (soporta abreviaturas, palabras salteadas, medidas y fracciones)
    const facturaMatches = byStatus.filter(item => item.numeroFactura &&
      `${item.numeroFactura} ${item.proveedorRuc} ${item.proveedorNombre}`.toLowerCase().includes(searchTerm.trim().toLowerCase()));
    let results = filterAndRankProductos(byStatus, searchTerm);
    if (facturaMatches.length) return [...new Map([...facturaMatches, ...results].map(item => [item.id, item])).values()];
    if (results.length > 0) return results;

    const queryLimpia = limpiarQueryProveedor(searchTerm);
    if (queryLimpia && queryLimpia !== searchTerm) {
      results = filterAndRankProductos(byStatus, queryLimpia);
      if (results.length > 0) return results;
    }

    return [];
  }, [enrichedItems, filterComparacion, searchTerm]);

  const filteredItems = useMemo(() => filtrarYOrdenarCosteoPorFecha(matchedItems, fechaDesde, fechaHasta),
    [matchedItems, fechaDesde, fechaHasta]);

  const totalPages = useMemo(() => {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(filteredItems.length / pageSize));
  }, [filteredItems.length, pageSize]);

  const paginatedItems = useMemo(() => {
    if (pageSize <= 0) return filteredItems;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize, totalPages]);

  return (
    <div className="flex flex-col h-full bg-transparent p-6 lg:p-8 overflow-y-auto space-y-5">
      {/* CABECERA MINIMALISTA V18 */}
      <div className="shrink-0 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#141418] dark:text-slate-100 tracking-tight flex items-center gap-3">
            Tablas de Precios
            {activeTabla && (
              <span className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 text-xs px-3 py-1 rounded-full font-bold shadow-2xs">
                {filteredItems.length}
              </span>
            )}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">
            Consulta el precio real de cada proveedor y compáralo con el precio actual en el ERP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowImportarFactura(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Importar factura</span>
          </button>
          {activeTabla && (
            <button
              onClick={() => setShowAddRow((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                showAddRow
                  ? 'bg-[#141418] text-white border-[#141418] dark:bg-white dark:text-[#141418]'
                  : 'bg-white dark:bg-slate-900 text-[#141418] dark:text-slate-200 border-slate-200/90 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Fila</span>
            </button>
          )}

          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#141418] dark:text-slate-200 border border-slate-200/90 dark:border-slate-800 text-xs font-bold shadow-2xs transition-all">
            <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Importar Excel</span>
            <input type="file" accept=".xlsx,.xlsm,.xls,.xlsb,.csv" onChange={handleFileUpload} className="hidden" />
          </label>

          <button
            onClick={() => setShowNewTablaModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] text-xs font-bold shadow-[0_8px_20px_rgba(20,20,24,0.2)] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Tabla</span>
          </button>
        </div>
      </div>

      {/* PESTAÑAS DE PROVEEDORES EN PÍLDORAS V18 */}
      {tablas.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-2">
          {tablas.map((t) => {
            const isActive = t.id === activeTablaId;
            return (
              <button
                key={t.id}
                onClick={() => seleccionarTabla(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#FF8C00] text-white shadow-[0_8px_20px_rgba(255,140,0,0.18)]'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#141418] dark:hover:text-white'
                }`}
              >
                <span>{t.nombre}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-white/18 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {t.totalItems || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {(loading || loadingTabla) && !activeTabla && (
        <div className="shrink-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-12 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Cargando tabla de precios...
          </p>
        </div>
      )}

      {!activeTabla && !loading && !loadingTabla && (
        <div className="shrink-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-slate-800/50 text-slate-400 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 dark:text-white">
            Aún no tienes Tablas de Precios cargadas
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Sube tu archivo Excel (`Precios2.xlsm` o `.xlsx`) con todas tus pestañas para ver los precios reales y compararlos con el ERP.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <label className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm">
              <Upload className="w-4 h-4" />
              <span>Subir mi archivo Excel (.xlsx / .xlsm)</span>
              <input type="file" accept=".xlsx,.xlsm,.xls,.xlsb,.csv" onChange={handleFileUpload} className="hidden" />
            </label>
            <button
              onClick={() => setShowNewTablaModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Primera Tabla</span>
            </button>
          </div>
        </div>
      )}

      {activeTabla && (
        <>
          {/* BARRA UNIFICADA: BUSCADOR + FILTROS + BOTÓN DESPLEGABLE DE FACTORES */}
          <div className="shrink-0 bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl p-4 rounded-[26px] shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-slate-200/70 dark:border-slate-800/60 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Buscador */}
              <div className="relative flex-1 min-w-[240px] group">
                <Search className="w-4 h-4 text-slate-400 group-focus-within:text-blue-600 absolute left-4 top-1/2 -translate-y-1/2 transition-colors" />
                <input
                  type="text"
                  placeholder={`Buscar producto en ${activeTabla.nombre} por descripción o código...`}
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 pr-8 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-full focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-500 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-200 placeholder-slate-400"
                />
                {searchTerm && (
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setCurrentPage(1);
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Segmented Control (Todos / Diferentes / Iguales) */}
                <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-full flex gap-1 items-center">
                  {[
                    { id: 'TODOS', label: `Todos (${enrichedItems.length})` },
                    { id: 'DIFERENTES', label: 'Diferentes' },
                    { id: 'IGUALES', label: 'Iguales' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        setFilterComparacion(f.id);
                        setCurrentPage(1);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer ${
                        filterComparacion === f.id
                          ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#141418] dark:hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* BOTÓN DESPLEGABLE DE FACTORES */}
                <button
                  onClick={() => setShowFactoresPanel((v) => !v)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                    showFactoresPanel
                      ? 'bg-[#141418] text-white border-[#141418] dark:bg-white dark:text-[#141418]'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-[#141418] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <SlidersHorizontal className={`w-3.5 h-3.5 ${showFactoresPanel ? 'text-blue-300 dark:text-blue-600' : 'text-blue-600 dark:text-blue-400'}`} />
                  <span>Factores</span>
                  <span className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold border-l pl-2 ${showFactoresPanel ? 'text-zinc-300 border-white/20 dark:text-zinc-600 dark:border-black/20' : 'text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                    <span>IGV {headerForm.factorIgv}</span>
                    <span>·</span>
                    <span>$ {headerForm.tipoCambio}</span>
                    <span>·</span>
                    <span>+{Math.round(((Number(headerForm.factorGanancia) || 1) - 1) * 100)}%</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
                      showFactoresPanel ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                <span className="block">Fecha desde</span>
                <input type="date" value={fechaDesde} max={fechaHasta || undefined}
                  onChange={(e) => { setFechaDesde(e.target.value); setCurrentPage(1); }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500" />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                <span className="block">Fecha hasta</span>
                <input type="date" value={fechaHasta} min={fechaDesde || undefined}
                  onChange={(e) => { setFechaHasta(e.target.value); setCurrentPage(1); }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500" />
              </label>
              {(fechaDesde || fechaHasta) && (
                <button onClick={() => { setFechaDesde(''); setFechaHasta(''); setCurrentPage(1); }}
                  className="px-3 py-2 text-xs font-bold text-blue-600 dark:text-blue-400 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer">
                  Limpiar fechas
                </button>
              )}
              <span className="text-xs text-slate-500 dark:text-slate-400 py-2 lg:ml-auto">Orden: fechas más recientes primero</span>
              {fechaDesde && fechaHasta && fechaDesde > fechaHasta && (
                <p className="w-full text-xs text-rose-600">La fecha desde debe ser anterior o igual a la fecha hasta.</p>
              )}
            </div>

            {/* PANEL DESPLEGABLE DE FACTORES (OCULTO POR DEFECTO) */}
            {showFactoresPanel && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-end justify-between gap-3 animate-in fade-in duration-150">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Nombre de Pestaña
                    </label>
                    <input
                      type="text"
                      value={headerForm.nombre}
                      onChange={(e) => setHeaderForm({ ...headerForm, nombre: e.target.value })}
                      className="w-40 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      IGV (1 = Sin IGV)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={headerForm.factorIgv}
                      onChange={(e) => setHeaderForm({ ...headerForm, factorIgv: e.target.value })}
                      className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Dólar (1 = Soles)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={headerForm.tipoCambio}
                      onChange={(e) => setHeaderForm({ ...headerForm, tipoCambio: e.target.value })}
                      className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Factor (IGV×$)
                    </label>
                    <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 text-xs font-bold font-mono text-slate-600 dark:text-slate-300">
                      {factorCompuesto}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Ganancia ({Math.round(((Number(headerForm.factorGanancia) || 1) - 1) * 100)}%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={headerForm.factorGanancia}
                      onChange={(e) => setHeaderForm({ ...headerForm, factorGanancia: e.target.value })}
                      className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Redondeo
                    </label>
                    <select
                      value={headerForm.tipoRedondeo}
                      onChange={(e) => setHeaderForm({ ...headerForm, tipoRedondeo: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option value="ENTERO_SUPERIOR">Entero Superior</option>
                      <option value="MEDIO_SOL_SUPERIOR">Medio Sol Superior (S/ 0.50)</option>
                      <option value="ENTERO_CERCANO">Entero Más Cercano</option>
                      <option value="EXACTO_2_DEC">Exacto (2 decimales)</option>
                    </select>
                  </div>

                  <button
                    onClick={handleGuardarParametrosTabla}
                    disabled={savingHeader}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingHeader ? 'Guardando...' : 'Aplicar y Recalcular'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => exportTablaCosteoToExcel(activeTabla)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                    title="Exportar esta tabla a Excel"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar</span>
                  </button>
                  <button
                    onClick={handleEliminarTabla}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors cursor-pointer"
                    title="Eliminar esta tabla"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar Tabla</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* TABLA LIMPIA ESTILO BENTO V18 */}
          <div className="shrink-0 bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-[26px] shadow-[0_8px_30px_rgb(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] border border-slate-200/70 dark:border-slate-800/60 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-4 font-semibold w-28">Fecha</th>
                    <th className="py-3.5 px-3 font-semibold w-20 text-center">Cant.</th>
                    <th className="py-3.5 px-4 font-semibold min-w-[280px]">Producto (Proveedor)</th>
                    <th className="py-3.5 px-4 font-semibold w-32 text-right">
                      Costo Lote ({Number(headerForm.tipoCambio) > 1.05 ? '$' : 'S/'})
                    </th>
                    <th className="py-3.5 px-4 font-semibold w-32 text-right">P. Calculado</th>
                    <th className="py-3.5 px-4 font-semibold w-36 text-right text-slate-700 dark:text-slate-200">
                      Precio Real
                    </th>
                    <th className="py-3.5 px-4 font-semibold w-56 text-right text-blue-600 dark:text-blue-400">
                      Precio en ERP
                    </th>
                    <th className="py-3.5 px-3 font-semibold w-24 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                  {/* FILA PLEGABLE PARA AGREGAR NUEVO PRODUCTO (SOLO SE MUESTRA AL PULSAR "AGREGAR FILA") */}
                  {showAddRow && (
                    <tr className="bg-blue-50/40 dark:bg-blue-950/20">
                      <td className="p-2.5">
                        <input
                          type="text"
                          placeholder="Fecha"
                          value={newRow.fechaCompra}
                          onChange={(e) => setNewRow({ ...newRow, fechaCompra: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          placeholder="1"
                          value={newRow.cantidad}
                          onChange={(e) => setNewRow({ ...newRow, cantidad: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-center font-mono"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Descripción del producto en el proveedor..."
                          value={newRow.descripcionProveedor}
                          onChange={(e) => setNewRow({ ...newRow, descripcionProveedor: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleAgregarFila(e)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold uppercase"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          step="any"
                          placeholder="0.00"
                          value={newRow.precioLote}
                          onChange={(e) => setNewRow({ ...newRow, precioLote: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleAgregarFila(e)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-right font-mono"
                        />
                      </td>
                      <td className="p-2.5 text-right font-mono text-slate-400">
                        {previewNewRow.precioCalculado > 0 ? previewNewRow.precioCalculado.toFixed(2) : '0.00'}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-sm text-slate-800 dark:text-white">
                        S/ {previewNewRow.precioRedondeado.toFixed(2)}
                      </td>
                      <td className="p-2.5 text-right text-[11px] text-slate-400">
                        Automático al guardar
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={handleAgregarFila}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setShowAddRow(false)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* FILAS DE LA TABLA */}
                  {paginatedItems.map((item) => {
                    const isEditing = editingRowId === item.id;
                    const editPreview = isEditing
                      ? calcularValoresPreview(
                          editRowData.cantidad,
                          editRowData.precioLote,
                          item.factorIgvFactura ?? headerForm.factorIgv,
                          item.tipoCambioFactura ?? headerForm.tipoCambio,
                          item.factorGananciaCustom ?? headerForm.factorGanancia,
                          headerForm.tipoRedondeo,
                          editRowData.precioManual
                        )
                      : null;

                    const precioReal = isEditing
                      ? editPreview.precioRedondeado
                      : Number(item.precioRedondeado || 0);
                    const tienePrecioErp = item.productoPrecioVentaActual !== null && item.productoPrecioVentaActual !== undefined;
                    const precioErp = tienePrecioErp ? Number(item.productoPrecioVentaActual) : null;
                    const diferencia = tienePrecioErp ? precioErp - precioReal : null;

                    return (
                      <tr
                        key={item.id}
                        className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
                      >
                        {/* Fecha */}
                        <td className="py-3 px-4 text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editRowData.fechaCompra}
                              onChange={(e) => setEditRowData({ ...editRowData, fechaCompra: e.target.value })}
                              className="w-full px-2 py-1 rounded border border-blue-400 bg-white dark:bg-slate-800 text-xs"
                            />
                          ) : (
                            item.fechaCompra || '—'
                          )}
                        </td>

                        {/* Cantidad */}
                        <td className="py-3 px-3 text-center">
                          {isEditing ? (
                            <input
                              type="number"
                              step="any"
                              value={editRowData.cantidad}
                              onChange={(e) => setEditRowData({ ...editRowData, cantidad: e.target.value })}
                              onKeyDown={(e) => e.key === 'Enter' && handleGuardarEdicionFila(item.id)}
                              className="w-16 px-2 py-1 rounded border border-blue-400 bg-white dark:bg-slate-800 text-xs text-center font-mono font-bold"
                            />
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono font-semibold text-[11px]">
                              {Number(item.cantidad || 1)}
                            </span>
                          )}
                        </td>

                        {/* Descripción */}
                        <td
                          onDoubleClick={() => !isEditing && startEditRow(item)}
                          className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                          title="Doble clic para editar fila"
                        >
                          {isEditing ? (
                            <input
                              type="text"
                              value={editRowData.descripcionProveedor}
                              onChange={(e) =>
                                setEditRowData({ ...editRowData, descripcionProveedor: e.target.value })
                              }
                              onKeyDown={(e) => e.key === 'Enter' && handleGuardarEdicionFila(item.id)}
                              className="w-full px-2.5 py-1 rounded border border-blue-400 bg-white dark:bg-slate-800 text-xs font-semibold"
                            />
                          ) : (
                            <div>
                              <span>{item.descripcionProveedor}</span>
                              {item.numeroFactura && (
                                <p className="mt-1 text-[10px] text-blue-600 dark:text-blue-400 font-medium" title={`${item.proveedorNombre} · RUC ${item.proveedorRuc} · ${item.archivoOrigen || ''}`}>
                                  Factura {item.numeroFactura} · {item.proveedorNombre} · {item.monedaFactura} · TC {item.tipoCambioFactura}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Precio 1 / Costo Lote */}
                        <td
                          onDoubleClick={() => !isEditing && startEditRow(item)}
                          className="py-3 px-4 text-right font-mono text-slate-500 dark:text-slate-400 cursor-pointer"
                        >
                          {isEditing ? (
                            <input
                              type="number"
                              step="any"
                              value={editRowData.precioLote}
                              onChange={(e) => setEditRowData({ ...editRowData, precioLote: e.target.value })}
                              onKeyDown={(e) => e.key === 'Enter' && handleGuardarEdicionFila(item.id)}
                              className="w-24 px-2 py-1 rounded border border-blue-400 bg-white dark:bg-slate-800 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            Number(item.precioLote || 0).toFixed(2)
                          )}
                        </td>

                        {/* Precio 2 / Calculado */}
                        <td className="py-3 px-4 text-right font-mono text-slate-400 dark:text-slate-500">
                          {isEditing
                            ? editPreview.precioCalculado.toFixed(2)
                            : Number(item.precioCalculado || 0).toFixed(2)}
                        </td>

                        {/* REDONDEO (Precio Real de la Tabla) */}
                        <td className="py-3 px-4 text-right font-mono font-bold text-sm text-slate-900 dark:text-white">
                          S/ {precioReal.toFixed(2)}
                        </td>

                        {/* PRECIO ACTUAL EN EL ERP (AL COSTADO PARA COMPARAR) */}
                        <td
                          onClick={() => {
                            setComparingItem(item);
                            setProdSearchQuery(limpiarQueryProveedor(item.descripcionProveedor || ''));
                          }}
                          className="py-3 px-4 text-right cursor-pointer hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors"
                          title={
                            tienePrecioErp
                              ? `Comparando con ERP: ${item.productoNombreCorto} (${item.productoCodigo || ''}) — Clic para cambiar`
                              : 'Clic para buscar el producto en el ERP y comparar su precio'
                          }
                        >
                          {tienePrecioErp ? (
                            <div className="flex flex-col items-end">
                              <div className="flex items-center justify-end gap-2">
                                {Math.abs(diferencia) < 0.01 ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 text-[10px] font-bold">
                                    <Equal className="w-2.5 h-2.5" /> Igual
                                  </span>
                                ) : diferencia < 0 ? (
                                  <span
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 text-[10px] font-bold"
                                    title="El precio en el ERP está por debajo del precio real calculado"
                                  >
                                    <ArrowDownRight className="w-2.5 h-2.5" />
                                    {diferencia.toFixed(2)}
                                  </span>
                                ) : (
                                  <span
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 text-[10px] font-bold"
                                    title="El precio en el ERP está por encima del precio real calculado"
                                  >
                                    <ArrowUpRight className="w-2.5 h-2.5" />+{diferencia.toFixed(2)}
                                  </span>
                                )}

                                <span className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400">
                                  S/ {precioErp.toFixed(2)}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 truncate max-w-[190px]">
                                {item.productoNombreCorto}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                              <Search className="w-3 h-3" />
                              <span>Comparar con ERP...</span>
                            </span>
                          )}
                        </td>

                        {/* Acciones de Fila (visibles al pasar el mouse como en ProductoList) */}
                        <td className="py-3 px-3 text-center">
                          {isEditing ? (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleGuardarEdicionFila(item.id)}
                                className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                                title="Guardar cambios"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingRowId(null)}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => startEditRow(item)}
                                className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white transition-all cursor-pointer"
                                title="Editar cantidad o precio"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setItemAEliminar(item)}
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-600 hover:text-white transition-all cursor-pointer"
                                title="Eliminar fila"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                        No se encontraron productos en esta vista.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* BARRA DE PAGINACIÓN (IDÉNTICA A PRODUCTOLIST) */}
            {filteredItems.length > 0 && (
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs bg-slate-50/40 dark:bg-slate-900/40">
                <div className="text-slate-500 dark:text-slate-400 font-medium">
                  Mostrando{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {pageSize > 0 ? Math.min((currentPage - 1) * pageSize + 1, filteredItems.length) : 1}
                  </span>{' '}
                  a{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {pageSize > 0 ? Math.min(currentPage * pageSize, filteredItems.length) : filteredItems.length}
                  </span>{' '}
                  de <span className="font-bold text-slate-700 dark:text-slate-200">{filteredItems.length}</span> productos
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Por página:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="py-1 px-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
                    >
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={250}>250</option>
                      <option value={0}>Todos ({filteredItems.length})</option>
                    </select>
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage <= 1}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" /> Anterior
                      </button>
                      <span className="px-3 py-1.5 font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xs">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage >= totalPages}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 transition-all cursor-pointer"
                      >
                        Siguiente <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {itemAEliminar && (
        <dialog
          ref={eliminarDialogRef}
          aria-labelledby="eliminar-fila-titulo"
          aria-describedby="eliminar-fila-descripcion"
          onCancel={(event) => {
            event.preventDefault();
            if (!eliminandoFila) setItemAEliminar(null);
          }}
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl backdrop:bg-slate-900/60 backdrop:backdrop-blur-xs"
        >
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-[#FF8C00]">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 id="eliminar-fila-titulo" className="text-lg font-extrabold text-slate-800 dark:text-white">Eliminar producto</h3>
            </div>
            <button type="button" aria-label="Cerrar" disabled={eliminandoFila} onClick={() => setItemAEliminar(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div id="eliminar-fila-descripcion" className="text-sm text-slate-600 dark:text-slate-300 space-y-3">
            <p>¿Deseas eliminar este producto de la tabla de precios?</p>
            <p className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-3 font-bold text-slate-800 dark:text-white break-words">{itemAEliminar.descripcionProveedor}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Esta acción no se puede deshacer.</p>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="button" autoFocus disabled={eliminandoFila} onClick={() => setItemAEliminar(null)} className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer">Cancelar</button>
            <button type="button" disabled={eliminandoFila} onClick={handleEliminarFila} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF8C00] hover:bg-[#e67e00] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-wait cursor-pointer">
              <Trash2 className="w-4 h-4" />
              {eliminandoFila ? 'Eliminando...' : 'Eliminar producto'}
            </button>
          </div>
        </dialog>
      )}

      {/* MODAL: CREAR NUEVA TABLA / PESTAÑA */}
      {showNewTablaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
                Nueva Tabla de Precios / Proveedor
              </h3>
              <button
                onClick={() => setShowNewTablaModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCrearNuevaTabla} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Pestaña / Proveedor
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: TRUPER, FIORELLA, OHMI IMPORT, RODASUR..."
                  value={newTablaForm.nombre}
                  onChange={(e) => setNewTablaForm({ ...newTablaForm, nombre: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold uppercase"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    IGV
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newTablaForm.factorIgv}
                    onChange={(e) => setNewTablaForm({ ...newTablaForm, factorIgv: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Dólar (1=S/)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newTablaForm.tipoCambio}
                    onChange={(e) => setNewTablaForm({ ...newTablaForm, tipoCambio: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ganancia
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newTablaForm.factorGanancia}
                    onChange={(e) => setNewTablaForm({ ...newTablaForm, factorGanancia: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTablaModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  Crear Tabla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LIGERO: ELEGIR PRODUCTO DEL ERP PARA COMPARAR SU PRECIO (CON BUSCADOR INTELIGENTE) */}
      {comparingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-800 dark:text-white">
                  Comparar con Producto del ERP
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Fila: <strong className="text-slate-800 dark:text-slate-200">{comparingItem.descripcionProveedor}</strong> • Precio Real:{' '}
                  <strong className="text-amber-600">S/ {Number(comparingItem.precioRedondeado || 0).toFixed(2)}</strong>
                </p>
              </div>
              <button
                onClick={() => setComparingItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                placeholder="Escribe como en el buscador de Productos (ej: VALVULA 2, 1/4x2, inox)..."
                value={prodSearchQuery}
                onChange={(e) => setProdSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
              {prodSearchQuery && (
                <button
                  onClick={() => setProdSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {prodSearchResults.length > 0 ? (
                prodSearchResults.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {p.nombreCorto}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Código: {p.codigo || '—'} • Precio en ERP: <strong className="text-blue-600 dark:text-blue-400">S/ {Number(p.precioVenta || 0).toFixed(2)}</strong>
                      </p>
                    </div>
                    <button
                      onClick={() => handleSeleccionarProductoComparacion(p.id)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Comparar con este
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-slate-400">
                  No se encontraron productos con ese nombre en el ERP.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              {comparingItem.productoId ? (
                <button
                  onClick={() => handleSeleccionarProductoComparacion(null)}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Quitar comparación manual
                </button>
              ) : (
                <div />
              )}
              <button
                onClick={() => setComparingItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VISTA PREVIA DE IMPORTACIÓN DE EXCEL */}
      {excelPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
                    Pestañas Detectadas en tu Excel
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Revisa los factores detectados (IGV, Dólar y Ganancia) antes de cargar las tablas.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setExcelPreviewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {detectedSheets.map((s, idx) => {
                const checked = selectedSheetNames.includes(s.nombre);
                return (
                  <div key={s.nombre} className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSheetNames([...selectedSheetNames, s.nombre]);
                          } else {
                            setSelectedSheetNames(selectedSheetNames.filter((n) => n !== s.nombre));
                          }
                        }}
                        className="w-4 h-4 rounded text-emerald-600"
                      />
                      <div>
                        <p className="text-sm font-extrabold text-slate-800 dark:text-white">{s.nombre}</p>
                        <p className="text-xs text-slate-500">{s.items.length} productos detectados</p>
                      </div>
                    </label>

                    <div className="flex items-center gap-2 text-xs">
                      <div className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 font-mono">
                        IGV:{' '}
                        <input
                          type="number"
                          step="0.01"
                          value={s.factorIgv}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1;
                            setDetectedSheets((prev) =>
                              prev.map((sh, i) => (i === idx ? { ...sh, factorIgv: val } : sh))
                            );
                          }}
                          className="w-14 bg-white dark:bg-slate-800 px-1 rounded border border-amber-300 font-bold text-center"
                        />
                      </div>
                      <div className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300 font-mono">
                        Dólar:{' '}
                        <input
                          type="number"
                          step="0.01"
                          value={s.tipoCambio}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1;
                            setDetectedSheets((prev) =>
                              prev.map((sh, i) => (i === idx ? { ...sh, tipoCambio: val } : sh))
                            );
                          }}
                          className="w-14 bg-white dark:bg-slate-800 px-1 rounded border border-blue-300 font-bold text-center"
                        />
                      </div>
                      <div className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-mono">
                        Gan:{' '}
                        <input
                          type="number"
                          step="0.01"
                          value={s.factorGanancia}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1.4;
                            setDetectedSheets((prev) =>
                              prev.map((sh, i) => (i === idx ? { ...sh, factorGanancia: val } : sh))
                            );
                          }}
                          className="w-14 bg-white dark:bg-slate-800 px-1 rounded border border-emerald-300 font-bold text-center"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setExcelPreviewModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarImportacionExcel}
                disabled={importingExcel}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{importingExcel ? 'Cargando Tablas...' : `Cargar ${selectedSheetNames.length} Pestañas`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {showImportarFactura && (
        <ImportarFacturaCosteoModal
          tablas={tablas}
          tablaInicialId={activeTablaId}
          catalogo={catalogoErp}
          onClose={() => setShowImportarFactura(false)}
          onImported={(id, numeroFactura) => {
            setShowImportarFactura(false);
            setSearchTerm(numeroFactura || '');
            setFilterComparacion('TODOS');
            setFechaDesde('');
            setFechaHasta('');
            cargarTablas(id);
          }}
        />
      )}
    </div>
  );
};

export default TablasCosteoScreen;
