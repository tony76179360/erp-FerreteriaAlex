import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/api/v1/caja`;

class CajaService {
    getSesionAbierta() {
        return axios.get(`${API_URL}/abierta`);
    }

    abrirCaja(saldoInicial, usuarioId) {
        return axios.post(`${API_URL}/abrir`, null, {
            params: {
                saldoInicial,
                usuarioId
            }
        });
    }

    cerrarCaja() {
        return axios.post(`${API_URL}/cerrar`);
    }

    registrarMovimiento(movimiento) {
        return axios.post(`${API_URL}/movimientos`, movimiento);
    }

    getMovimientos(sesionId) {
        return axios.get(`${API_URL}/${sesionId}/movimientos`);
    }

    getHistorial() {
        return axios.get(`${API_URL}/historial`);
    }

    getSesionById(id) {
        return axios.get(`${API_URL}/sesiones/${id}`);
    }

    getVentasHuerfanas() {
        return axios.get(`${API_URL}/ventas-huerfanas`);
    }

    sincronizarVentas() {
        return axios.post(`${API_URL}/sincronizar-ventas`);
    }
}

export default new CajaService();
