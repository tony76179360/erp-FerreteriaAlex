import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/atributos`;

export const getAtributos = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error("Error al obtener los atributos:", error);
        throw error;
    }
};

export const createAtributo = async (atributo) => {
    try {
        const response = await axios.post(API_URL, atributo);
        return response.data;
    } catch (error) {
        console.error("Error al crear atributo:", error);
        throw error;
    }
};

export const updateAtributo = async (id, atributo) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, atributo);
        return response.data;
    } catch (error) {
        console.error("Error al actualizar atributo:", error);
        throw error;
    }
};

export const deleteAtributo = async (id) => {
    try {
        await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
        console.error("Error al eliminar atributo:", error);
        throw error;
    }
};
