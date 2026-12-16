import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/v1/categorias`;

export const getCategorias = async () => {
    try {
        const response = await axios.get(API_URL);
        const data = Array.isArray(response.data) ? response.data : [];
        return data.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
    } catch (error) {
        console.error("Error al obtener las categorías:", error);
        throw error;
    }
};

export const createCategoria = async (categoria) => {
    try {
        const response = await axios.post(API_URL, categoria);
        return response.data;
    } catch (error) {
        console.error("Error al crear categoría:", error);
        throw error;
    }
};

export const updateCategoria = async (id, categoria) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, categoria);
        return response.data;
    } catch (error) {
        console.error("Error al actualizar categoría:", error);
        throw error;
    }
};

export const deleteCategoria = async (id) => {
    try {
        await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
        console.error("Error al eliminar categoría:", error);
        throw error;
    }
};