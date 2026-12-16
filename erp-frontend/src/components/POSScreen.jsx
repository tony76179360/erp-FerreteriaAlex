import bcpImg from '../assets/bcp.png';
import efectivoImg from '../assets/efectivo.png';
import plinImg from '../assets/plin.png';
import yapeImg from '../assets/yape.png';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Plus, Banknote, Smartphone, Receipt, Trash2, Pencil, Save, ShoppingCart, User, FileText, Calendar, X, Tag, ArrowRight, Loader2, ChevronDown, ChevronUp, Check, Building2, AlertCircle, AlertTriangle, CheckSquare, ShoppingBag, ShieldCheck } from 'lucide-react';
import { generarNombreCombo, esPernoHiltin } from '../utils/comboUtils';
import { esFacturaBajoMinimo, MSJ_FACTURA_MINIMO, MIN_FACTURA_SOLES } from '../utils/facturaUtils';
import { getProductos, getProductosCompatibles } from '../services/ProductoService';
import { getClientes, createSocioNegocio } from '../services/SocioNegocioService';
import { createVenta } from '../services/VentaService';
import CajaService from '../services/CajaService';
import { consultarDni, consultarRuc } from '../services/SunatDataService';
import { filterAndRankProductos } from '../utils/productSearch';
import { getUnidadInfo, obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import { toast } from 'sonner';
import TicketVenta from './TicketVenta';
import ModalConfirmacionVenta from './ModalConfirmacionVenta';
import ModalLectorCotizaciones from './ModalLectorCotizaciones';

import { getCotizaciones, cambiarEstadoCotizacion } from '../services/CotizacionService';

// Odómetro animado estilo video "Membrete" (los dígitos ruedan al cambiar el monto)
const AnimatedOdometerPrice = ({ value = 0, prefix = 'S/', className = '', decimalClassName = '' }) => {
    const formatted = Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    const [intPart, decPart] = formatted.split('.');
    return (
        <span className={`inline-flex items-baseline font-black tracking-tight tabular-nums ${className}`}>
            <span className="text-[0.55em] font-extrabold mr-1.5 opacity-80 -translate-y-[0.2em]">{prefix}</span>
            <span className="inline-flex overflow-hidden leading-none">
                {intPart.split('').map((ch, idx) => (
                    <span key={`${idx}-${ch}`} className="v18-odometer-char">
                        {ch}
                    </span>
                ))}
            </span>
            <span className={`text-[0.48em] font-extrabold ml-0.5 -translate-y-[0.38em] opacity-85 ${decimalClassName}`}>
                .{decPart}
            </span>
        </span>
    );
};

const POSScreen = ({ onBack, cotizacionInicial, onClearCotizacionInicial }) => {
    // Paso activo del flujo de 3 pasos estilo Membrete V18 (1: Productos/Bloque, 2: Cliente y Pago/Terminal, 3: Comprobante/Papel)
    const [pasoActual, setPasoActual] = useState(1);
    const [showObservacionesYGuias, setShowObservacionesYGuias] = useState(false);

    // Estado de la Venta
    const [clienteId, setClienteId] = useState('');
    const [tipoComprobante, setTipoComprobante] = useState('BOLETA');
    const [condicionPago, setCondicionPago] = useState('CONTADO');
    const [ventaParaImprimir, setVentaParaImprimir] = useState(null);
    const [diasCredito, setDiasCredito] = useState(2);
    const [fechaVencimiento, setFechaVencimiento] = useState(() => {
        const date = new Date();
        date.setDate(date.getDate() + 2);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    });

    const handleDiasCreditoChange = (diasVal) => {
        setDiasCredito(diasVal);
        const d = parseInt(diasVal, 10);
        if (!isNaN(d) && d >= 0) {
            const date = new Date();
            date.setDate(date.getDate() + d);
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            setFechaVencimiento(`${year}-${month}-${day}`);
        }
    };

    const handleFechaVencimientoChange = (fechaVal) => {
        setFechaVencimiento(fechaVal);
        if (fechaVal) {
            const [y, m, d] = fechaVal.split('-').map(Number);
            const hoy = new Date();
            hoy.setHours(0, 0, 0, 0);
            const target = new Date(y, m - 1, d, 0, 0, 0);
            const diffTime = target.getTime() - hoy.getTime();
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
            setDiasCredito(diffDays >= 0 ? diffDays : 0);
        }
    };

    // Guía de Remisión y Observaciones SUNAT (Factura Electrónica)
    const [numeroGuia, setNumeroGuia] = useState('');
    const [observaciones, setObservaciones] = useState('');
    const [observacionModificadaManual, setObservacionModificadaManual] = useState(false);
    const [mostrarDatosFactura, setMostrarDatosFactura] = useState(false);

    // Orden de Compra (Factura Electrónica)
    const [ordenCompra, setOrdenCompra] = useState('');
    const [mostrarOrdenCompra, setMostrarOrdenCompra] = useState(false);

    const calcularObservacionSugerida = (cond, dias, guia, tipo) => {
        const guiaTrim = (guia || '').trim().toUpperCase();
        if (tipo !== 'FACTURA') {
            return cond === 'CREDITO' ? `Pago al Crédito en ${dias || 0} días en 01 cuota` : 'Venta al Contado';
        }
        const partes = [];
        if (cond === 'CREDITO') {
            partes.push(`Pago al Crédito en ${dias || 0} días en 01 cuota`);
        }
        if (guiaTrim) {
            partes.push(`GUIA DE REMISION ELECTRONICA ${guiaTrim}`);
        }
        return partes.join(' - ');
    };

    useEffect(() => {
        if (!observacionModificadaManual) {
            setObservaciones(calcularObservacionSugerida(condicionPago, diasCredito, numeroGuia, tipoComprobante));
        }
    }, [condicionPago, diasCredito, numeroGuia, tipoComprobante, observacionModificadaManual]);

    const handleNumeroGuiaChange = (val) => {
        setNumeroGuia(val);
        if (!observacionModificadaManual) {
            setObservaciones(calcularObservacionSugerida(condicionPago, diasCredito, val, tipoComprobante));
        }
    };

    const handleOrdenCompraChange = (val) => {
        setOrdenCompra(val);
    };

    const handleObservacionesChange = (val) => {
        setObservaciones(val);
        setObservacionModificadaManual(true);
    };

    const handleResetObservacion = () => {
        setObservacionModificadaManual(false);
        setObservaciones(calcularObservacionSugerida(condicionPago, diasCredito, numeroGuia, tipoComprobante));
    };

    // Estado de Caja Diaria
    const [sesionCaja, setSesionCaja] = useState(null);
    const [showModalCajaCerrada, setShowModalCajaCerrada] = useState(false);
    const [saldoInicialAperturaPOS, setSaldoInicialAperturaPOS] = useState('0.00');
    const [abriendoCajaPOS, setAbriendoCajaPOS] = useState(false);

    // Carrito
    const [carrito, setCarrito] = useState([]);
    const [itemEnEdicion, setItemEnEdicion] = useState(null);

    // Datos maestros
    const [productos, setProductos] = useState([]);
    const [clientes, setClientes] = useState([]);

    // Búsqueda
    const [busquedaProducto, setBusquedaProducto] = useState('');

    // Buscador y Selector Inteligente de Clientes
    const [showDropdownCliente, setShowDropdownCliente] = useState(false);
    const [busquedaCliente, setBusquedaCliente] = useState('');
    const dropdownClienteRef = useRef(null);
    const searchClienteInputRef = useRef(null);

    // Modal Cliente
    const [showClienteModal, setShowClienteModal] = useState(false);
    const [nuevoCliente, setNuevoCliente] = useState({
        tipoDocumento: 'RUC',
        numeroDocumento: '',
        nombreRazonSocial: '',
        direccion: '',
        telefono: '',
        correo: ''
    });
    const [showDatosOpcionales, setShowDatosOpcionales] = useState(false);
    const [isSearchingSunat, setIsSearchingSunat] = useState(false);

    const maxDigitosDocumento = nuevoCliente.tipoDocumento === 'RUC' ? 11 : (nuevoCliente.tipoDocumento === 'DNI' ? 8 : null);
    const digitosDocumento = (nuevoCliente.numeroDocumento || '').length;
    const documentoCompleto = maxDigitosDocumento != null && digitosDocumento === maxDigitosDocumento;
    const documentoIncompleto = maxDigitosDocumento != null && digitosDocumento > 0 && digitosDocumento < maxDigitosDocumento;
    const [activeItemForAccessory, setActiveItemForAccessory] = useState(null);

    // Configurador de Accesorios / Kits
    const [showConfigurador, setShowConfigurador] = useState(false);
    const [productoBase, setProductoBase] = useState(null);
    const [cantidadBase, setCantidadBase] = useState(1);
    const [cantidadBaseTexto, setCantidadBaseTexto] = useState('1');
    const [accesoriosConfigurador, setAccesoriosConfigurador] = useState([]);
    const [tipoTuercaConfigurador, setTipoTuercaConfigurador] = useState('hex');

    // Modal Pagos
    const [showPagoModal, setShowPagoModal] = useState(false);
    const [metodoPago, setMetodoPago] = useState('EFECTIVO');
    const [pagos, setPagos] = useState([]);

    // Modal Lector de Cotizaciones
    const [showModalCotizaciones, setShowModalCotizaciones] = useState(false);
    const [cotizacionesAprobadasCount, setCotizacionesAprobadasCount] = useState(0);
    const [cotizacionOrigen, setCotizacionOrigen] = useState(null);

    // Modal de Confirmación y Vista Previa de Venta
    const [showConfirmacionModal, setShowConfirmacionModal] = useState(false);
    const [isProcesandoVenta, setIsProcesandoVenta] = useState(false);

    useEffect(() => {
        const loadData = async () => {
            try {
                const prods = await getProductos();
                setProductos(prods.filter(p => p.activo));
                const clis = await getClientes();
                setClientes(clis);
            } catch (error) {
                console.error("Error cargando datos:", error);
            }

            try {
                const cajaResp = await CajaService.getSesionAbierta();
                setSesionCaja(cajaResp.data || null);
            } catch (err) {
                console.error("Error consultando caja abierta:", err);
                setSesionCaja(null);
            }

            try {
                const cots = await getCotizaciones();
                if (Array.isArray(cots)) {
                    setCotizacionesAprobadasCount(cots.filter(c => c.estado === 'ACEPTADA').length);
                }
            } catch (err) {
                console.error("Error al consultar cotizaciones aprobadas:", err);
            }
        };
        loadData();
    }, []);

    // Cálculo de Totales (Precios incluyen IGV)
    // Cada item.subtotal ya refleja el precio neto por cantidad y accesorios
    const total = carrito.reduce((sum, item) => sum + (parseFloat(item.subtotal) || 0), 0);
    const aumentoTotal = carrito.reduce((sum, item) => {
        const cant = parseFloat(item.cantidad) || 0;
        const aumUnit = parseFloat(item.aumento) || 0;
        return sum + (cant * aumUnit);
    }, 0);
    const descuentoTotal = carrito.reduce((sum, item) => {
        const cant = parseFloat(item.cantidad) || 0;
        const descUnit = parseFloat(item.descuento) || 0;
        return sum + (cant * descUnit);
    }, 0);

    // En Perú, Valor Venta = Total / 1.18
    const subtotal = total / 1.18;
    const igv = total - subtotal;

    // Precio unitario visible: producto base + accesorios (sin aumento ni descuento).
    // Solo afecta la presentación; los montos enviados a la venta/comprobante se calculan con item.subtotal.
    const getAccesoriosUnitario = (item) => {
        const cant = parseFloat(item.cantidad) || 0;
        const accTotal = (item.accesorios || []).reduce((s, a) => s + (Number(a.subtotal) || 0), 0);
        return cant > 0 ? accTotal / cant : 0;
    };

    const getPrecioUnitarioConAccesorios = (item) => {
        const base = Number(item.precioBase !== undefined ? item.precioBase : item.precioUnitario) || 0;
        return base + getAccesoriosUnitario(item);
    };

    // Auxiliar para obtener nombre completo del cliente
    const getClienteNombre = (c) => {
        if (!c) return 'Cliente Varios (Público General)';
        if (c.tipoPersona === 'PN') {
            return `${c.nombres || ''} ${c.apellidos || ''}`.trim() || c.razonSocial || 'Sin Nombre';
        }
        return c.razonSocial || `${c.nombres || ''} ${c.apellidos || ''}`.trim() || 'Sin Razón Social';
    };

    // Cerrar dropdown al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownClienteRef.current && !dropdownClienteRef.current.contains(event.target)) {
                setShowDropdownCliente(false);
            }
        };
        if (showDropdownCliente) {
            document.addEventListener('mousedown', handleClickOutside);
            setTimeout(() => {
                searchClienteInputRef.current?.focus();
            }, 50);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showDropdownCliente]);

    // Selección de cliente con ajuste inteligente del comprobante
    const handleSelectCliente = (c) => {
        if (!c) {
            setClienteId('');
        } else {
            setClienteId(c.id);
            const isRuc = c.tipoDocumento === 'RUC' || (c.numeroDocumento && c.numeroDocumento.trim().length === 11);
            const isDni = c.tipoDocumento === 'DNI' || (c.numeroDocumento && c.numeroDocumento.trim().length === 8);

            // Al seleccionar cliente con RUC, activar automáticamente Factura (preferencia operativa del usuario)
            if (isRuc && tipoComprobante === 'BOLETA') {
                setTipoComprobante('FACTURA');
                toast.info("Comprobante cambiado a FACTURA para cliente con RUC");
            } else if (isDni && tipoComprobante === 'FACTURA') {
                setTipoComprobante('BOLETA');
                toast.info("Comprobante cambiado a BOLETA para cliente con DNI");
            }
        }
        setShowDropdownCliente(false);
        setBusquedaCliente('');
    };

    // Auto-seleccionar cliente y cambiar a FACTURA al ingresar RUC exacto de 11 dígitos en el buscador
    useEffect(() => {
        const term = (busquedaCliente || '').trim();
        if (term.length === 11 && /^\d+$/.test(term)) {
            const match = clientes.find(c => c.numeroDocumento?.trim() === term);
            if (match) {
                handleSelectCliente(match);
            }
        }
    }, [busquedaCliente, clientes, tipoComprobante]);

    // Abrir modal de cliente prellenando búsqueda
    const handleAbrirModalConBusqueda = (busqueda = '') => {
        setShowDropdownCliente(false);
        const term = (busqueda || '').trim();
        const isOnlyDigits = /^\d+$/.test(term);

        if (isOnlyDigits && term.length === 8) {
            setNuevoCliente({ tipoDocumento: 'DNI', numeroDocumento: term, nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
        } else if (isOnlyDigits && term.length === 11) {
            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: term, nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
        } else if (isOnlyDigits && term.length > 0) {
            setNuevoCliente({ tipoDocumento: term.length > 8 ? 'RUC' : 'DNI', numeroDocumento: term, nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
        } else {
            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: term, direccion: '', telefono: '', correo: '' });
        }
        setShowDatosOpcionales(false);
        setShowClienteModal(true);
    };

    // Auto-completado y carga de cotización aprobada en la venta
    const handleCargarCotizacion = (cotizacion) => {
        if (!cotizacion) return;

        // 1. Mapear productos respetando accesorios y combos
        const nuevosItems = (cotizacion.detalles || []).map(d => {
            const cant = Number(d.cantidad) || 1;
            const totalLine = Number(d.total || d.subtotal) || 0;
            const aumUnit = Number(d.aumento) || 0;
            const descRaw = Number(d.descuento) || 0;
            const descUnit = (descRaw > 0 && descRaw >= cant && Math.abs(cant * (d.precioBase || d.precioUnitario) - descRaw - totalLine) < 0.05)
                ? (descRaw / cant)
                : descRaw;
            const precioUnit = Number(d.precioUnitario) || (cant > 0 ? totalLine / cant : 0);
            const prodEncontrado = productos.find(p => p.id === d.productoId);

            // Procesar y valorizar accesorios
            const rawAccesorios = d.accesorios || [];
            const accesoriosProcesados = rawAccesorios.map(a => {
                const accProd = productos.find(p => p.id === a.productoId);
                const cantAcc = Number(a.cantidad) || 1;
                let precioAcc = Number(a.precioUnitario) || 0;
                let subtotalAcc = Number(a.subtotal || a.total) || 0;

                // Si viene en 0 (ej. cotizaciones guardadas previamente), rescatar precio del catálogo
                if (precioAcc <= 0 && accProd?.precioVenta) {
                    precioAcc = Number(accProd.precioVenta) || 0;
                    subtotalAcc = precioAcc * cantAcc;
                } else if (subtotalAcc <= 0 && precioAcc > 0) {
                    subtotalAcc = precioAcc * cantAcc;
                }

                return {
                    productoId: a.productoId,
                    productoCodigo: a.productoCodigo || accProd?.codigo || '',
                    productoNombre: a.productoNombre || accProd?.nombreCorto || 'Accesorio',
                    unidadNombre: a.unidadNombre || accProd?.unidadNombre || 'Unidad',
                    unidadAbreviatura: a.unidadAbreviatura || 'UND',
                    cantidad: cantAcc,
                    precioUnitario: precioAcc,
                    subtotal: subtotalAcc
                };
            });

            // Suma unitaria de accesorios
            const accTotal = accesoriosProcesados.reduce((s, a) => s + (Number(a.subtotal) || 0), 0);
            const accUnitTotal = cant > 0 ? (accTotal / cant) : 0;

            // Determinar precio base consistente:
            // Si el producto tiene accesorios, precioBase representa el valor del perno/ítem base sin los accesorios.
            let precioBaseCalc;
            if (accesoriosProcesados.length > 0) {
                if (d.precioBase !== undefined && d.precioBase !== null && Number(d.precioBase) > 0 && Math.abs((cant * (Number(d.precioBase) + aumUnit) - (cant * descUnit) + accTotal) - totalLine) < 0.05) {
                    precioBaseCalc = Number(d.precioBase);
                } else {
                    precioBaseCalc = Math.max(0, precioUnit - aumUnit + descUnit - accUnitTotal);
                }
            } else {
                precioBaseCalc = (d.precioBase !== undefined && d.precioBase !== null && Number(d.precioBase) > 0)
                    ? Number(d.precioBase)
                    : Math.max(0, precioUnit - aumUnit + descUnit);
            }

            return {
                productoId: d.productoId,
                productoCodigo: d.productoCodigo || prodEncontrado?.codigo || '',
                productoNombre: d.productoNombre || prodEncontrado?.nombreCorto || 'Producto',
                cantidad: cant,
                permiteDecimal: d.permiteDecimal !== undefined ? d.permiteDecimal : (prodEncontrado?.permiteDecimal || false),
                unidadNombre: d.unidadNombre || prodEncontrado?.unidadNombre || prodEncontrado?.unidad?.nombre || 'Unidad',
                unidadAbreviatura: d.unidadAbreviatura || (prodEncontrado ? obtenerAbreviaturaUnidad(prodEncontrado) : 'UND'),
                precioBase: Number(precioBaseCalc.toFixed(2)),
                precioUnitario: precioUnit,
                aumento: aumUnit,
                descuento: Number(descUnit.toFixed(2)),
                subtotal: totalLine,
                accesorios: accesoriosProcesados
            };
        });

        // 2. Reemplazar siempre el carrito actual (según requerimiento)
        setCarrito(nuevosItems);

        // 3. Cliente y comprobante sugerido
        let tipoSugerido = tipoComprobante;
        if (cotizacion.clienteId) {
            setClienteId(cotizacion.clienteId);
            const clienteObj = clientes.find(c => String(c.id) === String(cotizacion.clienteId));
            const docNum = clienteObj?.numeroDocumento || cotizacion.clienteDocumento || '';
            if (docNum && docNum.length === 11) {
                tipoSugerido = 'FACTURA';
                setTipoComprobante('FACTURA');
            } else {
                tipoSugerido = 'BOLETA';
                setTipoComprobante('BOLETA');
            }
        } else {
            setClienteId('');
        }

        // 4. Condición de pago
        const fp = (cotizacion.formaPago || '').toLowerCase();
        const condicionSugerida = fp.includes('crédito') || fp.includes('credito') ? 'CREDITO' : 'CONTADO';
        setCondicionPago(condicionSugerida);

        // 5. Generar las observaciones según la condición de pago de la venta
        setObservaciones(calcularObservacionSugerida(condicionSugerida, diasCredito, numeroGuia, tipoSugerido));
        setObservacionModificadaManual(false);

        // 6. Alerta si algún producto tiene stock insuficiente
        const faltantes = nuevosItems.filter(item => {
            const p = productos.find(prod => prod.id === item.productoId);
            return p && p.controlStock !== false && (p.stockActual || 0) < item.cantidad;
        });
        if (faltantes.length > 0) {
            toast.warning(`Atención: ${faltantes.length} producto(s) cotizados superan el stock actual en tienda.`);
        }

        setShowModalCotizaciones(false);
        setCotizacionOrigen(cotizacion);
        toast.success(`Cotización ${cotizacion.numeroDocumento} cargada exitosamente`);
    };

    // Precargar cotización si viene por navegación directa
    useEffect(() => {
        if (cotizacionInicial && productos.length > 0) {
            handleCargarCotizacion(cotizacionInicial);
            if (onClearCotizacionInicial) {
                onClearCotizacionInicial();
            }
        }
    }, [cotizacionInicial, productos]);

    // Clientes filtrados para el buscador
    const clientesFiltrados = useMemo(() => {
        const activos = clientes.filter(c => c.activo !== false);
        if (!busquedaCliente.trim()) return activos;
        const term = busquedaCliente.toLowerCase().trim();
        return activos.filter(c => {
            const doc = (c.numeroDocumento || '').toLowerCase();
            const nombre = getClienteNombre(c).toLowerCase();
            return doc.includes(term) || nombre.includes(term);
        });
    }, [clientes, busquedaCliente]);

    // Detección de duplicado en el modal de nuevo cliente
    const clienteExistenteEnModal = useMemo(() => {
        const num = nuevoCliente.numeroDocumento?.trim();
        if (!num || nuevoCliente.tipoDocumento === 'SIN_DOC') return null;
        return clientes.find(c => c.numeroDocumento?.trim() === num);
    }, [clientes, nuevoCliente.numeroDocumento, nuevoCliente.tipoDocumento]);

    // Cálculo de Retención IGV (3%)
    const clienteSeleccionado = clientes.find(c => c.id === parseInt(clienteId));
    let retencionIgv = 0;
    if (tipoComprobante === 'FACTURA' && total > 700 && clienteSeleccionado?.esAgenteRetencion) {
        retencionIgv = total * 0.03;
    }
    const totalNeto = total - retencionIgv;

    const cantidadTotal = carrito.reduce((sum, item) => sum + (parseFloat(item.cantidad) || 0), 0);

    const handleAddProduct = async (producto) => {
        if (activeItemForAccessory) {
            setCarrito(carrito.map(item => {
                if (item.productoId === activeItemForAccessory) {
                    const accesorios = item.accesorios || [];
                    const accExistente = accesorios.find(a => a.productoId === producto.id);
                    let newAccesorios;
                    if (accExistente) {
                        newAccesorios = accesorios.map(a =>
                            a.productoId === producto.id ? { ...a, cantidad: a.cantidad + item.cantidad, subtotal: (a.cantidad + item.cantidad) * a.precioUnitario } : a
                        );
                    } else {
                        const precio = producto.precioVenta || 0;
                        newAccesorios = [...accesorios, {
                            productoId: producto.id,
                            productoCodigo: producto.codigo,
                            productoNombre: producto.nombreCorto,
                            cantidad: item.cantidad,
                            precioUnitario: precio,
                            subtotal: precio * item.cantidad
                        }];
                    }

                    const comboName = generarNombreCombo(item.productoNombre, newAccesorios);

                    const basePrice = item.precioBase !== undefined ? item.precioBase : item.precioUnitario;
                    const cant = parseFloat(item.cantidad) || 0;
                    const descUnit = parseFloat(item.descuento) || 0;
                    const aumUnit = parseFloat(item.aumento) || 0;
                    const descTotal = cant * descUnit;
                    const baseSubtotal = (cant * (basePrice + aumUnit)) - descTotal;
                    const accTotal = newAccesorios.reduce((s, a) => s + a.subtotal, 0);
                    
                    const totalSubtotal = Math.max(0, baseSubtotal + accTotal);
                    const newUnitPrice = cant > 0 ? (totalSubtotal / cant) : Math.max(0, basePrice + aumUnit - descUnit);

                    return { 
                        ...item, 
                        accesorios: newAccesorios, 
                        productoNombre: comboName, 
                        subtotal: totalSubtotal,
                        precioUnitario: newUnitPrice,
                        precioBase: basePrice
                    };
                }
                return item;
            }));
            setActiveItemForAccessory(null);
            return;
        }

        try {
            const compatibles = esPernoHiltin(producto) ? [] : await getProductosCompatibles(producto.id);
            // Filtrar estrictamente solo accesorios compatibles: Tuerca, Anillo Plano y Anillo de Presión (excluyendo otros pernos)
            const accesoriosValidos = (compatibles || []).filter(c => {
                const nombre = (c.nombreCorto || '').toLowerCase();
                const cat = (c.categoriaNombre || '').toLowerCase();
                const esOtroPerno = nombre.includes('perno') || cat.includes('perno');
                const esAccesorio = cat.includes('tuerca') || cat.includes('arandela') || nombre.includes('tuerca') || nombre.includes('anillo') || nombre.includes('arandela');
                return !esOtroPerno && esAccesorio;
            });

            if (accesoriosValidos.length > 0) {
                const sortedAccesorios = [...accesoriosValidos].sort((a, b) => {
                    const score = (p) => {
                        const n = (p.nombreCorto || '').toLowerCase();
                        if (n.includes('tuerca') && !n.includes('teflon')) return 1;
                        if (n.includes('tuerca') && n.includes('teflon')) return 2;
                        if (n.includes('plano') || n.includes('plana')) return 3;
                        if (n.includes('presion') || n.includes('presión') || n.includes('grower')) return 4;
                        return 5;
                    };
                    return score(a) - score(b);
                });

                setProductoBase(producto);
                setItemEnEdicion(null);
                setCantidadBase(1);
                setCantidadBaseTexto('1');
                setAccesoriosConfigurador(sortedAccesorios.map(c => ({ producto: c, cantidad: 0 })));
                setTipoTuercaConfigurador('hex');
                setShowConfigurador(true);
                return;
            }
        } catch (error) {
            console.error("Error al buscar compatibles", error);
        }

        agregarDirectoAlCarrito(producto);
    };

    const agregarDirectoAlCarrito = (producto, cantidadBase = 1, accesoriosInit = []) => {
        const existente = carrito.find(item => item.productoId === producto.id);
        if (existente) {
            setCarrito(carrito.map(item => {
                if (item.productoId === producto.id) {
                    const newCant = item.cantidad + cantidadBase;
                    const basePrice = item.precioBase !== undefined ? item.precioBase : item.precioUnitario;
                    const descUnit = parseFloat(item.descuento) || 0;
                    const aumUnit = parseFloat(item.aumento) || 0;
                    const descTotal = newCant * descUnit;
                    const baseSub = (newCant * (basePrice + aumUnit)) - descTotal;
                    
                    // Update quantities of accessories based on original ratio
                    const updatedAccs = (item.accesorios || []).map(a => {
                        const originalRatio = item.cantidad ? (a.cantidad / item.cantidad) : 1;
                        const newAccCant = originalRatio * newCant;
                        const accUnitPrice = a.cantidad ? (a.subtotal / a.cantidad) : a.precioUnitario;
                        return { ...a, cantidad: newAccCant, subtotal: newAccCant * accUnitPrice };
                    });
                    const newAccTotal = updatedAccs.reduce((s, a) => s + a.subtotal, 0);

                    const totalSubtotal = Math.max(0, baseSub + newAccTotal);
                    const newUnitPrice = newCant > 0 ? (totalSubtotal / newCant) : Math.max(0, basePrice + aumUnit - descUnit);

                    return { ...item, cantidad: newCant, precioUnitario: newUnitPrice, precioBase: basePrice, subtotal: totalSubtotal, accesorios: updatedAccs, permiteDecimal: item.permiteDecimal, unidadNombre: item.unidadNombre };
                }
                return item;
            }));
        } else {
            const precioVenta = producto.precioVenta || 0;
            const baseSub = precioVenta * cantidadBase;
            const accTotal = accesoriosInit.reduce((s, a) => s + a.subtotal, 0);
            
            const totalSubtotal = baseSub + accTotal;
            const comboUnitPrice = totalSubtotal / cantidadBase;

            const comboName = generarNombreCombo(producto.nombreCorto, accesoriosInit);

            setCarrito([{
                productoId: producto.id,
                productoCodigo: producto.codigo,
                productoNombre: comboName,
                cantidad: cantidadBase,
                permiteDecimal: producto.permiteDecimal || false,
                unidadNombre: producto.unidadNombre || producto.unidad?.nombre || 'Unidad',
                unidadAbreviatura: obtenerAbreviaturaUnidad(producto),
                precioBase: precioVenta,
                precioUnitario: comboUnitPrice,
                aumento: 0,
                descuento: 0,
                subtotal: totalSubtotal,
                accesorios: accesoriosInit
            }, ...carrito]);
        }
    };

    const handleConfirmarConfigurador = () => {
        const accsSeleccionados = accesoriosConfigurador
            .filter(a => a.cantidad > 0)
            .map(a => {
                const precio = a.precioUnitario ?? a.producto.precioVenta ?? 0;
                return {
                    productoId: a.producto.id,
                    productoCodigo: a.producto.codigo,
                    productoNombre: a.producto.nombreCorto,
                    unidadNombre: a.producto.unidadNombre || a.producto.unidad?.nombre || 'Unidad',
                    unidadAbreviatura: obtenerAbreviaturaUnidad(a.producto),
                    cantidad: a.cantidad,
                    precioUnitario: precio,
                    subtotal: precio * a.cantidad
                };
            });
        
        // Validar si algún accesorio seleccionado no cuenta con suficiente stock
        const sinStock = accesoriosConfigurador.find(a => 
            a.cantidad > 0 && 
            a.producto.controlStock !== false && 
            (a.producto.stockActual || 0) < a.cantidad
        );
        if (sinStock) {
            toast.error(`Stock insuficiente para el accesorio: ${sinStock.producto.nombreCorto}. Stock actual: ${sinStock.producto.stockActual || 0}, Cantidad solicitada: ${sinStock.cantidad}`);
            return;
        }

        if (itemEnEdicion) {
            setCarrito(prev => prev.map(item => {
                if (item.productoId !== itemEnEdicion.productoId) return item;
                const precioBase = item.precioBase ?? item.precioUnitario;
                const subtotal = Math.max(0,
                    cantidadBase * (precioBase + (parseFloat(item.aumento) || 0) - (parseFloat(item.descuento) || 0))
                    + accsSeleccionados.reduce((sum, acc) => sum + acc.subtotal, 0)
                );
                return {
                    ...item,
                    cantidad: cantidadBase,
                    precioBase,
                    accesorios: accsSeleccionados,
                    productoNombre: generarNombreCombo(productoBase.nombreCorto, accsSeleccionados),
                    subtotal,
                    precioUnitario: subtotal / cantidadBase
                };
            }));
        } else {
            agregarDirectoAlCarrito(productoBase, cantidadBase, accsSeleccionados);
        }
        setItemEnEdicion(null);
        setShowConfigurador(false);
        setProductoBase(null);
        setCantidadBase(1);
        setCantidadBaseTexto('1');
        setAccesoriosConfigurador([]);
        setTipoTuercaConfigurador('hex');
    };

    const handleUpdateItem = (productoId, field, value) => {
        setCarrito(carrito.map(item => {
            if (item.productoId === productoId) {
                const parsedVal = (field === 'cantidad' || field === 'descuento' || field === 'aumento') 
                    ? (value === '' ? '' : parseFloat(value)) 
                    : value;
                const updated = { ...item, [field]: parsedVal };
                const cant = parseFloat(updated.cantidad) || 0;
                const descUnit = parseFloat(updated.descuento) || 0;
                const aumUnit = parseFloat(updated.aumento) || 0;
                if (field === 'cantidad') {
                    updated.accesorios = (updated.accesorios || []).map(a => {
                        const originalRatio = item.cantidad ? (a.cantidad / item.cantidad) : 1;
                        const newAccCant = originalRatio * cant;
                        const accUnitPrice = a.cantidad ? (a.subtotal / a.cantidad) : a.precioUnitario;
                        return {
                            ...a,
                            cantidad: newAccCant,
                            subtotal: newAccCant * accUnitPrice
                        };
                    });
                }
                const basePrice = updated.precioBase !== undefined ? updated.precioBase : updated.precioUnitario;
                const descTotal = cant * descUnit;
                const baseSub = (cant * (basePrice + aumUnit)) - descTotal;
                const accTotal = (updated.accesorios || []).reduce((s, a) => s + a.subtotal, 0);
                
                updated.subtotal = Math.max(0, baseSub + accTotal);
                updated.precioUnitario = cant > 0 ? (updated.subtotal / cant) : Math.max(0, basePrice + aumUnit - descUnit);
                updated.precioBase = basePrice;
                
                return updated;
            }
            return item;
        }));
    };

    const esPernoEditable = (item) => {
        const producto = productos.find(p => p.id === item.productoId);
        if (esPernoHiltin(producto || item)) return false;
        const nombre = producto?.nombreCorto || item.productoNombre.split(' + ')[0];
        return /\bpernos?\b/i.test(`${nombre} ${producto?.categoriaNombre || ''}`);
    };

    const handleEditarItem = async (item) => {
        if (!esPernoEditable(item)) return;
        try {
            const producto = productos.find(p => p.id === item.productoId);
            const compatibles = await getProductosCompatibles(item.productoId);
            const disponibles = (compatibles || []).filter(p => {
                const descripcion = `${p.nombreCorto || ''} ${p.categoriaNombre || ''}`.toLowerCase();
                return !descripcion.includes('perno') && /tuerca|anillo|arandela/.test(descripcion);
            });
            // Conservar también los accesorios ya vinculados aunque la compatibilidad haya cambiado.
            for (const acc of item.accesorios || []) {
                if (!disponibles.some(p => p.id === acc.productoId)) {
                    disponibles.push(productos.find(p => p.id === acc.productoId) || {
                        id: acc.productoId, codigo: acc.productoCodigo, nombreCorto: acc.productoNombre,
                        precioVenta: acc.precioUnitario, controlStock: false,
                        unidadNombre: acc.unidadNombre, unidadAbreviatura: acc.unidadAbreviatura
                    });
                }
            }
            const score = (p) => {
                const nombre = (p.nombreCorto || '').toLowerCase();
                if (nombre.includes('tuerca')) return nombre.includes('teflon') ? 2 : 1;
                if (/plano|plana/.test(nombre)) return 3;
                if (/presion|presión|grower/.test(nombre)) return 4;
                return 5;
            };
            setAccesoriosConfigurador(disponibles.sort((a, b) => score(a) - score(b)).map(p => {
                const actual = (item.accesorios || []).find(acc => acc.productoId === p.id);
                return {
                    producto: p,
                    cantidad: actual?.cantidad || 0,
                    precioUnitario: actual ? (actual.cantidad ? actual.subtotal / actual.cantidad : actual.precioUnitario) : p.precioVenta
                };
            }));
            setProductoBase({
                ...producto,
                id: item.productoId,
                codigo: producto?.codigo || item.productoCodigo,
                nombreCorto: producto?.nombreCorto || generarNombreCombo(item.productoNombre, []),
                precioVenta: item.precioBase ?? item.precioUnitario
            });
            const cantidad = Math.max(1, parseInt(item.cantidad, 10) || 1);
            setCantidadBase(cantidad);
            setCantidadBaseTexto(String(cantidad));
            setTipoTuercaConfigurador((item.accesorios || []).some(acc =>
                acc.cantidad > 0 && /tuerca.*teflon/i.test(acc.productoNombre)
            ) ? 'teflon' : 'hex');
            setItemEnEdicion(item);
            setShowConfigurador(true);
        } catch (error) {
            console.error('Error al cargar el kit para editar', error);
            toast.error('No se pudieron cargar los accesorios del perno. Intenta nuevamente.');
        }
    };

    const handleBlurMoneyField = (productoId, field) => {
        setCarrito(prev => prev.map(item => {
            if (item.productoId !== productoId) return item;
            const raw = item[field];
            if (raw === '' || raw === undefined || raw === null) return item;
            const num = parseFloat(raw);
            if (isNaN(num) || num === 0) {
                return { ...item, [field]: '' };
            }
            return { ...item, [field]: num.toFixed(2) };
        }));
    };

    const handleRemoveAccessory = (mainId, accId) => {
        setCarrito(carrito.map(item => {
            if (item.productoId === mainId) {
                const newAcc = (item.accesorios || []).filter(a => a.productoId !== accId);
                const basePrice = item.precioBase !== undefined ? item.precioBase : item.precioUnitario;
                const cant = parseFloat(item.cantidad) || 0;
                const descUnit = parseFloat(item.descuento) || 0;
                const aumUnit = parseFloat(item.aumento) || 0;
                const descTotal = cant * descUnit;
                const baseSub = (cant * (basePrice + aumUnit)) - descTotal;
                const accTotal = newAcc.reduce((s, a) => s + a.subtotal, 0);

                const totalSubtotal = Math.max(0, baseSub + accTotal);
                const newUnitPrice = cant > 0 ? (totalSubtotal / cant) : Math.max(0, basePrice + aumUnit - descUnit);

                const newName = generarNombreCombo(item.productoNombre, newAcc);
                return { 
                    ...item, 
                    accesorios: newAcc, 
                    subtotal: totalSubtotal, 
                    precioUnitario: newUnitPrice, 
                    precioBase: basePrice,
                    productoNombre: newName 
                };
            }
            return item;
        }));
    };

    const handleRemoveItem = (productoId) => {
        setCarrito(carrito.filter(item => item.productoId !== productoId));
    };

    const handleLimpiarCarrito = () => {
        if (window.confirm("¿Seguro que deseas vaciar el carrito?")) {
            setCarrito([]);
            setCotizacionOrigen(null);
        }
    };

    const handleSaveCliente = async () => {
        const isSinDoc = nuevoCliente.tipoDocumento === 'SIN_DOC';
        const numDoc = nuevoCliente.numeroDocumento?.trim();

        if (!isSinDoc && !numDoc) {
            toast.warning("Ingrese el número de documento");
            return;
        }

        if (!nuevoCliente.nombreRazonSocial?.trim()) {
            toast.warning("Ingrese el nombre o razón social");
            return;
        }

        // Si ya existe localmente con el mismo RUC/DNI, notificar y seleccionar directamente
        if (!isSinDoc) {
            const existente = clientes.find(c => c.numeroDocumento?.trim() === numDoc);
            if (existente) {
                toast.info(`El ${existente.tipoDocumento} "${numDoc}" ya está registrado a nombre de "${getClienteNombre(existente)}". Ha sido seleccionado.`);
                handleSelectCliente(existente);
                setShowClienteModal(false);
                setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
                setShowDatosOpcionales(false);
                return;
            }
        }

        try {
            const numDocToSave = isSinDoc ? `SD-${Date.now().toString().slice(-6)}` : numDoc;
            const clienteToSave = {
                codigo: numDocToSave,
                tipoPersona: (nuevoCliente.tipoDocumento === 'DNI' || isSinDoc) ? 'PN' : 'PJ',
                tipoDocumento: nuevoCliente.tipoDocumento,
                numeroDocumento: numDocToSave,
                nombres: (nuevoCliente.tipoDocumento === 'DNI' || isSinDoc) ? nuevoCliente.nombreRazonSocial.trim() : null,
                razonSocial: (nuevoCliente.tipoDocumento === 'DNI' || isSinDoc) ? null : nuevoCliente.nombreRazonSocial.trim(),
                direccion: nuevoCliente.direccion?.trim() || null,
                telefono: nuevoCliente.telefono?.trim() || null,
                correo: nuevoCliente.correo?.trim() || null,
                esCliente: true,
                esProveedor: false,
                esAgenteRetencion: false,
                activo: true
            };

            const clienteGuardado = await createSocioNegocio(clienteToSave);
            
            // Actualizar o agregar en la lista local de clientes
            setClientes(prev => {
                const yaEsta = prev.find(c => c.id === clienteGuardado.id);
                if (yaEsta) {
                    return prev.map(c => c.id === clienteGuardado.id ? clienteGuardado : c);
                }
                return [...prev, clienteGuardado];
            });

            handleSelectCliente(clienteGuardado);
            setShowClienteModal(false);
            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
            setShowDatosOpcionales(false);
            toast.success("Cliente guardado y seleccionado exitosamente");
        } catch (error) {
            console.error("Error al crear cliente:", error);
            toast.error("Error al crear cliente: " + (error.response?.data?.message || error.message));
        }
    };

    const handleSearchSunat = async () => {
        const { tipoDocumento, numeroDocumento } = nuevoCliente;
        const numDocTrim = (numeroDocumento || '').trim();
        if (!numDocTrim) return;

        // Comprobar si ya existe en la lista local de clientes
        const yaRegistrado = clientes.find(c => c.numeroDocumento?.trim() === numDocTrim);
        if (yaRegistrado) {
            toast.info(`El ${tipoDocumento} "${numDocTrim}" ya existe en el sistema a nombre de: ${getClienteNombre(yaRegistrado)}`);
            setNuevoCliente(prev => ({
                ...prev,
                nombreRazonSocial: getClienteNombre(yaRegistrado),
                direccion: yaRegistrado.direccion || prev.direccion
            }));
            return;
        }

        setIsSearchingSunat(true);
        try {
            if (tipoDocumento === 'DNI' && numDocTrim.length === 8) {
                const data = await consultarDni(numDocTrim);
                const nombreFormateado = `${data.nombres || ''} ${data.apellidoPaterno || ''} ${data.apellidoMaterno || ''}`.trim() || data.nombreCompleto || '';
                setNuevoCliente(prev => ({
                    ...prev,
                    nombreRazonSocial: nombreFormateado
                }));
                toast.success("Datos obtenidos de RENIEC");
            } else if (tipoDocumento === 'RUC' && numDocTrim.length === 11) {
                const data = await consultarRuc(numDocTrim);
                setNuevoCliente(prev => ({
                    ...prev,
                    nombreRazonSocial: data.razonSocial || data.nombre || '',
                    direccion: data.direccion || ''
                }));
                toast.success(data.origen === 'LOCAL_PADRON_SUNAT' ? "Datos obtenidos de SUNAT (Base Local)" : "Datos obtenidos de SUNAT");
            } else {
                toast.warning(`El ${tipoDocumento} debe tener ${tipoDocumento === 'DNI' ? 8 : 11} dígitos.`);
            }
        } catch (error) {
            toast.error(error.message || 'Error al buscar en SUNAT/RENIEC');
        } finally {
            setIsSearchingSunat(false);
        }
    };

    const handleAddPago = () => {
        // En una versión completa esto soportaría múltiples pagos parciales
        setPagos([{ metodoPago: metodoPago, monto: totalNeto }]);
        setShowPagoModal(false);
    };

    // Dispara la apertura del modal de confirmación previa validación de requisitos
    const handleIniciarVenta = () => {
        if (carrito.length === 0) {
            toast.warning("El carrito está vacío");
            return;
        }

        if (esFacturaBajoMinimo(tipoComprobante, total)) {
            toast.error(MSJ_FACTURA_MINIMO);
            return;
        }

        const clienteSeleccionado = clientes.find(c => c.id === parseInt(clienteId));
        if (tipoComprobante === 'FACTURA' && (!clienteSeleccionado || clienteSeleccionado.tipoDocumento !== 'RUC')) {
            toast.warning("SUNAT: Solo se pueden emitir FACTURAS a clientes con RUC. Por favor, seleccione BOLETA o elija un cliente válido.");
            return;
        }

        if (tipoComprobante === 'BOLETA' && total > 700 && (!clienteSeleccionado || !clienteSeleccionado.numeroDocumento)) {
            toast.warning("SUNAT: Para boletas mayores a S/ 700.00 es obligatorio identificar al cliente con DNI o RUC.");
            return;
        }

        setShowConfirmacionModal(true);
    };

    const handleConfirmarVenta = async (skipCajaCheck = false) => {
        if (carrito.length === 0) {
            toast.warning("El carrito está vacío");
            return;
        }

        if (esFacturaBajoMinimo(tipoComprobante, total)) {
            toast.error(MSJ_FACTURA_MINIMO);
            return;
        }

        const clienteSeleccionado = clientes.find(c => c.id === parseInt(clienteId));
        if (tipoComprobante === 'FACTURA' && (!clienteSeleccionado || clienteSeleccionado.tipoDocumento !== 'RUC')) {
            toast.warning("SUNAT: Solo se pueden emitir FACTURAS a clientes con RUC. Por favor, seleccione BOLETA o elija un cliente válido.");
            return;
        }

        if (tipoComprobante === 'BOLETA' && total > 700 && (!clienteSeleccionado || !clienteSeleccionado.numeroDocumento)) {
            toast.warning("SUNAT: Para boletas mayores a S/ 700.00 es obligatorio identificar al cliente con DNI o RUC.");
            return;
        }

        // Si la caja no está abierta y la venta es al contado/pagada, advertir antes de registrar
        if (!skipCajaCheck && !sesionCaja && condicionPago !== 'CREDITO') {
            setShowConfirmacionModal(false);
            setShowModalCajaCerrada(true);
            return;
        }

        setIsProcesandoVenta(true);
        try {
            // eslint-disable-next-line react-hooks/purity
            const timestamp = Date.now();
            const venta = {
                clienteId: clienteId || null,
                tipoComprobante,
                numeroComprobante: 'TMP-' + timestamp,
                fecha: new Date(timestamp).toISOString(),
                vendedor: 'Vendedor 1',
                observaciones: (observaciones || '').trim() || calcularObservacionSugerida(condicionPago, diasCredito, numeroGuia, tipoComprobante),
                numeroGuia: (numeroGuia || '').trim().toUpperCase() || null,
                ordenCompra: (ordenCompra || '').trim().toUpperCase() || null,
                estadoPago: condicionPago === 'CREDITO' ? 'PENDIENTE' : 'PAGADO',
                fechaVencimiento: condicionPago === 'CREDITO' ? (fechaVencimiento + 'T23:59:59') : null,

                subtotal,
                descuentoTotal,
                igv,
                total,
                montoRetencion: retencionIgv,
                detalles: carrito.map(item => {
                    const cant = parseFloat(item.cantidad) || 0;
                    const descUnit = parseFloat(item.descuento) || 0;
                    const aumUnit = parseFloat(item.aumento) || 0;
                    const descTotal = cant * descUnit;
                    return {
                        ...item,
                        cantidad: cant,
                        descuento: descTotal,
                        subtotal: item.subtotal,
                        precioUnitario: cant > 0 ? (item.subtotal / cant) : Math.max(0, (item.precioBase || item.precioUnitario) + aumUnit - descUnit)
                    };
                }),
                pagos: pagos.length > 0 ? pagos : [{ metodoPago: metodoPago, monto: totalNeto }]
            };

            const ventaResp = await createVenta(venta);
            if (tipoComprobante === 'FACTURA' || tipoComprobante === 'BOLETA') {
                if (ventaResp?.estadoSunat === 'ACEPTADO') {
                    toast.success("¡Venta y Comprobante Aceptados por SUNAT!");
                } else {
                    toast.success("¡Venta registrada con éxito! Sincronizando con SUNAT en segundo plano.");
                }
            } else {
                toast.success("Venta registrada exitosamente");
            }

            // Si proviene de una cotización, marcarla automáticamente como FACTURADA
            if (cotizacionOrigen?.id) {
                try {
                    await cambiarEstadoCotizacion(cotizacionOrigen.id, 'FACTURADA');
                    toast.success(`Cotización ${cotizacionOrigen.numeroDocumento || ''} marcada como FACTURADA`);
                    setCotizacionesAprobadasCount(prev => Math.max(0, prev - 1));
                } catch (cErr) {
                    console.error("Error al actualizar cotización a FACTURADA:", cErr);
                }
                setCotizacionOrigen(null);
            }

            setShowConfirmacionModal(false);
            setCarrito([]);
            setCotizacionOrigen(null);
            setClienteId('');
            setPagos([]);
            setNumeroGuia('');
            setOrdenCompra('');
            setObservaciones('');
            setObservacionModificadaManual(false);
            setMostrarDatosFactura(false);
            setMostrarOrdenCompra(false);
            setPasoActual(1);
            setVentaParaImprimir(ventaResp);
        } catch (error) {
            const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message;
            toast.error("Error al registrar venta: " + errorMsg);
            console.error(error);
        } finally {
            setIsProcesandoVenta(false);
        }
    };

    const handleAbrirCajaYCompletarVenta = async () => {
        setAbriendoCajaPOS(true);
        try {
            const user = JSON.parse(localStorage.getItem('user'));
            const saldo = parseFloat(saldoInicialAperturaPOS || 0);
            const resp = await CajaService.abrirCaja(isNaN(saldo) ? 0 : saldo, user?.id || 1);
            setSesionCaja(resp.data);
            setShowModalCajaCerrada(false);
            toast.success("¡Caja abierta exitosamente!");
            await handleConfirmarVenta(true);
        } catch (error) {
            toast.error("Error al abrir caja: " + (error.response?.data?.message || error.message));
        } finally {
            setAbriendoCajaPOS(false);
        }
    };

    const handleContinuarSinCaja = async () => {
        setShowModalCajaCerrada(false);
        await handleConfirmarVenta(true);
    };

    // Filtro inteligente ultra-rápido para ferretería:
    // Reconoce medidas exactas (ej: 1/4x2 no confunde con 1/2 ni 2 1/2), atributos y códigos
    const productosFiltrados = useMemo(() => {
        return filterAndRankProductos(productos, busquedaProducto);
    }, [productos, busquedaProducto]);

    return (
        <div className="h-full w-full flex flex-col bg-[#f7f7f9] dark:bg-[#0d0d11] overflow-hidden">
            {/* BARRA SUPERIOR FLOTANTE CON CÁPSULA DE 3 PASOS (ESTILO VIDEO MEMBRETE + V18) */}
            <header className="bg-[#f7f7f9]/90 dark:bg-[#0d0d11]/90 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 px-4 lg:px-8 py-3 shrink-0 z-30">
                <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                    {/* Izquierda: Botón Cotizaciones */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowModalCotizaciones(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-[#141418] dark:text-slate-200 border border-slate-200/90 dark:border-slate-800 rounded-full text-xs font-bold transition-all shadow-2xs cursor-pointer"
                            title="Buscar y cargar cotización aprobada"
                        >
                            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span className="hidden sm:inline">Cotizaciones</span>
                            {cotizacionesAprobadasCount > 0 && (
                                <span className="bg-emerald-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black">
                                    {cotizacionesAprobadasCount}
                                </span>
                            )}
                        </button>


                    </div>

                    {/* CENTRO: CÁPSULA DE 3 PASOS ESTILO VIDEO "MEMBRETE" */}
                    <div className="bg-[#141418] dark:bg-[#18181f] p-1.5 rounded-full shadow-[0_12px_30px_rgba(20,20,24,0.2)] border border-white/10 flex items-center gap-1">
                        {[
                            { id: 1, label: '1. Productos', badge: carrito.length > 0 ? carrito.length : null },
                            { id: 2, label: '2. Cliente y Pago', badge: null },
                            { id: 3, label: '3. Comprobante', badge: null }
                        ].map((step) => {
                            const isActive = pasoActual === step.id;
                            return (
                                <button
                                    key={step.id}
                                    type="button"
                                    onClick={() => setPasoActual(step.id)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all duration-300 cursor-pointer ${
                                        isActive
                                            ? 'bg-white text-[#141418] shadow-md scale-[1.02]'
                                            : 'text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    <span className={`w-2 h-2 rounded-full transition-colors ${
                                        isActive ? 'bg-[#9AE600]' : 'bg-zinc-600'
                                    }`} />
                                    <span>{step.label}</span>
                                    {step.badge !== null && (
                                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                                            isActive
                                                ? 'bg-[#141418] text-white'
                                                : 'bg-white/15 text-zinc-200'
                                        }`}>
                                            {step.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Derecha: Estado de Caja + Botón Cerrar */}
                    <div className="flex items-center gap-2.5">
                        {sesionCaja ? (
                            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Turno Activo
                            </span>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setShowModalCajaCerrada(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-xs font-bold transition-colors cursor-pointer"
                                title="Abrir turno de caja"
                            >
                                <AlertCircle className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                                <span>Caja Cerrada</span>
                            </button>
                        )}

                        <button
                            onClick={onBack}
                            className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-500 hover:text-[#141418] dark:hover:text-white border border-slate-200/80 dark:border-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                            title="Salir del Punto de Venta"
                        >
                            <X className="w-4.5 h-4.5" />
                        </button>
                    </div>
                </div>
            </header>

            {/* ÁREA CENTRAL CON TARJETA MORPHING DE 3 ESTILOS (BLOQUE -> TERMINAL -> PAPEL) */}
            <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-5 custom-scrollbar">
                {/* BUSCADOR DE PRODUCTOS FLOTANTE (VISIBLE EN PASO 1 O CUANDO SE BUSCA ACCESORIO) */}
                {(pasoActual === 1 || activeItemForAccessory) && (
                    <div className="max-w-5xl mx-auto mb-5 relative z-30">
                        {activeItemForAccessory && (
                            <div className="mb-3 px-4 py-2.5 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-full flex justify-between items-center text-xs shadow-2xs">
                                <span className="flex items-center gap-2 font-bold">
                                    <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                                    Buscando accesorio compatible para agregar al ítem seleccionado...
                                </span>
                                <button
                                    onClick={() => setActiveItemForAccessory(null)}
                                    className="font-bold bg-white dark:bg-slate-800 px-3 py-1 rounded-full border border-blue-200 dark:border-slate-700 text-[11px] cursor-pointer"
                                >
                                    Cancelar
                                </button>
                            </div>
                        )}

                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                <Search className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                            </div>
                            <input
                                id="searchInputPOS"
                                type="text"
                                className="block w-full pl-13 pr-12 py-3.5 rounded-full bg-white dark:bg-slate-900 shadow-[0_10px_30px_rgba(20,20,24,0.05)] border border-slate-200/90 dark:border-slate-800 placeholder:text-slate-400 focus:ring-4 focus:ring-blue-500/15 focus:border-blue-600 text-sm font-semibold transition-all text-[#141418] dark:text-slate-100 outline-none"
                                placeholder="Buscar producto por código, nombre, abreviatura o medida (Ej: Perno 3/8, Broca 4, Valvula 2)..."
                                value={busquedaProducto}
                                onChange={(e) => setBusquedaProducto(e.target.value)}
                                autoFocus
                            />
                            {busquedaProducto && (
                                <button
                                    type="button"
                                    onClick={() => setBusquedaProducto('')}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                >
                                    <X className="w-4.5 h-4.5" />
                                </button>
                            )}
                        </div>

                        {/* Dropdown de Resultados del Buscador */}
                        {busquedaProducto && (
                            <div className="absolute left-0 right-0 z-50 mt-2 bg-white dark:bg-slate-900 shadow-2xl rounded-[26px] border border-slate-200 dark:border-slate-800 max-h-[58vh] overflow-y-auto custom-scrollbar">
                                {productosFiltrados.length === 0 ? (
                                    <div className="p-8 text-center text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center">
                                        <ShoppingCart className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-2" />
                                        No se encontraron productos coincidentes
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                        {productosFiltrados.slice(0, 12).map(p => {
                                            const uInfo = getUnidadInfo(p);
                                            return (
                                                <li
                                                    key={p.id}
                                                    onClick={() => { handleAddProduct(p); setBusquedaProducto(''); }}
                                                    className="p-3.5 px-5 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer flex justify-between items-center transition-colors group"
                                                >
                                                    <div className="flex items-center gap-3.5">
                                                        <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
                                                            <Tag className="w-4.5 h-4.5" />
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="font-bold text-[#141418] dark:text-slate-100 text-sm">{p.nombreCorto}</span>
                                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-black uppercase tracking-wider ${uInfo.badgeClass}`}>
                                                                    {uInfo.icono} {uInfo.label}
                                                                </span>
                                                            </div>
                                                            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                                                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full text-[11px] font-mono">{p.codigo}</span>
                                                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${p.stockActual > 0 ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
                                                                    Stock: {p.stockActual || 0} {uInfo.abrev}
                                                                </span>
                                                                {(p.atributos || []).slice(0, 4).map((a, i) => (
                                                                    <span key={i} className="bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-[10.5px] font-semibold">
                                                                        {a.valor}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-right flex flex-col items-end shrink-0 pl-3">
                                                        <div className="font-extrabold text-[#141418] dark:text-white text-base leading-tight">
                                                            S/ {(p.precioVenta || 0).toFixed(2)}
                                                        </div>
                                                        <div className="text-[11px] font-semibold text-slate-400">
                                                            / {uInfo.nombre}
                                                        </div>
                                                        <span className="mt-1 px-3 py-1 bg-[#141418] text-white text-[11px] font-bold rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                                            <Plus className="w-3 h-3" /> Añadir
                                                        </span>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        )}

                        {/* Banner de Cotización Vinculada */}
                        {cotizacionOrigen && (
                            <div className="mt-3 px-4 py-2.5 bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-full flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-semibold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                                    <span>
                                        Cotización vinculada: <strong className="font-mono font-extrabold">{cotizacionOrigen.numeroDocumento}</strong>
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCotizacionOrigen(null);
                                        toast.info("Cotización desvinculada del carrito");
                                    }}
                                    className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                                >
                                    Desvincular
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* =========================================================================
                    PASO 1: ESTILO "BLOQUE V18" (ARMADO DE PRODUCTOS CON ODÓMETRO EN VIVO)
                   ========================================================================= */}
                {pasoActual === 1 && (
                    <div className="max-w-5xl mx-auto v18-morph-card bg-white dark:bg-slate-900 rounded-[32px] shadow-[0_20px_60px_rgba(20,20,24,0.06)] border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-in fade-in duration-200">
                        {/* Cabecera Limpia de Productos (Solo Productos) */}
                        <div className="px-6 sm:px-8 py-5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-[#141418] text-white dark:bg-white dark:text-[#141418] flex items-center justify-center font-bold shadow-2xs">
                                    <ShoppingCart className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-[#141418] dark:text-white tracking-tight">
                                        Productos a Vender
                                    </h2>
                                    {carrito.length > 0 && (
                                        <p className="text-xs text-slate-400 font-medium">
                                            {carrito.length} {carrito.length === 1 ? 'ítem agregado' : 'ítems agregados'}
                                        </p>
                                    )}
                                </div>
                            </div>
                            {carrito.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleLimpiarCarrito}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-full text-xs font-bold transition-all cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Vaciar Carrito</span>
                                </button>
                            )}
                        </div>

                        {/* Lista de Ítems Estilo Bloque (con píldoras - 1 + idénticas al video) */}
                        <div className="p-6 sm:p-8">
                            {carrito.length === 0 ? (
                                <div className="py-14 text-center flex flex-col items-center justify-center">
                                    <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                                        <ShoppingCart className="w-7 h-7 text-slate-400" />
                                    </div>
                                    <p className="text-base font-extrabold text-[#141418] dark:text-slate-200">
                                        Carrito listo para vender
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                                        Usa el buscador para añadir productos o carga una cotización aprobada.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setShowModalCotizaciones(true)}
                                        className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[#141418] dark:text-white rounded-full text-xs font-bold transition-all cursor-pointer"
                                    >
                                        <FileText className="w-4 h-4 text-blue-600" />
                                        <span>Cargar Cotización Aprobada</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                                    {carrito.map((item) => {
                                        const itemUInfo = getUnidadInfo(item);
                                        const stockActual = Number(productos.find(p => p.id === item.productoId)?.stockActual || 0);
                                        return (
                                            <div key={item.productoId} className="py-3.5 first:pt-0 last:pb-0 group">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                    {/* Nombre y Código */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-extrabold text-[#141418] dark:text-white text-sm sm:text-base">
                                                                {item.productoNombre}
                                                            </span>
                                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${itemUInfo.badgeClass}`}>
                                                                {itemUInfo.icono} {itemUInfo.label}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                                                            <span className="font-mono">{item.productoCodigo}</span>
                                                            <span>•</span>
                                                            <span className="font-semibold text-slate-500 dark:text-slate-400" title="Producto base + accesorios (no incluye aumento ni descuento)">
                                                                S/ {getPrecioUnitarioConAccesorios(item).toFixed(2)} / {itemUInfo.abrev}
                                                                {getAccesoriosUnitario(item) > 0 && (
                                                                    <span className="ml-1 text-[10px] font-medium text-blue-500 dark:text-blue-400">
                                                                        + S/ {getAccesoriosUnitario(item).toFixed(2)} acc.
                                                                    </span>
                                                                )}
                                                            </span>
                                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${stockActual > 0 ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>
                                                                Stock: {stockActual} {itemUInfo.abrev}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Controles de Cantidad en Píldora (- 1 +) + Aumento/Descuento + Subtotal */}
                                                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 justify-end">
                                                        {/* Aumento / Descuento compactos */}
                                                        <div className="hidden md:flex items-center gap-1.5 text-[11px]">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="0.05"
                                                                value={item.aumento !== undefined && item.aumento !== 0 ? item.aumento : ''}
                                                                placeholder="+Aum"
                                                                onChange={(e) => handleUpdateItem(item.productoId, 'aumento', e.target.value)}
                                                                onBlur={() => handleBlurMoneyField(item.productoId, 'aumento')}
                                                                className="w-16 px-2.5 py-1.5 text-center border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-emerald-600 bg-slate-50 dark:bg-slate-800 outline-none focus:border-emerald-500"
                                                                title="Aumento unitario (S/)"
                                                            />
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="0.05"
                                                                value={item.descuento !== undefined && item.descuento !== 0 ? item.descuento : ''}
                                                                placeholder="-Dscto"
                                                                onChange={(e) => handleUpdateItem(item.productoId, 'descuento', e.target.value)}
                                                                onBlur={() => handleBlurMoneyField(item.productoId, 'descuento')}
                                                                className="w-16 px-2.5 py-1.5 text-center border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-rose-500 bg-slate-50 dark:bg-slate-800 outline-none focus:border-rose-500"
                                                                title="Descuento unitario (S/)"
                                                            />
                                                        </div>

                                                        {/* Píldora (- 1 +) estilo Video Membrete */}
                                                        <div className="inline-flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800 px-1.5 py-1 rounded-full border border-slate-300/80 dark:border-slate-700">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const step = item.permiteDecimal ? 0.5 : 1;
                                                                    const current = parseFloat(item.cantidad) || 0;
                                                                    if (current > step) {
                                                                        handleUpdateItem(item.productoId, 'cantidad', Math.max(step, current - step));
                                                                    }
                                                                }}
                                                                className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center text-[#141418] dark:text-white font-bold text-sm transition-all cursor-pointer"
                                                            >
                                                                −
                                                            </button>
                                                            <input
                                                                type="number"
                                                                min={item.permiteDecimal ? "0.01" : "1"}
                                                                step={item.permiteDecimal ? "0.01" : "1"}
                                                                value={item.cantidad}
                                                                onChange={(e) => handleUpdateItem(item.productoId, 'cantidad', e.target.value)}
                                                                className="w-12 text-center font-extrabold text-[#141418] dark:text-white text-xs bg-transparent outline-none tabular-nums"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const step = item.permiteDecimal ? 0.5 : 1;
                                                                    const current = parseFloat(item.cantidad) || 0;
                                                                    handleUpdateItem(item.productoId, 'cantidad', current + step);
                                                                }}
                                                                className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center text-[#141418] dark:text-white font-bold text-sm transition-all cursor-pointer"
                                                            >
                                                                +
                                                            </button>
                                                        </div>

                                                        {/* Subtotal de la fila */}
                                                        <div className="w-24 text-right font-extrabold text-[#141418] dark:text-white text-sm sm:text-base tabular-nums">
                                                            S/ {item.subtotal.toFixed(2)}
                                                        </div>

                                                        {esPernoEditable(item) && <button
                                                            type="button"
                                                            onClick={() => handleEditarItem(item)}
                                                            className="w-8 h-8 rounded-full text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500"
                                                            title="Editar kit del perno"
                                                            aria-label={`Editar kit de ${item.productoNombre}`}
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>}

                                                        {/* Quitar fila */}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveItem(item.productoId)}
                                                            className="w-8 h-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors cursor-pointer"
                                                            title="Quitar del carrito"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Accesorios vinculados al ítem */}
                                                {item.accesorios && item.accesorios.length > 0 && (
                                                    <div className="mt-2 ml-4 pl-3 border-l-2 border-blue-400 space-y-1">
                                                        {item.accesorios.map(acc => (
                                                            <div key={acc.productoId} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-3 py-1 rounded-full">
                                                                <span>+ {acc.cantidad}x {acc.productoNombre}</span>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="font-bold">S/ {(Number(acc.subtotal) || (Number(acc.precioUnitario) || 0) * (Number(acc.cantidad) || 0)).toFixed(2)}</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRemoveAccessory(item.productoId, acc.productoId)}
                                                                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                                                    >
                                                                        <X className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Subtotales e Impuestos estilo Bloque */}
                            {carrito.length > 0 && (
                                <>
                                    {esFacturaBajoMinimo(tipoComprobante, total) && (
                                        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                                            <span>
                                                <strong>Factura mínima S/ {MIN_FACTURA_SOLES.toFixed(2)}.</strong> Ajusta el monto o cambia el comprobante a BOLETA o NOTA DE VENTA.
                                            </span>
                                        </div>
                                    )}
                                    <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (window.confirm("¿Seguro que deseas vaciar el carrito?")) {
                                                    setCarrito([]);
                                                    setCotizacionOrigen(null);
                                                }
                                            }}
                                            className="text-rose-500 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Vaciar carrito ({carrito.length} ítems)
                                        </button>
                                        <div className="flex flex-wrap items-center gap-5">
                                            <span>Subtotal: <strong className="text-[#141418] dark:text-white">S/ {subtotal.toFixed(2)}</strong></span>
                                            <span>IGV (18%): <strong className="text-[#141418] dark:text-white">S/ {igv.toFixed(2)}</strong></span>
                                            {descuentoTotal > 0 && <span className="text-rose-500 font-bold">Dscto: -S/ {descuentoTotal.toFixed(2)}</span>}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Pie Hero Oscuro con Odómetro Gigante (Estilo Video 00:02) */}
                        <div className="bg-[#141418] text-white px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                            <div>
                                <span className="block text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-1">
                                    Total a Facturar
                                </span>
                                <AnimatedOdometerPrice
                                    value={totalNeto}
                                    className="text-5xl sm:text-6xl text-white"
                                    decimalClassName="text-blue-300"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                {carrito.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setPasoActual(3)}
                                        className="px-5 py-3.5 rounded-full bg-white/10 hover:bg-white/18 text-white text-xs font-bold border border-white/15 transition-all cursor-pointer"
                                    >
                                        Vista Previa Papel
                                    </button>
                                )}
                                <button
                                    type="button"
                                    disabled={carrito.length === 0}
                                    onClick={() => setPasoActual(2)}
                                    className={`px-7 py-4 rounded-full text-sm font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
                                        carrito.length === 0
                                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                            : 'bg-white text-[#141418] hover:bg-blue-50 shadow-[0_10px_25px_rgba(255,255,255,0.15)] active:scale-95'
                                    }`}
                                >
                                    <span>Configurar Cliente y Pago</span>
                                    <ArrowRight className="w-4.5 h-4.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* =========================================================================
                    PASO 2: ESTILO "TERMINAL V18" (CLIENTE SUNAT, CONDICIÓN Y MEDIO DE PAGO)
                   ========================================================================= */}
                {pasoActual === 2 && (
                    <div className="max-w-5xl mx-auto v18-morph-card bg-white dark:bg-slate-900 text-[#141418] dark:text-white rounded-[32px] shadow-[0_20px_60px_rgba(20,20,24,0.08)] border-2 border-[#141418] dark:border-slate-700 overflow-hidden animate-in fade-in duration-200">
                        {/* Barra Superior Estilo Ventana Editorial con borde negro */}
                        <div className="px-6 sm:px-8 py-4 bg-slate-50 dark:bg-slate-800/60 border-b-2 border-[#141418] dark:border-slate-700 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-3 rounded-full bg-[#141418] dark:bg-slate-400" />
                                <span className="w-3 h-3 rounded-full bg-[#141418] dark:bg-slate-400" />
                                <span className="w-3 h-3 rounded-full bg-[#9AE600]" />
                                <span className="ml-3 font-mono text-xs font-bold text-slate-700 dark:text-zinc-300 tracking-wide">
                                    [ {tipoComprobante} · PASO 2: CLIENTE Y CONDICIÓN DE PAGO ]
                                </span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 hidden sm:flex items-center gap-4">
                                <span>EMISIÓN: <strong className="text-[#141418] dark:text-white font-extrabold">{new Date().toLocaleDateString('es-PE')}</strong></span>
                                {condicionPago === 'CREDITO' && (
                                    <span>VENCE: <strong className="text-amber-600 dark:text-amber-400 font-extrabold">{fechaVencimiento}</strong></span>
                                )}
                            </div>
                        </div>

                        {/* SELECTOR PRINCIPAL DE COMPROBANTE EN PASO 2 */}
                        <div className="px-6 sm:px-8 pt-6 sm:pt-8 pb-0">
                            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-slate-500 dark:text-zinc-400 block">
                                        Tipo de Comprobante
                                    </span>
                                </div>
                                <div className="bg-slate-200/80 dark:bg-slate-950 p-1.5 rounded-full border border-slate-300 dark:border-slate-800 flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
                                    {[
                                        { id: 'BOLETA', label: 'Boleta de Venta', icon: FileText },
                                        { id: 'FACTURA', label: 'Factura Electrónica', icon: Building2 },
                                        { id: 'NOTA_VENTA', label: 'Nota de Venta', icon: Receipt }
                                    ].map(tipo => {
                                        const isSelected = tipoComprobante === tipo.id;
                                        const Icon = tipo.icon;
                                        return (
                                            <button
                                                key={tipo.id}
                                                type="button"
                                                onClick={() => {
                                                    setTipoComprobante(tipo.id);
                                                    if (tipo.id === 'FACTURA' && clienteSeleccionado && clienteSeleccionado.tipoDocumento !== 'RUC') {
                                                        toast.warning('Para Factura Electrónica recuerda elegir un cliente con RUC (11 dígitos)');
                                                    }
                                                }}
                                                className={`h-9 px-4 rounded-full text-xs font-bold flex items-center gap-2 transition-all duration-200 cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-md scale-[1.02]'
                                                        : 'text-slate-600 dark:text-zinc-400 hover:text-[#141418] dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                                <span>{tipo.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* COLUMNA IZQUIERDA: RECEPTOR / CLIENTE SUNAT */}
                            <div className="space-y-5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-mono font-bold uppercase tracking-widest text-slate-600 dark:text-zinc-400">
                                        1. Cliente / Receptor ({tipoComprobante})
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
                                            setShowDatosOpcionales(false);
                                            setShowClienteModal(true);
                                        }}
                                        className="v18-beam-button cursor-pointer"
                                        title="Registrar nuevo cliente"
                                    >
                                        <span className="v18-beam-spinner" />
                                        <span className="v18-beam-inner">
                                            <Plus className="w-3.5 h-3.5 text-[#141418] stroke-[3]" />
                                            <span>+ Nuevo Cliente</span>
                                        </span>
                                    </button>
                                </div>

                                {/* Selector Inteligente de Cliente */}
                                <div className="relative" ref={dropdownClienteRef}>
                                    <div
                                        onClick={() => setShowDropdownCliente(!showDropdownCliente)}
                                        className="p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer transition-all flex items-center justify-between gap-3 shadow-2xs"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-10 h-10 rounded-full bg-[#141418] text-white dark:bg-white dark:text-[#141418] flex items-center justify-center font-extrabold text-xs shrink-0 shadow-2xs">
                                                {clienteSeleccionado
                                                    ? (clienteSeleccionado.tipoDocumento === 'RUC' ? <Building2 className="w-4.5 h-4.5" /> : <User className="w-4.5 h-4.5" />)
                                                    : <User className="w-4.5 h-4.5" />}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-extrabold text-[#141418] dark:text-white truncate">
                                                    {getClienteNombre(clienteSeleccionado)}
                                                </div>
                                                <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                                    {clienteSeleccionado
                                                        ? `${clienteSeleccionado.tipoDocumento}: ${clienteSeleccionado.numeroDocumento}`
                                                        : 'Cliente Varios • Clic para buscar por RUC, DNI o Nombre'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {clienteSeleccionado && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleSelectCliente(null);
                                                    }}
                                                    className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-rose-500"
                                                    title="Limpiar cliente"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showDropdownCliente ? 'rotate-180 text-[#141418] dark:text-white' : ''}`} />
                                        </div>
                                    </div>

                                    {showDropdownCliente && (
                                        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 text-[#141418] dark:text-white border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[340px]">
                                            <div className="p-3 border-b border-slate-100 dark:border-slate-800">
                                                <div className="relative">
                                                    <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
                                                    <input
                                                        ref={searchClienteInputRef}
                                                        type="text"
                                                        value={busquedaCliente}
                                                        onChange={(e) => setBusquedaCliente(e.target.value)}
                                                        placeholder="Escribir RUC (11 dígitos), DNI o Razón Social..."
                                                        className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-[#141418] dark:text-white outline-none focus:border-blue-500"
                                                    />
                                                </div>
                                            </div>
                                            <div className="overflow-y-auto max-h-[240px] p-2 space-y-1 custom-scrollbar">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectCliente(null)}
                                                    className="w-full p-2.5 text-left rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs font-bold cursor-pointer"
                                                >
                                                    <span>Cliente Varios (Público General)</span>
                                                    {!clienteId && <Check className="w-4 h-4 text-blue-600" />}
                                                </button>
                                                {clientesFiltrados.length === 0 ? (
                                                    <div className="p-5 text-center">
                                                        <p className="text-xs text-slate-500 mb-2">No se encontró "{busquedaCliente}"</p>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleAbrirModalConBusqueda(busquedaCliente)}
                                                            className="px-4 py-1.5 bg-[#141418] text-white rounded-full text-xs font-bold cursor-pointer"
                                                        >
                                                            + Registrar "{busquedaCliente}"
                                                        </button>
                                                    </div>
                                                ) : (
                                                    clientesFiltrados.map(c => (
                                                        <button
                                                            key={c.id}
                                                            type="button"
                                                            onClick={() => handleSelectCliente(c)}
                                                            className="w-full p-2.5 text-left rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs cursor-pointer"
                                                        >
                                                            <div className="min-w-0 pr-2">
                                                                <div className="font-bold truncate">{getClienteNombre(c)}</div>
                                                                <div className="text-[11px] font-mono text-slate-400">{c.tipoDocumento}: {c.numeroDocumento}</div>
                                                            </div>
                                                            {parseInt(clienteId) === c.id && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                                                        </button>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Aviso si es Factura sin RUC */}
                                {tipoComprobante === 'FACTURA' && (!clienteSeleccionado || clienteSeleccionado.tipoDocumento !== 'RUC') && (
                                    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5">
                                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                                        <span>Para emitir <strong>Factura Electrónica</strong> selecciona o registra un cliente con <strong>RUC (11 dígitos)</strong>.</span>
                                    </div>
                                )}

                                {/* Botón desplegable: Observaciones y Guías */}
                                <div className="pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setShowObservacionesYGuias(!showObservacionesYGuias)}
                                        className={`w-full py-2.5 px-4 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                                            showObservacionesYGuias || numeroGuia || ordenCompra || (observacionModificadaManual && observaciones)
                                                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-[#141418] dark:text-white'
                                                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <FileText className="w-4 h-4 text-slate-400" />
                                            <span>Observaciones y Guías</span>
                                            {(numeroGuia || ordenCompra || (observacionModificadaManual && observaciones)) && (
                                                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" title="Tiene datos ingresados" />
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                            <span>{showObservacionesYGuias ? 'Ocultar' : 'Configurar'}</span>
                                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showObservacionesYGuias ? 'rotate-180' : ''}`} />
                                        </div>
                                    </button>

                                    {showObservacionesYGuias && (
                                        <div className="mt-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-zinc-400 mb-1">N° Guía de Remisión (Opcional)</label>
                                                    <input
                                                        type="text"
                                                        placeholder="Ej. EG07-0001"
                                                        value={numeroGuia}
                                                        onChange={(e) => handleNumeroGuiaChange(e.target.value)}
                                                        className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-[#141418] dark:text-white placeholder-slate-400 outline-none focus:border-[#141418] uppercase"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-zinc-400 mb-1">N° Orden de Compra (Opcional)</label>
                                                    <input
                                                        type="text"
                                                        placeholder="Ej. OC-2026-001"
                                                        value={ordenCompra}
                                                        onChange={(e) => handleOrdenCompraChange(e.target.value)}
                                                        className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-[#141418] dark:text-white placeholder-slate-400 outline-none focus:border-[#141418] uppercase"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-zinc-400 mb-1">Observaciones del Comprobante</label>
                                                <input
                                                    type="text"
                                                    placeholder="Observaciones para el PDF / SUNAT..."
                                                    value={observaciones}
                                                    onChange={(e) => handleObservacionesChange(e.target.value)}
                                                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-[#141418] dark:text-white placeholder-slate-400 outline-none focus:border-[#141418]"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* COLUMNA DERECHA: CONDICIÓN Y MEDIO DE PAGO */}
                            <div className="space-y-5">
                                <label className="block text-xs font-mono font-bold uppercase tracking-widest text-slate-600 dark:text-zinc-400">
                                    2. Condición y Medio de Pago
                                </label>

                                {/* Selector Al Contado vs A Crédito */}
                                <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-full border border-slate-200 dark:border-slate-700">
                                    {[
                                        { id: 'CONTADO', label: 'Al Contado' },
                                        { id: 'CREDITO', label: 'A Crédito' }
                                    ].map(cond => (
                                        <button
                                            key={cond.id}
                                            type="button"
                                            onClick={() => setCondicionPago(cond.id)}
                                            className={`h-9.5 rounded-full text-xs font-extrabold flex items-center justify-center transition-all cursor-pointer ${
                                                condicionPago === cond.id
                                                    ? 'bg-[#141418] text-white dark:bg-white dark:text-[#141418] shadow-sm'
                                                    : 'text-slate-600 dark:text-zinc-400 hover:text-[#141418] dark:hover:text-white'
                                            }`}
                                        >
                                            {cond.label}
                                        </button>
                                    ))}
                                </div>

                                {condicionPago === 'CONTADO' ? (
                                    <div className="grid grid-cols-2 gap-3">
                                        {[
                                            { 
                                                id: 'EFECTIVO', 
                                                label: 'Efectivo', 
                                                desc: 'Caja física', 
                                                img: efectivoImg 
                                            },
                                            { 
                                                id: 'TRANSFERENCIA', 
                                                label: 'BCP Transf.', 
                                                desc: 'Cuenta bancaria', 
                                                img: bcpImg 
                                            },
                                            { 
                                                id: 'YAPE', 
                                                label: 'Yape', 
                                                desc: 'Billetera móvil', 
                                                img: yapeImg 
                                            },
                                            { 
                                                id: 'PLIN', 
                                                label: 'Plin', 
                                                desc: 'Billetera móvil', 
                                                img: plinImg 
                                            }
                                        ].map((m) => {
                                            const isSelected = metodoPago === m.id;
                                            return (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => setMetodoPago(m.id)}
                                                    className={`h-16 px-4 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-purple-50/70 dark:bg-purple-950/30 border-2 border-[#9AE600] shadow-sm ring-2 ring-purple-500/15'
                                                            : 'bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                    }`}
                                                >
                                                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 p-1 flex items-center justify-center shrink-0 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                                                        <img src={m.img} alt={m.label} className="w-full h-full object-contain rounded-lg" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-xs font-extrabold text-[#141418] dark:text-white truncate">{m.label}</div>
                                                        <div className="text-[10.5px] text-slate-500 dark:text-zinc-400 truncate">{m.desc}</div>
                                                    </div>
                                                    {isSelected && (
                                                        <div className="w-5 h-5 rounded-full bg-[#9ae600] text-[#141418] flex items-center justify-center shrink-0 shadow-2xs">
                                                            <Check className="w-3 h-3 stroke-[3]" />
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-amber-800 dark:text-amber-300">Plazo de Crédito:</span>
                                            <div className="flex gap-1.5">
                                                {[2, 7, 15, 30].map(d => (
                                                    <button
                                                        key={d}
                                                        type="button"
                                                        onClick={() => handleDiasCreditoChange(d)}
                                                        className={`h-8 px-3.5 rounded-full text-xs font-extrabold cursor-pointer transition-all ${
                                                            parseInt(diasCredito, 10) === d
                                                                ? 'bg-amber-500 text-white shadow-xs'
                                                                : 'bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/50 hover:bg-amber-100/60'
                                                        }`}
                                                    >
                                                        {d}d
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between pt-2 border-t border-amber-200 dark:border-amber-800/30 text-xs">
                                            <span className="text-slate-600 dark:text-zinc-300 font-medium">Fecha de vencimiento:</span>
                                            <input
                                                type="date"
                                                value={fechaVencimiento}
                                                onChange={(e) => handleFechaVencimientoChange(e.target.value)}
                                                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800/50 text-[#141418] dark:text-white font-mono text-xs outline-none"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Pie con Odómetro y Paso 3 (Sin botón de Emitir Directo) */}
                        <div className="px-6 sm:px-8 py-5 bg-slate-50 dark:bg-slate-800/50 border-t-2 border-[#141418] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-5">
                                <button
                                    type="button"
                                    onClick={() => setPasoActual(1)}
                                    className="h-11 px-5 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#141418] dark:text-white border border-slate-300 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                                >
                                    ← 1. Productos
                                </button>
                                <div>
                                    <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400">TOTAL</span>
                                    <AnimatedOdometerPrice value={totalNeto} className="text-3xl sm:text-4xl text-[#141418] dark:text-white" decimalClassName="text-slate-500 dark:text-slate-400" />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setPasoActual(3)}
                                className="h-12 px-7 rounded-full bg-[#141418] hover:bg-black text-white dark:bg-white dark:text-[#141418] text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all cursor-pointer"
                            >
                                <span>Ver Comprobante (Paso 3)</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}

                {pasoActual === 3 && (
                    <div className="max-w-2xl mx-auto pb-8 animate-in fade-in duration-200">
                        <div className="v18-morph-card bg-white dark:bg-[#18181c] text-[#141418] dark:text-white rounded-t-[28px] shadow-[0_25px_70px_rgba(20,20,24,0.12)] border border-b-0 border-slate-200/90 dark:border-white/10 p-7 sm:p-10">
                            {/* Cabecera Editorial igual que el modo "Papel" del video (00:00 y 00:07) */}
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-[#141418] dark:text-white">
                                        {tipoComprobante === 'FACTURA' ? 'Factura.' : tipoComprobante === 'BOLETA' ? 'Boleta.' : 'Nota.'}
                                    </h2>
                                    <div className="flex flex-wrap items-center gap-2 mt-3">
                                        <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 text-xs font-bold">
                                            {new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </span>
                                        <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold">
                                            {condicionPago === 'CONTADO' ? `Contado · ${metodoPago}` : `Crédito · ${diasCredito} días`}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right font-mono">
                                    <span className="text-xs font-bold text-slate-400 uppercase block">Serie SUNAT</span>
                                    <span className="text-sm font-extrabold text-[#141418] dark:text-white">
                                        {tipoComprobante === 'FACTURA' ? 'F001' : tipoComprobante === 'BOLETA' ? 'B001' : 'NV01'}
                                    </span>
                                </div>
                            </div>

                            {/* Bloque Emisor y Receptor con bordes punteados como en el video */}
                            <div className="my-6 py-4 border-y border-dashed border-slate-300 dark:border-zinc-700 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">Emisor</span>
                                    <p className="font-extrabold text-sm text-[#141418] dark:text-white mt-0.5">Ferretería Demo</p>
                                    <p className="text-slate-500 dark:text-zinc-400 mt-0.5">Comprobante Electrónico SUNAT</p>
                                </div>
                                <div className="flex items-start justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">Cliente</span>
                                        <p className="font-extrabold text-sm text-[#141418] dark:text-white mt-0.5">
                                            {getClienteNombre(clienteSeleccionado)}
                                        </p>
                                        <p className="text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                                            {clienteSeleccionado ? `${clienteSeleccionado.tipoDocumento}: ${clienteSeleccionado.numeroDocumento}` : 'Sin documento nominal'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setPasoActual(2)}
                                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-[11px] font-bold cursor-pointer"
                                    >
                                        Editar
                                    </button>
                                </div>
                            </div>

                            {/* Tabla de Conceptos del Membrete (permite ajustar - 1 + en vivo como en el video) */}
                            <div className="divide-y divide-slate-200/70 dark:divide-zinc-800">
                                {carrito.map((item) => {
                                    const uInfo = getUnidadInfo(item);
                                    return (
                                        <div key={item.productoId} className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
                                            <div className="flex-1 min-w-0 pr-2">
                                                <div className="font-bold text-[#141418] dark:text-white truncate">
                                                    {item.productoNombre}
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono">
                                                    S/ {item.precioUnitario.toFixed(2)} c/u ({uInfo.abrev})
                                                </div>
                                            </div>

                                            {/* Píldora (- 1 +) en vivo */}
                                            <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const step = item.permiteDecimal ? 0.5 : 1;
                                                        const current = parseFloat(item.cantidad) || 0;
                                                        if (current > step) handleUpdateItem(item.productoId, 'cantidad', Math.max(step, current - step));
                                                    }}
                                                    className="w-5 h-5 rounded-full hover:bg-white dark:hover:bg-zinc-700 font-bold text-xs cursor-pointer"
                                                >
                                                    −
                                                </button>
                                                <span className="font-extrabold tabular-nums px-1">{item.cantidad}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const step = item.permiteDecimal ? 0.5 : 1;
                                                        const current = parseFloat(item.cantidad) || 0;
                                                        handleUpdateItem(item.productoId, 'cantidad', current + step);
                                                    }}
                                                    className="w-5 h-5 rounded-full hover:bg-white dark:hover:bg-zinc-700 font-bold text-xs cursor-pointer"
                                                >
                                                    +
                                                </button>
                                            </div>

                                            <div className="w-24 text-right font-extrabold tabular-nums">
                                                S/ {item.subtotal.toFixed(2)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Subtotal e Impuestos */}
                            <div className="mt-5 pt-4 border-t border-dashed border-slate-300 dark:border-zinc-700 space-y-2 text-xs text-slate-500 dark:text-zinc-400">
                                <div className="flex justify-between">
                                    <span>Subtotal (Op. Gravada)</span>
                                    <span className="font-bold text-[#141418] dark:text-white">S/ {subtotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Impuesto IGV (18%)</span>
                                    <span className="font-bold text-[#141418] dark:text-white">S/ {igv.toFixed(2)}</span>
                                </div>
                                {retencionIgv > 0 && (
                                    <div className="flex justify-between text-rose-500 font-bold">
                                        <span>Retención IGV (3%)</span>
                                        <span>- S/ {retencionIgv.toFixed(2)}</span>
                                    </div>
                                )}
                            </div>

                            {/* Pie de Factura Papel con Odómetro Gigante y Botón Píldora #141418 (Video 00:00 / 00:07) */}
                            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                                <div>
                                    <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        Total
                                    </span>
                                    <AnimatedOdometerPrice
                                        value={totalNeto}
                                        className="text-5xl text-[#141418] dark:text-white"
                                        decimalClassName="text-blue-600 dark:text-blue-400"
                                    />
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setPasoActual(2)}
                                        className="px-4 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-xs font-bold cursor-pointer"
                                    >
                                        ← Atrás
                                    </button>
                                    <button
                                        type="button"
                                        disabled={carrito.length === 0 || isProcesandoVenta}
                                        onClick={() => handleConfirmarVenta(false)}
                                        className="px-7 py-4 rounded-full bg-[#141418] hover:bg-zinc-800 dark:bg-[#9ae600] dark:hover:bg-[#b3f000] text-white dark:text-[#141418] text-sm font-extrabold flex items-center gap-2.5 shadow-[0_12px_30px_rgba(20,20,24,0.28)] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                                    >
                                        {isProcesandoVenta ? (
                                            <Loader2 className="w-4.5 h-4.5 animate-spin" />
                                        ) : (
                                            <Check className="w-4.5 h-4.5" />
                                        )}
                                        <span>{isProcesandoVenta ? 'Emitiendo...' : 'Emitir Comprobante / PDF'}</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Borde Dentado de Recibo / Papel (idéntico al video 00:00 y 00:07) */}
                        <div className="v18-receipt-tooth" />
                    </div>
                )}
            </div>

                        {/* Modal Nuevo Cliente */}
            {showClienteModal && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50 shrink-0">
                            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight">Nuevo Cliente</h2>
                            <button onClick={() => setShowClienteModal(false)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-xl transition-colors shadow-sm border border-slate-200 dark:border-slate-700">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
                            {/* Alerta si el cliente ya existe en el sistema */}
                            {clienteExistenteEnModal && (
                                <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl flex items-start justify-between gap-3 text-xs animate-in fade-in duration-200">
                                    <div className="flex items-start gap-2.5 min-w-0">
                                        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                        <div className="min-w-0">
                                            <span className="font-bold text-amber-900 dark:text-amber-300">¡Este {nuevoCliente.tipoDocumento} ya está registrado!</span>
                                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-0.5 truncate">
                                                {getClienteNombre(clienteExistenteEnModal)}
                                            </p>
                                            <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 font-mono">
                                                N° Doc: {clienteExistenteEnModal.numeroDocumento}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            handleSelectCliente(clienteExistenteEnModal);
                                            setShowClienteModal(false);
                                            toast.info(`Cliente "${getClienteNombre(clienteExistenteEnModal)}" seleccionado.`);
                                        }}
                                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs whitespace-nowrap shrink-0 shadow-sm transition-all active:scale-95 cursor-pointer"
                                    >
                                        Seleccionar
                                    </button>
                                </div>
                            )}

                            <div className="grid grid-cols-3 gap-4">
                                <div className="col-span-1">
                                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Tipo Doc.</label>
                                    <select
                                        value={nuevoCliente.tipoDocumento}
                                        onChange={(e) => {
                                            const tipo = e.target.value;
                                            const max = tipo === 'RUC' ? 11 : (tipo === 'DNI' ? 8 : null);
                                            const numero = max != null ? (nuevoCliente.numeroDocumento || '').slice(0, max) : '';
                                            setNuevoCliente({ ...nuevoCliente, tipoDocumento: tipo, numeroDocumento: numero });
                                        }}
                                        className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
                                    >
                                        <option value="DNI">DNI</option>
                                        <option value="RUC">RUC</option>
                                        <option value="SIN_DOC">Solo Nombre (Sin Doc)</option>
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">N° Documento</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            value={nuevoCliente.tipoDocumento === 'SIN_DOC' ? 'Autogenerado' : nuevoCliente.numeroDocumento}
                                            disabled={nuevoCliente.tipoDocumento === 'SIN_DOC'}
                                            maxLength={maxDigitosDocumento || undefined}
                                            onChange={(e) => {
                                                const soloDigitos = e.target.value.replace(/\D/g, '');
                                                const limitado = maxDigitosDocumento != null ? soloDigitos.slice(0, maxDigitosDocumento) : soloDigitos;
                                                setNuevoCliente({ ...nuevoCliente, numeroDocumento: limitado });
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleSearchSunat();
                                                }
                                            }}
                                            placeholder={nuevoCliente.tipoDocumento === 'RUC' ? '20XXXXXXXXX' : (nuevoCliente.tipoDocumento === 'DNI' ? '8 dígitos' : '')}
                                            className={`w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl outline-none focus:ring-4 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all disabled:opacity-50 ${
                                                documentoIncompleto
                                                    ? 'border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/10'
                                                    : documentoCompleto
                                                        ? 'border-emerald-500 dark:border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/10'
                                                        : 'border-slate-200 dark:border-slate-700 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/10'
                                            }`}
                                        />
                                        <button 
                                            type="button"
                                            onClick={handleSearchSunat}
                                            disabled={isSearchingSunat || !nuevoCliente.numeroDocumento || nuevoCliente.tipoDocumento === 'SIN_DOC' || (maxDigitosDocumento != null && !documentoCompleto)}
                                            className="px-4 bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800 text-blue-600 dark:text-blue-400 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/50 hover:border-blue-200 dark:hover:border-blue-700 disabled:opacity-50 flex items-center justify-center shrink-0 transition-all shadow-sm cursor-pointer"
                                            title="Buscar en SUNAT/RENIEC o local"
                                        >
                                            {isSearchingSunat ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                                        </button>
                                    </div>
                                    {maxDigitosDocumento != null && (
                                        <p className={`mt-1.5 text-[11px] font-semibold ${
                                            documentoIncompleto
                                                ? 'text-rose-600 dark:text-rose-400'
                                                : documentoCompleto
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-slate-400 dark:text-slate-500'
                                        }`}>
                                            {documentoIncompleto
                                                ? `Faltan ${maxDigitosDocumento - digitosDocumento} ${maxDigitosDocumento - digitosDocumento === 1 ? 'dígito' : 'dígitos'} (${digitosDocumento}/${maxDigitosDocumento})`
                                                : documentoCompleto
                                                    ? `${nuevoCliente.tipoDocumento} completo (${digitosDocumento}/${maxDigitosDocumento})`
                                                    : `${maxDigitosDocumento} dígitos requeridos`}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Nombre o Razón Social</label>
                                <input
                                    type="text"
                                    value={nuevoCliente.nombreRazonSocial}
                                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombreRazonSocial: e.target.value })}
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Dirección (Opcional)</label>
                                <input
                                    type="text"
                                    value={nuevoCliente.direccion}
                                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all"
                                />
                            </div>
                            <div>
                                <button
                                    type="button"
                                    onClick={() => setShowDatosOpcionales(v => !v)}
                                    className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer"
                                >
                                    <span className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                                        <User className="w-4 h-4" /> Datos de contacto
                                        <span className="text-[10px] lowercase font-normal tracking-normal text-slate-400">(opcional)</span>
                                    </span>
                                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${showDatosOpcionales ? 'rotate-180' : ''}`} />
                                </button>
                            </div>
                            {showDatosOpcionales && (
                                <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Teléfono / WhatsApp</label>
                                        <input
                                            type="text"
                                            placeholder="Ej: 999000111"
                                            value={nuevoCliente.telefono}
                                            onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                                            className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">
                                            Correo(s) Electrónico(s) <span className="text-[10px] lowercase font-normal">(o varios con coma)</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="correo1@empresa.com, correo2@empresa.com"
                                            value={nuevoCliente.correo}
                                            onChange={(e) => setNuevoCliente({ ...nuevoCliente, correo: e.target.value })}
                                            className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 text-sm font-medium text-slate-700 dark:text-slate-200 transition-all"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-6 py-5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 shrink-0">
                            <button onClick={() => setShowClienteModal(false)} className="px-5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-all text-sm">Cancelar</button>
                            <button onClick={handleSaveCliente} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-bold flex items-center gap-2 shadow-md shadow-blue-600/20 transition-all text-sm">
                                <Save className="w-4 h-4" /> Guardar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Pagos */}
            {showPagoModal && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
                            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight">Medio de Pago</h2>
                            <button onClick={() => setShowPagoModal(false)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 p-2 rounded-xl transition-colors shadow-sm border border-slate-200 dark:border-slate-700">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-6 space-y-6 text-center">
                            <div>
                                <div className="text-sm font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Monto a Cobrar</div>
                                <div className="text-5xl font-bold text-blue-600 dark:text-blue-400 tracking-tighter">S/ {total.toFixed(2)}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { id: 'EFECTIVO', label: 'EFECTIVO', img: '/img/pagos/efectivo.png' },
                                    { id: 'TRANSFERENCIA', label: 'TRANSFERENCIA', img: '/img/pagos/bcp.png' },
                                    { id: 'YAPE', label: 'YAPE', img: '/img/pagos/yape.png' },
                                    { id: 'PLIN', label: 'PLIN', img: '/img/pagos/plin.png' }
                                ].map(metodo => {
                                    return (
                                        <button
                                            key={metodo.id}
                                            onClick={() => setMetodoPago(metodo.id)}
                                            className={`py-3 flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 font-bold transition-all ${metodoPago === metodo.id
                                                    ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-600 dark:border-blue-500 text-blue-700 dark:text-blue-400 shadow-sm shadow-blue-600/10'
                                                    : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-200 dark:hover:border-slate-600'
                                                }`}
                                        >
                                            <img src={metodo.img} alt={metodo.label} className="w-8 h-8 object-contain mb-0.5 drop-shadow-sm rounded" />
                                            <span className="text-[11px] uppercase tracking-wider">{metodo.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="px-6 py-5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
                            <button onClick={handleAddPago} className="w-full py-3.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-bold shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all">
                                Confirmar y Continuar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Configurador Inteligente */}
            {showConfigurador && productoBase && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-6 bg-black text-white flex justify-between items-center shrink-0 relative overflow-hidden">
                            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
                            <div className="relative z-10">
                                <h2 className="text-xl font-bold flex items-center gap-2 tracking-tight">
                                    <ShoppingCart className="w-5 h-5 text-blue-200" />
                                    {itemEnEdicion ? 'Editar Kit del Perno' : 'Configurador de Kit'}
                                </h2>
                                <p className="text-blue-200 text-sm mt-1 font-medium">{itemEnEdicion ? 'Agrega, quita o cambia los accesorios de este perno' : 'Agrega accesorios compatibles rápidamente'}</p>
                            </div>
                            <button onClick={() => { setShowConfigurador(false); setItemEnEdicion(null); }} aria-label="Cerrar configurador" className="relative z-10 text-blue-200 hover:text-white transition-colors bg-white/10 hover:bg-white/20 p-2.5 rounded-xl backdrop-blur-sm">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                            {/* Producto Base */}
                            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 mb-6 shadow-sm">
                                <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-3">Producto Base</div>
                                <div className="flex justify-between items-center">
                                    <div className="flex-1 pr-4">
                                        <div className="font-bold text-slate-800 dark:text-slate-100 text-lg">{productoBase.nombreCorto}</div>
                                        <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">{productoBase.codigo}</div>
                                        <div className="text-sm text-blue-600 dark:text-blue-400 font-bold mt-1">S/ {(productoBase.precioVenta || 0).toFixed(2)} c/u</div>
                                    </div>
                                    <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 rounded-xl p-1.5 border border-slate-100 dark:border-slate-800 shadow-inner">
                                        <button 
                                            onClick={() => {
                                                if (cantidadBase > 1) {
                                                    const n = cantidadBase - 1;
                                                    setCantidadBase(n);
                                                    setCantidadBaseTexto(String(n));
                                                }
                                            }}
                                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-rose-600 dark:hover:text-rose-400 transition-colors active:scale-95 shadow-sm shrink-0 font-bold"
                                        >
                                            -
                                        </button>
                                        <input 
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            maxLength={6}
                                            value={cantidadBaseTexto}
                                            onChange={(e) => {
                                                const raw = e.target.value.replace(/[^0-9]/g, '');
                                                setCantidadBaseTexto(raw);
                                                if (raw !== '') {
                                                    const val = parseInt(raw, 10);
                                                    if (!isNaN(val) && val >= 1) setCantidadBase(val);
                                                }
                                            }}
                                            onBlur={() => {
                                                const val = Math.max(1, parseInt(cantidadBaseTexto, 10) || 1);
                                                setCantidadBase(val);
                                                setCantidadBaseTexto(String(val));
                                            }}
                                            onFocus={(e) => e.target.select()}
                                            className="w-12 text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent outline-none focus:ring-2 focus:ring-blue-500 rounded"
                                        />
                                        <button 
                                            onClick={() => {
                                                const n = cantidadBase + 1;
                                                setCantidadBase(n);
                                                setCantidadBaseTexto(String(n));
                                            }}
                                            className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition-colors active:scale-95 shadow-sm shrink-0 font-bold"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Accesorios */}
                            <div className="flex items-center justify-between mb-4 pl-1 flex-wrap gap-2">
                                <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <Plus className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                                    Accesorios Compatibles
                                </h3>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAccesoriosConfigurador(accesoriosConfigurador.map(acc => {
                                                const n = (acc.producto?.nombreCorto || '').toLowerCase();
                                                if (n.includes('tuerca')) {
                                                    return { ...acc, cantidad: n.includes('teflon') ? 0 : cantidadBase };
                                                }
                                                return { ...acc, cantidad: cantidadBase };
                                            }));
                                            setTipoTuercaConfigurador('hex');
                                        }}
                                        className="text-xs font-bold text-blue-700 dark:text-blue-300 hover:text-white bg-blue-100/80 hover:bg-blue-600 dark:bg-blue-900/40 dark:hover:bg-blue-600 px-3 py-1.5 rounded-xl transition-all border border-blue-300/80 dark:border-blue-700/80 flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                                        title="Armar con Tuerca Hexagonal estándar (1 tuerca hex, 1 plano, 1 presión)"
                                    >
                                        <CheckSquare className="w-3.5 h-3.5" />
                                        <span>⚡ Kit Estándar ({cantidadBase})</span>
                                    </button>
                                    {accesoriosConfigurador.some(a => (a.producto?.nombreCorto || '').toLowerCase().includes('teflon')) && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAccesoriosConfigurador(accesoriosConfigurador.map(acc => {
                                                    const n = (acc.producto?.nombreCorto || '').toLowerCase();
                                                    if (n.includes('tuerca')) {
                                                        return { ...acc, cantidad: n.includes('teflon') ? cantidadBase : 0 };
                                                    }
                                                    return { ...acc, cantidad: cantidadBase };
                                                }));
                                                setTipoTuercaConfigurador('teflon');
                                            }}
                                            className="text-xs font-bold text-purple-700 dark:text-purple-300 hover:text-white bg-purple-100/80 hover:bg-purple-600 dark:bg-purple-900/40 dark:hover:bg-purple-600 px-3 py-1.5 rounded-xl transition-all border border-purple-300/80 dark:border-purple-700/80 flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                                            title="Armar con Tuerca Teflón de seguridad (1 tuerca teflón, 1 plano, 1 presión)"
                                        >
                                            <ShieldCheck className="w-3.5 h-3.5" />
                                            <span>🛡️ Kit Teflón ({cantidadBase})</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-3">
                                {(() => {
                                    const nombreAcc = (acc) => (acc?.producto?.nombreCorto || '').toLowerCase();
                                    const esTuerca = (acc) => nombreAcc(acc).includes('tuerca');
                                    const esTeflon = (acc) => esTuerca(acc) && nombreAcc(acc).includes('teflon');
                                    const existeTeflon = accesoriosConfigurador.some(esTeflon);
                                    const tipoActivo = tipoTuercaConfigurador === 'teflon' && existeTeflon ? 'teflon' : 'hex';

                                    const seleccionarTipoTuerca = (tipo) => {
                                        setTipoTuercaConfigurador(tipo);
                                        setAccesoriosConfigurador(prev => {
                                            const cantidadActual = prev
                                                .filter(a => esTuerca(a) && (parseFloat(a.cantidad) || 0) > 0)
                                                .reduce((max, a) => Math.max(max, parseFloat(a.cantidad) || 0), 0);
                                            return prev.map(a => {
                                                if (esTeflon(a)) return { ...a, cantidad: tipo === 'teflon' ? cantidadActual : 0 };
                                                if (esTuerca(a)) return { ...a, cantidad: tipo === 'hex' ? cantidadActual : 0 };
                                                return a;
                                            });
                                        });
                                    };

                                    return accesoriosConfigurador.map((acc, index) => {
                                        const esTeflonItem = esTeflon(acc);
                                        const esHexItem = esTuerca(acc) && !esTeflonItem;
                                        if ((esTeflonItem && tipoActivo !== 'teflon') || (esHexItem && tipoActivo === 'teflon')) return null;

                                        return (
                                    <div key={acc.producto.id} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex justify-between items-center shadow-sm hover:border-blue-300 dark:hover:border-blue-700 transition-colors group">
                                        <div className="flex-1 pr-4">
                                            <div className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors flex items-center gap-2 flex-wrap">
                                                <span>{acc.producto.nombreCorto}</span>
                                                {(esHexItem || esTeflonItem) && existeTeflon ? (
                                                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px] font-extrabold uppercase tracking-wider">
                                                        <button
                                                            type="button"
                                                            onClick={() => seleccionarTipoTuerca('hex')}
                                                            className={`px-2 py-1 transition-colors ${tipoActivo === 'hex' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                                        >
                                                            Hex
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => seleccionarTipoTuerca('teflon')}
                                                            className={`px-2 py-1 transition-colors ${tipoActivo === 'teflon' ? 'bg-purple-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                                        >
                                                            Teflón
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {esHexItem && (
                                                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 rounded border border-blue-200 dark:border-blue-800">
                                                                Tuerca Estándar
                                                            </span>
                                                        )}
                                                        {esTeflonItem && (
                                                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 rounded border border-purple-200 dark:border-purple-800 flex items-center gap-1">
                                                                <ShieldCheck className="w-3 h-3 text-purple-600" />
                                                                Tuerca Teflón / Seguridad
                                                            </span>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className="text-sm text-blue-600 dark:text-blue-400 font-bold">
                                                    + S/ {(acc.precioUnitario ?? acc.producto.precioVenta ?? 0).toFixed(2)} c/u
                                                </span>
                                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                                    (acc.producto.stockActual || 0) > 0 
                                                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50" 
                                                        : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50"
                                                }`}>
                                                    {(acc.producto.stockActual || 0) > 0 ? `Stock: ${acc.producto.stockActual} ${getUnidadInfo(acc.producto).abrev}` : "Sin stock (0)"}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 rounded-xl p-1.5 border border-slate-100 dark:border-slate-800 shadow-inner">
                                            <button 
                                                onClick={() => {
                                                    const newAccs = [...accesoriosConfigurador];
                                                    if(newAccs[index].cantidad > 0) newAccs[index].cantidad--;
                                                    setAccesoriosConfigurador(newAccs);
                                                }}
                                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-rose-600 dark:hover:text-rose-400 transition-colors active:scale-95 shadow-sm shrink-0 font-bold"
                                            >
                                                -
                                            </button>
                                            <input 
                                                type="number" 
                                                min="0" 
                                                value={acc.cantidad}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    const newAccs = [...accesoriosConfigurador];
                                                    newAccs[index].cantidad = isNaN(val) || val < 0 ? 0 : val;
                                                    setAccesoriosConfigurador(newAccs);
                                                }}
                                                className="w-10 text-center font-bold text-slate-800 dark:text-slate-200 bg-transparent outline-none focus:ring-2 focus:ring-blue-500 rounded"
                                                style={{ MozAppearance: 'textfield', WebkitAppearance: 'none' }}
                                            />
                                            <button 
                                                onClick={() => {
                                                    const newAccs = [...accesoriosConfigurador];
                                                    const isCurrentTeflon = (newAccs[index].producto?.nombreCorto || '').toLowerCase().includes('teflon');
                                                    const isCurrentHex = (newAccs[index].producto?.nombreCorto || '').toLowerCase().includes('tuerca') && !isCurrentTeflon;

                                                    if (newAccs[index].cantidad === 0) {
                                                        if (isCurrentTeflon) {
                                                            const hexIdx = newAccs.findIndex(a => (a.producto?.nombreCorto || '').toLowerCase().includes('tuerca') && !(a.producto?.nombreCorto || '').toLowerCase().includes('teflon'));
                                                            if (hexIdx !== -1 && newAccs[hexIdx].cantidad > 0) {
                                                                newAccs[hexIdx].cantidad = 0;
                                                            }
                                                        } else if (isCurrentHex) {
                                                            const tefIdx = newAccs.findIndex(a => (a.producto?.nombreCorto || '').toLowerCase().includes('teflon'));
                                                            if (tefIdx !== -1 && newAccs[tefIdx].cantidad > 0) {
                                                                newAccs[tefIdx].cantidad = 0;
                                                            }
                                                        }
                                                    }
                                                    newAccs[index].cantidad++;
                                                    setAccesoriosConfigurador(newAccs);
                                                }}
                                                className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition-colors active:scale-95 shadow-sm shrink-0 font-bold"
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                        );
                                    });
                                })()}
                            </div>
                        </div>
                        <div className="px-6 py-5 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 shrink-0 flex items-center justify-between shadow-[0_-10px_20px_rgba(0,0,0,0.02)]">
                            <div>
                                <div className="text-xs font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Total Kit</div>
                                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 tracking-tight">
                                    S/ {(
                                        Math.max(0, ((productoBase.precioVenta || 0) + (parseFloat(itemEnEdicion?.aumento) || 0) - (parseFloat(itemEnEdicion?.descuento) || 0)) * cantidadBase +
                                        accesoriosConfigurador.reduce((sum, a) => sum + ((a.precioUnitario ?? a.producto.precioVenta ?? 0) * a.cantidad), 0))
                                    ).toFixed(2)}
                                </div>
                            </div>
                            <button onClick={handleConfirmarConfigurador} className="px-8 py-3.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-bold shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all flex items-center gap-2">
                                <ShoppingCart className="w-5 h-5" />
                                {itemEnEdicion ? 'Guardar cambios' : 'Agregar al Carrito'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Preventivo de Caja Cerrada */}
            {showModalCajaCerrada && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200">
                        <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-amber-800/60 shadow-inner">
                            <AlertCircle className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl font-bold text-center text-slate-800 dark:text-slate-100 tracking-tight">
                            La Caja Diaria No Ha Sido Abierta
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-2 leading-relaxed">
                            Estás a punto de registrar una venta por <strong className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">S/ {total.toFixed(2)}</strong>, pero aún no se ha iniciado el turno de caja de hoy.
                        </p>

                        <div className="mt-5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                Saldo inicial en gaveta (S/):
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 font-bold font-mono text-sm">
                                    S/
                                </span>
                                <input
                                    type="number"
                                    step="0.10"
                                    min="0"
                                    value={saldoInicialAperturaPOS}
                                    onChange={(e) => setSaldoInicialAperturaPOS(e.target.value)}
                                    className="w-full pl-10 pr-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-bold font-mono text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                    placeholder="0.00"
                                    autoFocus
                                />
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1.5">
                                Puedes dejar 0.00 si no tienes fondo de sencillo al empezar.
                            </p>
                        </div>

                        <div className="mt-6 space-y-2.5">
                            <button
                                type="button"
                                disabled={abriendoCajaPOS}
                                onClick={handleAbrirCajaYCompletarVenta}
                                className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                                {abriendoCajaPOS ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                <span>Abrir Caja y Registrar Venta</span>
                            </button>

                            <button
                                type="button"
                                disabled={abriendoCajaPOS}
                                onClick={handleContinuarSinCaja}
                                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition-all cursor-pointer text-center"
                            >
                                Continuar sin abrir caja (se incorporará al abrir)
                            </button>

                            <button
                                type="button"
                                disabled={abriendoCajaPOS}
                                onClick={() => setShowModalCajaCerrada(false)}
                                className="w-full py-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-xs font-medium cursor-pointer text-center"
                            >
                                Cancelar y volver al carrito
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Confirmación y Vista Previa de Venta */}
            <ModalConfirmacionVenta
                isOpen={showConfirmacionModal}
                onClose={() => setShowConfirmacionModal(false)}
                onConfirm={() => handleConfirmarVenta(false)}
                isProcessing={isProcesandoVenta}
                datosVenta={{
                    tipoComprobante,
                    condicionPago,
                    metodoPago,
                    diasCredito,
                    fechaVencimiento,
                    cliente: clienteSeleccionado,
                    clienteNombre: getClienteNombre(clienteSeleccionado),
                    numeroGuia: (numeroGuia || '').trim().toUpperCase(),
                    ordenCompra: (ordenCompra || '').trim().toUpperCase(),
                    observaciones: (observaciones || '').trim(),
                    carrito,
                    subtotal,
                    igv,
                    total,
                    aumentoTotal,
                    descuentoTotal,
                    retencionIgv,
                    totalNeto
                }}
            />

            {/* Modal de Impresión en Formato Ticket o A4 al culminar la venta */}
            {ventaParaImprimir && (
                <TicketVenta
                    venta={ventaParaImprimir}
                    initialFormat="TICKET"
                    onClose={() => {
                        setVentaParaImprimir(null);
                        onBack();
                    }}
                />
            )}

            {/* Modal Lector de Cotizaciones */}
            <ModalLectorCotizaciones
                isOpen={showModalCotizaciones}
                onClose={() => setShowModalCotizaciones(false)}
                onSelectCotizacion={handleCargarCotizacion}
                productosMaestros={productos}
            />
        </div>
    );
};

export default POSScreen;
