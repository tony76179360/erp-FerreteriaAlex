import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/reportes`;

const getResumenInventario = async () => {
    const response = await axios.get(`${API_URL}/inventario/resumen`);
    return response.data;
};

const getMasVendidos = async (fechaInicio, fechaFin, limit = 10) => {
    let url = `${API_URL}/mas-vendidos?limit=${limit}`;
    if (fechaInicio) url += `&fechaInicio=${fechaInicio}`;
    if (fechaFin) url += `&fechaFin=${fechaFin}`;
    const response = await axios.get(url);
    return response.data;
};

const getKardex = async (productoId, fechaInicio, fechaFin, tipoMovimiento, search, limit = 1000) => {
    let url = `${API_URL}/kardex?limit=${limit}`;
    if (productoId) url += `&productoId=${productoId}`;
    if (fechaInicio) url += `&fechaInicio=${fechaInicio}`;
    if (fechaFin) url += `&fechaFin=${fechaFin}`;
    if (tipoMovimiento && tipoMovimiento !== 'TODOS') url += `&tipoMovimiento=${tipoMovimiento}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    const response = await axios.get(url);
    return response.data;
};

const getStockBajo = async (dias = 30) => {
    let url = `${API_URL}/stock-bajo`;
    if (dias) url += `?dias=${dias}`;
    const response = await axios.get(url);
    return response.data;
};

const getResumenVentas = async (fechaInicio, fechaFin) => {
    let url = `${API_URL}/ventas/resumen?`;
    if (fechaInicio) url += `&fechaInicio=${fechaInicio}`;
    if (fechaFin) url += `&fechaFin=${fechaFin}`;
    const response = await axios.get(url);
    return response.data;
};

const getResumenCompras = async (fechaInicio, fechaFin) => {
    let url = `${API_URL}/compras/resumen?`;
    if (fechaInicio) url += `&fechaInicio=${fechaInicio}`;
    if (fechaFin) url += `&fechaFin=${fechaFin}`;
    const response = await axios.get(url);
    return response.data;
};

const getRendimientoVentas = async () => {
    const response = await axios.get(`${API_URL}/ventas/rendimiento`);
    return response.data;
};

export default {
    getResumenInventario,
    getMasVendidos,
    getKardex,
    getStockBajo,
    getResumenVentas,
    getResumenCompras,
    getRendimientoVentas
};
