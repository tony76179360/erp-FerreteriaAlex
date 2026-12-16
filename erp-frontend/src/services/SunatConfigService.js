import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/sunat/config`;

export const getConfiguracionSunat = async () => {
  const response = await axios.get(API_URL);
  return response.data;
};

export const saveConfiguracionSunat = async (config) => {
  const response = await axios.post(API_URL, config);
  return response.data;
};

export const uploadCertificado = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post(`${API_URL}/certificado`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
};
