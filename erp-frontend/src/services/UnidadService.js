import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/unidades`;

export const getUnidades = async () => {
  const response = await axios.get(API_URL);
  const data = Array.isArray(response.data) ? response.data : [];
  return data.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
};

export const getUnidadesActivas = async () => {
  const response = await axios.get(`${API_URL}/activas`);
  const data = Array.isArray(response.data) ? response.data : [];
  return data.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }));
};

export const createUnidad = async (unidad) => {
  const response = await axios.post(API_URL, unidad);
  return response.data;
};

export const updateUnidad = async (id, unidad) => {
  const response = await axios.put(`${API_URL}/${id}`, unidad);
  return response.data;
};

export const deleteUnidad = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`);
  return response.data;
};
