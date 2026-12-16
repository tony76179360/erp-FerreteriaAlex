import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultsConsolidacion, OBSERVACIONES_CLIENTE_DEMO } from './consolidacionDefaults.js';

test('el cliente demo precarga 15 días y el texto de ejemplo', () => {
  assert.deepEqual(getDefaultsConsolidacion('20000000002'), {
    diasCredito: 15,
    observacionesExtra: 'PAGO AL CREDITO EN 15 DIAS EN 01 CUOTA - GUIA DE REMISION ELECTRONICA EG07-0000'
  });
});

test('otros clientes conservan 30 días y observaciones vacías', () => {
  for (const documento of ['20000000003', '20000000004', '200000000020', '', null, undefined]) {
    assert.deepEqual(getDefaultsConsolidacion(documento), { diasCredito: 30, observacionesExtra: '' });
  }
});

test('no modifica los valores predeterminados al editar un formulario', () => {
  const formulario = getDefaultsConsolidacion('20000000002');
  formulario.observacionesExtra += '1120';
  formulario.diasCredito = 30;
  assert.deepEqual(getDefaultsConsolidacion('20000000002'), { diasCredito: 15, observacionesExtra: OBSERVACIONES_CLIENTE_DEMO });
});
