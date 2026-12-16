import { useState, useEffect, useRef, useMemo } from 'react';
import { getProveedores } from '../services/SocioNegocioService';
import { getProductosActivos, createProducto } from '../services/ProductoService';
import { createCompra } from '../services/CompraService';
import { getCategorias } from '../services/CategoriaService';
import { getUnidadesActivas } from '../services/UnidadService';
import { getMarcas } from '../services/MarcaService';
import { findBestProductMatch, detectMatchConflict } from '../utils/xmlProductMatcher';
import ProductoVinculacionBuscador from './ProductoVinculacionBuscador';
import { 
    Plus, Trash2, Save, ShoppingCart, Search, FileUp, AlertTriangle, 
    Building2, Package, CheckCircle2, Sparkles, Minus, 
    RefreshCw, FileText, Unlink
} from 'lucide-react';
import { toast } from 'sonner';

const NuevaCompra = () => {
    const [proveedores, setProveedores] = useState([]);
    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [unidades, setUnidades] = useState([]);
    const [marcas, setMarcas] = useState([]);
    const [cargando, setCargando] = useState(true);

    const [cabecera, setCabecera] = useState({
        proveedorId: '',
        tipoComprobante: 'FACTURA',
        numeroDocumento: '',
        fechaEmision: new Date().toISOString().split('T')[0],
        fechaVencimiento: '',
        moneda: 'PEN',
        observaciones: '',
        porcentajeIgv: 18.00
    });

    const [detalles, setDetalles] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showProductDropdown, setShowProductDropdown] = useState(false);
    
    // Filtros de visualización y estados de búsqueda
    const [filterTab, setFilterTab] = useState('todos'); // 'todos' | 'pendientes' | 'enlazados'
    const [activeSearchIndex, setActiveSearchIndex] = useState(null);
    const [inlineSearchTerm, setInlineSearchTerm] = useState('');
    const [creandoProductoIndex, setCreandoProductoIndex] = useState(null);
    const [creandoMasivo, setCreandoMasivo] = useState(false);

    // XML Import States
    const fileInputRef = useRef(null);
    const [xmlFileName, setXmlFileName] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        const initData = async () => {
            try {
                const [provData, prodData, catData, uniData, marData] = await Promise.all([
                    getProveedores(),
                    getProductosActivos(),
                    getCategorias().catch(() => []),
                    getUnidadesActivas().catch(() => []),
                    getMarcas().catch(() => [])
                ]);
                setProveedores(provData);
                setProductos(prodData);
                setCategorias(Array.isArray(catData) ? catData : []);
                setUnidades(Array.isArray(uniData) ? uniData : []);
                setMarcas(Array.isArray(marData) ? marData : []);
            } catch (error) {
                console.error(error);
                toast.error("Error al cargar datos iniciales");
            } finally {
                setCargando(false);
            }
        };
        initData();
    }, []);

    const normalizeLookup = (value) => String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    const CATEGORY_KEYWORDS = [
        ['reten', ['Retenes']],
        ['rodamiento', ['Rodamientos']],
        ['faja', ['Fajas']],
        ['perno', ['Pernos', 'Tornillería y Autoperforantes']],
        ['tornillo', ['Pernos', 'Tornillería y Autoperforantes']],
        ['tuerca', ['Tuercas']],
        ['arandela', ['Arandelas']],
        ['broca', ['Herramientas', 'Herramientas Manuales']],
        ['llave', ['Herramientas', 'Herramientas Manuales']],
        ['pintura', ['Pinturas y Acabados', 'Pinturas']],
        ['spray', ['Pinturas y Acabados', 'Pinturas']],
        ['cable', ['Cables', 'Material Eléctrico', 'Electricidad']],
        ['manguera', ['Mangueras']],
        ['abrazadera', ['ABRAZADERAS']],
        ['polea', ['Poleas']],
        ['oring', ['Oring']],
        ['empaquetadura', ['Empaquetaduras']],
        ['sello', ['Sellos Mecanicos']],
        ['chumacera', ['Chumaceras']],
        ['valvula', ['Valvulas', 'Valvulas PVC']],
        ['niple', ['Accesorios NPT', 'Gasfitería y Plomería']],
        ['reduccion', ['Accesorios NPT', 'Gasfitería y Plomería']],
        ['tirafon', ['Tirafones']],
        ['autoperforante', ['Autorroscantes', 'Tornillería y Autoperforantes']],
        ['soldadura', ['Soldaduras']],
        ['lija', ['Lijas', 'Abrasivos']],
        ['disco', ['Abrasivos', 'Herramientas']],
        ['seguro', ['Seguros']],
        ['macho', ['Machos']],
        ['dado', ['Dados']],
        ['cinta', ['Cintas']],
        ['silicona', ['Siliconas', 'Selladores y Siliconas']],
        ['pegamento', ['Pegamentos y Adhesivos', 'Adhesivos y Pegamentos']],
        ['lubricante', ['Lubricantes y Químicos', 'Lubricación y Engrase']],
        ['limpieza', ['Limpieza', 'Químicos de Limpieza']],
        ['cemento', ['Cemento']]
    ];

    const findCategoriaIdByName = (names) => {
        for (const name of names) {
            const target = normalizeLookup(name);
            const found = categorias.find(c => normalizeLookup(c.nombre) === target);
            if (found) return found.id;
        }
        return null;
    };

    const inferCategoriaId = (descripcion) => {
        const raw = normalizeLookup(descripcion);
        if (raw) {
            for (const [keyword, names] of CATEGORY_KEYWORDS) {
                if (raw.includes(keyword)) {
                    const id = findCategoriaIdByName(names);
                    if (id) return id;
                }
            }
        }
        return findCategoriaIdByName(['Ferretería General', 'Accesorios', 'Varios'])
            || categorias[0]?.id
            || null;
    };

    const inferMarcaId = (descripcion) => {
        const raw = normalizeLookup(descripcion);
        if (!raw) return null;
        const marcasOrdenadas = [...marcas]
            .filter(m => m.activo !== false)
            .sort((a, b) => normalizeLookup(b.nombre).length - normalizeLookup(a.nombre).length);
        const found = marcasOrdenadas.find(m => {
            const nombre = normalizeLookup(m.nombre);
            return nombre && nombre !== 'generico' && raw.includes(nombre);
        });
        return found?.id || null;
    };

    const getDefaultUnidadId = () => {
        const activas = unidades.filter(u => u.activo !== false);
        const unidad = activas.find(u =>
            String(u.abreviatura || '').toUpperCase() === 'UND'
            || normalizeLookup(u.nombre) === 'unidad'
        );
        return unidad?.id || activas[0]?.id || null;
    };

    const buildProductoPayload = (det) => {
        const costo = parseFloat(det.costoUnitario) || 0;
        const nombreLimpio = (det.xmlDescription || 'Nuevo Producto').slice(0, 120);
        const codigoBase = (det.xmlItemCode && det.xmlItemCode !== 'SIN CÓDIGO')
            ? det.xmlItemCode
            : '';

        return {
            nombreCorto: nombreLimpio,
            codigo: codigoBase.slice(0, 30),
            descripcion: (det.xmlDescription || '').slice(0, 300),
            categoriaId: inferCategoriaId(det.xmlDescription),
            unidadId: getDefaultUnidadId(),
            marcaId: inferMarcaId(det.xmlDescription),
            costoActual: costo,
            precioVenta: Math.round((costo * 1.3) * 100) / 100,
            stockActual: 0,
            controlStock: true,
            activo: true
        };
    };

    // Cálculo de totales financieros para la cabecera (en segundo plano)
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

    // Agregar producto manual desde el catálogo superior
    const handleAddProducto = (prod) => {
        const isAlreadyAdded = detalles.find(d => d.productoId === prod.id);
        if (isAlreadyAdded) {
            toast.warning("El producto ya está en la lista de ingreso");
            return;
        }

        const newDetalle = {
            productoId: prod.id,
            productoNombre: prod.nombreCorto,
            productoCodigo: prod.codigo,
            xmlDescription: prod.nombreCorto,
            xmlItemCode: prod.codigo,
            presentacionId: 1,
            cantidad: 1,
            factorConversion: 1,
            cantidadBase: 1,
            costoUnitario: prod.costoActual || 0,
            subtotal: prod.costoActual || 0,
            descuento: 0,
            igv: 0,
            total: prod.costoActual || 0,
            suggestedProduct: null,
            suggestedScore: 0
        };

        const newDetalles = [newDetalle, ...detalles];
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
        setSearchTerm('');
        setShowProductDropdown(false);
        toast.success(`Añadido: ${prod.nombreCorto}`);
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

    const updateCantidad = (index, deltaOrValue, isDirectValue = false) => {
        const newDetalles = [...detalles];
        let newQty;
        if (isDirectValue) {
            newQty = Math.max(0.01, parseFloat(deltaOrValue) || 1);
        } else {
            const currentQty = parseFloat(newDetalles[index].cantidad) || 1;
            newQty = Math.max(1, currentQty + deltaOrValue);
        }
        newDetalles[index].cantidad = newQty;
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
    };

    const removeDetalle = (index) => {
        const newDetalles = detalles.filter((_, i) => i !== index);
        setDetalles(newDetalles);
        if (activeSearchIndex === index) {
            setActiveSearchIndex(null);
        } else if (activeSearchIndex > index) {
            setActiveSearchIndex(activeSearchIndex - 1);
        }
    };

    // Procesar archivo XML de SUNAT
    const processXmlContent = (originalText, fileName = 'comprobante.xml') => {
        try {
            setXmlFileName(fileName);
            const text = originalText.replace(/<(?:[a-zA-Z0-9-]+:)/g, '<').replace(/<\/(?:[a-zA-Z0-9-]+:)/g, '</');
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(text, "text/xml");

            // 1. Extraer Proveedor
            const supplierNode = xmlDoc.querySelector("AccountingSupplierParty Party PartyIdentification ID") || 
                                 xmlDoc.querySelector("AccountingSupplierParty PartyIdentification ID") ||
                                 xmlDoc.querySelector("DespatchSupplierParty Party PartyIdentification ID") ||
                                 xmlDoc.querySelector("SupplierParty Party PartyIdentification ID");
            const ruc = supplierNode ? supplierNode.textContent.trim() : null;

            // 2. Extraer datos del comprobante
            const rootNode = xmlDoc.querySelector("Invoice") || xmlDoc.querySelector("DespatchAdvice") || xmlDoc.querySelector("CreditNote") || xmlDoc.documentElement;
            
            let idNode = null;
            let dateNode = null;
            let currencyNode = null;

            for (let child of rootNode.children) {
                if (child.nodeName === 'ID' && !idNode) idNode = child;
                if (child.nodeName === 'IssueDate' && !dateNode) dateNode = child;
                if (child.nodeName === 'DocumentCurrencyCode' && !currencyNode) currencyNode = child;
            }

            const numeroDoc = idNode ? idNode.textContent.trim() : '';
            const fecha = dateNode ? dateNode.textContent.trim() : new Date().toISOString().split('T')[0];
            const monedaXml = currencyNode ? currencyNode.textContent.trim() : 'PEN';

            let matchedProveedorId = cabecera.proveedorId;
            if (ruc) {
                const prov = proveedores.find(p => p.numeroDocumento === ruc);
                if (prov) {
                    matchedProveedorId = prov.id;
                }
            }

            setCabecera(prev => ({
                ...prev,
                proveedorId: matchedProveedorId || prev.proveedorId,
                numeroDocumento: numeroDoc || prev.numeroDocumento,
                fechaEmision: fecha,
                moneda: monedaXml === 'USD' ? 'USD' : 'PEN'
            }));

            // 3. Extraer líneas de productos
            const lines = xmlDoc.querySelectorAll("InvoiceLine, DespatchLine, CreditNoteLine");
            const newDetalles = [];

            lines.forEach(line => {
                const qtyNode = line.querySelector("InvoicedQuantity") || line.querySelector("DeliveredQuantity") || line.querySelector("CreditedQuantity");
                const cantidad = qtyNode ? parseFloat(qtyNode.textContent) : 1;

                const lineTotalNode = line.querySelector("LineExtensionAmount");
                const altPriceNode = line.querySelector("PricingReference AlternativeConditionPrice PriceAmount");
                const priceNode = line.querySelector("Price PriceAmount");
                let costoUnitario;

                if (lineTotalNode && cantidad > 0) {
                    const lineTotal = parseFloat(lineTotalNode.textContent) || 0;
                    const directTaxNodes = line.querySelectorAll("TaxTotal > TaxAmount");
                    const taxNodes = directTaxNodes.length > 0
                        ? directTaxNodes
                        : line.querySelectorAll("TaxTotal TaxSubtotal TaxAmount");
                    const lineTax = Array.from(taxNodes).reduce(
                        (sum, node) => sum + (parseFloat(node.textContent) || 0),
                        0
                    );
                    costoUnitario = (lineTotal + lineTax) / cantidad;
                } else if (altPriceNode) {
                    costoUnitario = parseFloat(altPriceNode.textContent) || 0;
                } else if (priceNode) {
                    const precioSinIgv = parseFloat(priceNode.textContent) || 0;
                    costoUnitario = precioSinIgv * (1 + (parseFloat(cabecera.porcentajeIgv) || 0) / 100);
                } else {
                    costoUnitario = 0;
                }

                costoUnitario = Math.round(costoUnitario * 10000) / 10000;

                const descNode = line.querySelector("Item Description");
                const descripcion = descNode ? descNode.textContent.trim() : 'Producto sin descripción';

                const itemCodeNode = line.querySelector("Item SellersItemIdentification ID") || line.querySelector("Item StandardItemIdentification ID");
                const itemCode = itemCodeNode ? itemCodeNode.textContent.trim() : '';

                // Matching inteligente usando nuestro algoritmo
                const { product: matchedProd, score } = findBestProductMatch(itemCode, descripcion, productos);

                const isAutoMatch = score >= 85; // Alta confianza -> Auto vincular

                newDetalles.push({
                    productoId: isAutoMatch ? matchedProd.id : null,
                    productoNombre: isAutoMatch ? matchedProd.nombreCorto : descripcion,
                    productoCodigo: isAutoMatch ? matchedProd.codigo : (itemCode || 'SIN CÓDIGO'),
                    xmlDescription: descripcion,
                    xmlItemCode: itemCode,
                    presentacionId: 1,
                    cantidad: cantidad,
                    factorConversion: 1,
                    cantidadBase: cantidad,
                    costoUnitario: costoUnitario,
                    subtotal: cantidad * costoUnitario,
                    descuento: 0,
                    igv: 0,
                    total: cantidad * costoUnitario,
                    suggestedProduct: !isAutoMatch && score >= 45 ? matchedProd : null,
                    suggestedScore: score,
                    matchScore: score
                });
            });

            recalcularLineasYTotales([...newDetalles, ...detalles], cabecera.porcentajeIgv);
            
            const autoCount = newDetalles.filter(d => d.productoId !== null).length;
            toast.success(`Se importaron ${lines.length} productos del XML (${autoCount} enlazados automáticamente)`);
        } catch (err) {
            console.error("Error al procesar XML:", err);
            toast.error("El archivo XML no tiene un formato UBL válido");
        }
    };

    const handleXMLUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            processXmlContent(event.target.result, file.name);
            e.target.value = null;
        };
        reader.readAsText(file);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && (file.name.endsWith('.xml') || file.type.includes('xml'))) {
            const reader = new FileReader();
            reader.onload = (event) => {
                processXmlContent(event.target.result, file.name);
            };
            reader.readAsText(file);
        } else {
            toast.error("Por favor, sube un archivo con extensión .xml");
        }
    };

    // Asignar producto encontrado manualmente a la fila
    const handleAssignProduct = (index, prod) => {
        const newDetalles = [...detalles];
        newDetalles[index].productoId = prod.id;
        newDetalles[index].productoNombre = prod.nombreCorto;
        newDetalles[index].productoCodigo = prod.codigo;
        newDetalles[index].suggestedProduct = null;
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
        setActiveSearchIndex(null);
        setInlineSearchTerm('');
        toast.success(`Enlazado: ${prod.nombreCorto}`);
    };

    // Desvincular producto de la fila para volver a asociarlo
    const handleUnlinkProduct = (index) => {
        const newDetalles = [...detalles];
        newDetalles[index].productoId = null;
        newDetalles[index].productoNombre = newDetalles[index].xmlDescription;
        newDetalles[index].productoCodigo = newDetalles[index].xmlItemCode || 'SIN CÓDIGO';
        newDetalles[index].suggestedProduct = null;
        recalcularLineasYTotales(newDetalles, cabecera.porcentajeIgv);
        setActiveSearchIndex(index);
        setInlineSearchTerm(newDetalles[index].xmlDescription || '');
        toast.info("Producto desvinculado. Selecciona uno nuevo del catálogo.");
    };

    // Aceptar sugerencia inteligente en 1 clic
    const handleAcceptSuggestion = (index) => {
        const item = detalles[index];
        if (item && item.suggestedProduct) {
            handleAssignProduct(index, item.suggestedProduct);
        }
    };

    // Auto-vincular todas las sugerencias de la lista
    const handleAutoVincularTodo = () => {
        let count = 0;
        const newDetalles = [...detalles];
        newDetalles.forEach(d => {
            if (d.productoId === null && d.suggestedProduct) {
                d.productoId = d.suggestedProduct.id;
                d.productoNombre = d.suggestedProduct.nombreCorto;
                d.productoCodigo = d.suggestedProduct.codigo;
                d.suggestedProduct = null;
                count++;
            }
        });
        if (count > 0) {
            setDetalles(newDetalles);
            toast.success(`Se auto-vincularon ${count} productos con sugerencias`);
        } else {
            toast.info("No hay sugerencias pendientes para vincular");
        }
    };

    // Crear producto nuevo en el catálogo directamente desde la fila
    const handleCrearProductoRapido = async (index, det) => {
        setCreandoProductoIndex(index);
        const payload = buildProductoPayload(det);
        try {
            const nuevoProd = await createProducto(payload);

            setProductos(prev => [...prev, nuevoProd]);
            handleAssignProduct(index, nuevoProd);
            toast.success(`¡Producto registrado en el catálogo y enlazado!: ${nuevoProd.nombreCorto}`);
        } catch (error) {
            console.error("Error al crear producto:", error);
            const existente = productos.find(p => normalizeLookup(p.codigo) === normalizeLookup(payload.codigo));
            if (existente) {
                handleAssignProduct(index, existente);
                toast.info(`El código ya existía en el catálogo. Se enlazó: ${existente.nombreCorto}`);
                return;
            }
            toast.error("Error al crear producto en catálogo: " + (error.response?.data?.message || error.message));
        } finally {
            setCreandoProductoIndex(null);
        }
    };

    // Crear todos los productos pendientes en catálogo de forma masiva
    const handleCrearTodosPendientes = async () => {
        const pendientes = detalles.map((d, idx) => ({ ...d, index: idx })).filter(d => d.productoId === null);
        if (pendientes.length === 0) {
            toast.info("No hay productos pendientes por crear");
            return;
        }

        setCreandoMasivo(true);
        toast.info(`Creando ${pendientes.length} productos en el catálogo...`);
        let creados = 0;
        let fallidos = 0;
        const nuevosProductos = [...productos];
        const nuevosDetalles = [...detalles];

        for (const item of pendientes) {
            const payload = buildProductoPayload(item);
            try {
                const prodGuardado = await createProducto(payload);

                nuevosProductos.push(prodGuardado);
                nuevosDetalles[item.index].productoId = prodGuardado.id;
                nuevosDetalles[item.index].productoNombre = prodGuardado.nombreCorto;
                nuevosDetalles[item.index].productoCodigo = prodGuardado.codigo;
                nuevosDetalles[item.index].suggestedProduct = null;
                creados++;
            } catch (err) {
                console.error("Error al crear producto:", err);
                const existente = nuevosProductos.find(p => normalizeLookup(p.codigo) === normalizeLookup(payload.codigo));
                if (existente) {
                    nuevosDetalles[item.index].productoId = existente.id;
                    nuevosDetalles[item.index].productoNombre = existente.nombreCorto;
                    nuevosDetalles[item.index].productoCodigo = existente.codigo;
                    nuevosDetalles[item.index].suggestedProduct = null;
                    creados++;
                } else {
                    fallidos++;
                }
            }
        }

        setProductos(nuevosProductos);
        setDetalles(nuevosDetalles);
        setCreandoMasivo(false);
        if (creados > 0) {
            toast.success(`Se crearon y enlazaron ${creados} productos en el catálogo`);
        }
        if (fallidos > 0) {
            toast.warning(`${fallidos} producto(s) no se pudieron crear. Revisa sus datos o créalos manualmente.`);
        }
    };

    // Productos filtrados para el buscador por fila
    // Guardar la Compra e Ingresar el Stock
    const handleGuardar = async (e) => {
        e.preventDefault();
        
        if (!cabecera.proveedorId) {
            toast.error("Debe seleccionar un proveedor para la compra");
            return;
        }
        if (detalles.length === 0) {
            toast.error("Debe agregar o importar al menos un producto");
            return;
        }

        const unassignedProducts = detalles.filter(d => d.productoId === null);
        if (unassignedProducts.length > 0) {
            toast.error(`Tienes ${unassignedProducts.length} productos sin enlazar. Haz clic en "Crear en Catálogo" o asígnalos antes de guardar.`);
            setFilterTab('pendientes');
            return;
        }

        const totales = calcularTotales(detalles);
        
        const compraToSave = {
            ...cabecera,
            subtotal: totales.subtotal,
            descuento: totales.descuentoTotal,
            igv: totales.igv,
            total: totales.total,
            detalles: detalles
        };

        if (!compraToSave.fechaVencimiento) delete compraToSave.fechaVencimiento;
        if (!compraToSave.observaciones) delete compraToSave.observaciones;

        try {
            await createCompra(compraToSave);
            toast.success("¡Stock ingresado exitosamente! El inventario ha sido actualizado.", {
                duration: 5000
            });
            // Limpiar formulario
            setCabecera({
                ...cabecera,
                proveedorId: '',
                numeroDocumento: '',
                observaciones: ''
            });
            setDetalles([]);
            setXmlFileName('');
            
            // Refrescar lista de productos para ver el nuevo stock
            const refreshed = await getProductosActivos();
            setProductos(refreshed);
        } catch (error) {
            console.error("Error al guardar compra:", error);
            toast.error(error.response?.data?.message || error.response?.data?.error
                || "Error al registrar el ingreso de stock en el servidor", { duration: 10000 });
        }
    };

    // Estadísticas rápidas
    const totalArticulos = detalles.length;
    const totalUnidades = detalles.reduce((sum, d) => sum + (parseFloat(d.cantidad) || 0), 0);
    const enlazadosCount = detalles.filter(d => d.productoId !== null).length;
    const pendientesCount = totalArticulos - enlazadosCount;
    const porcentajeListo = totalArticulos > 0 ? Math.round((enlazadosCount / totalArticulos) * 100) : 0;

    // Filtrar detalles según pestaña activa
    const detallesFiltrados = useMemo(() => {
        return detalles.filter(d => {
            if (filterTab === 'pendientes') return d.productoId === null;
            if (filterTab === 'enlazados') return d.productoId !== null;
            return true;
        });
    }, [detalles, filterTab]);

    const renderInlineProductPicker = (det, originalIndex) => (
        <div className="flex flex-wrap items-center gap-2">
            <ProductoVinculacionBuscador productos={productos}
                active={activeSearchIndex === originalIndex}
                query={activeSearchIndex === originalIndex ? inlineSearchTerm : ''}
                onQueryChange={value => { setInlineSearchTerm(value); setActiveSearchIndex(originalIndex); }}
                onFocus={() => {
                    setActiveSearchIndex(originalIndex);
                    if (activeSearchIndex !== originalIndex) setInlineSearchTerm(det.xmlDescription || '');
                }}
                onClose={() => { setActiveSearchIndex(null); setInlineSearchTerm(''); }}
                onSelect={prod => handleAssignProduct(originalIndex, prod)} />

            <button
                type="button"
                onClick={() => handleCrearProductoRapido(originalIndex, det)}
                disabled={creandoProductoIndex === originalIndex}
                className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 hover:bg-emerald-200/80 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-lg transition-all cursor-pointer border border-emerald-300 dark:border-emerald-700 disabled:opacity-50"
            >
                {creandoProductoIndex === originalIndex ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                    <Plus className="w-3.5 h-3.5 text-emerald-600" />
                )}
                + Crear en Catálogo
            </button>
        </div>
    );

    return (
        <div className="p-4 md:p-8 pb-10 relative max-w-7xl mx-auto min-h-screen bg-slate-50/60 dark:bg-slate-950 transition-colors duration-300">
            {/* Input de archivo XML para drag & drop o clic */}
            <input 
                type="file" 
                accept=".xml" 
                ref={fileInputRef} 
                style={{ display: 'none' }} 
                onChange={handleXMLUpload}
            />

            {/* Header Principal */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-3">
                        <span className="p-2.5 bg-gradient-to-tr from-emerald-600 to-teal-500 text-white rounded-2xl shadow-lg shadow-emerald-500/25">
                            <Package className="w-6 h-6" />
                        </span>
                        Ingreso de Stock por Compra
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm mt-1 font-medium">
                        Importa tu factura en XML o selecciona productos del catálogo para sumar directamente al stock
                    </p>
                </div>
            </div>

            {cargando ? (
                <div className="p-16 text-center text-slate-400 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 shadow-sm">
                    <div className="w-9 h-9 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">Cargando catálogo de productos y proveedores...</p>
                </div>
            ) : (
                <form onSubmit={handleGuardar} className="space-y-6">
                    {/* Zona Drag & Drop para XML */}
                    {detalles.length === 0 && (
                        <div 
                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all ${
                                isDragging 
                                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 scale-[1.01]' 
                                    : 'border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:bg-slate-50 dark:hover:bg-slate-900/50 bg-white/60 dark:bg-slate-900/40'
                            }`}
                        >
                            <div className="w-16 h-16 mx-auto mb-4 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shadow-inner">
                                <FileUp className="w-8 h-8 animate-bounce" />
                            </div>
                            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
                                Arrastra y suelta tu factura XML aquí o haz clic para seleccionarla
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                                El sistema extraerá automáticamente el proveedor, cada producto y sus cantidades para sumarlos de inmediato al inventario.
                            </p>
                        </div>
                    )}

                    {/* Fila Informativa de Archivo XML Importado */}
                    {xmlFileName && (
                        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-sm">
                                    <FileText className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                                        Factura XML Cargada: <span className="font-mono">{xmlFileName}</span>
                                    </div>
                                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                        {totalArticulos} líneas detectadas • {enlazadosCount} enlazadas automáticamente
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="text-xs bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-bold px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                                >
                                    Cambiar XML
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setDetalles([]); setXmlFileName(''); }}
                                    className="text-xs text-rose-600 hover:text-rose-700 font-bold px-2 py-1.5 transition-colors cursor-pointer"
                                >
                                    Limpiar
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Datos del Comprobante (Proveedor, Documento, Fecha) */}
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-xs border border-slate-200/60 dark:border-slate-800/60">
                        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                            <Building2 className="w-4 h-4 text-emerald-600" />
                            Datos del Comprobante de Compra
                        </h2>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Proveedor *</label>
                                <select 
                                    required
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all text-xs font-bold dark:text-slate-100"
                                    value={cabecera.proveedorId}
                                    onChange={(e) => setCabecera({...cabecera, proveedorId: e.target.value})}
                                >
                                    <option value="">Seleccione el proveedor...</option>
                                    {proveedores.map(p => (
                                        <option key={p.id} value={p.id}>
                                            {p.numeroDocumento} - {p.razonSocial || `${p.nombres || ''} ${p.apellidos || ''}`.trim()}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Nº de Documento *</label>
                                <input 
                                    type="text" 
                                    required
                                    placeholder="Ej: F001-000123"
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all text-xs font-bold font-mono dark:text-slate-100"
                                    value={cabecera.numeroDocumento}
                                    onChange={(e) => setCabecera({...cabecera, numeroDocumento: e.target.value})}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Fecha de Emisión *</label>
                                <input 
                                    type="date" 
                                    required
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all text-xs font-medium dark:text-slate-100"
                                    value={cabecera.fechaEmision}
                                    onChange={(e) => setCabecera({...cabecera, fechaEmision: e.target.value})}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Sección Principal de Productos para Ingreso */}
                    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl p-5 md:p-6 rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 space-y-5">
                        {/* Barra Superior con Buscador Manual y Acciones en Lote */}
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            {/* Buscador Rápido de Catálogo */}
                            <div className="relative w-full md:w-96">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Añadir producto del catálogo manualmente..."
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none transition-all text-xs font-medium dark:text-slate-100 placeholder-slate-400"
                                    value={searchTerm}
                                    onChange={(e) => {
                                        setSearchTerm(e.target.value);
                                        setShowProductDropdown(e.target.value.length > 0);
                                    }}
                                    onFocus={() => {
                                        if (searchTerm.length > 0) setShowProductDropdown(true);
                                    }}
                                />

                                {/* Dropdown del Buscador Manual */}
                                {showProductDropdown && (
                                    <div className="absolute z-50 mt-1.5 w-full bg-white dark:bg-slate-800 shadow-2xl max-h-60 rounded-xl py-1 overflow-auto border border-slate-200 dark:border-slate-700">
                                        {productos.filter(p => 
                                            p.nombreCorto?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                            p.codigo?.toLowerCase().includes(searchTerm.toLowerCase())
                                        ).slice(0, 10).map((prod) => (
                                            <div
                                                key={prod.id}
                                                className="px-3.5 py-2 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer flex justify-between items-center transition-colors border-b border-slate-100 dark:border-slate-700/50 last:border-0"
                                                onClick={() => handleAddProducto(prod)}
                                            >
                                                <div>
                                                    <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">{prod.nombreCorto}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">Stock actual: {parseFloat(prod.stockActual || 0).toFixed(2)}</div>
                                                </div>
                                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md">
                                                    + Añadir
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Acciones Rápidas en Lote */}
                            {detalles.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                                    {pendientesCount > 0 && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={handleAutoVincularTodo}
                                                className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800/50 px-3 py-2 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                                                title="Vincular automáticamente todas las sugerencias con alta coincidencia"
                                            >
                                                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                                                Auto-vincular Sugerencias
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleCrearTodosPendientes}
                                                disabled={creandoMasivo}
                                                className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/50 px-3 py-2 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                                                title="Crea en el catálogo todos los productos que no se pudieron vincular"
                                            >
                                                {creandoMasivo ? (
                                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                    <Plus className="w-3.5 h-3.5 text-emerald-600" />
                                                )}
                                                Crear Todos los Pendientes ({pendientesCount})
                                            </button>
                                        </>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => { if(window.confirm("¿Seguro que deseas vaciar la lista de productos?")) { setDetalles([]); setXmlFileName(''); } }}
                                        className="text-xs text-slate-500 hover:text-rose-600 font-bold px-2.5 py-2 transition-colors cursor-pointer"
                                        title="Vaciar toda la lista"
                                    >
                                        Vaciar
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Barra de Filtros y Estado */}
                        {detalles.length > 0 && (
                            <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
                                    <button
                                        type="button"
                                        onClick={() => setFilterTab('todos')}
                                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                                            filterTab === 'todos' 
                                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs' 
                                                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                        }`}
                                    >
                                        Todos ({totalArticulos})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilterTab('pendientes')}
                                        className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                            filterTab === 'pendientes' 
                                                ? 'bg-amber-500 text-white shadow-xs' 
                                                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                                        }`}
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5" />
                                        Pendientes ({pendientesCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilterTab('enlazados')}
                                        className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                            filterTab === 'enlazados' 
                                                ? 'bg-emerald-600 text-white shadow-xs' 
                                                : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                                        }`}
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Enlazados ({enlazadosCount})
                                    </button>
                                </div>

                                {/* Barra de Progreso Visual */}
                                <div className="flex items-center gap-3 text-xs">
                                    <div className="w-36 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                        <div 
                                            className="bg-emerald-500 h-full transition-all duration-500 rounded-full"
                                            style={{ width: `${porcentajeListo}%` }}
                                        ></div>
                                    </div>
                                    <span className={`font-mono font-bold ${porcentajeListo === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {porcentajeListo}% Listo
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* TABLA PRINCIPAL: Solo Producto y Cantidad -> Stock Resultante */}
                        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-bold">
                                        <th className="p-3.5 w-12 text-center">#</th>
                                        <th className="p-3.5 w-32 text-center">Estado</th>
                                        <th className="p-3.5">Producto (Catálogo / XML)</th>
                                        <th className="p-3.5 w-32 text-center">Stock Actual</th>
                                        <th className="p-3.5 w-44 text-center">Cantidad a Ingresar</th>
                                        <th className="p-3.5 w-36 text-center">Nuevo Stock</th>
                                        <th className="p-3.5 w-14 text-center">Quitar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                    {detallesFiltrados.map((det) => {
                                        const originalIndex = detalles.indexOf(det);
                                        const prodEnlazado = productos.find(p => p.id === det.productoId);
                                        const stockActual = prodEnlazado ? parseFloat(prodEnlazado.stockActual || 0) : 0;
                                        const cantIngreso = parseFloat(det.cantidad) || 0;
                                        const stockNuevo = stockActual + cantIngreso;
                                        const matchConflict = det.productoId !== null && prodEnlazado
                                            ? detectMatchConflict(det.xmlItemCode, det.xmlDescription, prodEnlazado)
                                            : false;

                                        return (
                                            <tr 
                                                key={originalIndex} 
                                                className={`transition-colors ${
                                                    det.productoId === null 
                                                        ? "bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-100/40" 
                                                        : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                                                }`}
                                            >
                                                {/* 1. Índice */}
                                                <td className="p-3.5 text-center font-mono font-bold text-slate-400">
                                                    {originalIndex + 1}
                                                </td>

                                                {/* 2. Badge de Estado */}
                                                <td className="p-3.5 text-center">
                                                    {det.productoId !== null ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                                                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                            Enlazado
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 animate-pulse">
                                                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                                                            Sin Enlazar
                                                        </span>
                                                    )}
                                                </td>

                                                {/* 3. Columna de Producto */}
                                                <td className="p-3.5">
                                                    {det.productoId !== null ? (
                                                        <div className="space-y-2">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="font-extrabold text-slate-900 dark:text-slate-100 text-sm">
                                                                    {det.productoNombre}
                                                                </span>
                                                                {matchConflict && (
                                                                    <span
                                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40"
                                                                        title="La descripción del XML no coincide con el producto enlazado. Verifica o cámbialo."
                                                                    >
                                                                        <AlertTriangle className="w-3 h-3" />
                                                                        Revisar
                                                                    </span>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (activeSearchIndex === originalIndex) {
                                                                            setActiveSearchIndex(null);
                                                                            setInlineSearchTerm('');
                                                                        } else {
                                                                            setActiveSearchIndex(originalIndex);
                                                                            setInlineSearchTerm(det.xmlDescription || det.productoNombre || '');
                                                                        }
                                                                    }}
                                                                    className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                                                                >
                                                                    {activeSearchIndex === originalIndex ? '(Cancelar)' : '(Cambiar)'}
                                                                </button>
                                                                {activeSearchIndex === originalIndex && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleUnlinkProduct(originalIndex)}
                                                                        className="inline-flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400 hover:underline font-bold"
                                                                    >
                                                                        <Unlink className="w-3 h-3" />
                                                                        Desvincular
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                                                                <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                                                                    Cód: {det.productoCodigo}
                                                                </span>
                                                                {det.xmlDescription && det.xmlDescription !== det.productoNombre && (
                                                                    <span className="text-[10px] text-slate-400 truncate max-w-sm" title={det.xmlDescription}>
                                                                        XML: {det.xmlDescription}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {activeSearchIndex === originalIndex && renderInlineProductPicker(det, originalIndex)}
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-2">
                                                            <div className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                                                                <span className="text-amber-600 dark:text-amber-400 font-mono text-[10px] uppercase block">Ítem de Factura XML:</span>
                                                                {det.xmlDescription}
                                                            </div>

                                                            {/* Sugerencia Inteligente 1-Clic */}
                                                            {det.suggestedProduct && (
                                                                <div className="flex flex-wrap items-center gap-2 p-2 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl">
                                                                    <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                                                                    <div className="text-[11px] text-indigo-950 dark:text-indigo-200">
                                                                        Sugerencia: <span className="font-bold">{det.suggestedProduct.nombreCorto}</span> 
                                                                        <span className="text-[10px] text-indigo-500 font-mono ml-1">({det.suggestedScore}% coincidencia)</span>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleAcceptSuggestion(originalIndex)}
                                                                        className="ml-auto text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-xs"
                                                                    >
                                                                        ✓ Aceptar Sugerencia
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {/* Acciones para Asociar o Crear */}
                                                            {renderInlineProductPicker(det, originalIndex)}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* 4. Columna: Stock Actual en Almacén */}
                                                <td className="p-3.5 text-center">
                                                    {det.productoId !== null ? (
                                                        <div className="font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">
                                                            {stockActual.toFixed(2)}
                                                            <span className="text-[10px] text-slate-400 block font-sans">UND</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300 font-mono text-base">—</span>
                                                    )}
                                                </td>

                                                {/* 5. Columna: Cantidad a Ingresar (Control +/- moderno) */}
                                                <td className="p-3.5">
                                                    <div className="flex items-center justify-center gap-1 max-w-[140px] mx-auto">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateCantidad(originalIndex, -1)}
                                                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold transition-all active:scale-90 cursor-pointer"
                                                        >
                                                            <Minus className="w-3.5 h-3.5" />
                                                        </button>
                                                        <input 
                                                            type="number" 
                                                            step="0.01"
                                                            min="0.01"
                                                            className="w-16 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-center text-sm font-extrabold font-mono focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-slate-100 shadow-inner"
                                                            value={det.cantidad}
                                                            onChange={(e) => updateCantidad(originalIndex, e.target.value, true)}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => updateCantidad(originalIndex, 1)}
                                                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold transition-all active:scale-90 cursor-pointer"
                                                        >
                                                            <Plus className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>

                                                {/* 6. Columna: Nuevo Stock Resultante (Suma directa) */}
                                                <td className="p-3.5 text-center">
                                                    {det.productoId !== null ? (
                                                        <div className="inline-flex flex-col items-center">
                                                            <span className="font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/40 shadow-xs">
                                                                {stockNuevo.toFixed(2)} UND
                                                            </span>
                                                            <span className="text-[10px] text-emerald-600 font-bold mt-0.5">
                                                                ↑ +{cantIngreso.toFixed(2)}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300 font-mono text-base">—</span>
                                                    )}
                                                </td>

                                                {/* 7. Columna: Quitar */}
                                                <td className="p-3.5 text-center">
                                                    <button 
                                                        type="button"
                                                        onClick={() => removeDetalle(originalIndex)}
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-all cursor-pointer"
                                                        title="Eliminar este artículo del ingreso"
                                                    >
                                                        <Trash2 className="w-4 h-4 mx-auto" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {detallesFiltrados.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="p-12 text-center text-slate-400">
                                                <ShoppingCart className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                                <p className="font-bold text-sm text-slate-600 dark:text-slate-400">No hay productos en esta vista</p>
                                                <p className="text-xs text-slate-400 mt-0.5">
                                                    {filterTab === 'pendientes' 
                                                        ? '¡Excelente! Todos los productos están enlazados con el catálogo.' 
                                                        : 'Importa un archivo XML o utiliza el buscador para agregar artículos.'}
                                                </p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Footer con Resumen de Stock y Botón de Guardar */}
                    <div className="sticky bottom-4 z-20 mt-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 p-4 md:p-5 rounded-2xl shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
                        {/* Resumen de Stock */}
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 sm:gap-6 text-xs md:text-sm w-full md:w-auto">
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Artículos</span>
                                <span className="font-extrabold text-slate-800 dark:text-slate-200 text-sm sm:text-base font-mono">{totalArticulos} productos</span>
                            </div>
                            <div className="flex flex-col border-l border-slate-200 dark:border-slate-800 pl-4 sm:pl-6">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unidades a Ingresar</span>
                                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm sm:text-base font-mono">+{totalUnidades.toFixed(2)} unid.</span>
                            </div>
                            <div className="flex flex-col border-l border-slate-200 dark:border-slate-800 pl-4 sm:pl-6">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estado de Catálogo</span>
                                <span className={`font-extrabold text-xs sm:text-sm ${pendientesCount === 0 && totalArticulos > 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {pendientesCount === 0 && totalArticulos > 0 
                                        ? '✓ 100% Enlazados y Listos' 
                                        : `${enlazadosCount} de ${totalArticulos} Enlazados (${pendientesCount} pendientes)`}
                                </span>
                            </div>
                        </div>
                        
                        {/* Botón de Acción Principal */}
                        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                            <button
                                type="submit"
                                disabled={totalArticulos === 0 || pendientesCount > 0}
                                className={`w-full md:w-auto px-8 py-3.5 rounded-xl font-extrabold flex items-center justify-center gap-2.5 text-sm md:text-base shadow-lg transition-all cursor-pointer ${
                                    totalArticulos > 0 && pendientesCount === 0
                                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-500/30 hover:-translate-y-0.5 active:scale-95'
                                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed shadow-none'
                                }`}
                            >
                                <Save className="w-5 h-5" />
                                {pendientesCount > 0 
                                    ? `Enlaza los ${pendientesCount} productos pendientes`
                                    : 'Ingresar Stock a Almacén'
                                }
                            </button>
                        </div>
                    </div>
                </form>
            )}
        </div>
    );
};

export default NuevaCompra;
