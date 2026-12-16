import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/socios-negocio`;

export const getSociosNegocio = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error('Error al cargar socios de negocio', error);
        throw error;
    }
};

export const getProveedores = async () => {
    try {
        const response = await axios.get(`${API_URL}/proveedores`);
        return response.data;
    } catch (error) {
        console.error('Error al cargar proveedores', error);
        throw error;
    }
};

export const getClientes = async () => {
    try {
        const response = await axios.get(`${API_URL}/clientes`);
        return response.data;
    } catch (error) {
        console.error('Error al cargar clientes', error);
        throw error;
    }
};

export const createSocioNegocio = async (socio) => {
    try {
        const response = await axios.post(API_URL, socio);
        return response.data;
    } catch (error) {
        console.error('Error al crear socio de negocio', error);
        throw error;
    }
};

export const updateSocioNegocio = async (id, socio) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, socio);
        return response.data;
    } catch (error) {
        console.error('Error al actualizar socio de negocio', error);
        throw error;
    }
};

export const deleteSocioNegocio = async (id) => {
    try {
        await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
        console.error('Error al eliminar socio de negocio', error);
        throw error;
    }
};
