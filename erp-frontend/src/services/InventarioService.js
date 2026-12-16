import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/inventario`;

export const registrarAjuste = async (ajuste) => {
    const response = await axios.post(`${API_URL}/ajuste`, ajuste);
    return response.data;
};

export const registrarConteoRapido = async (data) => {
    const response = await axios.post(`${API_URL}/conteo-rapido`, data);
    return response.data;
};

export const registrarConteoMasivo = async (data) => {
    const response = await axios.post(`${API_URL}/conteo-masivo`, data);
    return response.data;
};

