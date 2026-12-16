import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/tablas-costeo`;

export const importarFacturaCosteo = async (factura) => {
  const response = await axios.post(`${API_URL}/importar-factura`, factura);
  return response.data;
};

export const getTablasCosteo = async () => {
  const response = await axios.get(API_URL);
  return response.data;
};

export const getTablaCosteoById = async (id) => {
  const response = await axios.get(`${API_URL}/${id}`);
  return response.data;
};

export const getItemsCosteoPorProducto = async (productoId) => {
  const response = await axios.get(`${API_URL}/por-producto/${productoId}`);
  return response.data;
};

export const createTablaCosteo = async (tabla) => {
  const response = await axios.post(API_URL, tabla);
  return response.data;
};

export const updateTablaCosteo = async (id, tabla) => {
  const response = await axios.put(`${API_URL}/${id}`, tabla);
  return response.data;
};

export const deleteTablaCosteo = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`);
  return response.data;
};

export const saveItemCosteo = async (tablaId, item) => {
  if (item.id) {
    const response = await axios.put(`${API_URL}/${tablaId}/items/${item.id}`, item);
    return response.data;
  } else {
    const response = await axios.post(`${API_URL}/${tablaId}/items`, item);
    return response.data;
  }
};

export const deleteItemCosteo = async (itemId) => {
  const response = await axios.delete(`${API_URL}/items/${itemId}`);
  return response.data;
};

export const vincularProductoItem = async (itemId, productoId = null) => {
  const params = productoId ? { productoId } : {};
  const response = await axios.put(`${API_URL}/items/${itemId}/vincular`, null, { params });
  return response.data;
};

export const crearProductoDesdeItem = async (itemId, { categoriaId, marcaId, unidadId } = {}) => {
  const params = {};
  if (categoriaId) params.categoriaId = categoriaId;
  if (marcaId) params.marcaId = marcaId;
  if (unidadId) params.unidadId = unidadId;
  const response = await axios.post(`${API_URL}/items/${itemId}/crear-producto`, null, { params });
  return response.data;
};

export const sincronizarTablaCosteo = async (tablaId, crearNoEncontrados = false) => {
  const response = await axios.post(`${API_URL}/${tablaId}/sincronizar`, null, {
    params: { crearNoEncontrados }
  });
  return response.data;
};

export const importarTablasExcel = async (tablas, autoVincular = true, crearFaltantes = false) => {
  const response = await axios.post(`${API_URL}/importar-excel`, {
    tablas,
    autoVincular,
    crearFaltantes
  });
  return response.data;
};
