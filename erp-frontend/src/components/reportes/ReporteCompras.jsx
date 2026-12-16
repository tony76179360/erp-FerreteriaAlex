import React, { useState, useEffect } from 'react';
import { Download, Search, Calendar, ShoppingBag, FileText } from 'lucide-react';
import ReporteService from '../../services/ReporteService';
import { getCompras } from '../../services/CompraService';
import { exportToPDF, exportToExcel } from '../../utils/exportUtils';
import { Loader2 } from 'lucide-react';

const ReporteCompras = () => {
    const [resumen, setResumen] = useState(null);
    const [compras, setCompras] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [filtros, setFiltros] = useState({
        fechaInicio: '',
        fechaFin: ''
    });

    const cargarDatos = async () => {
        try {
            setLoading(true);
            const res = await ReporteService.getResumenCompras(filtros.fechaInicio, filtros.fechaFin);
            setResumen(res);
            
            // En un caso real, el listado de compras también debería ser filtrado en el backend
            // Aquí traemos todas y las filtramos localmente para la vista previa
            let todasLasCompras = await getCompras();
            if (filtros.fechaInicio) {
                todasLasCompras = todasLasCompras.filter(c => new Date(c.fechaEmision) >= new Date(filtros.fechaInicio));
            }
            if (filtros.fechaFin) {
                todasLasCompras = todasLasCompras.filter(c => new Date(c.fechaEmision) <= new Date(filtros.fechaFin));
            }
            setCompras(todasLasCompras.slice(0, 50)); // Solo mostramos 50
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
            { label: 'Proveedor', key: 'proveedor' },
            { label: 'Estado', key: 'estado' },
            { label: 'Total (S/)', key: 'total' }
        ];
        
        const data = compras.map(c => ({
            fecha: new Date(c.fechaEmision).toLocaleDateString(),
            documento: `${c.tipoComprobante} ${c.numeroDocumento}`,
            proveedor: c.proveedor?.razonSocial || '-',
            estado: c.estado,
            total: c.total
        }));
        
        exportToPDF('Reporte de Compras', columns, data, 'compras.pdf');
    };

    const handleExportExcel = () => {
        const data = compras.map(c => ({
            Fecha: new Date(c.fechaEmision).toLocaleString(),
            TipoComprobante: c.tipoComprobante,
            NumeroDocumento: c.numeroDocumento,
            Proveedor: c.proveedor?.razonSocial || '',
            Estado: c.estado,
            Subtotal: c.subtotal,
            IGV: c.igv,
            Total: c.total
        }));
        exportToExcel(data, 'compras.xlsx');
    };

    return (
        <div className="p-8 h-full overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center">
                        <ShoppingBag className="text-emerald-600 mr-3" size={32} /> Reporte de Compras
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 dark:text-gray-500 mt-1">Resumen financiero y listado de abastecimientos</p>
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
                <div className="flex justify-center py-20"><Loader2 className="animate-spin text-emerald-600 h-10 w-10" /></div>
            ) : (
                <>
                    {/* Tarjetas de Resumen */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-emerald-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Total Compras</p>
                            <p className="text-3xl font-bold text-gray-800 dark:text-gray-100">{resumen?.cantidadTransacciones}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-blue-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Monto Total Facturado</p>
                            <p className="text-3xl font-bold text-blue-600">S/ {resumen?.montoTotal?.toFixed(2)}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-indigo-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Monto Pagado</p>
                            <p className="text-3xl font-bold text-indigo-600">S/ {resumen?.montoPagado?.toFixed(2)}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-6 border-l-4 border-red-500">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-1">Cuentas por Pagar (Pendiente)</p>
                            <p className="text-3xl font-bold text-red-600">S/ {resumen?.montoPendiente?.toFixed(2)}</p>
                        </div>
                    </div>

                    {/* Tabla de Compras (Vista previa) */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl shadow overflow-hidden">
                        <div className="p-6 border-b border-gray-100 dark:border-slate-800 flex items-center">
                            <FileText className="text-gray-400 dark:text-gray-500 mr-2" size={20} />
                            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Vista Previa de Abastecimientos (Últimas 50)</h3>
                        </div>
                        <div className="overflow-x-auto max-h-96">
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-gray-50 dark:bg-slate-800 z-10">
                                    <tr className="text-gray-500 dark:text-gray-400 dark:text-gray-500 text-sm">
                                        <th className="p-4 border-b">Fecha</th>
                                        <th className="p-4 border-b">Documento</th>
                                        <th className="p-4 border-b">Proveedor</th>
                                        <th className="p-4 border-b">Estado</th>
                                        <th className="p-4 border-b text-right">Total (S/)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {compras.map(c => (
                                        <tr key={c.id} className="hover:bg-slate-100 hover:shadow-sm dark:hover:bg-slate-800/50 transition-colors group text-sm border-b border-gray-100 dark:border-slate-800">
                                            <td className="p-4 text-gray-600 dark:text-gray-300">{new Date(c.fechaEmision).toLocaleDateString()}</td>
                                            <td className="p-4 font-medium text-gray-800 dark:text-gray-100">{c.tipoComprobante} {c.numeroDocumento}</td>
                                            <td className="p-4 text-gray-600 dark:text-gray-300">{c.proveedor?.razonSocial || '-'}</td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    c.estado === 'EMITIDO' ? 'bg-green-100 text-green-700' :
                                                    c.estado === 'ANULADO' ? 'bg-red-100 text-red-700' :
                                                    'bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200'
                                                }`}>
                                                    {c.estado}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-bold text-gray-800 dark:text-gray-100">{c.total?.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                    {compras.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="p-8 text-center text-gray-500 dark:text-gray-400 dark:text-gray-500">No hay compras registradas</td>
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

export default ReporteCompras;
