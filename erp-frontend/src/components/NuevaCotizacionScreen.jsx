import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Plus, Trash2, Save, ShoppingCart, User, FileText, Calendar, CreditCard, X, ArrowLeft, Printer, Building2, ChevronDown, Check, Loader2, CheckSquare, ShieldCheck } from 'lucide-react';
import { generarNombreCombo, esPernoHiltin } from '../utils/comboUtils';
import { getProductos, getProductosCompatibles } from '../services/ProductoService';
import { getClientes, createSocioNegocio } from '../services/SocioNegocioService';
import { createCotizacion, updateCotizacion } from '../services/CotizacionService';
import { consultarDni, consultarRuc } from '../services/SunatDataService';
import { filterAndRankProductos } from '../utils/productSearch';
import { getUnidadInfo } from '../utils/unidadUtils';
import { toast } from 'sonner';

const NuevaCotizacionScreen = ({ onBack, onCotizacionCreated, cotizacionAEditar }) => {
    const isEditing = Boolean(cotizacionAEditar && cotizacionAEditar.id);

    // Datos maestros
    const [productos, setProductos] = useState([]);
    const [clientes, setClientes] = useState([]);

    // Estado General
    const [clienteId, setClienteId] = useState(cotizacionAEditar?.clienteId || '');
    const [atencion, setAtencion] = useState(cotizacionAEditar?.atencion || '');
    const [plazoEntrega, setPlazoEntrega] = useState(cotizacionAEditar?.plazoEntrega || 'Inmediato');
    const [formaPago, setFormaPago] = useState(cotizacionAEditar?.formaPago || 'Al Contado');
    const [validezOferta, setValidezOferta] = useState(cotizacionAEditar?.validezOferta || '5 Días');
    const [observaciones, setObservaciones] = useState(cotizacionAEditar?.observaciones || '');

    // Helper para normalizar ítems provenientes de la BD o edición
    const parseDetalleToItem = (d, prodsList = null) => {
        const activeList = (prodsList && prodsList.length > 0) ? prodsList : (productos || []);
        const cant = Number(d.cantidad) || 1;
        const totalLine = Number(d.total || d.subtotal) || 0;
        const aumUnit = Number(d.aumento) || 0;
        const descRaw = Number(d.descuento) || 0;
        // En backend, descuento puede ser total por línea o unitario
        const descUnit = (descRaw > 0 && descRaw >= cant && Math.abs(cant * (d.precioBase || d.precioUnitario) - descRaw - totalLine) < 0.05)
            ? (descRaw / cant)
            : descRaw;
        const precioUnit = Number(d.precioUnitario) || (cant > 0 ? totalLine / cant : 0);

        const rawAccesorios = d.accesorios || [];
        const accesoriosProcesados = rawAccesorios.map(a => {
            const accProd = (activeList || []).find(p => p.id === a.productoId);
            const cantAcc = Number(a.cantidad) || 1;
            let precioAcc = Number(a.precioUnitario) || 0;
            let subtotalAcc = Number(a.subtotal || a.total) || 0;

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
                cantidad: cantAcc,
                precioUnitario: precioAcc,
                subtotal: subtotalAcc
            };
        });

        const accTotal = accesoriosProcesados.reduce((s, a) => s + (Number(a.subtotal) || 0), 0);
        const accUnitTotal = cant > 0 ? (accTotal / cant) : 0;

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
            productoCodigo: d.productoCodigo || '',
            productoNombre: d.productoNombre,
            unidadAbreviatura: d.unidadAbreviatura || 'UND',
            permiteDecimal: d.permiteDecimal || false,
            cantidad: cant,
            precioBase: Number(precioBaseCalc.toFixed(2)),
            precioUnitario: precioUnit,
            aumento: aumUnit,
            descuento: Number(descUnit.toFixed(2)),
            subtotal: totalLine,
            accesorios: accesoriosProcesados
        };
    };

    // Carrito
    const [carrito, setCarrito] = useState(() => {
        if (!cotizacionAEditar?.detalles) return [];
        return cotizacionAEditar.detalles.map(d => parseDetalleToItem(d, []));
    });

    useEffect(() => {
        if (cotizacionAEditar) {
            setClienteId(cotizacionAEditar.clienteId || '');
            setAtencion(cotizacionAEditar.atencion || '');
            setPlazoEntrega(cotizacionAEditar.plazoEntrega || 'Inmediato');
            setFormaPago(cotizacionAEditar.formaPago || 'Al Contado');
            setValidezOferta(cotizacionAEditar.validezOferta || '5 Días');
            setObservaciones(cotizacionAEditar.observaciones || '');
            if (cotizacionAEditar.detalles) {
                setCarrito(cotizacionAEditar.detalles.map(d => parseDetalleToItem(d, productos)));
            }
        }
    }, [cotizacionAEditar, productos]);

    // Búsqueda y Selección
    const [busquedaProducto, setBusquedaProducto] = useState('');
    const [activeItemForAccessory, setActiveItemForAccessory] = useState(null);

    // Buscador y Selector de Cliente
    const dropdownClienteRef = useRef(null);
    const searchClienteInputRef = useRef(null);
    const [showDropdownCliente, setShowDropdownCliente] = useState(false);
    const [busquedaCliente, setBusquedaCliente] = useState('');

    // Modal Nuevo Cliente
    const [showClienteModal, setShowClienteModal] = useState(false);
    const [isSearchingSunat, setIsSearchingSunat] = useState(false);
    const [nuevoCliente, setNuevoCliente] = useState({
        tipoDocumento: 'RUC',
        numeroDocumento: '',
        nombreRazonSocial: '',
        direccion: '',
        telefono: '',
        correo: ''
    });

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
            }, 60);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showDropdownCliente]);

    const getClienteNombre = (c) => {
        if (!c) return 'Cliente Varios (Sin RUC / DNI)';
        if (c.tipoPersona === 'PN') {
            const full = `${c.nombres || ''} ${c.apellidos || ''}`.trim();
            return full || c.razonSocial || 'Sin Nombre';
        }
        return c.razonSocial || `${c.nombres || ''} ${c.apellidos || ''}`.trim() || 'Sin Razón Social';
    };

    const clienteSeleccionado = clientes.find(c => String(c.id) === String(clienteId)) || (
        cotizacionAEditar?.clienteId && String(cotizacionAEditar.clienteId) === String(clienteId)
            ? {
                id: cotizacionAEditar.clienteId,
                numeroDocumento: cotizacionAEditar.clienteDocumento,
                razonSocial: cotizacionAEditar.clienteNombre,
                tipoDocumento: (cotizacionAEditar.clienteDocumento && cotizacionAEditar.clienteDocumento.length === 11) ? 'RUC' : 'DNI'
            }
            : null
    );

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

    const handleSelectCliente = (c) => {
        if (!c) {
            setClienteId('');
        } else {
            setClienteId(c.id);
        }
        setShowDropdownCliente(false);
        setBusquedaCliente('');
    };

    const handleBuscarSunat = async () => {
        const numDocTrim = (nuevoCliente.numeroDocumento || '').trim();
        if (!numDocTrim) {
            toast.warning(`Ingrese un número de ${nuevoCliente.tipoDocumento}`);
            return;
        }

        const yaRegistrado = clientes.find(c => c.numeroDocumento?.trim() === numDocTrim);
        if (yaRegistrado) {
            toast.info(`El ${yaRegistrado.tipoDocumento || 'documento'} "${numDocTrim}" ya existe a nombre de: ${getClienteNombre(yaRegistrado)}`);
            setNuevoCliente(prev => ({
                ...prev,
                nombreRazonSocial: getClienteNombre(yaRegistrado),
                direccion: yaRegistrado.direccion || prev.direccion
            }));
            return;
        }

        setIsSearchingSunat(true);
        try {
            if (nuevoCliente.tipoDocumento === 'DNI' && numDocTrim.length === 8) {
                const data = await consultarDni(numDocTrim);
                setNuevoCliente(prev => ({
                    ...prev,
                    nombreRazonSocial: `${data.nombres || ''} ${data.apellidoPaterno || ''} ${data.apellidoMaterno || ''}`.trim() || data.nombre
                }));
                toast.success("Datos obtenidos de RENIEC");
            } else if (nuevoCliente.tipoDocumento === 'RUC' && numDocTrim.length === 11) {
                const data = await consultarRuc(numDocTrim);
                setNuevoCliente(prev => ({
                    ...prev,
                    nombreRazonSocial: data.razonSocial || data.nombre || '',
                    direccion: data.direccion || ''
                }));
                toast.success("Datos obtenidos de SUNAT");
            } else {
                toast.warning(`El ${nuevoCliente.tipoDocumento} debe tener ${nuevoCliente.tipoDocumento === 'DNI' ? 8 : 11} dígitos.`);
            }
        } catch (error) {
            toast.error(error.message || 'Error al buscar en SUNAT/RENIEC');
        } finally {
            setIsSearchingSunat(false);
        }
    };

    const handleGuardarNuevoCliente = async () => {
        const numDoc = nuevoCliente.numeroDocumento?.trim();
        const isSinDoc = nuevoCliente.tipoDocumento === 'SIN_DOC';

        if (!isSinDoc && !numDoc) {
            toast.warning("Ingrese el número de documento");
            return;
        }
        if (!nuevoCliente.nombreRazonSocial?.trim()) {
            toast.warning("Ingrese el nombre o razón social");
            return;
        }

        const existente = clientes.find(c => c.numeroDocumento?.trim() === numDoc);
        if (existente) {
            handleSelectCliente(existente);
            setShowClienteModal(false);
            toast.info(`Cliente "${getClienteNombre(existente)}" ya existía y fue seleccionado`);
            return;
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

            const guardado = await createSocioNegocio(clienteToSave);
            setClientes(prev => [guardado, ...prev]);
            handleSelectCliente(guardado);
            setShowClienteModal(false);
            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
            toast.success("Cliente guardado y seleccionado correctamente");
        } catch (error) {
            console.error("Error al crear cliente:", error);
            toast.error("Error al registrar cliente");
        }
    };

    // Modal Configurador
    const [showConfigurador, setShowConfigurador] = useState(false);
    const [productoBase, setProductoBase] = useState(null);
    const [cantidadBase, setCantidadBase] = useState(1);
    const [cantidadBaseTexto, setCantidadBaseTexto] = useState('1');
    const [accesoriosConfigurador, setAccesoriosConfigurador] = useState([]);
    const [tipoTuercaConfigurador, setTipoTuercaConfigurador] = useState('hex');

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
        };
        loadData();
    }, []);

    // Cálculo de Totales (Precios incluyen IGV en el frontend)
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

    // Valor de Venta (Subtotal sin IGV) e IGV
    const subtotal = total / 1.18;
    const igv = total - subtotal;

    // Precio unitario visible: producto base + accesorios (sin aumento ni descuento)
    const getAccesoriosUnitario = (item) => {
        const cant = parseFloat(item.cantidad) || 0;
        const accTotal = (item.accesorios || []).reduce((s, a) => s + (Number(a.subtotal) || 0), 0);
        return cant > 0 ? accTotal / cant : 0;
    };

    const getPrecioUnitarioConAccesorios = (item) => {
        const base = Number(item.precioBase !== undefined ? item.precioBase : item.precioUnitario) || 0;
        return base + getAccesoriosUnitario(item);
    };

    const handleSelectProducto = async (producto) => {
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
                        if (n.includes('tuerca')) return n.includes('teflon') ? 2 : 1;
                        if (n.includes('plano') || n.includes('plana')) return 3;
                        if (n.includes('presion') || n.includes('presión') || n.includes('grower')) return 4;
                        return 5;
                    };
                    return score(a) - score(b);
                });

                setProductoBase(producto);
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

    const agregarDirectoAlCarrito = (producto, cantidadBaseArg = 1, accesoriosInit = []) => {
        const existente = carrito.find(item => item.productoId === producto.id);
        if (existente) {
            setCarrito(carrito.map(item => {
                if (item.productoId === producto.id) {
                    const newCant = item.cantidad + cantidadBaseArg;
                    const basePrice = item.precioBase !== undefined ? item.precioBase : item.precioUnitario;
                    const descUnit = parseFloat(item.descuento) || 0;
                    const aumUnit = parseFloat(item.aumento) || 0;
                    const descTotal = newCant * descUnit;
                    const baseSub = (newCant * (basePrice + aumUnit)) - descTotal;

                    // Update quantities of accessories based on original ratio
                    const updatedAccs = (item.accesorios || []).map(a => {
                        const originalRatio = item.cantidad ? (a.cantidad / item.cantidad) : 1;
                        const newAccCant = originalRatio * newCant;
                        const accUnitPrice = a.cantidad ? (a.subtotal / (a.cantidad || 1)) : a.precioUnitario;
                        return { ...a, cantidad: newAccCant, subtotal: newAccCant * accUnitPrice };
                    });
                    const newAccTotal = updatedAccs.reduce((s, a) => s + a.subtotal, 0);

                    const totalSubtotal = Math.max(0, baseSub + newAccTotal);
                    const newUnitPrice = newCant > 0 ? (totalSubtotal / newCant) : Math.max(0, basePrice + aumUnit - descUnit);

                    return { ...item, cantidad: newCant, precioUnitario: newUnitPrice, precioBase: basePrice, subtotal: totalSubtotal, accesorios: updatedAccs };
                }
                return item;
            }));
        } else {
            const precioVenta = producto.precioVenta || 0;
            const baseSub = precioVenta * cantidadBaseArg;
            const accTotal = accesoriosInit.reduce((s, a) => s + a.subtotal, 0);

            const totalSubtotal = baseSub + accTotal;
            const comboUnitPrice = totalSubtotal / cantidadBaseArg;

            const comboName = generarNombreCombo(producto.nombreCorto, accesoriosInit);

            setCarrito([{
                productoId: producto.id,
                productoCodigo: producto.codigo,
                productoNombre: comboName,
                unidadAbreviatura: producto.unidad?.abreviatura || producto.unidadNombre || 'UND',
                permiteDecimal: producto.permiteDecimal || false,
                cantidad: cantidadBaseArg,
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
                const precio = a.producto.precioVenta || 0;
                return {
                    productoId: a.producto.id,
                    productoCodigo: a.producto.codigo,
                    productoNombre: a.producto.nombreCorto,
                    cantidad: a.cantidad,
                    precioUnitario: precio,
                    subtotal: precio * a.cantidad
                };
            });

        agregarDirectoAlCarrito(productoBase, cantidadBase, accsSeleccionados);
        setShowConfigurador(false);
        setProductoBase(null);
        setCantidadBase(1);
        setCantidadBaseTexto('1');
        setAccesoriosConfigurador([]);
        setTipoTuercaConfigurador('hex');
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
                        const accUnitPrice = a.cantidad ? (a.subtotal / (a.cantidad || 1)) : a.precioUnitario;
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

                const newName = generarNombreCombo(item.productoNombre, newAcc);

                const totalSubtotal = Math.max(0, baseSub + accTotal);
                const newUnitPrice = cant > 0 ? (totalSubtotal / cant) : Math.max(0, basePrice + aumUnit - descUnit);

                return { ...item, accesorios: newAcc, subtotal: totalSubtotal, precioUnitario: newUnitPrice, precioBase: basePrice, productoNombre: newName };
            }
            return item;
        }));
    };

    const handleRemoveItem = (productoId) => {
        setCarrito(carrito.filter(item => item.productoId !== productoId));
    };

    const handleGuardarCotizacion = async () => {
        if (carrito.length === 0) {
            toast.warning("Agregue al menos un producto a la cotización");
            return;
        }

        const cotizacionToSave = {
            clienteId: clienteId || null,
            atencion: atencion,
            plazoEntrega: plazoEntrega,
            formaPago: formaPago,
            validezOferta: validezOferta,
            observaciones: observaciones,
            porcentajeIgv: 18.00,
            subtotal: subtotal,
            descuento: descuentoTotal,
            aumento: aumentoTotal,
            igv: igv,
            total: total,
            moneda: 'PEN',
            detalles: carrito.map(item => {
                const cant = parseFloat(item.cantidad) || 0;
                const descUnit = parseFloat(item.descuento) || 0;
                const aumUnit = parseFloat(item.aumento) || 0;
                const descTotal = cant * descUnit;
                const effectiveUnitPrice = cant > 0 ? (item.subtotal / cant) : Math.max(0, (item.precioBase || item.precioUnitario) + aumUnit - descUnit);
                return {
                    productoId: item.productoId,
                    productoCodigo: item.productoCodigo || '',
                    productoNombre: item.productoNombre,
                    unidadAbreviatura: item.unidadAbreviatura || 'UND',
                    permiteDecimal: item.permiteDecimal || false,
                    cantidad: item.cantidad,
                    precioBase: item.precioBase !== undefined ? item.precioBase : effectiveUnitPrice,
                    precioUnitario: effectiveUnitPrice,
                    descuento: descTotal,
                    aumento: aumUnit,
                    subtotal: item.subtotal,
                    igv: 0,
                    total: item.subtotal,
                    accesorios: item.accesorios || []
                };
            })
        };

        try {
            let result;
            if (isEditing) {
                result = await updateCotizacion(cotizacionAEditar.id, cotizacionToSave);
                toast.success("Cotización actualizada exitosamente");
            } else {
                result = await createCotizacion(cotizacionToSave);
                toast.success("Cotización generada exitosamente");
            }
            if (onCotizacionCreated) {
                onCotizacionCreated(result); // Pass the quote to print/view it directly
            }
        } catch (error) {
            console.error(error);
            toast.error(isEditing ? "Error al actualizar cotización" : "Error al generar cotización");
        }
    };

    return (
        <div className="h-full flex flex-col bg-gray-50 dark:bg-slate-800">
            {/* Cabecera */}
            <div className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer">
                        <ArrowLeft className="w-6 h-6 text-gray-600 dark:text-gray-300" />
                    </button>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold text-gray-800 dark:text-gray-100">
                                {isEditing ? `Editar Cotización ${cotizacionAEditar.numeroDocumento || ''}` : 'Nueva Cotización'}
                            </h1>
                            {isEditing && (
                                <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-xs px-2.5 py-0.5 rounded-full font-bold">
                                    Modo Edición
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            {isEditing ? 'Agregue o quite productos, ajuste cantidades, precios o condiciones' : 'Complete los datos de la proforma'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {carrito.length > 0 && (
                        <div className="flex items-center gap-2.5 px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                {carrito.length} {carrito.length === 1 ? 'ítem' : 'ítems'}
                            </span>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-[11px] font-bold text-slate-400 uppercase">Total:</span>
                                <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">
                                    S/ {total.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    )}
                    <button
                        onClick={handleGuardarCotizacion}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 shadow-lg shadow-indigo-600/25 active:scale-95 cursor-pointer"
                    >
                        <Save className="w-5 h-5" /> {isEditing ? 'Guardar Cambios' : 'Generar Cotización'}
                    </button>
                </div>
            </div>

            <div className="flex-1 flex overflow-hidden">
                {/* Panel Izquierdo - Carrito y Datos */}
                <div className="w-2/3 flex flex-col border-r border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-10">

                    {/* Formulario Cliente y Condiciones */}
                    <div className="p-4 border-b border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800">
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            {/* Buscador Interactivo de Cliente con Nombre y RUC */}
                            <div className="relative" ref={dropdownClienteRef}>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                        Cliente
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowDropdownCliente(false);
                                            setNuevoCliente({ tipoDocumento: 'RUC', numeroDocumento: '', nombreRazonSocial: '', direccion: '', telefono: '', correo: '' });
                                            setShowClienteModal(true);
                                        }}
                                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Nuevo</span>
                                    </button>
                                </div>

                                {/* Botón / Tarjeta del Selector */}
                                <div
                                    onClick={() => setShowDropdownCliente(!showDropdownCliente)}
                                    className={`w-full p-2.5 bg-white dark:bg-slate-900 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${showDropdownCliente
                                            ? 'border-indigo-500 ring-4 ring-indigo-500/15 shadow-sm'
                                            : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-2xs'
                                        }`}
                                >
                                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${clienteSeleccionado
                                                ? (clienteSeleccionado.tipoDocumento === 'RUC'
                                                    ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-700/40'
                                                    : 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-700/40')
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                            }`}>
                                            {clienteSeleccionado && clienteSeleccionado.tipoDocumento === 'RUC' ? (
                                                <Building2 className="w-4 h-4" />
                                            ) : (
                                                <User className="w-4 h-4" />
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                                {clienteSeleccionado ? getClienteNombre(clienteSeleccionado) : 'Buscar cliente por nombre o RUC...'}
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                {clienteSeleccionado && clienteSeleccionado.numeroDocumento ? (
                                                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-700/40">
                                                        {clienteSeleccionado.tipoDocumento || (clienteSeleccionado.numeroDocumento.length === 11 ? 'RUC' : 'DNI')}: {clienteSeleccionado.numeroDocumento}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400 font-medium">
                                                        Público general / Sin RUC
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0 text-slate-400">
                                        {clienteSeleccionado && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSelectCliente(null);
                                                }}
                                                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                                                title="Quitar cliente y dejar en Cliente Varios"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showDropdownCliente ? 'rotate-180 text-indigo-600' : ''}`} />
                                    </div>
                                </div>

                                {/* Menú Desplegable Flotante con Buscador */}
                                {showDropdownCliente && (
                                    <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 max-h-[380px]">
                                        {/* Input de Búsqueda */}
                                        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
                                            <div className="relative">
                                                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                                                <input
                                                    ref={searchClienteInputRef}
                                                    type="text"
                                                    value={busquedaCliente}
                                                    onChange={(e) => setBusquedaCliente(e.target.value)}
                                                    placeholder="Buscar por Nombre, RUC o DNI..."
                                                    className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all"
                                                />
                                                {busquedaCliente && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setBusquedaCliente('')}
                                                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Lista de Clientes */}
                                        <div className="overflow-y-auto max-h-[240px] p-2 space-y-1 custom-scrollbar">
                                            {/* Opción Cliente Varios */}
                                            <button
                                                type="button"
                                                onClick={() => handleSelectCliente(null)}
                                                className={`w-full p-2.5 text-left rounded-xl transition-all flex items-center justify-between text-xs cursor-pointer ${!clienteId
                                                        ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/50 dark:border-indigo-800/40'
                                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center font-bold shrink-0">
                                                        <User className="w-3.5 h-3.5" />
                                                    </div>
                                                    <div className="truncate">
                                                        <span className="font-bold">Cliente Varios (Público General)</span>
                                                        <p className="text-[10px] text-slate-400 font-normal">Sin RUC / Cotización abierta</p>
                                                    </div>
                                                </div>
                                                {!clienteId && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                                            </button>

                                            {/* Clientes Filtrados */}
                                            {clientesFiltrados.length === 0 ? (
                                                <div className="py-6 px-4 text-center">
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">
                                                        No se encontraron clientes con "{busquedaCliente}"
                                                    </p>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setShowDropdownCliente(false);
                                                            const isNum = /^\d+$/.test(busquedaCliente.trim());
                                                            setNuevoCliente({
                                                                tipoDocumento: isNum ? (busquedaCliente.length === 11 ? 'RUC' : 'DNI') : 'RUC',
                                                                numeroDocumento: isNum ? busquedaCliente.trim() : '',
                                                                nombreRazonSocial: isNum ? '' : busquedaCliente.trim(),
                                                                direccion: '',
                                                                telefono: '',
                                                                correo: ''
                                                            });
                                                            setShowClienteModal(true);
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-sm active:scale-95 cursor-pointer"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" /> Registrar "{busquedaCliente}"
                                                    </button>
                                                </div>
                                            ) : (
                                                clientesFiltrados.map(c => {
                                                    const isSelected = String(clienteId) === String(c.id);
                                                    const nombre = getClienteNombre(c);
                                                    const doc = c.numeroDocumento;
                                                    const esRuc = c.tipoDocumento === 'RUC' || (doc && doc.length === 11);

                                                    return (
                                                        <button
                                                            key={c.id}
                                                            type="button"
                                                            onClick={() => handleSelectCliente(c)}
                                                            className={`w-full p-2.5 text-left rounded-xl transition-all flex items-center justify-between text-xs cursor-pointer group ${isSelected
                                                                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/50 dark:border-indigo-800/40'
                                                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                                                                }`}
                                                        >
                                                            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                                                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${esRuc
                                                                        ? 'bg-blue-100/70 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                                                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                                                    }`}>
                                                                    {esRuc ? <Building2 className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                                                                </div>
                                                                <div className="truncate flex-1">
                                                                    <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                        {nombre}
                                                                    </div>
                                                                    {doc && (
                                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                                            <span className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded ${esRuc
                                                                                    ? 'bg-blue-100/80 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                                                                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                                                }`}>
                                                                                {esRuc ? 'RUC' : (c.tipoDocumento || 'DNI')}: {doc}
                                                                            </span>
                                                                            {c.direccion && (
                                                                                <span className="text-[10px] text-slate-400 truncate">
                                                                                    • {c.direccion}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase mb-1">Atención a</label>
                                <input
                                    type="text"
                                    placeholder="Nombre del contacto..."
                                    className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-900 focus:border-transparent bg-white dark:bg-slate-900 shadow-sm"
                                    value={atencion}
                                    style={{ colorScheme: "light dark" }} onChange={(e) => setAtencion(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase mb-1">Forma de Pago</label>
                                <input
                                    type="text"
                                    className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-900 focus:border-transparent bg-white dark:bg-slate-900 shadow-sm"
                                    value={formaPago}
                                    style={{ colorScheme: "light dark" }} onChange={(e) => setFormaPago(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase mb-1">Plazo Entrega</label>
                                <input
                                    type="text"
                                    className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-900 focus:border-transparent bg-white dark:bg-slate-900 shadow-sm"
                                    value={plazoEntrega}
                                    style={{ colorScheme: "light dark" }} onChange={(e) => setPlazoEntrega(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase mb-1">Validez de Oferta</label>
                                <input
                                    type="text"
                                    className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-900 focus:border-transparent bg-white dark:bg-slate-900 shadow-sm"
                                    value={validezOferta}
                                    style={{ colorScheme: "light dark" }} onChange={(e) => setValidezOferta(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tabla de Productos */}
                    <div className="flex-1 overflow-auto bg-gray-50 dark:bg-slate-800 p-4">
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xs border border-gray-200 dark:border-slate-700 overflow-hidden">
                            <table className="w-full">
                                <thead className="bg-slate-50/90 dark:bg-slate-800/80 border-b border-gray-200 dark:border-slate-700 sticky top-0 z-10">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Producto</th>
                                        <th className="px-2 py-3 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap" title="Producto base + accesorios (no incluye aumento ni descuento)">P. Unitario</th>
                                        <th className="px-2 py-3 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">Cant.</th>
                                        <th className="px-2 py-3 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider whitespace-nowrap" title="Aumento unitario por transporte, flete o delivery">Aum. (c/u)</th>
                                        <th className="px-2 py-3 text-center text-xs font-bold text-rose-500 dark:text-rose-400 uppercase tracking-wider whitespace-nowrap" title="Descuento unitario por unidad">Dscto. (c/u)</th>
                                        <th className="px-4 py-3 text-right text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">Total</th>
                                        <th className="px-2 py-3 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                    {carrito.map((item) => (
                                        <tr key={item.productoId} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/50 border-b border-gray-100 dark:border-slate-800 transition-colors group">
                                            <td className="px-4 py-3 align-middle">
                                                <div className="font-bold text-sm text-gray-800 dark:text-gray-100 flex items-center gap-2 flex-wrap">
                                                    <span>{item.productoNombre}</span>
                                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10.5px] font-black uppercase tracking-wider ${getUnidadInfo(item).badgeClass}`}>
                                                        {getUnidadInfo(item).label}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    {item.productoCodigo && (
                                                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">{item.productoCodigo}</span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveItemForAccessory(item.productoId)}
                                                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-medium flex items-center gap-1 mt-1 cursor-pointer"
                                                >
                                                    <Plus className="w-3 h-3" /> Añadir Accesorio
                                                </button>
                                                {item.accesorios && item.accesorios.length > 0 && (
                                                    <div className="mt-2 pl-2 border-l-2 border-indigo-200 dark:border-indigo-800 space-y-1">
                                                        {item.accesorios.map(acc => (
                                                            <div key={acc.productoId} className="flex justify-between items-center gap-2 text-xs text-gray-600 dark:text-gray-300 py-0.5">
                                                                <span className="truncate">↳ {acc.productoNombre} (x{Number(acc.cantidad) % 1 === 0 ? Number(acc.cantidad) : Number(acc.cantidad).toFixed(2)})</span>
                                                                <div className="flex items-center gap-1.5 shrink-0">
                                                                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400" title="Costo de este accesorio en la línea">
                                                                        S/ {(Number(acc.subtotal) || 0).toFixed(2)}
                                                                    </span>
                                                                    <button type="button" onClick={() => handleRemoveAccessory(item.productoId, acc.productoId)} className="text-red-400 hover:text-red-600 p-0.5 cursor-pointer">
                                                                        <X className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-2 py-3 align-middle text-center whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">
                                                <div className="flex flex-col items-center leading-tight">
                                                    <span>S/ {getPrecioUnitarioConAccesorios(item).toFixed(2)}</span>
                                                    {getAccesoriosUnitario(item) > 0 && (
                                                        <span className="text-[10px] font-medium text-indigo-500 dark:text-indigo-400" title="Incluye accesorios">
                                                            + S/ {getAccesoriosUnitario(item).toFixed(2)} acc.
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-2 py-3 align-middle whitespace-nowrap text-center">
                                                <div className="inline-flex items-center justify-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const step = item.permiteDecimal ? 0.5 : 1;
                                                            const current = parseFloat(item.cantidad) || 0;
                                                            if (current > step) {
                                                                handleUpdateItem(item.productoId, 'cantidad', Math.max(step, current - step));
                                                            }
                                                        }}
                                                        className="w-6 h-6 rounded-lg bg-white dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 font-bold text-xs transition-all cursor-pointer shadow-2xs"
                                                        title="Restar cantidad"
                                                    >
                                                        -
                                                    </button>
                                                    <input
                                                        type="number"
                                                        min={item.permiteDecimal ? "0.01" : "1"}
                                                        step={item.permiteDecimal ? "0.01" : "1"}
                                                        value={item.cantidad}
                                                        onChange={(e) => handleUpdateItem(item.productoId, 'cantidad', e.target.value)}
                                                        className="w-12 text-center font-bold text-slate-800 dark:text-slate-100 text-xs bg-transparent outline-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const step = item.permiteDecimal ? 0.5 : 1;
                                                            const current = parseFloat(item.cantidad) || 0;
                                                            handleUpdateItem(item.productoId, 'cantidad', current + step);
                                                        }}
                                                        className="w-6 h-6 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center font-bold text-xs transition-all cursor-pointer shadow-2xs"
                                                        title="Sumar cantidad"
                                                    >
                                                        +
                                                    </button>
                                                    {item.permiteDecimal && (
                                                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 px-1">
                                                            {item.unidadAbreviatura || 'dec'}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-2 py-3 align-middle whitespace-nowrap text-center">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.05"
                                                    value={item.aumento !== undefined ? item.aumento : ''}
                                                    placeholder="0.00"
                                                    onChange={(e) => handleUpdateItem(item.productoId, 'aumento', e.target.value)}
                                                    onBlur={() => handleBlurMoneyField(item.productoId, 'aumento')}
                                                    className="w-16 p-1.5 text-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg shadow-2xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-bold text-emerald-600 dark:text-emerald-400 outline-none transition-all"
                                                    title="Aumento / Adición unitaria (ej. flete o transporte)"
                                                />
                                            </td>
                                            <td className="px-2 py-3 align-middle whitespace-nowrap text-center">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.05"
                                                    value={item.descuento !== undefined ? item.descuento : ''}
                                                    placeholder="0.00"
                                                    onChange={(e) => handleUpdateItem(item.productoId, 'descuento', e.target.value)}
                                                    onBlur={() => handleBlurMoneyField(item.productoId, 'descuento')}
                                                    className="w-16 p-1.5 text-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg shadow-2xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-xs font-bold text-rose-600 dark:text-rose-400 outline-none transition-all"
                                                    title="Descuento unitario (por unidad)"
                                                />
                                            </td>
                                            <td className="px-4 py-3 align-middle text-right font-bold text-xs text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                                S/ {item.subtotal.toFixed(2)}
                                            </td>
                                            <td className="px-2 py-3 align-middle text-center whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveItem(item.productoId)}
                                                    className="text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 p-1.5 rounded-lg transition-colors cursor-pointer"
                                                    title="Eliminar producto"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {carrito.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="px-4 py-12 text-center text-gray-400 dark:text-gray-500">
                                                <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-20" />
                                                <p>No hay productos en la cotización</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Panel Derecho - Buscador de Productos */}
                <div className="w-1/3 flex flex-col bg-white dark:bg-slate-900">
                    <div className="p-4 border-b border-gray-200 dark:border-slate-700">
                        {activeItemForAccessory && (
                            <div className="mb-3 px-4 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg flex justify-between items-center text-sm">
                                <span>Buscando accesorio para el ítem seleccionado...</span>
                                <button onClick={() => setActiveItemForAccessory(null)} className="font-bold hover:text-blue-900">Cancelar</button>
                            </div>
                        )}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-5 h-5" />
                            <input
                                type="text"
                                placeholder="Buscar productos..."
                                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-900 focus:border-transparent bg-gray-50 dark:bg-slate-800"
                                value={busquedaProducto}
                                style={{ colorScheme: "light dark" }} onChange={(e) => setBusquedaProducto(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto p-2">
                        <div className="grid grid-cols-1 gap-2">
                            {filterAndRankProductos(productos, busquedaProducto)
                                .slice(0, 50)
                                .map(producto => {
                                    const uInfo = getUnidadInfo(producto);
                                    return (
                                        <button
                                            key={producto.id}
                                            onClick={() => handleSelectProducto(producto)}
                                            className="text-left p-3 border border-gray-100 dark:border-slate-800 rounded-lg hover:border-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800/60 transition-all group flex items-center justify-between"
                                        >
                                            <div>
                                                <div className="font-semibold text-gray-800 dark:text-gray-100 group-hover:text-blue-900 flex items-center gap-2 flex-wrap">
                                                    <span>{producto.nombreCorto}</span>
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider ${uInfo.badgeClass}`}>
                                                        {uInfo.icono} {uInfo.label}
                                                    </span>
                                                </div>
                                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap items-center gap-1.5">
                                                    <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-mono">Cód: {producto.codigo}</span>
                                                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${producto.stockActual > 0 ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "text-rose-600 bg-rose-50 dark:bg-rose-950/30"}`}>
                                                        Stock: {producto.stockActual || 0} {uInfo.abrev}
                                                    </span>
                                                    {(producto.atributos || []).slice(0, 3).map((a, i) => (
                                                        <span key={i} className="bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                                                            {a.valor}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-bold text-blue-900 dark:text-blue-400 leading-tight">
                                                    S/ {(producto.precioVenta || 0).toFixed(2)}
                                                </div>
                                                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                    / {uInfo.nombre}
                                                </div>
                                                <div className="bg-blue-900 text-white p-1.5 rounded-full mt-1 inline-block opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Plus className="w-4 h-4" />
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })
                            }
                        </div>
                    </div>
                </div>
            </div>

            {showConfigurador && productoBase && (
                <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-6 bg-black text-white flex justify-between items-center shrink-0 relative overflow-hidden">
                            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
                            <div className="relative z-10">
                                <h2 className="text-xl font-bold flex items-center gap-2 tracking-tight">
                                    <ShoppingCart className="w-5 h-5 text-blue-200" />
                                    Configurador de Kit
                                </h2>
                                <p className="text-blue-200 text-sm mt-1 font-medium">Agrega accesorios compatibles rápidamente</p>
                            </div>
                            <button onClick={() => {
                                setShowConfigurador(false);
                                setProductoBase(null);
                                setAccesoriosConfigurador([]);
                            }} className="relative z-10 text-blue-200 hover:text-white transition-colors bg-white/10 hover:bg-white/20 p-2.5 rounded-xl backdrop-blur-sm">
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
                            <div className="flex items-center justify-between mb-4 pl-1">
                                <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <Plus className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                                    Accesorios Compatibles
                                </h3>
                                <div className="flex items-center gap-2">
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
                                                    + S/ {(acc.producto.precioVenta || 0).toFixed(2)} c/u
                                                </span>
                                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${(acc.producto.stockActual || 0) > 0
                                                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50"
                                                        : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50"
                                                    }`}>
                                                    {(acc.producto.stockActual || 0) > 0 ? `Stock: ${acc.producto.stockActual}` : "Sin stock (0)"}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 rounded-xl p-1.5 border border-slate-100 dark:border-slate-800 shadow-inner">
                                            <button
                                                onClick={() => {
                                                    const newAccs = [...accesoriosConfigurador];
                                                    if (newAccs[index].cantidad > 0) newAccs[index].cantidad--;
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
                                        ((productoBase.precioVenta || 0) * cantidadBase) +
                                        accesoriosConfigurador.reduce((sum, a) => sum + ((a.producto.precioVenta || 0) * a.cantidad), 0)
                                    ).toFixed(2)}
                                </div>
                            </div>
                            <button onClick={handleConfirmarConfigurador} className="px-8 py-3.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-bold shadow-md shadow-blue-600/20 active:scale-[0.98] transition-all flex items-center gap-2">
                                <ShoppingCart className="w-5 h-5" />
                                Agregar a Cotización
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal para Crear Nuevo Cliente */}
            {showClienteModal && (
                <div className="fixed inset-0 z-[100000] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                        {/* Cabecera del modal */}
                        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                                    <Building2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-base text-slate-800 dark:text-slate-100">
                                        Registrar Nuevo Cliente
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        Consulte con SUNAT/RENIEC para autocompletar datos
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowClienteModal(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Cuerpo del formulario */}
                        <div className="p-6 space-y-4">
                            {/* Selector tipo de documento */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                                    Tipo de Documento
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setNuevoCliente(prev => ({ ...prev, tipoDocumento: 'RUC' }))}
                                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${nuevoCliente.tipoDocumento === 'RUC'
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/30'
                                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                            }`}
                                    >
                                        <Building2 className="w-4 h-4" />
                                        RUC (Empresa)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNuevoCliente(prev => ({ ...prev, tipoDocumento: 'DNI' }))}
                                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${nuevoCliente.tipoDocumento === 'DNI'
                                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/30'
                                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                            }`}
                                    >
                                        <User className="w-4 h-4" />
                                        DNI (Persona Natural)
                                    </button>
                                </div>
                            </div>

                            {/* Número de documento con botón de consulta SUNAT */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                                    N° {nuevoCliente.tipoDocumento}
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        maxLength={nuevoCliente.tipoDocumento === 'RUC' ? 11 : 8}
                                        value={nuevoCliente.numeroDocumento}
                                        onChange={(e) => setNuevoCliente(prev => ({ ...prev, numeroDocumento: e.target.value.replace(/\D/g, '') }))}
                                        placeholder={nuevoCliente.tipoDocumento === 'RUC' ? '20XXXXXXXXX (11 dígitos)' : 'XXXXXXXX (8 dígitos)'}
                                        className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleBuscarSunat}
                                        disabled={isSearchingSunat || !nuevoCliente.numeroDocumento}
                                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                                    >
                                        {isSearchingSunat ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                <span>Consultando...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Search className="w-4 h-4" />
                                                <span>Consultar {nuevoCliente.tipoDocumento === 'RUC' ? 'SUNAT' : 'RENIEC'}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Nombre o Razón Social */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                                    Nombre o Razón Social
                                </label>
                                <input
                                    type="text"
                                    value={nuevoCliente.nombreRazonSocial}
                                    onChange={(e) => setNuevoCliente(prev => ({ ...prev, nombreRazonSocial: e.target.value }))}
                                    placeholder="Nombre de la empresa o cliente..."
                                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all uppercase"
                                />
                            </div>

                            {/* Dirección */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                                    Dirección Fiscal
                                </label>
                                <input
                                    type="text"
                                    value={nuevoCliente.direccion}
                                    onChange={(e) => setNuevoCliente(prev => ({ ...prev, direccion: e.target.value }))}
                                    placeholder="Dirección fiscal o referencia..."
                                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                                />
                            </div>

                            {/* Teléfono y Correo */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                                        Teléfono
                                    </label>
                                    <input
                                        type="text"
                                        value={nuevoCliente.telefono}
                                        onChange={(e) => setNuevoCliente(prev => ({ ...prev, telefono: e.target.value }))}
                                        placeholder="9XXXXXXXX"
                                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                                        Correo
                                    </label>
                                    <input
                                        type="email"
                                        value={nuevoCliente.correo}
                                        onChange={(e) => setNuevoCliente(prev => ({ ...prev, correo: e.target.value }))}
                                        placeholder="contacto@empresa.com"
                                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 outline-none transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Pie del modal */}
                        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setShowClienteModal(false)}
                                className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleGuardarNuevoCliente}
                                className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-lg shadow-indigo-600/25 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                            >
                                <Save className="w-4 h-4" />
                                Guardar y Seleccionar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NuevaCotizacionScreen;
