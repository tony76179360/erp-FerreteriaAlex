import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFacturaCosteoTexto, parseImporteFactura } from './facturaCosteoParser.js';
import { calcularPrecioDesdeImporte } from './facturaCosteoCalculos.js';

test('lee separadores decimales y de miles de facturas locales', () => {
  assert.equal(parseImporteFactura('S/ 1,234.56'), 1234.56);
  assert.equal(parseImporteFactura('1.234,56'), 1234.56);
  assert.equal(parseImporteFactura('12,50'), 12.5);
  assert.equal(parseImporteFactura('10.123456'), 10.123456);
});

test('extrae proveedor, fecha y filas con valor unitario sin duplicar IGV', () => {
  const result = parseFacturaCosteoTexto(`DISTRIBUIDORA PRUEBA S.A.C.
RUC: 20123456789
FACTURA F001-123
Fecha de emisión: 03/12/2026
Cantidad Unidad Descripción Valor Unitario Importe
2 NIU PERNO 1/2 X 3 10.00 20.00
3 UND ARANDELA PLANA 2.50 7.50
TOTAL 32.45`);
  assert.equal(result.proveedorRuc, '20123456789');
  assert.equal(result.numero, 'F001-123');
  assert.equal(result.fecha, '2026-12-03');
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].cantidad, 2);
  assert.equal(result.items[0].descripcionProveedor, 'PERNO 1/2 X 3');
  assert.equal(result.items[0].precioLote, 20);
  assert.equal(result.items[1].precioLote, 7.5);
  assert.equal(result.items[0].factorIgvFactura, 1.18);
  assert.equal(result.items[0].importeTotalFactura, 23.6);
});

test('convierte precio con impuestos a neto antes de aplicar el factor', () => {
  const result = parseFacturaCosteoTexto('Precio unitario\n2 UND PINTURA AZUL 11.80 23.60');
  assert.ok(Math.abs(result.items[0].precioLote - 20) < 1e-8);
  assert.ok(Math.abs(result.items[0].precioLote * result.items[0].factorIgvFactura - 23.6) < 1e-8);
  assert.equal(result.items[0].importeTotalFactura, 23.6);
});

test('lee filas numeradas y cantidades decimales', () => {
  const result = parseFacturaCosteoTexto('Valor unitario\n1 2,50 MTR MANGUERA INDUSTRIAL 10,00 25,00');
  assert.equal(result.items[0].cantidad, 2.5);
  assert.equal(result.items[0].precioLote, 25);
});

test('no inventa productos a partir del total cuando no reconoce las filas', () => {
  const result = parseFacturaCosteoTexto('RUC: 20123456789\nTOTAL S/ 1500.00\nIGV 228.81');
  assert.deepEqual(result.items, []);
});

test('aplica el factor al costo obtenido del importe total del producto, sin duplicar IGV', () => {
  const precio = calcularPrecioDesdeImporte(36.01, 4, 1, 1.4);
  assert.equal(precio.costoUnitario, 9.0025);
  assert.equal(precio.precioCalculado, 12.6035);
  assert.equal(precio.precioRedondeado, 13);
});

test('convierte el importe total en dólares y respeta el redondeo de la tabla', () => {
  const precio = calcularPrecioDesdeImporte(23.6, 2, 3.75, 1.5, 'EXACTO_2_DEC');
  assert.equal(precio.costoUnitario, 44.25);
  assert.equal(precio.precioCalculado, 66.375);
  assert.equal(precio.precioRedondeado, 66.38);
});

test('reproduce los dos ejemplos de la tabla TRUPER con IGV 1.18 y ganancia 1.45', () => {
  const broca38 = calcularPrecioDesdeImporte(30.52, 4, 1, 1.45, 'ENTERO_SUPERIOR', 1.18);
  assert.equal(broca38.precioCalculado, 13.05493);
  assert.equal(broca38.precioRedondeado, 14);
  const broca34 = calcularPrecioDesdeImporte(23.31, 1, 1, 1.45, 'ENTERO_SUPERIOR', 1.18);
  assert.equal(broca34.precioCalculado, 39.88341);
  assert.equal(broca34.precioRedondeado, 40);
});
