import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/productos`;

export const getProductos = async () => {
  const response = await axios.get(API_URL);
  return response.data;
};

export const getPagedProductos = async (page = 0, size = 10, search = '', categoriaId = '', marcaId = '', activo = '') => {
  const params = { page, size };
  if (search) params.search = search;
  if (categoriaId) params.categoriaId = categoriaId;
  if (marcaId) params.marcaId = marcaId;
  if (activo !== '' && activo !== 'todos') params.activo = activo === 'activo' || activo === true;
  
  const response = await axios.get(`${API_URL}/paged`, { params });
  return response.data;
};

export const getProductosActivos = async () => {
  const response = await axios.get(`${API_URL}/activos`);
  return response.data;
};

export const getProductosCompatibles = async (id) => {
  const response = await axios.get(`${API_URL}/${id}/compatibles`);
  return response.data;
};

export const createProducto = async (producto) => {
  const response = await axios.post(API_URL, producto);
  return response.data;
};

export const updateProducto = async (id, producto) => {
  const response = await axios.put(`${API_URL}/${id}`, producto);
  return response.data;
};

export const deleteProducto = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`);
  return response.data;
};

export const desactivarProducto = async (id) => {
  const response = await axios.patch(`${API_URL}/${id}/desactivar`);
  return response.data;
};
