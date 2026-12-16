// Servicio y gestor del Carrito / Bolsa de Reposición Temporal para Órdenes de Compra
import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'erp_reposicion_carrito';
const EVENT_NAME = 'reposicion_updated';

/**
 * Obtiene la lista actual de productos en el borrador de reposición.
 */
export const getReposicionItems = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.error('Error al leer borrador de reposición de localStorage:', err);
        return [];
    }
};

/**
 * Guarda y notifica a todos los componentes suscritos.
 */
export const guardarReposicionItems = (items) => {
    try {
        const validItems = Array.isArray(items) ? items : [];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(validItems));
        window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: validItems }));
    } catch (err) {
        console.error('Error al guardar borrador de reposición en localStorage:', err);
    }
};

/**
 * Agrega o actualiza un producto en el borrador de reposición.
 */
export const agregarItemReposicion = (prod, cantidadDeseada = null) => {
    if (!prod) return { isNuevo: false, items: [] };

    const items = getReposicionItems();
    const id = prod.productoId || prod.id;
    const existingIndex = items.findIndex(i => (i.productoId || i.id) === id);

    const def = Number(prod.deficit) || 0;
    const cantDefecto = def > 0 ? def : 1;
    const cantidad = cantidadDeseada !== null ? Math.max(1, Number(cantidadDeseada)) : cantDefecto;

    let isNuevo = false;

    if (existingIndex >= 0) {
        // Si ya existía, actualizamos cantidad
        items[existingIndex].cantidad = cantidad;
        if (prod.costoActual || prod.costoUnitario) {
            items[existingIndex].costoUnitario = Number(prod.costoActual || prod.costoUnitario) || items[existingIndex].costoUnitario || 0;
        }
    } else {
        isNuevo = true;
        items.push({
            productoId: id,
            nombre: prod.nombre || prod.productoNombre || prod.nombreCorto || 'Producto sin nombre',
            codigo: (prod.codigo || prod.productoCodigo || '').trim(),
            unidad: prod.unidad || prod.unidadNombre || 'UND',
            cantidad: cantidad,
            costoUnitario: Number(prod.costoActual || prod.costoUnitario || 0),
            stockActual: Number(prod.stockActual ?? 0),
            stockMinimo: Number(prod.stockMinimo ?? 0),
            deficit: def,
            nivelRotacion: prod.nivelRotacion || 'BAJA',
            categoria: prod.categoria || prod.categoriaNombre || '',
            agregadoEn: new Date().toISOString()
        });
    }

    guardarReposicionItems(items);
    return { isNuevo, items, totalItems: items.length };
};

/**
 * Agrega múltiples productos a la vez (útil para selección masiva o alta rotación).
 */
export const agregarMultiplesItemsReposicion = (productos) => {
    if (!Array.isArray(productos) || productos.length === 0) return { agregados: 0, items: [] };

    const items = getReposicionItems();
    let nuevosContador = 0;

    productos.forEach(prod => {
        const id = prod.productoId || prod.id;
        if (!id) return;

        const def = Number(prod.deficit) || 0;
        const cantDefecto = def > 0 ? def : 1;
        const cantidad = prod.cantidadSugerida ? Math.max(1, Number(prod.cantidadSugerida)) : cantDefecto;

        const existingIndex = items.findIndex(i => (i.productoId || i.id) === id);
        if (existingIndex >= 0) {
            items[existingIndex].cantidad = cantidad;
        } else {
            nuevosContador++;
            items.push({
                productoId: id,
                nombre: prod.nombre || prod.productoNombre || prod.nombreCorto || 'Producto sin nombre',
                codigo: (prod.codigo || prod.productoCodigo || '').trim(),
                unidad: prod.unidad || prod.unidadNombre || 'UND',
                cantidad: cantidad,
                costoUnitario: Number(prod.costoActual || prod.costoUnitario || 0),
                stockActual: Number(prod.stockActual ?? 0),
                stockMinimo: Number(prod.stockMinimo ?? 0),
                deficit: def,
                nivelRotacion: prod.nivelRotacion || 'BAJA',
                categoria: prod.categoria || prod.categoriaNombre || '',
                agregadoEn: new Date().toISOString()
            });
        }
    });

    guardarReposicionItems(items);
    return { agregados: nuevosContador, totalItems: items.length, items };
};

/**
 * Remueve un producto del borrador de reposición.
 */
export const removerItemReposicion = (productoId) => {
    const items = getReposicionItems();
    const filtrados = items.filter(i => (i.productoId || i.id) !== productoId);
    guardarReposicionItems(filtrados);
    return filtrados;
};

/**
 * Actualiza la cantidad a pedir de un producto en el borrador.
 */
export const actualizarCantidadReposicion = (productoId, cantidad) => {
    const items = getReposicionItems();
    const idx = items.findIndex(i => (i.productoId || i.id) === productoId);
    if (idx >= 0) {
        items[idx].cantidad = Math.max(1, Number(cantidad) || 1);
        guardarReposicionItems(items);
    }
    return items;
};

/**
 * Vacía completamente el borrador de reposición.
 */
export const limpiarReposicion = () => {
    guardarReposicionItems([]);
};

/**
 * Verifica si un producto ya se encuentra en el borrador.
 */
export const isEnReposicion = (productoId) => {
    const items = getReposicionItems();
    return items.some(i => (i.productoId || i.id) === productoId);
};

/**
 * Resumen de métricas del carrito de reposición.
 */
export const getResumenReposicion = () => {
    const items = getReposicionItems();
    let totalUnidades = 0;
    let totalInversion = 0;

    items.forEach(i => {
        const cant = Number(i.cantidad) || 0;
        const costo = Number(i.costoUnitario) || 0;
        totalUnidades += cant;
        totalInversion += (cant * costo);
    });

    return {
        totalProductos: items.length,
        totalUnidades,
        totalInversion,
        items
    };
};

/**
 * Hook de React para componentes que consumen o modifican el borrador en tiempo real.
 */
export const useReposicion = () => {
    const [items, setItems] = useState(getReposicionItems());

    useEffect(() => {
        const handleUpdate = () => {
            setItems(getReposicionItems());
        };

        window.addEventListener(EVENT_NAME, handleUpdate);
        window.addEventListener('storage', handleUpdate);

        return () => {
            window.removeEventListener(EVENT_NAME, handleUpdate);
            window.removeEventListener('storage', handleUpdate);
        };
    }, []);

    const metrics = useCallback(() => {
        let totalUnidades = 0;
        let totalInversion = 0;
        items.forEach(i => {
            const cant = Number(i.cantidad) || 0;
            const costo = Number(i.costoUnitario) || 0;
            totalUnidades += cant;
            totalInversion += (cant * costo);
        });
        return { totalUnidades, totalInversion };
    }, [items]);

    const { totalUnidades, totalInversion } = metrics();

    return {
        items,
        totalProductos: items.length,
        totalUnidades,
        totalInversion,
        agregarItem: agregarItemReposicion,
        agregarMultiples: agregarMultiplesItemsReposicion,
        removerItem: removerItemReposicion,
        actualizarCantidad: actualizarCantidadReposicion,
        limpiar: limpiarReposicion,
        isEnReposicion: (id) => items.some(i => (i.productoId || i.id) === id)
    };
};

export default {
    getReposicionItems,
    guardarReposicionItems,
    agregarItemReposicion,
    agregarMultiplesItemsReposicion,
    removerItemReposicion,
    actualizarCantidadReposicion,
    limpiarReposicion,
    isEnReposicion,
    getResumenReposicion,
    useReposicion
};
