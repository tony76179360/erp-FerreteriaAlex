import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/notas-credito`;

class NotaCreditoService {
    listar() {
        return axios.get(API_URL);
    }

    generar(ventaId, codigoMotivo, motivoDescripcion) {
        return axios.post(`${API_URL}/generar`, {
            ventaId,
            codigoMotivo,
            motivoDescripcion
        });
    }

    getXmlUrl(id) {
        return `${API_URL}/${id}/xml`;
    }

    getCdrUrl(id) {
        return `${API_URL}/${id}/cdr`;
    }

    async downloadXML(id, customFileName) {
        try {
            const url = this.getXmlUrl(id);
            const res = await axios.get(url, { responseType: 'blob' });
            if (res.status === 200 && res.data) {
                let filename = customFileName || `nota_credito_${id}.xml`;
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
            console.warn('Descarga NC XML falló vía axios, abriendo directa:', err);
            window.open(this.getXmlUrl(id), '_blank');
        }
    }
}

export default new NotaCreditoService();
