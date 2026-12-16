import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/clientes`;

export const getClientes = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error('Error fetching clientes:', error);
        throw error;
    }
};

export const getClienteById = async (id) => {
    try {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data;
    } catch (error) {
        console.error(`Error fetching cliente ${id}:`, error);
        throw error;
    }
};

export const createCliente = async (cliente) => {
    try {
        const response = await axios.post(API_URL, cliente);
        return response.data;
    } catch (error) {
        console.error('Error creating cliente:', error);
        throw error;
    }
};

export const updateCliente = async (id, cliente) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, cliente);
        return response.data;
    } catch (error) {
        console.error(`Error updating cliente ${id}:`, error);
        throw error;
    }
};

export const getClienteByNumeroDocumento = async (numeroDocumento) => {
    try {
        const response = await axios.get(`${API_URL}/por-documento/${numeroDocumento}`);
        return response.data;
    } catch (error) {
        if (error.response && error.response.status === 404) {
            return null;
        }
        console.error(`Error fetching cliente by documento ${numeroDocumento}:`, error);
        throw error;
    }
};

export const actualizarContactoCliente = async ({ id, numeroDocumento, telefono, correo, sobrescribir = false }) => {
    try {
        let endpoint = '';
        if (id) {
            endpoint = `${API_URL}/${id}/contacto`;
        } else if (numeroDocumento) {
            endpoint = `${API_URL}/por-documento/${numeroDocumento}/contacto`;
        } else {
            return null;
        }
        const response = await axios.patch(endpoint, { telefono, correo, sobrescribir });
        return response.data;
    } catch (error) {
        console.error('Error updating contacto cliente:', error);
        // Silently catch or return null so it doesn't block document sending if network glitches
        return null;
    }
};

export const deleteCliente = async (id) => {
    try {
        const response = await axios.delete(`${API_URL}/${id}`);
        return response.data;
    } catch (error) {
        console.error(`Error deleting cliente ${id}:`, error);
        throw error;
    }
};

