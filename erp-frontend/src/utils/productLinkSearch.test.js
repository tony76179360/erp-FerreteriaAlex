import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarProductosParaVincular } from './productLinkSearch.js';
import { detectMatchConflict } from './xmlProductMatcher.js';

const productos = [
  { id: 1, codigo: 'RET-45X65X12', nombreCorto: 'Retén 45x65x12' },
  { id: 2, codigo: 'RET-32X50X10', nombreCorto: 'Retén 32x50x10' },
  { id: 3, codigo: 'FAJ-A44', nombreCorto: 'Faja A-44 OPTIBELT' },
];

test('no busca con texto vacío ni devuelve productos para un catálogo vacío', () => {
  assert.deepEqual(buscarProductosParaVincular(productos, '  '), []);
  assert.deepEqual(buscarProductosParaVincular([], 'reten'), []);
});

test('prioriza el código exacto y no duplica coincidencias', () => {
  const result = buscarProductosParaVincular(productos, 'RET-45X65X12');
  assert.equal(result[0].id, 1);
  assert.equal(new Set(result.map(p => p.id)).size, result.length);
});

test('encuentra medidas del proveedor con otro formato', () => {
  const result = buscarProductosParaVincular(productos, 'RETEN 45.00X65.00X12.00');
  assert.equal(result[0].id, 1);
});

test('advierte medidas o tipos distintos sin marcar un vínculo compatible', () => {
  assert.equal(detectMatchConflict('', 'RETEN 45X65X12', productos[0]), false);
  assert.equal(detectMatchConflict('', 'RETEN 45X65X12', productos[1]), true);
  assert.equal(detectMatchConflict('', 'RETEN 45X65X12', productos[2]), true);
});

test('limita los resultados a ocho productos', () => {
  const catalogo = Array.from({ length: 20 }, (_, id) => ({ id, codigo: `PER-${id}`, nombreCorto: `Perno acero ${id}` }));
  assert.equal(buscarProductosParaVincular(catalogo, 'perno').length, 8);
});
