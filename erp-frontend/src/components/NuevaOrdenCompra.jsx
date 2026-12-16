import { useState, useEffect, useMemo, useRef } from 'react';
import { getProveedores } from '../services/SocioNegocioService';
import { getProductosActivos } from '../services/ProductoService';
import { createOrdenCompra, updateOrdenCompra, getSiguienteNumeroOrden, getOrdenesCompra } from '../services/OrdenCompraService';
import ReporteService from '../services/ReporteService';
import { 
    Plus, Trash2, Save, ShoppingCart, Search, History, Edit3, 
    AlertTriangle, Flame, TrendingUp, TrendingDown, Activity, 
    Boxes, Check, CheckSquare, Square, X, RefreshCw, FileText, 
    Share2, Copy, Sparkles, Filter, ChevronRight, RotateCcw, 
    PackageX, ArrowRight, MessageSquare, ExternalLink, ArrowLeft, Send,
    ShoppingBag, Tag
} from 'lucide-react';
import { filterAndRankProductos } from '../utils/productSearch';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import OrdenCompraPrintTemplate from './OrdenCompraPrintTemplate';
import ReposicionService, { useReposicion } from '../services/ReposicionService';
import { toast } from 'sonner';

const NuevaOrdenCompra = ({ onBack, onGuardada, ordenToEdit = null, itemsIniciales = null }) => {
    const reposicion = useReposicion();
    const [proveedores, setProveedores] = useState([]);
    const [productos, setProductos] = useState([]);
    const [ordenesAnteriores, setOrdenesAnteriores] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [showPrintModal, setShowPrintModal] = useState(false);

    // Estado de productos con stock bajo para sugerencias de reposición
    const [productosStockBajo, setProductosStockBajo] = useState([]);
    const [loadingStockBajo, setLoadingStockBajo] = useState(false);
    const [showStockBajoModal, setShowStockBajoModal] = useState(false);
    const [stockBajoSearch, setStockBajoSearch] = useState('');
    const [stockBajoRotacionFiltro, setStockBajoRotacionFiltro] = useState('TODOS'); // TODOS, ALTA, MEDIA, BAJA
    const [stockBajoCategoriaFiltro, setStockBajoCategoriaFiltro] = useState('TODAS');
    const [selectedStockItems, setSelectedStockItems] = useState({}); // { [id]: { selected: boolean, cantidad: number, codigo: string } }

    const [cabecera, setCabecera] = useState({
        proveedorId: ordenToEdit?.proveedorId || '',
        numeroDocumento: ordenToEdit?.numeroDocumento || '',
        fechaEmision: ordenToEdit?.fechaEmision || new Date().toISOString().split('T')[0],
        fechaEsperada: ordenToEdit?.fechaEsperada || '',
        moneda: ordenToEdit?.moneda || 'PEN',
        observaciones: ordenToEdit?.observaciones || '',
        porcentajeIgv: ordenToEdit?.porcentajeIgv !== undefined ? ordenToEdit.porcentajeIgv : 18.00,
        referencia: ordenToEdit?.referencia || ''
    });

    const [detalles, setDetalles] = useState(() => {
        if (itemsIniciales && itemsIniciales.length > 0) {
            return itemsIniciales.map(d => ({
                productoId: d.productoId,
                productoNombre: d.productoNombre,
                productoCodigo: d.productoCodigo || '',
                codigoOriginal: d.codigoOriginal || d.productoCodigo || '',
                unidadNombre: d.unidadNombre || 'UND',
                presentacionId: d.presentacionId || 1,
                cantidad: d.cantidad || 1,
                factorConversion: d.factorConversion || 1,
                cantidadBase: d.cantidadBase || d.cantidad || 1,
                costoUnitario: d.costoUnitario || 0,
                subtotal: d.subtotal || 0,
                descuento: d.descuento || 0,
                igv: d.igv || 0,
                total: d.total || 0,
                stockActual: d.stockActual ?? null,
                stockMinimo: d.stockMinimo ?? null,
                nivelRotacion: d.nivelRotacion || null
            }));
        }
        return ordenToEdit?.detalles ? ordenToEdit.detalles.map(d => ({
            productoId: d.productoId,
            productoNombre: d.productoNombre,
            productoCodigo: d.productoCodigo || '',
            codigoOriginal: d.productoCodigo || '',
            unidadNombre: d.unidadNombre || 'UND',
            presentacionId: d.presentacionId || 1,
            cantidad: d.cantidad,
            factorConversion: d.factorConversion || 1,
            cantidadBase: d.cantidadBase || d.cantidad,
            costoUnitario: d.costoUnitario || 0,
            subtotal: d.subtotal || 0,
            descuento: d.descuento || 0,
            igv: d.igv || 0,
            total: d.total || 0,
            stockActual: d.stockActual ?? null,
            stockMinimo: d.stockMinimo ?? null,
            nivelRotacion: d.nivelRotacion || null
        })) : [];
    });

    useEffect(() => {
        if (itemsIniciales && itemsIniciales.length > 0) {
            toast.info(`Se precargaron ${itemsIniciales.length} productos agotados para cotizar con otro proveedor`);
        }
    }, [itemsIniciales]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showProductDropdown, setShowProductDropdown] = useState(false);
    const searchContainerRef = useRef(null);

    // Cerrar dropdown de búsqueda al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
                setShowProductDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const initData = async () => {
            try {
                const [provData, prodData, nextNum, ords, stockBajoData] = await Promise.all([
                    getProveedores(),
                    getProductosActivos(),
                    ordenToEdit ? Promise.resolve(ordenToEdit.numeroDocumento) : getSiguienteNumeroOrden(),
                    getOrdenesCompra(),
                    ReporteService.getStockBajo(30).catch(() => [])
                ]);
                setProveedores(provData || []);
                setProductos(prodData || []);
                setOrdenesAnteriores((ords || []).slice(0, 5));
                if (!ordenToEdit) {
                    setCabecera(prev => ({ ...prev, numeroDocumento: nextNum }));

                    // Precargar productos desde la Bolsa de Reposición si existen
                    const reposicionItems = ReposicionService.getReposicionItems();
                    if (reposicionItems.length > 0) {
                        const factor = 1 + (18 / 100);
                        const mappedDetalles = reposicionItems.map(item => {
                            const qty = parseFloat(item.cantidad) || 1;
                            const cost = parseFloat(item.costoUnitario) || 0;
                            const totalLine = qty * cost;
                            const sub = totalLine / factor;
                            const igvLine = totalLine - sub;

                            return {
                                productoId: item.productoId,
                                productoNombre: item.nombre,
                                productoCodigo: item.codigo || '',
                                codigoOriginal: item.codigo || '',
                                unidadNombre: item.unidad || 'UND',
                                presentacionId: 1,
                                cantidad: qty,
                                factorConversion: 1,
                                cantidadBase: qty,
                                costoUnitario: cost,
                                subtotal: sub,
                                descuento: 0,
                                igv: igvLine,
                                total: totalLine,
                                stockActual: item.stockActual ?? null,
                                stockMinimo: item.stockMinimo ?? null,
                                nivelRotacion: item.nivelRotacion || null
                            };
                        });
                        setDetalles(mappedDetalles);
                        toast.info(`Se precargaron ${reposicionItems.length} productos desde la Bolsa de Reposición`);
                    }
                }

                // Cargar productos en stock bajo para el asistente de compras
                const stockList = stockBajoData || [];
                setProductosStockBajo(stockList);

                // Inicializar estados de selección del modal
                const initMap = {};
                stockList.forEach(item => {
                    const def = Number(item.deficit) || 0;
                    initMap[item.productoId] = {
                        selected: false,
                        cantidad: def > 0 ? def : 1,
                        codigo: item.codigo || ''
                    };
                });
                setSelectedStockItems(initMap);
            } catch (error) {
                console.error(error);
                toast.error("Error al cargar datos iniciales");
            } finally {
                setCargando(false);
            }
        };
        initData();
    }, [ordenToEdit]);

    // Recargar la lista de stock bajo si el usuario lo solicita
    const recargarStockBajo = async () => {
        try {
            setLoadingStockBajo(true);
            const data = await ReporteService.getStockBajo(30);
            setProductosStockBajo(data || []);
            
            // Actualizar mapa respetando selecciones ya hechas
            setSelectedStockItems(prev => {
                const next = { ...prev };
                (data || []).forEach(item => {
                    if (!next[item.productoId]) {
                        const def = Number(item.deficit) || 0;
                        next[item.productoId] = {
                            selected: false,
                            cantidad: def > 0 ? def : 1,
                            codigo: item.codigo || ''
                        };
                    }
                });
                return next;
            });
            toast.success("Productos con stock bajo actualizados");
        } catch (error) {
            console.error("Error al recargar stock bajo:", error);
            toast.error("Error al consultar stock bajo");
        } finally {
            setLoadingStockBajo(false);
        }
    };

    const calcularTotales = (currentDetalles) => {
        let brutoTotalConIgv = 0;
        let descuentoTotalConIgv = 0;
        
        currentDetalles.forEach(d => {
            const qty = parseFloat(d.cantidad) || 0;
            const cost = parseFloat(d.costoUnitario) || 0;
            const desc = parseFloat(d.descuento) || 0;
            brutoTotalConIgv += (qty * cost);
            descuentoTotalConIgv += desc;
        });

        const total = brutoTotalConIgv - descuentoTotalConIgv;
        const factor = 1 + (cabecera.porcentajeIgv / 100);
        const subtotal = total / factor;
        const igv = total - subtotal;

        return { subtotal, descuentoTotal: descuentoTotalConIgv, igv, total };
    };

    const recalcularLineasYTotales = (lineas, porcentajeIgv) => {
        const factor = 1 + (porcentajeIgv / 100);
        const updated = lineas.map(linea => {
            const qty = parseFloat(linea.cantidad) || 0;
            const cost = parseFloat(linea.costoUnitario) || 0;
            const desc = parseFloat(linea.descuento) || 0;
            
            const totalLine = (qty * cost) - desc;
            const sub = totalLine / factor;
            const igvLine = totalLine - sub;

            return {
                ...linea,
                cantidadBase: qty * (linea.factorConversion || 1),
                subtotal: sub,
                igv: igvLine,
                total: totalLine
            };
        });
        setDetalles(updated);
    };

    // Agregar producto individual desde el buscador
    const handleAddProducto = (prod) => {
        const isAlreadyAdded = detalles.find(d => d.productoId === prod.id);
        if (isAlreadyAdded) {
            toast.warning("El producto ya está en la orden.");
            return;
        }

        const newDetalle = {
            productoId: prod.id,
            productoNombre: prod.nombreCorto,
            productoCodigo: prod.codigo || '',
            codigoOriginal: prod.codigo || '',
            unidadNombre: prod.unidadNombre || 'UND',
            presentacionId: 1,
            cantidad: 1,
            factorConversion: 1,
            cantidadBase: 1,
            costoUnitario: prod.costoActual || 0,
            subtotal: prod.costoActual || 0,
            descuento: 0,
            igv: 0,
            total: prod.costoActual || 0,
            stockActual: prod.stockActual,
            stockMinimo: prod.stockMinimo,
            nivelRotacion: null
        };

        const newDetalles = [...detalles, newDetalle];
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
        setSearchTerm('');
        setShowProductDropdown(false);
        toast.success(`"${prod.nombreCorto}" agregado a la orden`);
    };

    // Cargar productos desde la Bolsa de Reposición a la tabla de detalles
    const handleCargarBolsaARenglones = () => {
        const reposicionItems = ReposicionService.getReposicionItems();
        if (reposicionItems.length === 0) {
            toast.warning("No hay productos en la bolsa de reposición");
            return;
        }

        const factor = 1 + (cabecera.porcentajeIgv / 100);
        const mappedDetalles = reposicionItems.map(item => {
            const qty = parseFloat(item.cantidad) || 1;
            const cost = parseFloat(item.costoUnitario) || 0;
            const totalLine = qty * cost;
            const sub = totalLine / factor;
            const igvLine = totalLine - sub;

            return {
                productoId: item.productoId,
                productoNombre: item.nombre,
                productoCodigo: item.codigo || '',
                codigoOriginal: item.codigo || '',
                unidadNombre: item.unidad || 'UND',
                presentacionId: 1,
                cantidad: qty,
                factorConversion: 1,
                cantidadBase: qty,
                costoUnitario: cost,
                subtotal: sub,
                descuento: 0,
                igv: igvLine,
                total: totalLine,
                stockActual: item.stockActual ?? null,
                stockMinimo: item.stockMinimo ?? null,
                nivelRotacion: item.nivelRotacion || null
            };
        });

        setDetalles(mappedDetalles);
        toast.success(`${reposicionItems.length} productos de la bolsa cargados a la orden`);
    };

    // Agregar productos seleccionados desde el modal de Stock Bajo
    const handleAgregarSeleccionadosStockBajo = () => {
        const seleccionados = [];
        let countNuevos = 0;
        let countActualizados = 0;

        productosStockBajo.forEach(p => {
            const selState = selectedStockItems[p.productoId];
            if (selState && selState.selected) {
                const existingIdx = detalles.findIndex(d => d.productoId === p.productoId);
                const cant = parseFloat(selState.cantidad) || 1;
                const cod = (selState.codigo || p.codigo || '').trim();

                if (existingIdx >= 0) {
                    // Si ya existía, actualizamos cantidad y código
                    detalles[existingIdx].cantidad = cant;
                    detalles[existingIdx].productoCodigo = cod;
                    countActualizados++;
                } else {
                    seleccionados.push({
                        productoId: p.productoId,
                        productoNombre: p.nombre,
                        productoCodigo: cod,
                        codigoOriginal: p.codigo || '',
                        unidadNombre: p.unidad || 'UND',
                        presentacionId: 1,
                        cantidad: cant,
                        factorConversion: 1,
                        cantidadBase: cant,
                        costoUnitario: p.costoActual || 0,
                        subtotal: p.costoActual || 0,
                        descuento: 0,
                        igv: 0,
                        total: p.costoActual || 0,
                        stockActual: p.stockActual,
                        stockMinimo: p.stockMinimo,
                        nivelRotacion: p.nivelRotacion
                    });
                    countNuevos++;
                }
            }
        });

        if (countNuevos === 0 && countActualizados === 0) {
            toast.warning("Selecciona al menos un producto para agregar a la orden.");
            return;
        }

        const newDetalles = [...detalles, ...seleccionados];
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
        setShowStockBajoModal(false);

        let mensaje = "";
        if (countNuevos > 0) mensaje += `${countNuevos} productos agregados. `;
        if (countActualizados > 0) mensaje += `${countActualizados} actualizados.`;
        toast.success(mensaje);
    };

    // Manejar selección rápida en el modal de stock bajo
    const handleToggleSeleccionItem = (id) => {
        setSelectedStockItems(prev => ({
            ...prev,
            [id]: {
                ...prev[id],
                selected: !prev[id]?.selected
            }
        }));
    };

    const handleUpdateItemModal = (id, field, value) => {
        setSelectedStockItems(prev => ({
            ...prev,
            [id]: {
                ...prev[id],
                [field]: value
            }
        }));
    };

    const handleSelectSoloAltaRotacion = () => {
        const next = { ...selectedStockItems };
        productosStockBajo.forEach(p => {
            if (p.nivelRotacion === 'ALTA') {
                if (!next[p.productoId]) {
                    const def = Number(p.deficit) || 0;
                    next[p.productoId] = { selected: true, cantidad: def > 0 ? def : 1, codigo: p.codigo || '' };
                } else {
                    next[p.productoId].selected = true;
                }
            }
        });
        setSelectedStockItems(next);
        toast.info("Productos de Alta Rotación seleccionados");
    };

    const handleSelectTodosVisibles = () => {
        const next = { ...selectedStockItems };
        productosStockBajoFiltrados.forEach(p => {
            if (!next[p.productoId]) {
                const def = Number(p.deficit) || 0;
                next[p.productoId] = { selected: true, cantidad: def > 0 ? def : 1, codigo: p.codigo || '' };
            } else {
                next[p.productoId].selected = true;
            }
        });
        setSelectedStockItems(next);
    };

    const handleDeselectTodos = () => {
        const next = { ...selectedStockItems };
        Object.keys(next).forEach(k => {
            next[k].selected = false;
        });
        setSelectedStockItems(next);
    };

    const updateDetalle = (index, field, value) => {
        const newDetalles = [...detalles];
        newDetalles[index][field] = value;
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
    };

    const removeDetalle = (index) => {
        const newDetalles = detalles.filter((_, i) => i !== index);
        setDetalles(newDetalles);
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount || 0);
    };

    const totales = calcularTotales(detalles);

    // Obtener proveedor seleccionado
    const proveedorSeleccionado = useMemo(() => {
        return proveedores.find(p => String(p.id) === String(cabecera.proveedorId));
    }, [proveedores, cabecera.proveedorId]);

    // Opción para incluir códigos de producto en PDF (HERRACOM S.A.C / Truper)
    const [mostrarCodigoPdf, setMostrarCodigoPdf] = useState(false);

    useEffect(() => {
        const provNom = (proveedorSeleccionado?.razonSocial || proveedorSeleccionado?.nombreRazonSocial || `${proveedorSeleccionado?.nombres || ''} ${proveedorSeleccionado?.apellidos || ''}`).toUpperCase();
        if (provNom.includes('HERRACOM') || provNom.includes('TRUPER')) {
            setMostrarCodigoPdf(true);
        }
    }, [proveedorSeleccionado]);

    // Datos preparados para la plantilla A4 oficial tipo Factura
    const ordenParaImpresion = useMemo(() => ({
        ...cabecera,
        id: ordenToEdit?.id,
        estado: ordenToEdit?.estado || 'PENDIENTE',
        proveedorNombre: proveedorSeleccionado ? (proveedorSeleccionado.razonSocial || proveedorSeleccionado.nombreRazonSocial || `${proveedorSeleccionado.nombres || ''} ${proveedorSeleccionado.apellidos || ''}`.trim()) : 'PROVEEDOR GENERAL / POR COTIZAR',
        proveedorDocumento: proveedorSeleccionado ? proveedorSeleccionado.numeroDocumento : '-',
        proveedorDireccion: proveedorSeleccionado ? proveedorSeleccionado.direccion : '-',
        proveedorTelefono: proveedorSeleccionado ? proveedorSeleccionado.telefono : '-',
        mostrarCodigo: mostrarCodigoPdf,
        subtotal: totales.subtotal || 0,
        igv: totales.igv || 0,
        total: totales.total || 0,
        detalles: detalles
    }), [cabecera, ordenToEdit, proveedorSeleccionado, totales, detalles, mostrarCodigoPdf]);

    // Abrir Vista Previa y Descarga de PDF oficial A4 (Estilo Factura)
    const handleDescargarPDFCotizacion = () => {
        if (detalles.length === 0) {
            toast.warning("Agrega al menos un producto para generar la orden / cotización");
            return;
        }
        setShowPrintModal(true);
    };

    const generarTextoWhatsApp = () => {
        const nombreProv = proveedorSeleccionado 
            ? (proveedorSeleccionado.razonSocial || proveedorSeleccionado.nombreRazonSocial || `${proveedorSeleccionado.nombres || ''} ${proveedorSeleccionado.apellidos || ''}`.trim())
            : 'Cotización general';

        let texto = `*SOLICITUD DE COTIZACIÓN - FERRETERÍA DEMO*\n`;
        texto += `*Nro. Orden:* ${cabecera.numeroDocumento || 'OC-00001'}\n`;
        if (proveedorSeleccionado) {
            texto += `*Proveedor:* ${nombreProv}\n`;
        }
        texto += `*Fecha:* ${new Date(cabecera.fechaEmision).toLocaleDateString('es-PE')}\n\n`;
        texto += `Estimados, adjunto solicitud de cotización para los siguientes ítems requeridos:\n\n`;

        detalles.forEach((det, idx) => {
            const cod = (det.productoCodigo || det.codigoOriginal || '').trim();
            const codStr = (mostrarCodigoPdf && cod) ? ` [Cód: ${cod}]` : '';
            texto += `${idx + 1}. *${det.productoNombre}*${codStr}\n   -> Cantidad: *${det.cantidad} ${det.unidadNombre || 'UND'}*\n`;
        });

        if (cabecera.observaciones) {
            texto += `\n*Nota:* ${cabecera.observaciones}\n`;
        }
        texto += `\nQuedamos a la espera de su cotización de precios y disponibilidad. ¡Muchas gracias!`;
        return texto;
    };

    // Copiar formato en texto listo para WhatsApp o correo
    const handleCopiarWhatsApp = () => {
        if (detalles.length === 0) {
            toast.warning("Agrega al menos un producto a la orden");
            return;
        }

        const texto = generarTextoWhatsApp();
        navigator.clipboard.writeText(texto);
        toast.success("¡Lista copiada al portapapeles! Lista para pegar en WhatsApp o correo");
    };

    // Redirigir directamente a WhatsApp para enviar el pedido/PDF a un grupo o chat
    const handleEnviarWhatsAppDirecto = () => {
        if (detalles.length === 0) {
            toast.warning("Agrega al menos un producto a la orden");
            return;
        }

        const texto = generarTextoWhatsApp();
        try {
            navigator.clipboard.writeText(texto);
        } catch (e) {
            // ignore
        }

        const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        toast.success("Abriendo WhatsApp... Selecciona tu grupo para enviar la solicitud");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!cabecera.numeroDocumento) {
            toast.warning("Debe ingresar el número de documento de la orden");
            return;
        }

        if (detalles.length === 0) {
            toast.warning("Debe agregar al menos un producto a la orden");
            return;
        }

        const invalidRows = detalles.filter(d => !d.productoId);
        if (invalidRows.length > 0) {
            toast.warning("Hay productos sin enlazar en la lista. Por favor asigne un producto a cada línea.");
            return;
        }

        const ordenData = {
            ...cabecera,
            proveedorId: cabecera.proveedorId ? cabecera.proveedorId : null,
            fechaEsperada: cabecera.fechaEsperada ? cabecera.fechaEsperada : null,
            subtotal: totales.subtotal || 0,
            descuento: totales.descuentoTotal || 0,
            igv: totales.igv || 0,
            total: totales.total || 0,
            detalles: detalles.map(d => ({
                ...d,
                productoCodigo: (d.productoCodigo || '').trim(),
                cantidad: parseFloat(d.cantidad) || 1,
                costoUnitario: parseFloat(d.costoUnitario) || 0,
                descuento: parseFloat(d.descuento) || 0,
                subtotal: parseFloat(d.subtotal) || 0,
                igv: parseFloat(d.igv) || 0,
                total: parseFloat(d.total) || 0
            }))
        };

        try {
            let ordenGuardada;
            if (ordenToEdit) {
                ordenGuardada = await updateOrdenCompra(ordenToEdit.id, ordenData);
                toast.success("Solicitud de cotización actualizada exitosamente");
            } else {
                ordenGuardada = await createOrdenCompra(ordenData);
                toast.success("Solicitud de cotización registrada exitosamente");
                // Limpiar la bolsa de reposición tras emitir la orden
                ReposicionService.limpiarReposicion();
            }
            if (onGuardada) {
                onGuardada({
                    ...ordenParaImpresion,
                    ...ordenGuardada,
                    detalles: ordenGuardada?.detalles?.map((detalle, index) => ({
                        ...ordenParaImpresion.detalles[index],
                        ...detalle,
                        unidadNombre: detalle.unidadNombre || ordenParaImpresion.detalles[index]?.unidadNombre
                    })) || ordenParaImpresion.detalles,
                    mostrarCodigo: mostrarCodigoPdf
                });
            } else if (onBack) {
                onBack();
            }
        } catch (error) {
            console.error(error);
            toast.error(ordenToEdit ? "Error al actualizar la solicitud de cotización" : "Error al registrar la solicitud de cotización");
        }
    };

    // Filtro inteligente para búsqueda manual (mismo motor flexible que Productos y POS)
    const filteredProducts = useMemo(() => {
        if (!searchTerm || !searchTerm.trim()) return [];
        return filterAndRankProductos(productos, searchTerm).slice(0, 20);
    }, [productos, searchTerm]);

    // Filtros para el modal de stock bajo
    const categoriasStockBajo = useMemo(() => {
        const cats = new Set();
        productosStockBajo.forEach(p => {
            if (p.categoria) cats.add(p.categoria);
        });
        return Array.from(cats).sort();
    }, [productosStockBajo]);

    const productosStockBajoFiltrados = useMemo(() => {
        let list = [...productosStockBajo];

        if (stockBajoSearch.trim()) {
            list = filterAndRankProductos(list, stockBajoSearch);
        }

        if (stockBajoRotacionFiltro !== 'TODOS') {
            list = list.filter(p => p.nivelRotacion === stockBajoRotacionFiltro);
        }

        if (stockBajoCategoriaFiltro !== 'TODAS') {
            list = list.filter(p => p.categoria === stockBajoCategoriaFiltro);
        }

        return list;
    }, [productosStockBajo, stockBajoSearch, stockBajoRotacionFiltro, stockBajoCategoriaFiltro]);

    // Conteo de seleccionados
    const countSeleccionadosModal = useMemo(() => {
        return Object.values(selectedStockItems).filter(item => item.selected).length;
    }, [selectedStockItems]);

    if (cargando) return (
        <div className="flex flex-col justify-center items-center py-40">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">Cargando módulo de pedidos de compra...</p>
        </div>
    );

    return (
        <div className="p-4 md:p-8 relative">
            <form id="orden-compra-form" onSubmit={handleSubmit}>
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                    <div className="flex items-center gap-3">
                        {onBack && (
                            <button
                                type="button"
                                onClick={onBack}
                                className="p-2 -ml-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                                title="Volver al listado"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        )}
                        <div>
                            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2.5 tracking-tight">
                                {ordenToEdit ? (
                                    <>
                                        <div className="p-2 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-xl">
                                            <Edit3 className="w-6 h-6" />
                                        </div>
                                        <span>Editar Solicitud de Cotización: {ordenToEdit.numeroDocumento}</span>
                                    </>
                                ) : (
                                    <>
                                        <div className="p-2 bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl">
                                            <ShoppingCart className="w-6 h-6" />
                                        </div>
                                        <span>Nueva Solicitud de Cotización</span>
                                    </>
                                )}
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">
                                {ordenToEdit 
                                    ? "Modifica los productos, códigos de catálogo o cantidades cotizadas por el proveedor" 
                                    : "Genera tu pedido o solicitud de cotización para enviar a tu empresa proveedora"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button 
                            type="submit" 
                            form="orden-compra-form" 
                            className="py-2.5 px-6 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-md shadow-blue-500/25 active:scale-95 transition-all"
                        >
                            <Save className="w-4 h-4" /> {ordenToEdit ? "Guardar Cambios" : "Registrar Orden"}
                        </button>
                    </div>
                </div>

                {/* Banner de Bolsa de Reposición Activa */}
                {reposicion.totalProductos > 0 && !ordenToEdit && (
                    <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border border-blue-200 dark:border-blue-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-sm">
                                <ShoppingBag className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                    <span>Bolsa de Reposición Activa ({reposicion.totalProductos} {reposicion.totalProductos === 1 ? 'producto' : 'productos'}, {reposicion.totalUnidades} unds)</span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-extrabold font-mono">
                                        S/ {reposicion.totalInversion.toFixed(2)}
                                    </span>
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    {detalles.length > 0 
                                        ? "Los productos ya están cargados en las líneas de detalle de esta orden. Al registrarla, la bolsa se vaciará automáticamente."
                                        : "Tienes productos seleccionados en tu bolsa listos para ser incorporados a esta orden."}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {detalles.length === 0 && (
                                <button
                                    type="button"
                                    onClick={handleCargarBolsaARenglones}
                                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                                >
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    Cargar a la orden
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => reposicion.limpiar()}
                                className="px-3 py-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1"
                                title="Vaciar la bolsa de reposición"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Vaciar bolsa
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    {/* Left Column - Main Info */}
                    <div className="xl:col-span-2 space-y-6">
                        {/* Datos de la Orden y Proveedor */}
                        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                    <span>Datos de la Orden y Proveedor</span>
                                </span>
                                {proveedorSeleccionado && (
                                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                                        RUC: {proveedorSeleccionado.numeroDocumento}
                                    </span>
                                )}
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                        Proveedor / Empresa
                                    </label>
                                    <select 
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl py-2.5 px-3.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                        value={cabecera.proveedorId}
                                        onChange={(e) => setCabecera({...cabecera, proveedorId: e.target.value})}
                                    >
                                        <option value="">Seleccione proveedor (opcional)</option>
                                        {proveedores.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.razonSocial || p.nombreRazonSocial || `${p.nombres || ''} ${p.apellidos || ''}`.trim()} - {p.numeroDocumento}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                        Nro. de Orden <span className="text-red-500">*</span>
                                    </label>
                                    <input 
                                        type="text" 
                                        required
                                        readOnly
                                        className="w-full bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl py-2.5 px-3.5 text-xs uppercase font-mono font-bold outline-none"
                                        value={cabecera.numeroDocumento}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                        Fecha Emisión <span className="text-red-500">*</span>
                                    </label>
                                    <input 
                                        type="date" 
                                        required
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl py-2.5 px-3.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                        value={cabecera.fechaEmision}
                                        onChange={(e) => setCabecera({...cabecera, fechaEmision: e.target.value})}
                                    />
                                </div>
                            </div>
                            {proveedorSeleccionado && (
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                    <span><strong>Razón Social:</strong> {proveedorSeleccionado.razonSocial || proveedorSeleccionado.nombreRazonSocial}</span>
                                    <span><strong>Dirección:</strong> {proveedorSeleccionado.direccion || '-'}</span>
                                    <span><strong>Teléfono:</strong> {proveedorSeleccionado.telefono || '-'}</span>
                                </div>
                            )}
                        </div>

                        {/* Product Selection and Details */}
                        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 min-h-[420px]">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                                <div>
                                    <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                        <span>Productos a Cotizar</span>
                                        <span className="bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs px-2.5 py-0.5 rounded-full font-extrabold">
                                            {detalles.length} ítems
                                        </span>
                                    </h2>
                                    <p className="text-xs text-slate-400 mt-0.5">
                                        El código es <strong className="text-blue-600 dark:text-blue-400">totalmente editable</strong> por si tu proveedor maneja un código o referencia distinta.
                                    </p>
                                </div>

                                {/* BOTÓN DESTACADO: SUGERENCIAS POR STOCK BAJO */}
                                <button
                                    type="button"
                                    onClick={() => setShowStockBajoModal(true)}
                                    className="flex items-center gap-2 bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-700 hover:to-orange-700 active:scale-95 text-white px-3.5 py-2.5 rounded-xl shadow-md shadow-rose-500/20 text-xs font-bold transition-all"
                                >
                                    <Flame className="w-4 h-4 fill-white animate-pulse" />
                                    <span>Cargar Stock Bajo</span>
                                    <span className="bg-white/20 text-white px-2 py-0.5 rounded-full text-[10px]">
                                        {productosStockBajo.length}
                                    </span>
                                </button>
                            </div>

                            {/* Product Search Manual con Motor Inteligente */}
                            <div className="mb-4 relative" ref={searchContainerRef}>
                                <div className="relative">
                                    <input 
                                        type="text"
                                        placeholder="Buscar producto por nombre, medidas (ej. 1/4x2, 3/8, 4mm), atributos o código..."
                                        className="w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-blue-500 shadow-sm transition-all"
                                        value={searchTerm}
                                        onChange={(e) => {
                                            setSearchTerm(e.target.value);
                                            setShowProductDropdown(true);
                                        }}
                                        onFocus={() => setShowProductDropdown(true)}
                                    />
                                    <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3 top-3.5" />
                                    {searchTerm && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchTerm('');
                                                setShowProductDropdown(false);
                                            }}
                                            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                            title="Limpiar búsqueda"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                
                                {showProductDropdown && searchTerm && (
                                    <div className="absolute z-30 w-full mt-1.5 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 max-h-80 overflow-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-150">
                                        {filteredProducts.length > 0 ? (
                                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {filteredProducts.map(prod => {
                                                    const isAdded = detalles.some(d => d.productoId === prod.id);
                                                    return (
                                                        <div 
                                                            key={prod.id}
                                                            className={`px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer flex justify-between items-center transition-colors group ${isAdded ? 'opacity-70 bg-slate-50/50 dark:bg-slate-800/30' : ''}`}
                                                            onClick={() => handleAddProducto(prod)}
                                                        >
                                                            <div className="flex-1 min-w-0 pr-3">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                                                        {prod.nombreCorto}
                                                                    </span>
                                                                    {isAdded && (
                                                                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300 rounded border border-emerald-200 dark:border-emerald-800">
                                                                            Ya en la orden
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                                                                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-mono font-semibold text-[10px]">
                                                                        {prod.codigo}
                                                                    </span>
                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                        (prod.stockActual || 0) > 0 
                                                                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50" 
                                                                            : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50"
                                                                    }`}>
                                                                        Stock: {prod.stockActual || 0} {prod.unidadNombre || 'UND'}
                                                                    </span>
                                                                    {(prod.atributos || []).slice(0, 3).map((a, i) => (
                                                                        <span key={i} className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded text-[10px] font-medium border border-blue-100 dark:border-blue-900/40">
                                                                            {a.valor}
                                                                        </span>
                                                                    ))}
                                                                    {prod.costoActual > 0 && (
                                                                        <span className="text-slate-500 dark:text-slate-400 font-medium text-[10.5px]">
                                                                            Costo Ref: <strong className="text-slate-700 dark:text-slate-200">S/ {Number(prod.costoActual).toFixed(2)}</strong>
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm cursor-pointer ${
                                                                    isAdded 
                                                                        ? "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed" 
                                                                        : "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20 active:scale-95"
                                                                }`}
                                                            >
                                                                {isAdded ? "Agregado" : "+ Agregar"}
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="p-6 text-center text-slate-500 dark:text-slate-400 font-medium text-xs">
                                                No se encontraron productos coincidentes para "{searchTerm}"
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Details Table */}
                            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-left">
                                    <thead className="bg-slate-100/80 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider font-bold">
                                        <tr>
                                            <th className="px-3.5 py-3 w-44">Código (Editable)</th>
                                            <th className="px-3.5 py-3">Producto / Descripción</th>
                                            <th className="px-3.5 py-3 w-20 text-center">Unidad</th>
                                            <th className="px-3.5 py-3 w-32 text-center">Existencias</th>
                                            <th className="px-3.5 py-3 w-32 text-right">Cant. a Pedir</th>
                                            <th className="px-3.5 py-3 w-14 text-center">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                        {detalles.map((det, index) => {
                                            const esModificado = det.codigoOriginal && det.productoCodigo !== det.codigoOriginal;

                                            return (
                                                <tr key={det.productoId || index} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                    {/* Código Editable para el Proveedor */}
                                                    <td className="px-3.5 py-3 align-top">
                                                        <div className="space-y-1">
                                                            <input 
                                                                type="text"
                                                                value={det.productoCodigo || ''}
                                                                onChange={(e) => updateDetalle(index, 'productoCodigo', e.target.value.toUpperCase())}
                                                                placeholder="Cód. proveedor..."
                                                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg py-1.5 px-2 font-mono text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 uppercase transition-all"
                                                                title="Código que se enviará a la empresa para cotizar (puedes editarlo)"
                                                            />
                                                            {esModificado && (
                                                                <div className="flex items-center gap-1.5 text-[10px]">
                                                                    <span className="text-amber-600 dark:text-amber-400 font-medium">Modificado</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateDetalle(index, 'productoCodigo', det.codigoOriginal)}
                                                                        className="text-slate-400 hover:text-blue-500 underline flex items-center gap-0.5"
                                                                        title={`Restaurar a código del sistema: ${det.codigoOriginal}`}
                                                                    >
                                                                        <RotateCcw className="w-2.5 h-2.5" /> Orig: {det.codigoOriginal}
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Descripción del Producto */}
                                                    <td className="px-3.5 py-3 align-top">
                                                        <div className="font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                            {det.productoNombre}
                                                        </div>
                                                        {det.nivelRotacion && (
                                                            <div className="flex items-center gap-1.5 mt-1">
                                                                <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.2 rounded-full ${
                                                                    det.nivelRotacion === 'ALTA'
                                                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-200'
                                                                        : det.nivelRotacion === 'MEDIA'
                                                                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                                }`}>
                                                                    {det.nivelRotacion === 'ALTA' ? '🔥 Alta Salida' : det.nivelRotacion === 'MEDIA' ? '⚡ Salida Regular' : '💤 Lenta Salida'}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Unidad */}
                                                    <td className="px-3.5 py-3 text-center align-top">
                                                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-slate-600 dark:text-slate-300 font-bold text-[11px]">
                                                            {det.unidadNombre || 'UND'}
                                                        </span>
                                                    </td>

                                                    {/* Existencias (Stock actual / mínimo) */}
                                                    <td className="px-3.5 py-3 text-center align-top font-mono text-[11px]">
                                                        {det.stockActual !== null && det.stockActual !== undefined ? (
                                                            <div>
                                                                <span className={`font-black ${
                                                                    Number(det.stockActual) <= 0 
                                                                        ? 'text-rose-600 dark:text-rose-400' 
                                                                        : 'text-amber-600 dark:text-amber-400'
                                                                }`}>
                                                                    {det.stockActual}
                                                                </span>
                                                                <span className="text-slate-400"> / {det.stockMinimo ?? '-'}</span>
                                                                <p className="text-[10px] text-slate-400">Actual / Mín</p>
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-400">-</span>
                                                        )}
                                                    </td>

                                                    {/* Cantidad a Pedir */}
                                                    <td className="px-3.5 py-3 text-right align-top">
                                                        <input 
                                                            type="number" 
                                                            step="1"
                                                            min="1"
                                                            className="w-24 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg py-1.5 px-2.5 text-right text-xs font-black outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                                                            value={det.cantidad}
                                                            onChange={(e) => updateDetalle(index, 'cantidad', e.target.value)}
                                                        />
                                                    </td>

                                                    {/* Acción */}
                                                    <td className="px-3.5 py-3 text-center align-top">
                                                        <button 
                                                            type="button"
                                                            onClick={() => removeDetalle(index)}
                                                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                                            title="Eliminar producto de la orden"
                                                        >
                                                            <Trash2 className="w-4 h-4 mx-auto" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}

                                        {detalles.length === 0 && (
                                            <tr>
                                                <td colSpan="6" className="px-4 py-12 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-800/20">
                                                    <ShoppingCart className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                                                    <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">No hay productos en esta solicitud de cotización</p>
                                                    <p className="text-slate-400 mt-1 max-w-sm mx-auto">
                                                        Usa el botón <strong className="text-rose-600 dark:text-rose-400">"Cargar Stock Bajo"</strong> para agregar automáticamente los productos faltantes, o búscalo manualmente arriba.
                                                    </p>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Right Column - Historial y Resumen */}
                    <div className="space-y-6">
                        {/* Resumen de la Orden */}
                        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-3 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-blue-600" /> Resumen de la Solicitud
                            </h2>
                            <div className="space-y-3 text-xs">
                                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                    <span>Total Ítems Distintos:</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">{detalles.length}</span>
                                </div>
                                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                    <span>Total Unidades Solicitadas:</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {detalles.reduce((acc, d) => acc + (parseFloat(d.cantidad) || 0), 0)} unds
                                    </span>
                                </div>
                                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                    <span>Proveedor Asignado:</span>
                                    <span className="font-bold text-blue-600 dark:text-blue-400 truncate max-w-[150px]">
                                        {proveedorSeleccionado ? (proveedorSeleccionado.razonSocial || proveedorSeleccionado.nombreRazonSocial || `${proveedorSeleccionado.nombres || ''} ${proveedorSeleccionado.apellidos || ''}`.trim()) : 'Por cotizar / General'}
                                    </span>
                                </div>
                                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                    <span>Fecha de Emisión:</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {cabecera.fechaEmision}
                                    </span>
                                </div>
                            </div>

                            {/* Opción Códigos de Producto (HERRACOM S.A.C) */}
                            <div className="mt-4 p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="text-base">🏷️</span>
                                    <div>
                                        <p className="font-bold text-slate-800 dark:text-slate-200 leading-tight">
                                            Códigos en PDF
                                        </p>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                            {(proveedorSeleccionado?.razonSocial || '').toUpperCase().includes('HERRACOM') || (proveedorSeleccionado?.razonSocial || '').toUpperCase().includes('TRUPER')
                                                ? 'Activado (Requerido por HERRACOM S.A.C)' 
                                                : 'Requerido para HERRACOM S.A.C (Truper)'}
                                        </p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={mostrarCodigoPdf} 
                                        onChange={(e) => setMostrarCodigoPdf(e.target.checked)} 
                                        className="sr-only peer"
                                    />
                                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-blue-600"></div>
                                </label>
                            </div>

                            {/* Acciones Rápidas */}
                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                                <button
                                    type="button"
                                    onClick={handleDescargarPDFCotizacion}
                                    className="w-full py-2.5 px-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                                >
                                    <FileText className="w-4 h-4 text-rose-500" /> Ver / Descargar Solicitud (PDF A4)
                                </button>

                                <button
                                    type="button"
                                    onClick={handleEnviarWhatsAppDirecto}
                                    className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-600/20 active:scale-95"
                                    title="Abrir WhatsApp para seleccionar un grupo o chat y enviar la cotización"
                                >
                                    <Send className="w-4 h-4" /> Enviar a WhatsApp (Grupo o Chat)
                                </button>

                                <button
                                    type="button"
                                    onClick={handleCopiarWhatsApp}
                                    className="w-full py-2 px-3 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                                    title="Copiar texto formateado al portapapeles"
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copiar Pedido para WhatsApp
                                </button>

                                {onBack && (
                                    <button
                                        type="button"
                                        onClick={onBack}
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all mt-1"
                                    >
                                        <ArrowLeft className="w-3.5 h-3.5" /> Volver al Listado
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Órdenes Recientes */}
                        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
                                <History className="w-4 h-4 text-slate-400" /> Órdenes Recientes
                            </h2>
                            {ordenesAnteriores.length > 0 ? (
                                <div className="space-y-3">
                                    {ordenesAnteriores.map(ord => (
                                        <div key={ord.id} className="p-3 border border-slate-100 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                            <div className="min-w-0 pr-2">
                                                <div className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate">{ord.numeroDocumento}</div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{ord.proveedorNombre}</div>
                                                <div className="text-[10px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                                                    {new Date(ord.fechaEmision).toLocaleDateString('es-PE')}
                                                </div>
                                            </div>
                                            <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full font-bold text-slate-700 dark:text-slate-300">
                                                {ord.detalles?.length || 0} ítems
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400 text-center py-4">No hay órdenes registradas previamente</p>
                            )}
                        </div>
                    </div>
                </div>
            </form>

            {/* MODAL INTERACTIVO DE PRODUCTOS CON STOCK BAJO */}
            {showStockBajoModal && (
                <div 
                    className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setShowStockBajoModal(false)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-4xl w-full shadow-2xl relative max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Cabecera del Modal */}
                        <div className="flex justify-between items-start mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="p-2 bg-rose-500/10 text-rose-600 rounded-xl">
                                        <Flame className="w-5 h-5 fill-rose-500 text-rose-500 animate-pulse" />
                                    </span>
                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                                        Asistente de Reposición: Productos con Stock Bajo
                                    </h3>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                    Selecciona los artículos que necesitas cotizar. Se sugiere automáticamente el déficit faltante para cubrir tu stock de seguridad.
                                </p>
                            </div>
                            <button 
                                onClick={() => setShowStockBajoModal(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Barra de Filtros y Selección Rápida */}
                        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mb-4">
                            {/* Buscador */}
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Buscar por nombre, código o categoría..."
                                    value={stockBajoSearch}
                                    onChange={(e) => setStockBajoSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500"
                                />
                            </div>

                            {/* Filtro por Rotación */}
                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                                {[
                                    { id: 'TODOS', label: 'Todos' },
                                    { id: 'ALTA', label: '🔥 Alta Salida' },
                                    { id: 'MEDIA', label: '⚡ Media' },
                                    { id: 'BAJA', label: '💤 Lenta' }
                                ].map(tab => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setStockBajoRotacionFiltro(tab.id)}
                                        className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                                            stockBajoRotacionFiltro === tab.id
                                                ? 'bg-rose-600 text-white shadow-sm'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Filtro por Categoría */}
                            {categoriasStockBajo.length > 0 && (
                                <select
                                    value={stockBajoCategoriaFiltro}
                                    onChange={(e) => setStockBajoCategoriaFiltro(e.target.value)}
                                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300 font-bold outline-none"
                                >
                                    <option value="TODAS">Todas las categorías</option>
                                    {categoriasStockBajo.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Botones de Selección en Lote */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1 text-xs">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleSelectSoloAltaRotacion}
                                    className="text-xs font-extrabold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 px-3 py-1.5 rounded-xl hover:bg-rose-100 transition-colors flex items-center gap-1.5"
                                >
                                    <Flame className="w-3.5 h-3.5 fill-rose-500" /> Seleccionar sólo Alta Salida
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSelectTodosVisibles}
                                    className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl hover:bg-slate-200 transition-colors"
                                >
                                    Seleccionar Visibles
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDeselectTodos}
                                    className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1"
                                >
                                    Limpiar Selección
                                </button>
                            </div>

                            <div className="text-slate-500 dark:text-slate-400 font-bold">
                                <span className="text-rose-600 dark:text-rose-400 font-black text-sm">{countSeleccionadosModal}</span> productos seleccionados
                            </div>
                        </div>

                        {/* Lista de Productos con Stock Bajo */}
                        <div className="flex-1 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl custom-scrollbar">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="sticky top-0 bg-slate-100/90 dark:bg-slate-800/95 backdrop-blur-sm z-10 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 text-[11px] uppercase font-bold">
                                    <tr>
                                        <th className="p-3 w-10 text-center">Sel.</th>
                                        <th className="p-3">Producto / Categoría</th>
                                        <th className="p-3 w-36">Código Proveedor</th>
                                        <th className="p-3 text-center w-28">Rotación</th>
                                        <th className="p-3 text-center w-28">Stock / Mínimo</th>
                                        <th className="p-3 text-right w-24">Déficit</th>
                                        <th className="p-3 text-right w-32">Cant. a Pedir</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                    {productosStockBajoFiltrados.map((item) => {
                                        const selState = selectedStockItems[item.productoId] || { selected: false, cantidad: item.deficit || 1, codigo: item.codigo };
                                        const isChecked = selState.selected;

                                        return (
                                            <tr 
                                                key={item.productoId}
                                                className={`transition-colors cursor-pointer ${
                                                    isChecked 
                                                        ? 'bg-rose-50/60 dark:bg-rose-950/30' 
                                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                                }`}
                                                onClick={() => handleToggleSeleccionItem(item.productoId)}
                                            >
                                                {/* Checkbox */}
                                                <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => handleToggleSeleccionItem(item.productoId)}
                                                        className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500 cursor-pointer"
                                                    />
                                                </td>

                                                {/* Producto y Categoría */}
                                                <td className="p-3">
                                                    <p className="font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                        {item.nombre}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400 mt-0.5">
                                                        {item.categoria || 'Sin categoría'} | Unidad: <span className="font-bold text-slate-600 dark:text-slate-300">{item.unidad || 'UND'}</span>
                                                    </p>
                                                </td>

                                                {/* Código (Editable aquí mismo o en la orden) */}
                                                <td className="p-3" onClick={(e) => e.stopPropagation()}>
                                                    <input
                                                        type="text"
                                                        value={selState.codigo || ''}
                                                        onChange={(e) => handleUpdateItemModal(item.productoId, 'codigo', e.target.value.toUpperCase())}
                                                        placeholder="Cód..."
                                                        className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg py-1 px-2 font-mono text-xs font-bold outline-none uppercase"
                                                    />
                                                </td>

                                                {/* Rotación */}
                                                <td className="p-3 text-center">
                                                    {item.nivelRotacion === 'ALTA' ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-200">
                                                            <Flame className="w-3 h-3 fill-rose-500" /> Alta
                                                        </span>
                                                    ) : item.nivelRotacion === 'MEDIA' ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                                            Media
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                                            Lenta
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Stock / Mínimo */}
                                                <td className="p-3 text-center font-mono">
                                                    <span className={`font-black ${
                                                        Number(item.stockActual) <= 0 ? 'text-rose-600' : 'text-amber-600'
                                                    }`}>
                                                        {item.stockActual}
                                                    </span>
                                                    <span className="text-slate-400"> / {item.stockMinimo}</span>
                                                </td>

                                                {/* Déficit */}
                                                <td className="p-3 text-right">
                                                    <span className="font-mono font-extrabold text-rose-600 dark:text-rose-400 bg-rose-100/70 dark:bg-rose-950/80 px-2 py-0.5 rounded-lg">
                                                        +{item.deficit}
                                                    </span>
                                                </td>

                                                {/* Cantidad a pedir editable */}
                                                <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                                                    <input
                                                        type="number"
                                                        step="1"
                                                        min="1"
                                                        value={selState.cantidad}
                                                        onChange={(e) => handleUpdateItemModal(item.productoId, 'cantidad', e.target.value)}
                                                        className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg py-1 px-2 text-right font-black text-xs outline-none focus:ring-2 focus:ring-rose-500"
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {productosStockBajoFiltrados.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="p-12 text-center text-slate-400">
                                                <PackageX className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                                <p className="font-bold text-slate-600 dark:text-slate-300 text-sm">No hay productos que coincidan con la búsqueda</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pie del Modal */}
                        <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={recargarStockBajo}
                                disabled={loadingStockBajo}
                                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-bold"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${loadingStockBajo ? 'animate-spin text-rose-500' : ''}`} />
                                Actualizar inventario
                            </button>

                            <div className="flex items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowStockBajoModal(false)}
                                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAgregarSeleccionadosStockBajo}
                                    disabled={countSeleccionadosModal === 0}
                                    className={`px-5 py-2.5 rounded-xl font-extrabold text-xs flex items-center gap-2 shadow-md transition-all ${
                                        countSeleccionadosModal > 0
                                            ? 'bg-rose-600 hover:bg-rose-700 active:scale-95 text-white shadow-rose-500/20'
                                            : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
                                    }`}
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Agregar {countSeleccionadosModal} Productos a la Orden</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL VISTA PREVIA E IMPRESIÓN OFICIAL TIPO FACTURA A4 */}
            {showPrintModal && (
                <OrdenCompraPrintTemplate 
                    orden={ordenParaImpresion} 
                    mostrarCodigoInicial={mostrarCodigoPdf}
                    onCerrar={() => setShowPrintModal(false)} 
                />
            )}
        </div>
    );
};

export default NuevaOrdenCompra;
