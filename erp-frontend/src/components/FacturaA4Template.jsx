import React, { useState, useEffect, forwardRef } from 'react';
import QRCode from 'react-qr-code';
import logoFe from '../assets/logo-alex.png';
import { EMPRESA_DEMO, CONSULTA_URL } from '../config/demo';
import { getConfiguracionSunat } from '../services/SunatConfigService';
import { numeroALetras } from '../utils/numeroALetras';
import { formatearDescripcionComprobante } from '../utils/comboUtils';
import { obtenerAbreviaturaUnidad } from '../utils/unidadUtils';
import { getClienteDocumentoInfo, getClienteNombreImpresion } from '../utils/clienteDocumentoUtils';

const FacturaA4Template = forwardRef(({ venta }, ref) => {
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
            } catch (err) {
                // Mantener datos por defecto
            }
        };
        fetchConfig();
    }, []);

    if (!venta) return null;

    const isFactura = venta?.tipoComprobante === 'FACTURA';
    const isBoleta = venta?.tipoComprobante === 'BOLETA';
    const isNotaVenta = !isFactura && !isBoleta;

    let denominacion = 'FACTURA ELECTRÓNICA';
    let codigoTipoCpe = '01';

    if (isBoleta) {
        denominacion = 'BOLETA DE VENTA ELECTRÓNICA';
        codigoTipoCpe = '03';
    } else if (isNotaVenta) {
        denominacion = 'NOTA DE VENTA';
        codigoTipoCpe = '00';
    }

    const numDoc = venta?.numeroComprobante || '00000000';
    const infoDoc = getClienteDocumentoInfo(venta?.clienteDocumento, venta?.clienteTipoDocumento, isFactura);
    const clienteDoc = infoDoc.numeroMostrar;
    let tipoDocIdentidad = infoDoc.codigoSunat;
    const clienteNom = getClienteNombreImpresion(venta);
    const clienteDir = (venta?.clienteDireccion || '').trim();

    const fechaObj = venta.fecha ? new Date(venta.fecha) : new Date();
    const fechaEmisionStr = fechaObj.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
    const horaEmisionStr = fechaObj.toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });

    const fechaVtoStr = venta.fechaVencimiento
        ? new Date(venta.fechaVencimiento).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        })
        : fechaEmisionStr;

    const esCredito = venta.estadoPago === 'PENDIENTE' || venta.estadoPago === 'PARCIAL';
    const condicionPago = esCredito ? 'CRÉDITO' : 'CONTADO';
    const medioPago = venta.medioPago || 'EFECTIVO';

    // Subtotales y Totales numéricos
    const subtotal = Number(venta.subtotal || 0);
    const igv = Number(venta.igv || 0);
    const total = Number(venta.total || 0);
    const descuentoTotal = Number(venta.descuentoTotal || 0);
    const montoRetencion = Number(venta.montoRetencion || 0);
    const netoPagar = total - montoRetencion;

    // Trama QR oficial SUNAT
    const fechaISO = (typeof venta.fecha === 'string' ? venta.fecha : fechaObj.toISOString()).substring(0, 10);
    const qrData = `${empresa.ruc}|${codigoTipoCpe}|${numDoc}|${igv.toFixed(2)}|${total.toFixed(2)}|${fechaISO}|${tipoDocIdentidad}|${clienteDoc}|${venta.hashCpe || ''}|`;

    // Filtramos los ítems excluyendo los que son accesorios puros para renderizarlos anidados al principal
    const itemsPrincipales = (venta.detalles || []).filter(item => !item.esAccesorio);

    return (
        <div
            ref={ref}
            className="factura-a4-document bg-white text-slate-900 mx-auto box-border"
            style={{
                width: '210mm',
                minHeight: '297mm',
                padding: '12mm 15mm',
                fontFamily: "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
                fontSize: '11px',
                lineHeight: '1.3'
            }}
        >
            {/* ── 1. CABECERA: LOGO / EMPRESA / RECUADRO SUNAT ── */}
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

                {/* Lado Derecho: Recuadro Oficial SUNAT */}
                <div className="w-[38%] border-2 border-slate-900 rounded-xl text-center py-3 px-2 bg-white shrink-0 shadow-2xs">
                    <h2 className="text-sm font-black text-slate-900 tracking-wider">
                        R.U.C. N° {empresa.ruc}
                    </h2>
                    <div className="bg-slate-100 my-1.5 py-1 px-1 border-y border-slate-300">
                        <h3 className="text-xs font-black uppercase text-slate-900 tracking-wide">
                            {denominacion}
                        </h3>
                    </div>
                    <h2 className="text-base font-bold text-slate-950 tracking-widest font-mono">
                        {numDoc}
                    </h2>
                </div>
            </div>

            {/* ── 2. DATOS DEL CLIENTE Y DE LA OPERACIÓN ── */}
            <div className="border border-slate-300 rounded-lg p-2.5 mb-4 bg-slate-50/40 text-[11px]">
                <div className="grid grid-cols-12 gap-y-1 gap-x-2">
                    {/* Fila 1 */}
                    <div className="col-span-8 flex">
                        {clienteNom && <>
                        <span className="font-bold text-slate-700 w-24 shrink-0">SEÑOR(ES):</span>
                        <span className="font-semibold text-slate-950 uppercase truncate">{clienteNom}</span>
                        </>}
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">FECHA EMISIÓN:</span>
                        <span className="font-semibold text-slate-950">{fechaEmisionStr} {horaEmisionStr}</span>
                    </div>

                    {/* Fila 2 */}
                    <div className="col-span-8 flex">
                        {infoDoc.tieneDocumento && <>
                        <span className="font-bold text-slate-700 w-24 shrink-0">{infoDoc.etiquetaA4}</span>
                        <span className="font-mono font-bold text-slate-950">{clienteDoc}</span>
                        </>}
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">FECHA VCTO:</span>
                        <span className="font-semibold text-slate-950">{fechaVtoStr}</span>
                    </div>

                    {/* Fila 3 */}
                    <div className="col-span-8 flex">
                        {clienteDir && clienteDir !== '-' && <>
                        <span className="font-bold text-slate-700 w-24 shrink-0">DIRECCIÓN:</span>
                        <span className="font-semibold text-slate-950 uppercase truncate">{clienteDir}</span>
                        </>}
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">COND. PAGO:</span>
                        <span className="font-bold text-indigo-700 uppercase">{condicionPago}</span>
                    </div>

                    {/* Fila 4 */}
                    <div className="col-span-8 flex">
                        <span className="font-bold text-slate-700 w-24 shrink-0">MEDIO PAGO:</span>
                        <span className="font-semibold text-slate-950 uppercase">{medioPago}</span>
                    </div>
                    <div className="col-span-4 flex">
                        <span className="font-bold text-slate-700 w-28 shrink-0">MONEDA:</span>
                        <span className="font-semibold text-slate-950">SOLES (PEN)</span>
                    </div>

                    {/* Fila: Guía de Remisión si aplica */}
                    {venta.numeroGuia && (
                        <div className="col-span-12 flex pt-0.5 border-t border-slate-200 text-[10px]">
                            <span className="font-bold text-slate-700 w-24 shrink-0">GUÍA REMISIÓN:</span>
                            <span className="font-mono font-bold text-slate-950 uppercase">{venta.numeroGuia}</span>
                        </div>
                    )}

                    {/* Fila: Orden de Compra si aplica */}
                    {venta.ordenCompra && (
                        <div className="col-span-12 flex pt-0.5 border-t border-slate-200 text-[10px]">
                            <span className="font-bold text-slate-700 w-24 shrink-0">ORDEN COMPRA:</span>
                            <span className="font-mono font-bold text-slate-950 uppercase">{venta.ordenCompra}</span>
                        </div>
                    )}

                    {/* Fila: Observaciones / Leyendas SUNAT */}
                    {venta.observaciones && (
                        <div className="col-span-12 flex pt-0.5 border-t border-slate-200 text-[10px]">
                            <span className="font-bold text-slate-700 w-24 shrink-0">OBSERVACIONES:</span>
                            <span className="text-slate-800 font-medium">{venta.observaciones}</span>
                        </div>
                    )}

                    {/* Fila: Vendedor */}
                    {venta.vendedor && (
                        <div className="col-span-12 flex pt-0.5 border-t border-slate-200 text-[10px]">
                            <span className="font-bold text-slate-600 w-24 shrink-0">ATENDIDO POR:</span>
                            <span className="text-slate-800 uppercase font-medium">{venta.vendedor}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* ── 3. TABLA DE PRODUCTOS / ÍTEMS ── */}
            <div className="border border-slate-400 rounded-lg overflow-hidden mb-4">
                <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                        <tr className="bg-slate-100 text-slate-900 border-b border-slate-400 text-center font-bold">
                            <th className="py-1.5 px-1 border-r border-slate-300 w-10">ÍTEM</th>
                            <th className="py-1.5 px-1 border-r border-slate-300 w-16">CANT.</th>
                            <th className="py-1.5 px-1 border-r border-slate-300 w-14">U.M.</th>
                            <th className="py-1.5 px-3 border-r border-slate-300 text-left">DESCRIPCIÓN</th>
                            <th className="py-1.5 px-2 border-r border-slate-300 w-24 text-right">P. UNIT.</th>
                            <th className="py-1.5 px-2 w-24 text-right">TOTAL</th>
                        </tr>
                    </thead>
                    <tbody>
                        {itemsPrincipales.map((item, index) => {
                            const cant = Number(item.cantidad || 0);
                            const pu = Number(item.precioUnitario || 0);
                            const tot = Number(item.subtotal || 0);

                            return (
                                <React.Fragment key={index}>
                                    <tr className={`border-b border-slate-200 ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                                        <td className="py-1.5 px-1 border-r border-slate-200 text-center text-slate-600 font-mono">
                                            {index + 1}
                                        </td>
                                        <td className="py-1.5 px-1 border-r border-slate-200 text-center font-bold text-slate-900">
                                            {cant.toFixed(2)}
                                        </td>
                                        <td className="py-1.5 px-1 border-r border-slate-200 text-center text-[10px] font-bold text-slate-700 uppercase">
                                            {obtenerAbreviaturaUnidad(item)}
                                        </td>
                                        <td className="py-1.5 px-3 border-r border-slate-200 text-left">
                                            <div className="font-semibold text-slate-950 uppercase leading-snug">
                                                {formatearDescripcionComprobante(item.productoNombre)}
                                            </div>
                                        </td>
                                        <td className="py-1.5 px-2 border-r border-slate-200 text-right font-mono text-slate-900">
                                            {pu.toFixed(2)}
                                        </td>
                                        <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-950">
                                            {tot.toFixed(2)}
                                        </td>
                                    </tr>
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* ── 4. RESUMEN ECONÓMICO Y TOTALES ── */}
            <div className="grid grid-cols-12 gap-4 items-start mb-4">
                {/* Lado Izquierdo: Monto en Letras, Crédito, Retención */}
                <div className="col-span-7 space-y-2.5">
                    {/* Monto en Letras */}
                    <div className="border border-slate-300 rounded-lg p-2 bg-slate-50/70">
                        <span className="text-[10px] font-bold text-slate-600 block">IMPORTE EN LETRAS:</span>
                        <span className="text-[11px] font-bold text-slate-900 tracking-tight block">
                            {numeroALetras(total)}
                        </span>
                    </div>

                    {/* Información de Crédito si aplica */}
                    {esCredito && (
                        <div className="border border-slate-300 rounded-lg p-2 bg-white">
                            <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wide block border-b border-slate-200 pb-1 mb-1.5">
                                Información del Crédito
                            </span>
                            <div className="grid grid-cols-3 gap-2 text-[10px] text-center">
                                <div className="bg-slate-50 p-1 rounded border border-slate-200">
                                    <span className="block text-slate-500 font-medium">N° Cuota</span>
                                    <span className="block font-bold text-slate-900">1</span>
                                </div>
                                <div className="bg-slate-50 p-1 rounded border border-slate-200">
                                    <span className="block text-slate-500 font-medium">Vencimiento</span>
                                    <span className="block font-bold text-slate-900">{fechaVtoStr}</span>
                                </div>
                                <div className="bg-slate-50 p-1 rounded border border-slate-200">
                                    <span className="block text-slate-500 font-medium">Monto Neto</span>
                                    <span className="block font-bold text-slate-900">S/ {netoPagar.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Información de Retención 3% si aplica */}
                    {montoRetencion > 0 && (
                        <div className="border border-amber-300 bg-amber-50/40 rounded-lg p-2 text-[10px]">
                            <span className="font-bold text-amber-900 uppercase block border-b border-amber-200 pb-1 mb-1">
                                Información de la Retención (Agente de Retención)
                            </span>
                            <div className="flex justify-between text-slate-700">
                                <span>Base Imponible: <strong>S/ {total.toFixed(2)}</strong></span>
                                <span>Tasa: <strong>3.00%</strong></span>
                                <span>Monto Retenido: <strong className="text-amber-900">S/ {montoRetencion.toFixed(2)}</strong></span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Lado Derecho: Cuadro Oficial de Totales */}
                <div className="col-span-5 border border-slate-400 rounded-lg overflow-hidden bg-white">
                    <table className="w-full text-[11px]">
                        <tbody>
                            {!isNotaVenta && (
                                <>
                                    <tr className="border-b border-slate-200">
                                        <td className="py-1 px-3 bg-slate-50 font-bold text-slate-700">OP. GRAVADAS:</td>
                                        <td className="py-1 px-3 text-right font-mono font-semibold text-slate-900">
                                            S/ {subtotal.toFixed(2)}
                                        </td>
                                    </tr>

                                    <tr className="border-b border-slate-200">
                                        <td className="py-1 px-3 bg-slate-50 font-bold text-slate-700">I.G.V. (18%):</td>
                                        <td className="py-1 px-3 text-right font-mono font-semibold text-slate-900">
                                            S/ {igv.toFixed(2)}
                                        </td>
                                    </tr>
                                </>
                            )}
                            <tr className="border-b border-slate-900 bg-slate-100">
                                <td className="py-1.5 px-3 font-black text-slate-950 text-xs">TOTAL:</td>
                                <td className="py-1.5 px-3 text-right font-mono font-black text-slate-950 text-xs">
                                    S/ {total.toFixed(2)}
                                </td>
                            </tr>
                            {montoRetencion > 0 && (
                                <>
                                    <tr className="border-b border-slate-200 text-amber-900 bg-amber-50/50">
                                        <td className="py-1 px-3 font-bold">RETENCIÓN IGV (3%):</td>
                                        <td className="py-1 px-3 text-right font-mono font-bold">
                                            - S/ {montoRetencion.toFixed(2)}
                                        </td>
                                    </tr>
                                    <tr className="bg-slate-900 text-white">
                                        <td className="py-1.5 px-3 font-black text-xs">NETO A PAGAR:</td>
                                        <td className="py-1.5 px-3 text-right font-mono font-black text-xs">
                                            S/ {netoPagar.toFixed(2)}
                                        </td>
                                    </tr>
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── 5. PIE DE PÁGINA: QR CODE, HASH Y LEYENDAS OFICIALES ── */}
            <div className="border-t-2 border-slate-300 pt-3 flex items-center gap-4 text-[9.5px] text-slate-600">
                {/* Código QR Oficial SUNAT */}
                {!isNotaVenta && (
                    <div className="shrink-0 p-1 bg-white border border-slate-300 rounded-lg">
                        <QRCode
                            value={qrData}
                            size={72}
                            level="M"
                        />
                    </div>
                )}

                {/* Leyenda y Hash */}
                <div className="flex-1 space-y-1">
                    <p className="font-bold text-slate-800 uppercase">
                        Representación impresa de la {denominacion}
                    </p>
                    <p className="text-[9px] text-slate-500 leading-tight">
                        Autorizado para emisión electrónica según Resolución de Superintendencia SUNAT.<br/>
                        Consulte la autenticidad y validez de este comprobante en <strong>{CONSULTA_URL}</strong> o en el portal oficial de SUNAT.
                    </p>
                    <p className="text-[8.5px] text-slate-400 italic pt-0.5">
                        * No se aceptan cambios ni devoluciones pasadas las 48 horas de emitida la venta. Todo cambio requiere el comprobante físico o digital.
                    </p>
                </div>
            </div>
        </div>
    );
});

FacturaA4Template.displayName = 'FacturaA4Template';

export default FacturaA4Template;
