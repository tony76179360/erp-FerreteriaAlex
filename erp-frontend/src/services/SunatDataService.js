import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/sunat-data`;

export const consultarDni = async (dni) => {
    try {
        const response = await fetch(`${API_URL}/dni/${dni}`);
        const data = await response.json();
        if (!response.ok || data.error) {
            throw new Error(data.message || 'Error consultando DNI');
        }
        return data;
    } catch (error) {
        console.error("Error en consultarDni:", error);
        throw error;
    }
};

export const consultarRuc = async (ruc) => {
    try {
        const response = await fetch(`${API_URL}/ruc/${ruc}`);
        const data = await response.json();
        if (!response.ok || data.error) {
            throw new Error(data.message || 'Error consultando RUC');
        }
        return data;
    } catch (error) {
        console.error("Error en consultarRuc:", error);
        throw error;
    }
};
