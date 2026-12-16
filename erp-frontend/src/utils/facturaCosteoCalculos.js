// La base es el importe neto de la línea, igual que PRECIO LOTE en las tablas de Excel.
export const calcularPrecioDesdeImporte = (importeTotal, cantidad, tipoCambio, factorGanancia, tipoRedondeo = 'ENTERO_SUPERIOR', factorIgv = 1) => {
  const costoUnitario = Number(cantidad) > 0
    ? Number(importeTotal || 0) / Number(cantidad) * Number(tipoCambio || 0) * Number(factorIgv || 0) : 0;
  const precioCalculado = Number((costoUnitario * Number(factorGanancia || 0)).toFixed(5));
  let precioRedondeado = 0;
  if (precioCalculado > 0) {
    switch (tipoRedondeo) {
      case 'MEDIO_SOL_SUPERIOR': precioRedondeado = Math.ceil(precioCalculado * 2) / 2; break;
      case 'ENTERO_CERCANO': precioRedondeado = Math.round(precioCalculado); break;
      case 'EXACTO_2_DEC': precioRedondeado = Math.round((precioCalculado + Number.EPSILON) * 100) / 100; break;
      default: precioRedondeado = Math.ceil(precioCalculado - 0.00001);
    }
  }
  return { costoUnitario, precioCalculado, precioRedondeado };
};
