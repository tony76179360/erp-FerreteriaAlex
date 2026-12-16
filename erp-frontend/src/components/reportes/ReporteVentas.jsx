import React, { useState, useEffect } from 'react';
import { Download, Search, Calendar, DollarSign, Activity, FileText } from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { getPagedVentas } from '../../services/VentaService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { Loader2 } from 'lucide-react';

const ReporteVentas = () => {
    const [resumen, setResumen] = useState(null);
    const [ventas, setVentas] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [filtros, setFiltros] = useState({
        fechaInicio: '',
        fechaFin: ''
    });

    const cargarDatos = async () => {
        try {
            setLoading(true);
            const res = await ReporteService.getResumenVentas(filtros.fechaInicio, filtros.fechaFin);
            setResumen(res);
            
            // También cargamos algunas ventas para la vista previa de la tabla (solo primera página para el reporte)
            const pagedVentas = await getPagedVentas(0, 50); 
            // En un caso real, el pagedVentas debería soportar filtros de fecha. 
            // Como VentaService.getPaged no tiene filtros de fecha actualmente, traemos las últimas 50 ventas.
            setVentas(pagedVentas.data?.content || pagedVentas.content || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const handleChangeFiltro = (e) => {
        const { name, value } = e.target;
        setFiltros({ ...filtros, [name]: value });
    };

    const handleExportPDF = () => {
        const columns = [
            { label: 'Fecha', key: 'fecha' },
            { label: 'Documento', key: 'documento' },
            { label: 'Cliente', key: 'cliente' },
            { label: 'Estado', key: 'estado' },
            { label: 'Monto (S/)', key: 'total' }
        ];
        
        const data = ventas.map(v => ({
            fecha: new Date(v.fecha).toLocaleDateString(),
            documento: `${v.tipoComprobante} ${v.numeroComprobante}`,
            cliente: v.clienteNombre || '-',
            estado: v.estadoPago,
            total: v.total
        }));
        
        exportToPDF('Reporte de Ventas (Últimas 50)', columns, data, 'ventas.pdf');
    };

    const handleExportExcel = () => {
        const data = ventas.map(v => ({
            Fecha: new Date(v.fecha).toLocaleString(),
            TipoComprobante: v.tipoComprobante,
            NumeroDocumento: v.numeroComprobante,
            Cliente: v.clienteNombre || '-',
            EstadoPago: v.estadoPago,
            Subtotal: v.subtotal,
            IGV: v.igv,
            Total: v.total
        }));
        exportToExcel(data, 'ventas.xlsx');
    };

    return (
        <div className="p-8 h-full overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center">
                        <Activity className="text-blue-600 mr-3" size={32} /> Reporte de Ventas
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 dark:text-gray-500 mt-1">Resumen financiero y listado de transacciones</p>
                </div>
                <div className="flex space-x-3">
                    <button onClick={handleExportExcel} className="flex items-center space-x-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg shadow transition">
                        <Download size={18} /><span>Excel</span>
                    </button>
                    <button onClick={handleExportPDF} className="flex items-center space-x-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg shadow transition">
                        <Download size={18} /><span>PDF</span>
                    </button>
                </div>
            </div>

            {/* Filtros */}
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 mb-6 flex flex-wrap gap-4 items-end">
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Fecha Inicio</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-2.5 text-gray-400 dark:text-gray-500" size={18} />
                        <input style={{ colorScheme: "light dark" }} type="date" name="fechaInicio" value={filtros.fechaInicio} onChange={handleChangeFiltro} className="pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">Fecha Fin</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-2.5 text-gray-400 dark:text-gray-500" size={18} />
                        <input style={{ colorScheme: "light dark" }} type="date" name="fechaFin" value={filtros.fechaFin} onChange={handleChangeFiltro} className="pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                    </div>
                </div>
                <button onClick={cargarDatos} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg flex items-center space-x-2 shadow transition">
                    <Search size={18} /><span>Filtrar</span>
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-600 h-10 w-10" /></div>
            ) : (
                <>
                    {/* Tarjetas de Resumen */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-blue-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Total Transacciones</p>
                            <p className="text-3xl font-bold text-gray-800 dark:text-gray-100">{resumen?.cantidadTransacciones}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-green-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Monto Total Facturado</p>
                            <p className="text-3xl font-bold text-green-600">S/ {resumen?.montoTotal?.toFixed(2)}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-indigo-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Monto Cobrado (Pagado)</p>
                            <p className="text-3xl font-bold text-indigo-600">S/ {resumen?.montoPagado?.toFixed(2)}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-orange-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Por Cobrar (Pendiente)</p>
                            <p className="text-3xl font-bold text-orange-600">S/ {resumen?.montoPendiente?.toFixed(2)}</p>
                        </div>
                    </div>

                    {/* Tabla de Ventas (Vista previa) */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl shadow overflow-hidden">
                        <div className="p-6 border-b border-gray-100 dark:border-slate-800 flex items-center">
                            <FileText className="text-gray-400 dark:text-gray-500 mr-2" size={20} />
                            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Vista Previa de Transacciones (Últimas 50)</h3>
                        </div>
                        <div className="overflow-x-auto max-h-96">
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-gray-50 dark:bg-slate-800 z-10">
                                    <tr className="text-gray-500 dark:text-gray-400 dark:text-gray-500 text-sm">
                                        <th className="p-4 border-b">Fecha</th>
                                        <th className="p-4 border-b">Documento</th>
                                        <th className="p-4 border-b">Cliente</th>
                                        <th className="p-4 border-b">Estado Pago</th>
                                        <th className="p-4 border-b text-right">Total (S/)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ventas.map(v => (
                                        <tr key={v.id} className="hover:bg-slate-100 hover:shadow-sm dark:hover:bg-slate-800/50 transition-colors group text-sm border-b border-gray-100 dark:border-slate-800">
                                            <td className="p-4 text-gray-600 dark:text-gray-300">{new Date(v.fecha).toLocaleDateString()}</td>
                                            <td className="p-4 font-medium text-gray-800 dark:text-gray-100">{v.tipoComprobante} {v.numeroComprobante}</td>
                                            <td className="p-4 text-gray-600 dark:text-gray-300">
                                                {v.clienteNombre || '-'}
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    v.estadoPago === 'PAGADO' ? 'bg-green-100 text-green-700' :
                                                    v.estadoPago === 'PENDIENTE' ? 'bg-orange-100 text-orange-700' :
                                                    'bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200'
                                                }`}>
                                                    {v.estadoPago}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-bold text-gray-800 dark:text-gray-100">{v.total?.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                    {ventas.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="p-8 text-center text-gray-500 dark:text-gray-400 dark:text-gray-500">No hay ventas registradas</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default ReporteVentas;
