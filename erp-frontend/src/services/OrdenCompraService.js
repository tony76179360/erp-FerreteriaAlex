import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const ORDENES_API = `${API_BASE_URL}/api/ordenes-compra`;

export const getOrdenesCompra = async () => {
    try {
        const response = await axios.get(ORDENES_API);
        return response.data;
    } catch (error) {
        console.error("Error fetching órdenes de compra:", error);
        throw error;
    }
};

export const getSiguienteNumeroOrden = async () => {
    try {
        const response = await axios.get(`${ORDENES_API}/siguiente-numero`);
        return response.data.siguienteNumero;
    } catch (error) {
        console.error("Error fetching siguiente numero:", error);
        throw error;
    }
};

export const getOrdenCompraById = async (id) => {
    try {
        const response = await axios.get(`${ORDENES_API}/${id}`);
        return response.data;
    } catch (error) {
        console.error(`Error fetching orden de compra ${id}:`, error);
        throw error;
    }
};

export const createOrdenCompra = async (ordenData) => {
    try {
        const response = await axios.post(ORDENES_API, ordenData);
        return response.data;
    } catch (error) {
        console.error("Error creating orden de compra:", error);
        throw error;
    }
};

export const updateOrdenCompra = async (id, ordenData) => {
    try {
        const response = await axios.put(`${ORDENES_API}/${id}`, ordenData);
        return response.data;
    } catch (error) {
        console.error(`Error updating orden de compra ${id}:`, error);
        throw error;
    }
};

export const updateEstadoOrden = async (id, estado) => {
    try {
        const response = await axios.patch(`${ORDENES_API}/${id}/estado`, { estado });
        return response.data;
    } catch (error) {
        console.error(`Error updating estado of orden de compra ${id}:`, error);
        throw error;
    }
};

export const actualizarVerificacionOrden = async (id, detallesVerificacion) => {
    try {
        const response = await axios.patch(`${ORDENES_API}/${id}/verificacion`, detallesVerificacion);
        return response.data;
    } catch (error) {
        console.error(`Error actualizando verificación de orden ${id}:`, error);
        throw error;
    }
};
