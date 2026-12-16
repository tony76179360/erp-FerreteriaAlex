import React, { useState, useEffect } from 'react';
import { getConfiguracionSunat } from '../services/SunatConfigService';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import QRCode from 'react-qr-code';

const NcPrintTemplate = ({ nc, onCerrar }) => {
    const [empresa, setEmpresa] = useState(null);

    useEffect(() => {
        const fetchEmpresa = async () => {
            try {
                const data = await getConfiguracionSunat();
                setEmpresa(data);
            } catch (error) {
                console.error("Error al obtener configuración de empresa:", error);
            }
        };
        fetchEmpresa();
    }, []);

    if (!nc || !empresa) return null;

    const handlePrint = () => {
        window.print();
    };

    // Llenar detalles hasta tener un mínimo de 15 filas
    const detalles = [...nc.detalles];
    while (detalles.length < 15) {
        detalles.push({ isEmpty: true });
    }

    // Datos del QR según formato SUNAT
    const partesNum = nc.numeroDocumento.split('-');
    const serie = partesNum[0];
    const numero = partesNum[1];
    const fechaEmision = new Date(nc.fechaEmision).toISOString().split('T')[0];
    const docDestinatario = nc.clienteDocumento;
    const tipoDocDestinatario = docDestinatario.length === 11 ? '6' : '1'; // 6 = RUC, 1 = DNI
    
    const qrData = `${empresa.ruc}|07|${serie}|${numero}|${nc.igv.toFixed(2)}|${nc.total.toFixed(2)}|${fechaEmision}|${tipoDocDestinatario}|${docDestinatario}|${nc.hashCpe || ''}|`;

    return (
        <div className="fixed inset-0 z-50 bg-gray-500 overflow-auto flex justify-center print:bg-white print:p-0 p-4">
            <div className="bg-white shadow-xl max-w-4xl w-full mx-auto p-8 print:shadow-none print:p-0 print:w-full print:max-w-full">
                
                {/* Controles solo pantalla */}
                <div className="mb-4 flex justify-end gap-2 print:hidden">
                    <button 
                        onClick={onCerrar}
                        className="px-4 py-2 bg-gray-500 text-white rounded font-medium hover:bg-gray-600"
                    >
                        Cerrar
                    </button>
                    <button 
                        onClick={handlePrint}
                        className="px-4 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 flex items-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                        Imprimir / Guardar PDF
                    </button>
                </div>

                {/* Área de Impresión */}
                <div className="print-area p-8 print:p-0 bg-white">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-6">
                        <div className="w-[60%]">
                            <h1 className="text-xl font-bold uppercase mb-1">{empresa.razonSocial}</h1>
                            <p className="text-sm">{empresa.direccion}</p>
                        </div>
                        <div className="w-[35%] border-2 border-black rounded-lg text-center p-3">
                            <h2 className="text-lg font-bold">R.U.C. N° {empresa.ruc}</h2>
                            <h2 className="text-xl font-bold bg-gray-100 py-1 my-1">NOTA DE CRÉDITO<br/>ELECTRÓNICA</h2>
                            <h2 className="text-lg font-bold">{nc.numeroDocumento}</h2>
                        </div>
                    </div>

                    {/* Cliente y Referencia */}
                    <table className="w-full text-xs border-collapse border border-black mb-4">
                        <tbody>
                            <tr>
                                <td className="border border-black p-2 bg-gray-100 font-bold w-[15%]">SEÑOR(ES)</td>
                                <td className="border border-black p-2 w-[50%]">{nc.clienteNombre}</td>
                                <td className="border border-black p-2 bg-gray-100 font-bold w-[15%]">FECHA EMISIÓN</td>
                                <td className="border border-black p-2 w-[20%]">{new Date(nc.fechaEmision).toLocaleDateString()}</td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 bg-gray-100 font-bold">RUC / DNI</td>
                                <td className="border border-black p-2">{nc.clienteDocumento}</td>
                                <td className="border border-black p-2 bg-gray-100 font-bold">MONEDA</td>
                                <td className="border border-black p-2">SOLES</td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 bg-gray-100 font-bold">DOC. QUE MODIFICA</td>
                                <td className="border border-black p-2">{nc.documentoModificado}</td>
                                <td className="border border-black p-2 bg-gray-100 font-bold">MOTIVO</td>
                                <td className="border border-black p-2" title={nc.motivoDescripcion}>{nc.codigoMotivo} - {nc.motivoDescripcion}</td>
                            </tr>
                        </tbody>
                    </table>

                    {/* Detalles */}
                    <table className="w-full border-collapse border border-black text-xs text-center">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="border border-black p-2 w-12">ITEM</th>
                                <th className="border border-black p-2 w-20">CANTIDAD</th>
                                <th className="border border-black p-2 w-20">U. MEDIDA</th>
                                <th className="border border-black p-2">DESCRIPCIÓN</th>
                                <th className="border border-black p-2 w-24">P. UNITARIO</th>
                                <th className="border border-black p-2 w-24">VALOR TOTAL</th>
                            </tr>
                        </thead>
                        <tbody>
                            {detalles.map((det, index) => {
                                if (det.isEmpty) {
                                    return (
                                        <tr key={`empty-${index}`} className="h-6">
                                            <td className="border-l border-r border-black p-1"></td>
                                            <td className="border-l border-r border-black p-1"></td>
                                            <td className="border-l border-r border-black p-1"></td>
                                            <td className="border-l border-r border-black p-1"></td>
                                            <td className="border-l border-r border-black p-1"></td>
                                            <td className="border-l border-r border-black p-1"></td>
                                        </tr>
                                    );
                                }
                                return (
                                    <tr key={index}>
                                        <td className="border-l border-r border-black p-1">{index + 1}</td>
                                        <td className="border-l border-r border-black p-1">{Number(det.cantidad).toFixed(2)}</td>
                                        <td className="border-l border-r border-black p-1 text-center uppercase font-semibold">{obtenerAbreviaturaUnidad(det)}</td>
                                        <td className="border-l border-r border-black p-1 text-left">{det.productoNombre}</td>
                                        <td className="border-l border-r border-black p-1">{Number(det.precioUnitario).toFixed(2)}</td>
                                        <td className="border-l border-r border-black p-1">{Number(det.subtotal).toFixed(2)}</td>
                                    </tr>
                                );
                            })}
                            <tr>
                                <td className="border-t border-black p-0" colSpan="6"></td>
                            </tr>
                        </tbody>
                    </table>

                    {/* Totales */}
                    <div className="flex justify-end mt-4">
                        <table className="text-sm font-bold border-collapse border border-black w-64">
                            <tbody>
                                <tr>
                                    <td className="border border-black p-2 bg-gray-100">SUBTOTAL</td>
                                    <td className="border border-black p-2 text-right">S/ {nc.subtotal?.toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td className="border border-black p-2 bg-gray-100">IGV (18%)</td>
                                    <td className="border border-black p-2 text-right">S/ {nc.igv?.toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td className="border border-black p-2 bg-gray-100">TOTAL</td>
                                    <td className="border border-black p-2 text-right">S/ {nc.total?.toFixed(2)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* QR Code and Hash */}
                    <div className="mt-6 flex items-end justify-between">
                        <div className="flex flex-col gap-2">
                            {nc.hashCpe && (
                                <div className="text-xs">
                                    <span className="font-bold">Resumen (Hash):</span> {nc.hashCpe}
                                </div>
                            )}
                            <div className="text-xs text-gray-600">
                                Representación impresa de la Nota de Crédito Electrónica.
                            </div>
                        </div>
                        <div className="border p-2 bg-white">
                            <QRCode value={qrData} size={100} />
                        </div>
                    </div>

                    <style>{`
                        @media print {
                            body * {
                                visibility: hidden;
                            }
                            .print-area, .print-area * {
                                visibility: visible;
                            }
                            .print-area {
                                position: absolute;
                                left: 0;
                                top: 0;
                                width: 100% !important;
                                margin: 0 !important;
                                padding: 0 !important;
                            }
                            @page { size: auto;  margin: 0mm; }
                        }
                    `}</style>
                </div>
            </div>
        </div>
    );
};

export default NcPrintTemplate;
