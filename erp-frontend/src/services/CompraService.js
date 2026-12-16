import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/compras`;

export const getCompras = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error('Error al cargar compras', error);
        throw error;
    }
};

export const getCompraById = async (id) => {
    try {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data;
    } catch (error) {
        console.error('Error al cargar la compra', error);
        throw error;
    }
};

export const createCompra = async (compra) => {
    try {
        const response = await axios.post(API_URL, compra);
        return response.data;
    } catch (error) {
        console.error('Error al registrar compra', error);
        throw error;
    }
};

export const anularCompra = async (id) => {
    try {
        const response = await axios.put(`${API_URL}/${id}/anular`);
        return response.data;
    } catch (error) {
        console.error('Error al anular compra', error);
        throw error;
    }
};
