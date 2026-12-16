import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/ventas`;

export const getVentas = async () => {
    try {
        const response = await axios.get(API_URL);
        return response.data;
    } catch (error) {
        console.error('Error fetching ventas:', error);
        throw error;
    }
};

export const getPagedVentas = async (page = 0, size = 10, filters = {}) => {
    try {
        const params = { page, size, ...filters };
        // Remove empty filters
        Object.keys(params).forEach(key => {
            if (params[key] === '' || params[key] === null || params[key] === undefined || params[key] === 'Todos') {
                delete params[key];
            }
        });
        const response = await axios.get(`${API_URL}/paged`, { params });
        return response.data;
    } catch (error) {
        console.error('Error fetching paged ventas:', error);
        throw error;
    }
};

export const getVentaById = async (id) => {
    try {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data;
    } catch (error) {
        console.error(`Error fetching venta ${id}:`, error);
        throw error;
    }
};

export const createVenta = async (ventaData) => {
    try {
        const response = await axios.post(API_URL, ventaData);
        return response.data;
    } catch (error) {
        console.error("Error al crear venta", error);
        throw error;
    }
};

export const cobrarVenta = async (id, medioPago = null) => {
    try {
        const response = await axios.put(`${API_URL}/${id}/cobrar`, null, {
            params: medioPago ? { medioPago } : {}
        });
        return response.data;
    } catch (error) {
        console.error("Error al cobrar venta", error);
        throw error;
    }
};

export const anularNotaVenta = async (id, motivo = '') => {
    try {
        const response = await axios.put(`${API_URL}/${id}/anular-nota-venta`, null, {
            params: { motivo }
        });
        return response.data;
    } catch (error) {
        console.error("Error al anular nota de venta", error);
        throw error;
    }
};

export const getXmlUrl = (id) => `${API_URL}/${id}/xml`;
export const getCdrUrl = (id) => `${API_URL}/${id}/cdr`;

export const downloadXML = async (id, customFileName) => {
    try {
        const url = getXmlUrl(id);
        const res = await axios.get(url, { responseType: 'blob' });
        if (res.status === 200 && res.data) {
            let filename = customFileName || `comprobante_${id}.xml`;
            const disposition = res.headers['content-disposition'];
            if (disposition && disposition.includes('filename=')) {
                const match = disposition.match(/filename="?([^";]+)"?/);
                if (match && match[1]) filename = match[1];
            }
            const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/xml' }));
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
            return true;
        }
    } catch (err) {
        console.warn('Descarga por axios falló, abriendo en ventana directa:', err);
        window.open(getXmlUrl(id), '_blank');
    }
};

export const downloadCDR = async (id, customFileName) => {
    try {
        const url = getCdrUrl(id);
        const res = await axios.get(url, { responseType: 'blob' });
        if (res.status === 200 && res.data) {
            let filename = customFileName || `CDR_${id}.zip`;
            const disposition = res.headers['content-disposition'];
            if (disposition && disposition.includes('filename=')) {
                const match = disposition.match(/filename="?([^";]+)"?/);
                if (match && match[1]) filename = match[1];
            }
            const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
            return true;
        }
    } catch (err) {
        console.warn('Descarga de CDR por axios falló, abriendo en ventana directa:', err);
        window.open(getCdrUrl(id), '_blank');
    }
};

export const reenviarSunat = async (id) => {
    try {
        const response = await axios.post(`${API_URL}/${id}/reenviar-sunat`);
        return response.data;
    } catch (error) {
        console.error(`Error al reenviar venta ${id} a SUNAT:`, error);
        throw error;
    }
};

export const reintentarSunatPendientes = async () => {
    try {
        const response = await axios.post(`${API_URL}/reintentar-sunat-pendientes`);
        return response.data;
    } catch (error) {
        console.error('Error al reintentar pendientes SUNAT:', error);
        throw error;
    }
};

export const validarVentaExterna = async (tipoComprobante, numeroDocumento) => {
    try {
        const response = await axios.get(`${API_URL}/validar-externa`, {
            params: { tipoComprobante, numeroDocumento }
        });
        return response.data;
    } catch (error) {
        console.error("Error al validar comprobante externo", error);
        return { existe: false };
    }
};

export const registrarVentaExterna = async (datos, file = null) => {
    try {
        if (file) {
            const formData = new FormData();
            formData.append('datos', JSON.stringify(datos));
            formData.append('file', file);
            const response = await axios.post(`${API_URL}/externa`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            return response.data;
        } else {
            const response = await axios.post(`${API_URL}/externa-json`, datos);
            return response.data;
        }
    } catch (error) {
        console.error("Error al registrar venta externa", error);
        throw error;
    }
};




export const getClientesConNotasPendientes = async () => {
    try {
        const response = await axios.get(`${API_URL}/clientes-con-notas-pendientes`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener clientes con notas pendientes:", error);
        throw error;
    }
};

export const getNotasPendientesPorCliente = async (clienteId) => {
    try {
        const response = await axios.get(`${API_URL}/notas-pendientes/${clienteId}`);
        return response.data;
    } catch (error) {
        console.error(`Error al obtener notas pendientes del cliente ${clienteId}:`, error);
        throw error;
    }
};

export const consolidarNotasVenta = async (payload) => {
    try {
        const response = await axios.post(`${API_URL}/consolidar-notas`, payload);
        return response.data;
    } catch (error) {
        console.error("Error al consolidar notas de venta:", error);
        throw error;
    }
};
