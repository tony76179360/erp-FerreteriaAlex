import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/marcas`;

export const getMarcas = async () => {
    try {
        const response = await axios.get(API_URL);
        const data = Array.isArray(response.data) ? response.data : [];
        return data.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
    } catch (error) {
        console.error('Error al cargar marcas', error);
        throw error;
    }
};

export const createMarca = async (marca) => {
    try {
        const response = await axios.post(API_URL, marca);
        return response.data;
    } catch (error) {
        console.error('Error al crear marca', error);
        throw error;
    }
};

export const updateMarca = async (id, marca) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, marca);
        return response.data;
    } catch (error) {
        console.error('Error al actualizar marca', error);
        throw error;
    }
};

export const deleteMarca = async (id) => {
    try {
        await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
        console.error('Error al eliminar marca', error);
        throw error;
    }
};
