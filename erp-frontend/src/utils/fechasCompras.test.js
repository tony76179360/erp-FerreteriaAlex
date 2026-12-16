import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtrarYOrdenarFechasCompras, formatearFechaCompra, horaIngresoCompra } from './fechasCompras.js';

const compras = [
  { id: 1, fechaEmision: '2026-11-30', fechaRegistro: '2026-12-03T16:57:26.951063' },
  { id: 2, fechaEmision: '2026-10-01', fechaRegistro: '2026-12-04T09:30:00' },
  { id: 3, fechaEmision: '2026-12-01', fechaRegistro: '2026-12-04T18:59:59.999999' },
  { id: 4, fechaEmision: '2026-12-04', fechaRegistro: null }
];

test('la emisión del 30/11 no retrocede al 29/11 en Perú', () => {
  assert.equal(formatearFechaCompra('2026-11-30'), '30/11/2026');
  assert.equal(formatearFechaCompra(compras[0].fechaRegistro), '03/12/2026');
  assert.equal(horaIngresoCompra(compras[0].fechaRegistro), '16:57');
  assert.equal(formatearFechaCompra(null), '—');
});

test('ordena por ingreso real descendente, no por emisión', () => {
  assert.deepEqual(filtrarYOrdenarFechasCompras(compras).map(c => c.id), [3, 2, 1, 4]);
  assert.deepEqual(compras.map(c => c.id), [1, 2, 3, 4]);
});

test('filtro predeterminado incluye todo el día del ingreso, no el día de emisión', () => {
  assert.deepEqual(filtrarYOrdenarFechasCompras(compras, '2026-12-04', '2026-12-04').map(c => c.id), [3, 2]);
});

test('permite consultar por emisión sin perder el orden de ingreso', () => {
  assert.deepEqual(filtrarYOrdenarFechasCompras(compras, '2026-11-30', '2026-11-30', 'fechaEmision').map(c => c.id), [1]);
});
