import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { 
    UploadCloud, FileText, CheckCircle2, AlertCircle, AlertTriangle, 
    Sparkles, Building2, Calendar, DollarSign, Package, X, 
    ArrowRight, RefreshCw, Layers, ShieldCheck, Tag, ArrowLeft,
    Check, Search, ChevronDown, Trash2
} from 'lucide-react';
import { parseSunatXML, parseSunatPDF, parseSunatZip, findBestProductMatch } from '../utils/sunatInvoiceParser';
import { filterAndRankProductos } from '../utils/productSearch';
import { getUnidadInfo } from '../utils/unidadUtils';
import { validarVentaExterna, registrarVentaExterna } from '../services/VentaService';
import { getProductosActivos } from '../services/ProductoService';
import { getClienteByNumeroDocumento } from '../services/ClienteService';
import { toast } from 'sonner';

// Sub-componente: Selector y buscador inteligente de productos del catálogo ERP
const SelectorProductoFactura = ({
    item,
    productosERP,
    onSelectProducto
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [popoverCoords, setPopoverCoords] = useState(null);
    const triggerRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    // 1. Productos ordenados alfabéticamente (A - Z) para navegación limpia y ordenada
    const sortedERP = useMemo(() => {
        return [...productosERP].sort((a, b) => 
            (a.nombreCorto || '').localeCompare(b.nombreCorto || '', 'es', { sensitivity: 'base' })
        );
    }, [productosERP]);

    // 2. Producto actualmente seleccionado
    const selectedProd = useMemo(() => {
        if (!item.productoId) return null;
        return productosERP.find(p => p.id === Number(item.productoId));
    }, [item.productoId, productosERP]);

    // 3. Coincidencias sugeridas específicamente para este ítem de factura
    const topSugerencias = useMemo(() => {
        if (!item.descripcion || productosERP.length === 0) return [];
        return filterAndRankProductos(productosERP, item.descripcion)
            .filter(p => p.id !== item.productoId)
            .slice(0, 5);
    }, [item.descripcion, item.productoId, productosERP]);

    // 4. Lista filtrada: si escribe búsqueda -> rankeada por relevancia; si está vacío -> catálogo A-Z
    const filteredList = useMemo(() => {
        if (!searchTerm.trim()) {
            return sortedERP.slice(0, 80);
        }
        return filterAndRankProductos(productosERP, searchTerm).slice(0, 80);
    }, [searchTerm, sortedERP, productosERP]);

    // Calcular posición óptima del menú flotante
    const handleOpen = () => {
        if (triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const popoverHeight = 390;
            const openUp = spaceBelow < popoverHeight && rect.top > popoverHeight;
            
            const width = Math.min(Math.max(rect.width, 440), window.innerWidth - 24);
            const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));

            setPopoverCoords({
                top: openUp ? Math.max(8, rect.top - popoverHeight - 6) : (rect.bottom + 6),
                left: left,
                width: width,
                maxHeight: popoverHeight
            });
        }
        setSearchTerm('');
        setHighlightIndex(0);
        setIsOpen(true);
    };

    // Auto-focus en el campo de búsqueda
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                inputRef.current?.focus();
            }, 60);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    // Cerrar al redimensionar o hacer scroll fuera del menú
    useEffect(() => {
        if (!isOpen) return;
        const handleScrollOrResize = (e) => {
            if (e.target && e.target.closest && e.target.closest('.popover-buscador-container')) {
                return;
            }
            setIsOpen(false);
        };
        window.addEventListener('resize', handleScrollOrResize);
        window.addEventListener('scroll', handleScrollOrResize, true);
        return () => {
            window.removeEventListener('resize', handleScrollOrResize);
            window.removeEventListener('scroll', handleScrollOrResize, true);
        };
    }, [isOpen]);

    const handleSelect = (prodId) => {
        onSelectProducto(item.id, prodId);
        setIsOpen(false);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            setIsOpen(false);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightIndex(prev => Math.min(prev + 1, filteredList.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightIndex(prev => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredList[highlightIndex]) {
                handleSelect(filteredList[highlightIndex].id);
            }
        }
    };

    const stockInsuficiente = item.descontarStock && selectedProd && (selectedProd.stockActual ?? 0) < item.cantidad;

    return (
        <div className="relative w-full">
            {/* Visualización del producto seleccionado o botón de búsqueda */}
            <div
                ref={triggerRef}
                onClick={handleOpen}
                className={`w-full p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between gap-2 shadow-2xs ${
                    selectedProd
                        ? 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-xs'
                        : 'bg-indigo-50/40 dark:bg-indigo-950/20 border-dashed border-indigo-300 dark:border-indigo-800/70 hover:border-indigo-500 hover:bg-indigo-50/70'
                }`}
                title="Clic para buscar y seleccionar producto semejante"
            >
                <div className="flex-1 min-w-0">
                    {selectedProd ? (
                        <div>
                            <div className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                <span className="truncate">{selectedProd.nombreCorto}</span>
                                {selectedProd.codigo && (
                                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-700 px-1 py-0.2 rounded shrink-0">
                                        {selectedProd.codigo}
                                    </span>
                                )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                                <span className="text-slate-500 dark:text-slate-400">
                                    Stock actual: <strong className="font-mono text-slate-700 dark:text-slate-300">{selectedProd.stockActual ?? 0}</strong>
                                </span>
                                {stockInsuficiente && (
                                    <span className="font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.2 rounded-md">
                                        ⚠️ Stock Insuficiente
                                    </span>
                                )}
                                {item.matchScore >= 70 && (
                                    <span className="font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded-md">
                                        Auto-vinculado
                                    </span>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs py-1">
                            <Search className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Buscar producto semejante en ERP...</span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    {selectedProd && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleSelect(null);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Desvincular producto (No descontar stock)"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
            </div>

            {/* Menú flotante con Portal para evitar clipping de tabla */}
            {isOpen && popoverCoords && ReactDOM.createPortal(
                <>
                    {/* Fondo transparente que captura clic fuera */}
                    <div 
                        className="fixed inset-0 z-[9998] bg-slate-950/20 backdrop-blur-[0.5px]"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Popover flotante del buscador */}
                    <div 
                        style={{
                            position: 'fixed',
                            top: `${popoverCoords.top}px`,
                            left: `${popoverCoords.left}px`,
                            width: `${popoverCoords.width}px`,
                            maxHeight: `${popoverCoords.maxHeight}px`,
                            zIndex: 9999
                        }}
                        className="popover-buscador-container bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                    >
                        {/* Cabecera del buscador */}
                        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-850">
                            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1.5 flex items-center justify-between">
                                <span className="truncate">
                                    Vincular ítem: <strong className="text-slate-700 dark:text-slate-200">{item.descripcion}</strong>
                                </span>
                                <span className="text-indigo-600 dark:text-indigo-400 shrink-0 ml-2 font-mono">
                                    {productosERP.length} prods
                                </span>
                            </div>

                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="Buscar por nombre, código o medida (ej: Niple 2x4)..."
                                    className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-inner"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
                                        className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-2.5 top-1/2 -translate-y-1/2"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Lista de resultados */}
                        <div ref={listRef} className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
                            {/* Opción para desvincular */}
                            <div
                                onClick={() => handleSelect(null)}
                                className={`px-3 py-2 text-xs flex items-center justify-between cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors ${
                                    !item.productoId ? 'bg-rose-50/60 dark:bg-rose-950/20 font-bold text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                                }`}
                            >
                                <span className="flex items-center gap-2">
                                    <X className="w-3.5 h-3.5 text-rose-500" />
                                    -- No vincular a producto (Sin rebaja de inventario) --
                                </span>
                                {!item.productoId && <Check className="w-4 h-4 text-rose-600" />}
                            </div>

                            {/* Sugerencias contextuales de semejanza */}
                            {!searchTerm.trim() && topSugerencias.length > 0 && (
                                <div className="bg-indigo-50/40 dark:bg-indigo-950/30">
                                    <div className="px-3 py-1.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1.5 border-b border-indigo-100 dark:border-indigo-900/40">
                                        <Sparkles className="w-3 h-3 text-indigo-500" />
                                        Productos más semejantes sugeridos
                                    </div>
                                    {topSugerencias.map(prod => (
                                        <div
                                            key={`sug-${prod.id}`}
                                            onClick={() => handleSelect(prod.id)}
                                            className="px-3 py-2 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/50 cursor-pointer flex items-center justify-between gap-2 border-b border-indigo-50/80 dark:border-indigo-950/50 transition-colors group"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="font-bold text-xs text-indigo-950 dark:text-indigo-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-300 flex items-center gap-1.5">
                                                    <span className="truncate">{prod.nombreCorto}</span>
                                                    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9.5px] font-black uppercase tracking-wider ${getUnidadInfo(prod).badgeClass} shrink-0`}>
                                                        {getUnidadInfo(prod).label}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    {prod.codigo && (
                                                        <span className="font-mono bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-1 py-0.2 rounded font-semibold">
                                                            {prod.codigo}
                                                        </span>
                                                    )}
                                                    <span>Stock: <strong className="font-mono text-slate-700 dark:text-slate-300">{prod.stockActual ?? 0} {getUnidadInfo(prod).abrev}</strong></span>
                                                    {prod.precioVenta && <span>P. Venta: S/ {Number(prod.precioVenta).toFixed(2)}</span>}
                                                </div>
                                            </div>
                                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-100/80 dark:bg-indigo-900/60 px-2 py-0.5 rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                                                Vincular
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Separador de lista alfabética cuando no se busca */}
                            {!searchTerm.trim() && (
                                <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Catálogo ordenado alfabéticamente (A - Z)
                                </div>
                            )}

                            {/* Lista filtrada o catálogo ordenado */}
                            {filteredList.length > 0 ? (
                                filteredList.map((prod, idx) => {
                                    const isSelected = item.productoId === prod.id;
                                    const isHighlighted = highlightIndex === idx;

                                    return (
                                        <div
                                            key={prod.id}
                                            onClick={() => handleSelect(prod.id)}
                                            onMouseEnter={() => setHighlightIndex(idx)}
                                            className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                                                isHighlighted 
                                                    ? 'bg-indigo-50 dark:bg-indigo-950/60' 
                                                    : isSelected 
                                                        ? 'bg-slate-50 dark:bg-slate-800/50' 
                                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="font-bold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                                                    <span className="truncate">{prod.nombreCorto}</span>
                                                    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9.5px] font-black uppercase tracking-wider ${getUnidadInfo(prod).badgeClass} shrink-0`}>
                                                        {getUnidadInfo(prod).label}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                                                    {prod.codigo && (
                                                        <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded text-slate-600 dark:text-slate-300 font-semibold">
                                                            {prod.codigo}
                                                        </span>
                                                    )}
                                                    <span>Stock: <strong className="font-mono text-slate-700 dark:text-slate-300">{prod.stockActual ?? 0} {getUnidadInfo(prod).abrev}</strong></span>
                                                    {prod.precioVenta && <span>P. Venta: S/ {Number(prod.precioVenta).toFixed(2)}</span>}
                                                </div>
                                            </div>
                                            {isSelected ? (
                                                <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                                    <Check className="w-3 h-3" />
                                                </div>
                                            ) : (
                                                <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 px-1.5 py-0.5 rounded shrink-0">
                                                    Seleccionar
                                                </span>
                                            )}
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="p-6 text-center text-slate-400 text-xs">
                                    <p className="font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                        No se encontraron coincidencias para "{searchTerm}"
                                    </p>
                                    <p className="text-[11px]">Intenta buscar por palabras clave, medidas o códigos.</p>
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
                                        className="mt-3 px-3 py-1 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 transition-colors"
                                    >
                                        Limpiar búsqueda
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Pie del buscador */}
                        <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-850 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-medium">
                            <span>Mostrando {filteredList.length} productos</span>
                            <span>Usa flechas <kbd className="font-mono bg-slate-200 dark:bg-slate-700 px-1 rounded">↑</kbd><kbd className="font-mono bg-slate-200 dark:bg-slate-700 px-1 rounded">↓</kbd> y <kbd className="font-mono bg-slate-200 dark:bg-slate-700 px-1 rounded">ENTER</kbd></span>
                        </div>
                    </div>
                </>,
                document.body
            )}
        </div>
    );
};

const ModalImportarFacturaExterna = ({ isOpen, onClose, onSuccess }) => {
    const [step, setStep] = useState('upload'); // 'upload' | 'preview'
    const [file, setFile] = useState(null);
    const [procesando, setProcesando] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [isDragOver, setIsDragOver] = useState(false);
    const fileInputRef = useRef(null);

    // Catálogo de productos para emparejamiento de inventario
    const [productosERP, setProductosERP] = useState([]);
    const [cargandoProductos, setCargandoProductos] = useState(false);

    // Datos analizados del comprobante
    const [comprobanteData, setComprobanteData] = useState({
        tipoComprobante: 'FACTURA',
        numeroComprobante: '',
        fechaEmision: '',
        fechaVencimiento: '',
        moneda: 'PEN',
        condicionPago: 'CREDITO',
        cliente: {
            id: null,
            numeroDocumento: '',
            razonSocial: '',
            direccion: '',
            existeEnERP: false
        },
        montos: {
            subtotal: 0,
            igv: 0,
            total: 0,
            montoRetencion: 0
        },
        items: [],
        observaciones: 'Factura externa importada desde Portal SUNAT',
        fuente: 'XML'
    });

    const [comprobanteDuplicado, setComprobanteDuplicado] = useState(false);
    const [validandoDuplicado, setValidandoDuplicado] = useState(false);

    // Cargar catálogo de productos al abrir el modal
    useEffect(() => {
        if (isOpen) {
            setCargandoProductos(true);
            getProductosActivos()
                .then(data => {
                    setProductosERP(Array.isArray(data) ? data : []);
                })
                .catch(err => {
                    console.error("Error al cargar productos para matching:", err);
                })
                .finally(() => setCargandoProductos(false));
            
            // Reset modal state
            setStep('upload');
            setFile(null);
            setComprobanteDuplicado(false);
        }
    }, [isOpen]);

    // Procesar archivo seleccionado (XML o PDF)
    const procesarArchivo = async (archivoSeleccionado) => {
        if (!archivoSeleccionado) return;
        
        const fileName = archivoSeleccionado.name.toLowerCase();
        const esXml = fileName.endsWith('.xml');
        const esPdf = fileName.endsWith('.pdf');
        const esZip = fileName.endsWith('.zip');

        if (!esXml && !esPdf && !esZip) {
            toast.error("Por favor selecciona un archivo válido en formato .XML, .PDF o .ZIP (descargado de SUNAT)");
            return;
        }

        setFile(archivoSeleccionado);
        setProcesando(true);

        try {
            let resultado;
            if (esXml) {
                const text = await archivoSeleccionado.text();
                resultado = parseSunatXML(text);
                toast.success("XML de SUNAT (UBL 2.1) analizado con éxito.");
            } else if (esZip) {
                resultado = await parseSunatZip(archivoSeleccionado);
                toast.success("Archivo .ZIP de SUNAT leído y XML procesado con éxito.");
            } else {
                resultado = await parseSunatPDF(archivoSeleccionado);
                toast.success("PDF del Portal SUNAT analizado con éxito.");
            }

            // 1. Validar cliente en ERP
            let clienteInfo = {
                id: null,
                numeroDocumento: resultado.cliente.numeroDocumento || '',
                razonSocial: resultado.cliente.razonSocial || '',
                direccion: resultado.cliente.direccion || '',
                existeEnERP: false
            };

            if (clienteInfo.numeroDocumento) {
                try {
                    const clienteERP = await getClienteByNumeroDocumento(clienteInfo.numeroDocumento);
                    if (clienteERP) {
                        clienteInfo.id = clienteERP.id;
                        clienteInfo.existeEnERP = true;
                        clienteInfo.razonSocial = clienteERP.nombreRazonSocial || clienteERP.razonSocial || clienteInfo.razonSocial;
                        clienteInfo.direccion = clienteERP.direccion || clienteInfo.direccion;
                    }
                } catch {
                    // Cliente nuevo
                }
            }

            // 2. Emparejar ítems con productos del inventario ERP
            const itemsConMatch = (resultado.items || []).map((item, idx) => {
                const { product, score } = findBestProductMatch(item.codigo, item.descripcion, productosERP);
                const isMatchValido = score >= 50;

                return {
                    id: idx + 1,
                    cantidad: item.cantidad,
                    descripcion: item.descripcion,
                    codigo: item.codigo,
                    precioUnitario: item.precioUnitario,
                    subtotal: item.subtotal,
                    descontarStock: true, // Default true según solicitud explícita del usuario
                    productoId: isMatchValido && product ? product.id : null,
                    productoNombre: isMatchValido && product ? product.nombreCorto : '',
                    stockActual: isMatchValido && product ? (product.stockActual ?? null) : null,
                    matchScore: score
                };
            });

            // 3. Validar si ya existe el comprobante en la base de datos
            if (resultado.numeroComprobante) {
                verificarDuplicado(resultado.tipoComprobante, resultado.numeroComprobante);
            }

            setComprobanteData({
                tipoComprobante: resultado.tipoComprobante || 'FACTURA',
                numeroComprobante: resultado.numeroComprobante || '',
                fechaEmision: resultado.fechaEmision || new Date().toISOString().split('T')[0],
                fechaVencimiento: resultado.fechaVencimiento || new Date().toISOString().split('T')[0],
                moneda: resultado.moneda || 'PEN',
                condicionPago: resultado.condicionPago || 'CREDITO',
                cliente: clienteInfo,
                montos: resultado.montos || { subtotal: 0, igv: 0, total: 0 },
                items: itemsConMatch,
                observaciones: `Factura externa (${resultado.fuente}) importada desde Portal SUNAT`,
                fuente: resultado.fuente
            });

            setStep('preview');
        } catch (error) {
            console.error("Error al procesar archivo:", error);
            toast.error("Error al leer el archivo: " + (error.message || "Formato no compatible"));
        } finally {
            setProcesando(false);
        }
    };

    const verificarDuplicado = async (tipoComp, numDoc) => {
        if (!numDoc) return;
        setValidandoDuplicado(true);
        try {
            const res = await validarVentaExterna(tipoComp, numDoc);
            setComprobanteDuplicado(!!res.existe);
        } catch (err) {
            console.error("Error validando duplicado:", err);
        } finally {
            setValidandoDuplicado(false);
        }
    };

    // Manejar Drag & Drop
    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragOver(true);
    };

    const handleDragLeave = () => {
        setIsDragOver(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            procesarArchivo(files[0]);
        }
    };

    // Actualizar producto seleccionado para una fila de ítem
    const handleSelectProductoItem = (itemId, productoId) => {
        const prod = productosERP.find(p => p.id === Number(productoId));
        setComprobanteData(prev => ({
            ...prev,
            items: prev.items.map(it => {
                if (it.id === itemId) {
                    return {
                        ...it,
                        productoId: prod ? prod.id : null,
                        productoNombre: prod ? prod.nombreCorto : '',
                        stockActual: prod ? prod.stockActual : null
                    };
                }
                return it;
            })
        }));
    };

    // Toggle para descontar stock por ítem
    const handleToggleDescontarStock = (itemId) => {
        setComprobanteData(prev => ({
            ...prev,
            items: prev.items.map(it => it.id === itemId ? { ...it, descontarStock: !it.descontarStock } : it)
        }));
    };

    // Toggle global para todos los ítems
    const handleToggleAllDescontarStock = (valor) => {
        setComprobanteData(prev => ({
            ...prev,
            items: prev.items.map(it => ({ ...it, descontarStock: valor }))
        }));
    };

    // Actualizar precio unitario de un ítem (con IGV) y recalcular subtotal
    const handleUpdateItemPrecio = (itemId, nuevoPrecio) => {
        const p = parseFloat(nuevoPrecio) || 0;
        setComprobanteData(prev => ({
            ...prev,
            items: prev.items.map(it => {
                if (it.id === itemId) {
                    return {
                        ...it,
                        precioUnitario: p,
                        subtotal: Math.round(it.cantidad * p * 100) / 100
                    };
                }
                return it;
            })
        }));
    };

    // Guardar la factura externa
    const handleGuardarFacturaExterna = async () => {
        if (comprobanteDuplicado) {
            toast.error("El comprobante ya existe en el sistema. Cambie el número o revise sus ventas.");
            return;
        }

        if (!comprobanteData.numeroComprobante?.trim()) {
            toast.error("Debe especificar la serie y correlativo del comprobante.");
            return;
        }

        if (!comprobanteData.cliente.numeroDocumento?.trim()) {
            toast.error("Debe ingresar el RUC o DNI del cliente.");
            return;
        }

        // Validar si algún ítem que descuenta stock no tiene producto vinculado
        const itemsSinVincularConDescuento = comprobanteData.items.filter(it => it.descontarStock && !it.productoId);
        if (itemsSinVincularConDescuento.length > 0) {
            const proceed = window.confirm(
                `Hay ${itemsSinVincularConDescuento.length} ítem(s) marcados para descontar stock sin producto del catálogo vinculado.\n\n¿Deseas continuar registrando la venta sin descontar inventario para esos ítems no vinculados?`
            );
            if (!proceed) return;
        }

        setGuardando(true);
        try {
            const payload = {
                clienteId: comprobanteData.cliente.id,
                clienteRucDni: comprobanteData.cliente.numeroDocumento.trim(),
                clienteRazonSocial: comprobanteData.cliente.razonSocial.trim(),
                clienteDireccion: comprobanteData.cliente.direccion,
                tipoComprobante: comprobanteData.tipoComprobante,
                numeroComprobante: comprobanteData.numeroComprobante.trim().toUpperCase(),
                fechaEmision: comprobanteData.fechaEmision ? `${comprobanteData.fechaEmision}T10:00:00` : null,
                fechaVencimiento: comprobanteData.fechaVencimiento ? `${comprobanteData.fechaVencimiento}T23:59:59` : null,
                moneda: comprobanteData.moneda,
                subtotal: comprobanteData.montos.subtotal,
                igv: comprobanteData.montos.igv,
                total: comprobanteData.montos.total,
                montoRetencion: comprobanteData.montos.montoRetencion || 0,
                observaciones: comprobanteData.observaciones,
                detalles: comprobanteData.items.map(it => ({
                    productoId: it.productoId,
                    descripcion: it.descripcion,
                    cantidad: it.cantidad,
                    precioUnitario: it.precioUnitario,
                    subtotal: it.subtotal,
                    descontarStock: Boolean(it.descontarStock && it.productoId)
                }))
            };

            await registrarVentaExterna(payload, file);

            toast.success(`¡${comprobanteData.tipoComprobante} ${comprobanteData.numeroComprobante} registrada exitosamente en Cuentas por Cobrar!`);
            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            console.error("Error al registrar factura externa:", error);
            const msg = error.response?.data?.message || error.message || "Error al registrar la factura";
            toast.error(msg);
        } finally {
            setGuardando(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl my-8 overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* Cabecera */}
                <div className="px-6 py-4.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/90 sticky top-0 z-10 backdrop-blur-md">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold shadow-xs">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                Importar Factura Externa SUNAT
                                <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                    Cuentas por Cobrar
                                </span>
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                Lector automático de XML (UBL 2.1) y PDF del Portal SOL de la SUNAT con afectación de stock
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={guardando || procesando}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Contenido según el paso */}
                <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                    {step === 'upload' ? (
                        <div className="flex flex-col items-center justify-center py-8">
                            {/* Zona Drag and Drop */}
                            <div
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`w-full max-w-xl border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                                    isDragOver 
                                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 scale-[1.01]' 
                                        : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/30'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xml,.pdf,.zip"
                                    onChange={(e) => e.target.files?.[0] && procesarArchivo(e.target.files[0])}
                                    className="hidden"
                                />

                                <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-4 group-hover:scale-105 transition-transform">
                                    <UploadCloud className="w-8 h-8" />
                                </div>

                                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
                                    Arrastra tu archivo XML, PDF o ZIP aquí
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4 font-medium">
                                    Suelte el archivo de la Factura (.xml, .pdf o .zip descargado del portal de SUNAT), o haga clic para seleccionarlo.
                                </p>

                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                        <FileText className="w-3.5 h-3.5" /> XML UBL 2.1
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                        <Layers className="w-3.5 h-3.5" /> ZIP de SUNAT (Automático)
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                                        <FileText className="w-3.5 h-3.5" /> PDF Portal SUNAT
                                    </span>
                                </div>
                            </div>

                            {procesando && (
                                <div className="mt-6 flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                    <span className="text-sm font-bold">Analizando estructura del comprobante electrónico...</span>
                                </div>
                            )}

                            {/* Info explicativa */}
                            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-3 w-full max-w-xl text-left">
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs">
                                    <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1">
                                        <span>⚡</span> Lectura Inmediata
                                    </p>
                                    <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                                        Extrae RUC, cliente, serie, fechas, montos e ítems sin digitar nada manualmente.
                                    </p>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs">
                                    <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1">
                                        <span>📦</span> Descuento de Stock
                                    </p>
                                    <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                                        Empareja automáticamente los ítems con el inventario de la ferretería para rebajar existencias.
                                    </p>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs">
                                    <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1">
                                        <span>💰</span> Cartera Pendiente
                                    </p>
                                    <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                                        Ingresa directamente a Cuentas por Cobrar con control de cobros e ingreso a caja diaria.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Paso 2: Vista previa y confirmación editable */
                        <div className="space-y-6">
                            
                            {/* Alerta de duplicado */}
                            {comprobanteDuplicado && (
                                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-3 text-rose-700 dark:text-rose-300">
                                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                                    <div className="text-xs">
                                        <p className="font-bold text-sm">Comprobante ya registrado</p>
                                        <p className="mt-0.5">
                                            El número <strong>{comprobanteData.tipoComprobante} {comprobanteData.numeroComprobante}</strong> ya existe en la base de datos de ventas.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Banner de archivo leído */}
                            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                                        <FileText className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-xs md:max-w-md">
                                            {file?.name}
                                        </p>
                                        <p className="text-[11px] text-slate-400">
                                            Formato detectado: <strong className="text-indigo-600 dark:text-indigo-400">{comprobanteData.fuente}</strong> • {((file?.size || 0) / 1024).toFixed(1)} KB
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setStep('upload')}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" /> Cambiar archivo
                                </button>
                            </div>

                            {/* Fila 1: Datos del Comprobante y Fechas */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Tipo Comprobante
                                    </label>
                                    <select
                                        value={comprobanteData.tipoComprobante}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setComprobanteData(prev => ({ ...prev, tipoComprobante: val }));
                                            verificarDuplicado(val, comprobanteData.numeroComprobante);
                                        }}
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                                    >
                                        <option value="FACTURA">FACTURA ELECTRÓNICA</option>
                                        <option value="BOLETA">BOLETA ELECTRÓNICA</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Serie y Correlativo
                                    </label>
                                    <input
                                        type="text"
                                        value={comprobanteData.numeroComprobante}
                                        onChange={(e) => {
                                            const val = e.target.value.toUpperCase();
                                            setComprobanteData(prev => ({ ...prev, numeroComprobante: val }));
                                            verificarDuplicado(comprobanteData.tipoComprobante, val);
                                        }}
                                        placeholder="Ej: E001-00000045"
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-100 outline-none uppercase"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Fecha de Emisión
                                    </label>
                                    <input
                                        type="date"
                                        value={comprobanteData.fechaEmision}
                                        onChange={(e) => setComprobanteData(prev => ({ ...prev, fechaEmision: e.target.value }))}
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                                        <span>Fecha Vencimiento</span>
                                        <span className="text-[10px] text-rose-500 font-bold">Crédito</span>
                                    </label>
                                    <input
                                        type="date"
                                        value={comprobanteData.fechaVencimiento}
                                        onChange={(e) => setComprobanteData(prev => ({ ...prev, fechaVencimiento: e.target.value }))}
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Fila 2: Datos del Cliente */}
                            <div className="p-4.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                        <Building2 className="w-4 h-4 text-indigo-500" />
                                        Información del Cliente
                                    </span>
                                    {comprobanteData.cliente.existeEnERP ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                                            <CheckCircle2 className="w-3 h-3" /> Cliente existente en catálogo ERP
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
                                            <Sparkles className="w-3 h-3" /> Nuevo cliente (Se registrará automáticamente)
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                            RUC / DNI
                                        </label>
                                        <input
                                            type="text"
                                            value={comprobanteData.cliente.numeroDocumento}
                                            onChange={(e) => {
                                                const doc = e.target.value.trim();
                                                setComprobanteData(prev => ({
                                                    ...prev,
                                                    cliente: { ...prev.cliente, numeroDocumento: doc }
                                                }));
                                            }}
                                            placeholder="20123456789"
                                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-100 outline-none"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                            Razón Social / Nombre Completo
                                        </label>
                                        <input
                                            type="text"
                                            value={comprobanteData.cliente.razonSocial}
                                            onChange={(e) => setComprobanteData(prev => ({
                                                ...prev,
                                                cliente: { ...prev.cliente, razonSocial: e.target.value }
                                            }))}
                                            placeholder="Nombre o Empresa"
                                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Dirección Fiscal / Entrega
                                    </label>
                                    <input
                                        type="text"
                                        value={comprobanteData.cliente.direccion}
                                        onChange={(e) => setComprobanteData(prev => ({
                                            ...prev,
                                            cliente: { ...prev.cliente, direccion: e.target.value }
                                        }))}
                                        placeholder="Av. Principal 123..."
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Fila 3: Productos para descontar inventario */}
                            <div className="p-4.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <span className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                            <Package className="w-4 h-4 text-emerald-500" />
                                            Ítems de la Factura y Afectación de Inventario ({comprobanteData.items.length})
                                        </span>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Vincula cada ítem con un producto del ERP para descontar el stock automáticamente al registrar.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleAllDescontarStock(true)}
                                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 transition-colors"
                                        >
                                            ✓ Descontar todo
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleAllDescontarStock(false)}
                                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
                                        >
                                            ✕ No descontar
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-x-auto custom-scrollbar border border-slate-100 dark:border-slate-800 rounded-xl">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/60 dark:border-slate-700/60 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                                                <th className="p-3 w-16 text-center">Cant.</th>
                                                <th className="p-3">Descripción en Factura</th>
                                                <th className="p-3 min-w-[300px]">Producto en Inventario (ERP)</th>
                                                <th className="p-3 text-right w-28">P. Unit (c/ IGV)</th>
                                                <th className="p-3 text-right w-28">Total (c/ IGV)</th>
                                                <th className="p-3 text-center w-28">Descontar Stock</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                            {comprobanteData.items.map((item) => {
                                                return (
                                                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                        <td className="p-3 text-center font-bold font-mono">
                                                             {item.cantidad}
                                                        </td>
                                                        <td className="p-3 font-medium text-slate-700 dark:text-slate-200">
                                                            <div className="font-bold">{item.descripcion}</div>
                                                            {item.codigo && (
                                                                <span className="text-[10px] text-slate-400 font-mono">Cód: {item.codigo}</span>
                                                            )}
                                                        </td>
                                                        <td className="p-3">
                                                            <SelectorProductoFactura
                                                                item={item}
                                                                productosERP={productosERP}
                                                                onSelectProducto={handleSelectProductoItem}
                                                            />
                                                        </td>
                                                        <td className="p-3 text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                <span className="text-[11px] text-slate-400 font-mono">S/</span>
                                                                <input
                                                                    type="number"
                                                                    step="0.01"
                                                                    value={item.precioUnitario ?? ''}
                                                                    onChange={(e) => handleUpdateItemPrecio(item.id, e.target.value)}
                                                                    className="w-20 px-2 py-1 text-right font-mono font-bold text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-1 focus:ring-indigo-500"
                                                                    title="Precio unitario con IGV (editable)"
                                                                />
                                                            </div>
                                                        </td>
                                                        <td className="p-3 text-right font-mono font-black text-slate-800 dark:text-slate-100">
                                                            S/ {Number(item.subtotal || 0).toFixed(2)}
                                                        </td>
                                                        <td className="p-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={item.descontarStock}
                                                                onChange={() => handleToggleDescontarStock(item.id)}
                                                                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-gray-300 cursor-pointer"
                                                                title="Marcar para descontar del stock actual al guardar"
                                                            />
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Fila 4: Totales y Observaciones */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Observaciones de la Factura
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={comprobanteData.observaciones}
                                        onChange={(e) => setComprobanteData(prev => ({ ...prev, observaciones: e.target.value }))}
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 outline-none resize-none"
                                    />
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2">
                                    <div className="flex justify-between text-xs text-slate-500">
                                        <span>Subtotal / Op. Gravada:</span>
                                        <span className="font-mono font-bold">S/ {Number(comprobanteData.montos.subtotal).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-xs text-slate-500">
                                        <span>IGV (18%):</span>
                                        <span className="font-mono font-bold">S/ {Number(comprobanteData.montos.igv).toFixed(2)}</span>
                                    </div>
                                    <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center">
                                        <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                                            Total a Cobrar:
                                        </span>
                                        <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                                            S/ {Number(comprobanteData.montos.total).toFixed(2)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Pie de modal con acciones */}
                <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/90 sticky bottom-0 z-10 backdrop-blur-md">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={guardando}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                        Cancelar
                    </button>

                    {step === 'preview' && (
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setStep('upload')}
                                disabled={guardando}
                                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                                Atrás
                            </button>
                            <button
                                type="button"
                                onClick={handleGuardarFacturaExterna}
                                disabled={guardando || comprobanteDuplicado || !comprobanteData.numeroComprobante}
                                className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-98"
                            >
                                {guardando ? (
                                    <>
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                        <span>Registrando y Descontando Stock...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="w-4 h-4" />
                                        <span>Registrar en Cartera por Cobrar</span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ModalImportarFacturaExterna;
