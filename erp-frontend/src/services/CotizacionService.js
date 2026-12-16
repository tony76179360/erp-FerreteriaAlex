import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/cotizaciones`;

export const getCotizaciones = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error("Error fetching cotizaciones", error);
        throw error;
    }
};

export const getCotizacionById = async (id) => {
    try {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data;
    } catch (error) {
        console.error("Error fetching cotizacion by id", error);
        throw error;
    }
};

export const createCotizacion = async (cotizacionData) => {
    try {
        const response = await axios.post(API_URL, cotizacionData);
        return response.data;
    } catch (error) {
        console.error("Error creating cotizacion", error);
        throw error;
    }
};

export const updateCotizacion = async (id, cotizacionData) => {
    try {
        const response = await axios.put(`${API_URL}/${id}`, cotizacionData);
        return response.data;
    } catch (error) {
        console.error("Error updating cotizacion", error);
        throw error;
    }
};

export const cambiarEstadoCotizacion = async (id, estado) => {
    try {
        const response = await axios.patch(`${API_URL}/${id}/estado`, { estado });
        return response.data;
    } catch (error) {
        console.error(`Error updating estado for cotizacion ${id}:`, error);
        throw error;
    }
};

