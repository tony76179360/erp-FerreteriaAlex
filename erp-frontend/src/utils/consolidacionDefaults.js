const RUC_CLIENTE_DEMO = '20000000002';
export const OBSERVACIONES_CLIENTE_DEMO = 'PAGO AL CREDITO EN 15 DIAS EN 01 CUOTA - GUIA DE REMISION ELECTRONICA EG07-0000';

// Identificar por RUC al cliente de demostración: no aplicar el texto a otros clientes.
export const getDefaultsConsolidacion = (numeroDocumento) => {
  const esClienteDemo = String(numeroDocumento || '').trim() === RUC_CLIENTE_DEMO;
  return {
    diasCredito: esClienteDemo ? 15 : 30,
    observacionesExtra: esClienteDemo ? OBSERVACIONES_CLIENTE_DEMO : ''
  };
};
