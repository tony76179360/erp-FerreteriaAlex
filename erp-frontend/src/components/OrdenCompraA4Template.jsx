import React, { useState, useEffect, forwardRef } from 'react';
import logoFe from '../assets/logo-demo.svg';
import { EMPRESA_DEMO } from '../config/demo';
import { getConfiguracionSunat } from '../services/SunatConfigService';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';

const OrdenCompraA4Template = forwardRef(({ orden, mostrarCodigo = false, onReady }, ref) => {
    const [empresa, setEmpresa] = useState({ ...EMPRESA_DEMO });

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const data = await getConfiguracionSunat();
                if (data && data.ruc) {
                    setEmpresa(prev => ({
                        ...prev,
                        ...data,
                        nombreComercial: data.nombreComercial || prev.nombreComercial,
                        direccion: data.direccion || prev.direccion,
                        telefono: data.telefono || prev.telefono,
                        correo: data.correo || data.email || prev.correo
                    }));
                }
            } catch {
                // Mantener datos por defecto
            } finally {
                onReady?.();
            }
        };
        fetchConfig();
    }, [onReady]);

    if (!orden) return null;

    const numDoc = orden?.numeroDocumento || 'OC-00001';
    const proveedorNom = orden?.proveedorNombre || orden?.proveedor?.razonSocial || orden?.proveedor?.nombreRazonSocial || 'PROVEEDOR GENERAL / POR COTIZAR';
    const proveedorRuc = orden?.proveedorDocumento || orden?.proveedor?.numeroDocumento || '-';

    const fechaObj = orden.fechaEmision ? new Date(orden.fechaEmision) : (orden.fecha ? new Date(orden.fecha) : new Date());
    const fechaEmisionStr = fechaObj.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });

    const detalles = orden.detalles || [];
    const showCodigo = Boolean(mostrarCodigo ?? orden?.mostrarCodigo);

    return (
        <div
            ref={ref}
            className="orden-compra-a4-document bg-white text-slate-900 mx-auto box-border"
            style={{
                width: '210mm',
                minHeight: '297mm',
                padding: '12mm 15mm',
                fontFamily: "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
                fontSize: '11px',
                lineHeight: '1.3'
            }}
        >
            {/* ── 1. CABECERA: LOGO / EMPRESA / RECUADRO ORDEN DE COMPRA ── */}
            <div className="flex justify-between items-start gap-4 mb-4">
                {/* Lado Izquierdo: Logotipo y Datos Fiscales */}
                <div className="w-[60%] flex gap-4 items-center">
                    <div className="w-28 shrink-0 flex items-center justify-center">
                        <img 
                            src={logoFe} 
                            alt="Logo Empresa" 
                            className="max-h-24 max-w-full object-contain"
                        />
                    </div>
                    <div className="space-y-0.5">
                        <h1 className="text-sm font-black text-slate-950 uppercase tracking-tight leading-snug">
                            {empresa.razonSocial}
                        </h1>
                        <p className="text-xs font-bold text-red-600 uppercase tracking-wide">
                            {empresa.nombreComercial}
                        </p>
                        <p className="text-[10px] text-slate-600 leading-tight">
                            {empresa.direccion}
                        </p>
                        <div className="text-[10px] text-slate-500 pt-0.5 space-x-2">
                            <span><strong>Telf:</strong> {empresa.telefono}</span>
                            <span><strong>Email:</strong> {empresa.correo}</span>
                        </div>
                    </div>
                </div>

                {/* Lado Derecho: Recuadro Oficial Orden de Compra */}
                <div className="w-[38%] border-2 border-slate-900 rounded-xl text-center py-3 px-2 bg-white shrink-0 shadow-2xs">
                    <h2 className="text-sm font-black text-slate-900 tracking-wider">
                        R.U.C. N° {empresa.ruc}
                    </h2>
                    <div className="bg-slate-100 my-1.5 py-1 px-1 border-y border-slate-300">
                        <h3 className="text-xs font-black uppercase text-slate-900 tracking-wide">
                            SOLICITUD DE COTIZACIÓN
                        </h3>
                    </div>
                    <h2 className="text-base font-bold text-slate-950 tracking-widest font-mono">
                        {numDoc}
                    </h2>
                </div>
            </div>

            {/* ── 2. DATOS DEL PROVEEDOR Y DOCUMENTO ── */}
            <div className="border border-slate-300 rounded-lg p-2.5 mb-4 bg-slate-50/40 text-[11px]">
                <div className="grid grid-cols-12 gap-y-1.5 gap-x-2">
                    {/* Fila 1 */}
                    <div className="col-span-8 flex">
                        <span className="font-bold text-slate-700 w-24 shrink-0">SEÑOR(ES):</span>
                        <span className="font-semibold text-slate-950 uppercase truncate">{proveedorNom}</span>
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">FECHA EMISIÓN:</span>
                        <span className="font-semibold text-slate-950">{fechaEmisionStr}</span>
                    </div>

                    {/* Fila 2 */}
                    <div className="col-span-8 flex">
                        <span className="font-bold text-slate-700 w-24 shrink-0">R.U.C.:</span>
                        <span className="font-mono font-bold text-slate-950">{proveedorRuc}</span>
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">ESTADO:</span>
                        <span className="font-bold text-emerald-700 uppercase">{orden.estado || 'PENDIENTE'}</span>
                    </div>

                    {/* Observaciones si existen */}
                    {orden.observaciones && (
                        <div className="col-span-12 flex pt-1 mt-0.5 border-t border-slate-200 text-[10px]">
                            <span className="font-bold text-slate-600 w-24 shrink-0">OBSERVACIONES:</span>
                            <span className="text-slate-800 font-medium">{orden.observaciones}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* ── 3. TABLA DE PRODUCTOS (SOLO ÍTEM, CANT, U.M., DESCRIPCIÓN) ── */}
            <div className="border border-slate-400 rounded-lg overflow-hidden mb-4">
                <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                        <tr className="bg-slate-100 text-slate-900 border-b border-slate-400 text-center font-bold">
                            <th className="py-2 px-1 border-r border-slate-300 w-10">ÍTEM</th>
                            {showCodigo && (
                                <th className="py-2 px-2 border-r border-slate-300 w-28 text-center font-mono tracking-wider">CÓDIGO</th>
                            )}
                            <th className={`py-2 px-1 border-r border-slate-300 ${showCodigo ? 'w-20' : 'w-24'} text-center`}>CANT.</th>
                            <th className={`py-2 px-1 border-r border-slate-300 ${showCodigo ? 'w-16' : 'w-20'} text-center`}>U.M.</th>
                            <th className="py-2 px-3 text-left">DESCRIPCIÓN</th>
                        </tr>
                    </thead>
                    <tbody>
                        {detalles.map((item, index) => {
                            const cant = Number(item.cantidad || 0);
                            const cod = item.productoCodigo || item.codigo || item.codigoOriginal || '-';

                            return (
                                <tr key={index} className={`border-b border-slate-200 ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                                    <td className="py-2 px-1 border-r border-slate-200 text-center text-slate-600 font-mono">
                                        {index + 1}
                                    </td>
                                    {showCodigo && (
                                        <td className="py-2 px-2 border-r border-slate-200 text-center font-mono font-bold text-[10px] text-slate-800 uppercase">
                                            {cod}
                                        </td>
                                    )}
                                    <td className="py-2 px-1 border-r border-slate-200 text-center font-bold text-slate-900">
                                        {cant.toFixed(2)}
                                    </td>
                                    <td className="py-2 px-1 border-r border-slate-200 text-center text-[10px] font-semibold text-slate-700 uppercase">
                                        {obtenerAbreviaturaUnidad(item)}
                                    </td>
                                    <td className="py-2 px-3 text-left">
                                        <div className="font-semibold text-slate-950 uppercase leading-snug">
                                            {item.productoNombre}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {detalles.length === 0 && (
                            <tr>
                                <td colSpan={showCodigo ? 5 : 4} className="py-8 text-center text-slate-400">
                                    No hay productos en esta solicitud de cotización
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
});

OrdenCompraA4Template.displayName = 'OrdenCompraA4Template';

export default OrdenCompraA4Template;
