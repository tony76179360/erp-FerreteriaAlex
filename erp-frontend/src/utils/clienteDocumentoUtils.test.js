import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getClienteDocumentoInfo, getClienteNombreImpresion } from './clienteDocumentoUtils.js';

test('sin datos no se imprime un nombre ni un documento ficticio', () => {
    assert.equal(getClienteNombreImpresion({}), '');
    assert.equal(getClienteNombreImpresion(null), '');
    for (const documento of [null, '', ' ', '-', '0', '00000000']) {
        assert.equal(getClienteDocumentoInfo(documento).tieneDocumento, false);
    }
});

test('oculta los nombres técnicos de compradores sin documento', () => {
    for (const nombre of ['CLIENTES VARIOS', 'CLIENTE VARIOS', 'VARIOS CLIENTES', ' clientes varios ']) {
        assert.equal(getClienteNombreImpresion({ clienteNombre: nombre }), '');
    }
});

test('conserva el nombre ingresado incluso sin documento', () => {
    assert.equal(getClienteNombreImpresion({ clienteNombre: ' Juan Pérez ' }), 'Juan Pérez');
});

test('conserva los datos de clientes identificados', () => {
    for (const [documento, tipo, etiqueta] of [
        ['12345678', 'DNI', 'DNI:'],
        ['20123456789', 'RUC', 'RUC:'],
        ['ABC123', 'CE', 'C.E.:'],
    ]) {
        const venta = { clienteNombre: 'CLIENTES VARIOS', clienteDocumento: documento, clienteTipoDocumento: tipo };
        assert.equal(getClienteNombreImpresion(venta), 'CLIENTES VARIOS');
        const info = getClienteDocumentoInfo(documento, tipo);
        assert.equal(info.tieneDocumento, true);
        assert.equal(info.etiqueta, etiqueta);
        assert.equal(info.numeroMostrar, documento);
    }
});

test('la presentación no modifica los datos técnicos para SUNAT', () => {
    const venta = Object.freeze({ clienteNombre: 'CLIENTES VARIOS', clienteDocumento: '00000000', clienteTipoDocumento: 'SIN_DOC' });
    const antes = getClienteDocumentoInfo(venta.clienteDocumento, venta.clienteTipoDocumento);
    assert.equal(getClienteNombreImpresion(venta), '');
    assert.deepEqual(getClienteDocumentoInfo(venta.clienteDocumento, venta.clienteTipoDocumento), antes);
    assert.equal(antes.codigoSunat, '0');
    assert.equal(antes.numeroMostrar, '-');
});
