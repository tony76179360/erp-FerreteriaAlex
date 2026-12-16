-- ============================================================
-- ERP Ferretería Demo - Datos de demostración
-- Todos los datos (empresa, clientes, proveedores, productos,
-- ventas, teléfonos, correos y documentos) son ficticios.
-- Ejecutar sobre una base de datos demo recién creada:
--   psql -d erp_demo -f database/schema.sql
--   psql -d erp_demo -f database/seed-demo.sql
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- Usuario de demostración (contraseña: Demo2026!)
-- ------------------------------------------------------------
INSERT INTO usuarios (id, username, password, nombres, apellidos, rol, activo, created_at, updated_at)
VALUES (
    1,
    'demo',
    '$2a$10$dfyg7yjhESMtK95EZqwjieMOknt/x1Ymrau8410S4g40DfahnPpjO',
    'Administrador',
    'Demo',
    'ADMIN',
    TRUE,
    NOW(),
    NOW()
)
ON CONFLICT (username) DO NOTHING;

-- ------------------------------------------------------------
-- Empresa demo
-- ------------------------------------------------------------
INSERT INTO empresas (id, ruc, razon_social, nombre_comercial, direccion, telefono, email, porcentaje_igv, moneda_principal, logo_url, created_at, updated_at)
VALUES (
    1,
    '20000000001',
    'FERRETERÍA DEMO S.A.C.',
    'FERRETERÍA DEMO',
    'AV. COMERCIO 123 - LIMA - LIMA',
    '01 555 0101',
    'contacto@ejemplo.com',
    18.00,
    'PEN',
    NULL,
    NOW(),
    NOW()
);

INSERT INTO configuracion_empresa (id, ruc, razon_social, direccion, usuario_sol, clave_sol, entorno, api_client_id, api_client_secret, certificado_path, certificado_password, habilitar_envio, smtp_host, smtp_port, smtp_username, smtp_password, created_at, updated_at)
VALUES (
    1,
    '20000000001',
    'FERRETERÍA DEMO S.A.C.',
    'AV. COMERCIO 123 - LIMA - LIMA',
    NULL,
    NULL,
    'BETA',
    NULL,
    NULL,
    NULL,
    NULL,
    FALSE,
    NULL,
    NULL,
    NULL,
    NULL,
    NOW(),
    NOW()
);

-- ------------------------------------------------------------
-- Unidades de medida
-- ------------------------------------------------------------
INSERT INTO unidades (id, nombre, abreviatura, activo, created_at, updated_at) VALUES
(1, 'Unidad', 'UND', TRUE, NOW(), NOW()),
(2, 'Caja', 'CJA', TRUE, NOW(), NOW()),
(3, 'Metro', 'M', TRUE, NOW(), NOW()),
(4, 'Kilogramo', 'KG', TRUE, NOW(), NOW()),
(5, 'Litro', 'L', TRUE, NOW(), NOW()),
(6, 'Rollo', 'RLL', TRUE, NOW(), NOW());

-- ------------------------------------------------------------
-- Categorías, marcas y atributos
-- ------------------------------------------------------------
INSERT INTO categorias (id, nombre, descripcion, activo, created_at, updated_at) VALUES
(1, 'Herramientas', 'Herramientas manuales y eléctricas', TRUE, NOW(), NOW()),
(2, 'Plomería', 'Tuberías, conexiones y accesorios', TRUE, NOW(), NOW()),
(3, 'Electricidad', 'Cables, interruptores y accesorios eléctricos', TRUE, NOW(), NOW()),
(4, 'Pinturas', 'Esmaltes, brochas y accesorios de pintura', TRUE, NOW(), NOW()),
(5, 'Fijaciones', 'Clavos, tornillos y elementos de fijación', TRUE, NOW(), NOW()),
(6, 'Seguridad', 'Equipos de protección personal', TRUE, NOW(), NOW());

INSERT INTO marcas (id, nombre, activo, created_at, updated_at) VALUES
(1, 'Demo Tools', TRUE, NOW(), NOW()),
(2, 'FerriMax', TRUE, NOW(), NOW()),
(3, 'HidroDemo', TRUE, NOW(), NOW()),
(4, 'ElectroDemo', TRUE, NOW(), NOW()),
(5, 'PintuDemo', TRUE, NOW(), NOW()),
(6, 'FixDemo', TRUE, NOW(), NOW());

INSERT INTO atributos (id, nombre, activo, created_at) VALUES
(1, 'Medida', TRUE, NOW()),
(2, 'Material', TRUE, NOW()),
(3, 'Potencia', TRUE, NOW()),
(4, 'Color', TRUE, NOW());

-- ------------------------------------------------------------
-- Productos demo
-- ------------------------------------------------------------
INSERT INTO productos (id, activo, afecto_igv, codigo, codigo_barras, control_stock, costo_actual, created_at, descripcion, imagen, nombre_corto, permite_decimal, precio_distribuidor, precio_mayorista, precio_venta, stock_actual, stock_maximo, stock_minimo, ubicacion, updated_at, categoria_id, marca_id, unidad_id) VALUES
(1, TRUE, TRUE, 'TAL-001', '2000000000011', TRUE, 130.00, NOW(), 'Taladro percutor 650W con mandril de 13mm', NULL, 'Taladro percutor 650W', FALSE, 172.00, 180.00, 189.90, 12.000, 30.000, 3.000, 'A-01', NOW(), 1, 1, 1),
(2, TRUE, TRUE, 'MAR-001', '2000000000028', TRUE, 18.00, NOW(), 'Martillo de carpintero con mango de madera 16 oz', NULL, 'Martillo carpintero 16 oz', FALSE, 28.00, 30.00, 32.50, 24.000, 40.000, 5.000, 'A-02', NOW(), 1, 2, 1),
(3, TRUE, TRUE, 'DES-001', '2000000000035', TRUE, 16.00, NOW(), 'Juego de destornilladores de precisión, 6 piezas', NULL, 'Juego destornilladores x6', FALSE, 24.00, 26.50, 28.90, 18.000, 35.000, 4.000, 'A-03', NOW(), 1, 1, 1),
(4, TRUE, TRUE, 'LLA-001', '2000000000042', TRUE, 24.00, NOW(), 'Llave ajustable de acero cromo vanadio de 10 pulgadas', NULL, 'Llave ajustable 10"', FALSE, 36.00, 39.00, 42.00, 15.000, 25.000, 3.000, 'A-04', NOW(), 1, 2, 1),
(5, TRUE, TRUE, 'TUB-001', '2000000000059', TRUE, 7.50, NOW(), 'Tubo PVC sanitario de 1/2 pulgada por 3 metros', NULL, 'Tubo PVC 1/2" x 3m', FALSE, 10.50, 11.50, 12.50, 80.000, 120.000, 20.000, 'B-01', NOW(), 2, 3, 1),
(6, TRUE, TRUE, 'COD-001', '2000000000066', TRUE, 0.90, NOW(), 'Codo PVC sanitario de 1/2 pulgada por 90 grados', NULL, 'Codo PVC 1/2" x 90°', FALSE, 1.40, 1.60, 1.80, 300.000, 400.000, 50.000, 'B-02', NOW(), 2, 3, 1),
(7, TRUE, TRUE, 'LLA-002', '2000000000073', TRUE, 11.00, NOW(), 'Llave de paso esférica de bronce de 1/2 pulgada', NULL, 'Llave de paso 1/2"', FALSE, 16.00, 17.00, 18.90, 35.000, 60.000, 10.000, 'B-03', NOW(), 2, 3, 1),
(8, TRUE, TRUE, 'CIN-001', '2000000000080', TRUE, 1.80, NOW(), 'Cinta aislante eléctrica de 19mm x 20m', NULL, 'Cinta aislante 19mm x 20m', FALSE, 2.80, 3.10, 3.50, 120.000, 200.000, 30.000, 'C-01', NOW(), 3, 4, 1),
(9, TRUE, TRUE, 'INT-001', '2000000000097', TRUE, 15.00, NOW(), 'Interruptor termomagnético monofásico de 20A', NULL, 'Interruptor termomagnético 20A', FALSE, 21.50, 23.00, 24.90, 40.000, 60.000, 8.000, 'C-02', NOW(), 3, 4, 1),
(10, TRUE, TRUE, 'CAB-001', '2000000000103', TRUE, 140.00, NOW(), 'Cable eléctrico THW de 2.5mm², rollo de 100 metros', NULL, 'Cable THW 2.5mm² x 100m', FALSE, 165.00, 175.00, 185.00, 10.000, 20.000, 2.000, 'C-03', NOW(), 3, 4, 6),
(11, TRUE, TRUE, 'ESM-001', '2000000000110', TRUE, 25.00, NOW(), 'Esmalte sintético blanco, presentación 1/4 de galón', NULL, 'Esmalte sintético blanco 1/4 gal', FALSE, 34.00, 36.00, 38.50, 22.000, 40.000, 5.000, 'D-01', NOW(), 4, 5, 1),
(12, TRUE, TRUE, 'BRO-001', '2000000000127', TRUE, 5.50, NOW(), 'Brocha de cerda natural de 3 pulgadas', NULL, 'Brocha 3" cerda natural', FALSE, 8.50, 9.20, 9.90, 60.000, 90.000, 15.000, 'D-02', NOW(), 4, 5, 1),
(13, TRUE, TRUE, 'CLA-001', '2000000000134', TRUE, 5.20, NOW(), 'Clavos de acero de 2 pulgadas, bolsa de 1 kilogramo', NULL, 'Clavos de acero 2" x 1kg', FALSE, 7.20, 7.80, 8.50, 46.000, 80.000, 10.000, 'E-01', NOW(), 5, 6, 4),
(14, TRUE, TRUE, 'TOR-001', '2000000000141', TRUE, 8.50, NOW(), 'Tornillos autorroscantes de 1 pulgada, caja x 100 unidades', NULL, 'Tornillos 1" caja x100', FALSE, 12.00, 13.50, 14.90, 30.000, 50.000, 8.000, 'E-02', NOW(), 5, 6, 2),
(15, TRUE, TRUE, 'CAS-001', '2000000000158', TRUE, 15.00, NOW(), 'Casco de seguridad industrial blanco con suspensión ajustable', NULL, 'Casco de seguridad blanco', FALSE, 22.00, 24.00, 26.00, 25.000, 40.000, 5.000, 'F-01', NOW(), 6, 1, 1),
(16, TRUE, TRUE, 'GUA-001', '2000000000165', TRUE, 20.00, NOW(), 'Guantes de protección dieléctricos, par', NULL, 'Guantes dieléctricos', FALSE, 29.00, 31.50, 34.00, 18.000, 30.000, 4.000, 'F-02', NOW(), 6, 1, 1);

INSERT INTO producto_atributos (producto_id, atributo_id, valor, orden) VALUES
(1, 3, '650W', 1),
(5, 2, 'PVC', 1),
(5, 1, '1/2"', 2),
(9, 2, 'Termoplástico', 1),
(10, 2, 'Cobre', 1),
(11, 4, 'Blanco', 1);

-- ------------------------------------------------------------
-- Clientes y proveedores demo
-- ------------------------------------------------------------
INSERT INTO socios_negocio (id, activo, apellidos, codigo, contacto, correo, created_at, direccion, es_agente_retencion, es_cliente, es_proveedor, limite_credito, nombres, numero_documento, razon_social, saldo_actual, telefono, tipo_documento, tipo_persona, ultima_compra, ultima_venta, updated_at) VALUES
(1, TRUE, 'Pérez Demo', 'CLI-001', 'Juan Pérez Demo', 'cliente1@ejemplo.com', NOW(), 'CALLE FICTICIA 101 - LIMA', FALSE, TRUE, FALSE, 500.00, 'Juan', '10000001', 'Juan Pérez Demo', 0.00, '999000101', 'DNI', 'PN', NULL, CURRENT_DATE - 5, NOW()),
(2, TRUE, 'Gómez Demo', 'CLI-002', 'María Gómez Demo', 'cliente2@ejemplo.com', NOW(), 'CALLE FICTICIA 202 - LIMA', FALSE, TRUE, FALSE, 800.00, 'María', '10000002', 'María Gómez Demo', 0.00, '999000102', 'DNI', 'PN', NULL, CURRENT_DATE, NOW()),
(3, TRUE, NULL, 'CLI-003', 'Constructora Demo', 'compras@ejemplo.com', NOW(), 'AVENIDA FICTICIA 303 - LIMA', FALSE, TRUE, FALSE, 5000.00, NULL, '20000000002', 'CONSTRUCTORA DEMO S.A.C.', 0.00, '01 555 0102', 'RUC', 'PJ', NULL, CURRENT_DATE - 2, NOW()),
(4, TRUE, 'Ramírez Demo', 'CLI-004', 'Carlos Ramírez Demo', 'cliente4@ejemplo.com', NOW(), 'CALLE FICTICIA 404 - LIMA', FALSE, TRUE, FALSE, 600.00, 'Carlos', '10000003', 'Carlos Ramírez Demo', 0.00, '999000104', 'DNI', 'PN', NULL, CURRENT_DATE - 1, NOW()),
(5, TRUE, 'Torres Demo', 'CLI-005', 'Lucía Torres Demo', 'cliente5@ejemplo.com', NOW(), 'CALLE FICTICIA 505 - LIMA', FALSE, TRUE, FALSE, 400.00, 'Lucía', '10000004', 'Lucía Torres Demo', 0.00, '999000105', 'DNI', 'PN', NULL, CURRENT_DATE - 1, NOW()),
(6, TRUE, NULL, 'PRO-001', 'Ventas Distribuidora Andina', 'ventas@ejemplo.com', NOW(), 'AVENIDA INDUSTRIAL 601 - LIMA', FALSE, FALSE, TRUE, 0.00, NULL, '20000000004', 'DISTRIBUIDORA ANDINA DEMO S.A.C.', 0.00, '01 555 0104', 'RUC', 'PJ', CURRENT_DATE - 7, NULL, NOW()),
(7, TRUE, NULL, 'PRO-002', 'Ventas Importadora Pacífico', 'ventas2@ejemplo.com', NOW(), 'AVENIDA INDUSTRIAL 602 - LIMA', FALSE, FALSE, TRUE, 0.00, NULL, '20000000005', 'IMPORTADORA PACÍFICO DEMO S.A.C.', 0.00, '01 555 0105', 'RUC', 'PJ', CURRENT_DATE - 7, NULL, NOW()),
(8, TRUE, NULL, 'PRO-003', 'Ventas Industrias Demo', 'ventas3@ejemplo.com', NOW(), 'AVENIDA INDUSTRIAL 603 - LIMA', FALSE, FALSE, TRUE, 0.00, NULL, '20000000006', 'INDUSTRIAS DEMO DEL PERÚ S.A.C.', 0.00, '01 555 0106', 'RUC', 'PJ', CURRENT_DATE - 7, NULL, NOW());

-- ------------------------------------------------------------
-- Caja demo (sesión abierta de hoy)
-- ------------------------------------------------------------
INSERT INTO sesiones_caja (id, estado, fecha_apertura, fecha_cierre, saldo_final, saldo_inicial, usuario_id, created_at)
VALUES (1, 'ABIERTA', CURRENT_DATE + TIME '08:00', NULL, NULL, 200.00, (SELECT id FROM usuarios WHERE username = 'demo' LIMIT 1), NOW());

-- ------------------------------------------------------------
-- Ventas demo
-- ventas_detalle.subtotal = importe con IGV (precio de venta)
-- ------------------------------------------------------------
INSERT INTO ventas (id, cdr_path, created_at, descuento, es_consolidada, estado, estado_facturacion, estado_pago, estado_sunat, fecha_emision, fecha_pago, fecha_vencimiento, hash_cpe, igv, medio_pago, mensaje_cdr, monto_retencion, numero_documento, numero_guia, observaciones, orden_compra, subtotal, tipo_comprobante, total, vendedor, xml_path, cliente_id) VALUES
(1, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE - INTERVAL '5 days' + TIME '10:15', CURRENT_DATE - INTERVAL '5 days' + TIME '10:15', NULL, NULL, 30.04, 'EFECTIVO', NULL, 0.00, 'B001-000001', NULL, 'Venta de demostración', NULL, 166.86, 'BOLETA', 196.90, 'Administrador Demo', NULL, 1),
(2, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE - INTERVAL '3 days' + TIME '11:40', CURRENT_DATE - INTERVAL '3 days' + TIME '11:40', NULL, NULL, 30.33, 'YAPE', NULL, 0.00, 'B001-000002', NULL, 'Venta de demostración', NULL, 168.47, 'BOLETA', 198.80, 'Administrador Demo', NULL, 2),
(3, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE - INTERVAL '2 days' + TIME '16:20', CURRENT_DATE - INTERVAL '2 days' + TIME '16:20', NULL, NULL, 108.99, 'TRANSFERENCIA', NULL, 0.00, 'F001-000001', NULL, 'Venta de demostración', NULL, 605.51, 'FACTURA', 714.50, 'Administrador Demo', NULL, 3),
(4, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE - INTERVAL '1 day' + TIME '09:05', CURRENT_DATE - INTERVAL '1 day' + TIME '09:05', NULL, NULL, 30.62, 'PLIN', NULL, 0.00, 'B001-000003', NULL, 'Venta de demostración', NULL, 170.08, 'BOLETA', 200.70, 'Administrador Demo', NULL, 4),
(5, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE - INTERVAL '1 day' + TIME '17:30', CURRENT_DATE - INTERVAL '1 day' + TIME '17:30', NULL, NULL, 13.12, 'EFECTIVO', NULL, 0.00, 'NV01-000001', NULL, 'Venta de demostración', NULL, 72.88, 'NOTA_VENTA', 86.00, 'Administrador Demo', NULL, 5),
(6, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE + TIME '10:45', CURRENT_DATE + TIME '10:45', NULL, NULL, 18.87, 'EFECTIVO', NULL, 0.00, 'B001-000004', NULL, 'Venta de demostración', NULL, 104.83, 'BOLETA', 123.70, 'Administrador Demo', NULL, 2),
(7, NULL, NOW(), 0.00, FALSE, 'EMITIDO', 'NO_ENVIADO', 'PAGADO', NULL, CURRENT_DATE + TIME '11:20', CURRENT_DATE + TIME '11:20', NULL, NULL, 7.70, 'YAPE', NULL, 0.00, 'B001-000005', NULL, 'Venta de demostración', NULL, 42.80, 'BOLETA', 50.50, 'Administrador Demo', NULL, 1);

INSERT INTO ventas_detalle (id, cantidad, costo_venta, descuento, es_accesorio, precio_unitario, subtotal, producto_id, venta_id, parent_id) VALUES
(1, 1.00, 130.00, 0.00, FALSE, 189.90, 189.90, 1, 1, NULL),
(2, 2.00, 3.60, 0.00, FALSE, 3.50, 7.00, 8, 1, NULL),
(3, 10.00, 75.00, 0.00, FALSE, 12.50, 125.00, 5, 2, NULL),
(4, 20.00, 18.00, 0.00, FALSE, 1.80, 36.00, 6, 2, NULL),
(5, 2.00, 22.00, 0.00, FALSE, 18.90, 37.80, 7, 2, NULL),
(6, 3.00, 420.00, 0.00, FALSE, 185.00, 555.00, 10, 3, NULL),
(7, 5.00, 75.00, 0.00, FALSE, 24.90, 124.50, 9, 3, NULL),
(8, 10.00, 18.00, 0.00, FALSE, 3.50, 35.00, 8, 3, NULL),
(9, 4.00, 100.00, 0.00, FALSE, 38.50, 154.00, 11, 4, NULL),
(10, 3.00, 16.50, 0.00, FALSE, 9.90, 29.70, 12, 4, NULL),
(11, 2.00, 10.40, 0.00, FALSE, 8.50, 17.00, 13, 4, NULL),
(12, 2.00, 30.00, 0.00, FALSE, 26.00, 52.00, 15, 5, NULL),
(13, 1.00, 20.00, 0.00, FALSE, 34.00, 34.00, 16, 5, NULL),
(14, 2.00, 36.00, 0.00, FALSE, 32.50, 65.00, 2, 6, NULL),
(15, 1.00, 16.00, 0.00, FALSE, 28.90, 28.90, 3, 6, NULL),
(16, 2.00, 17.00, 0.00, FALSE, 14.90, 29.80, 14, 6, NULL),
(17, 1.00, 24.00, 0.00, FALSE, 42.00, 42.00, 4, 7, NULL),
(18, 1.00, 5.20, 0.00, FALSE, 8.50, 8.50, 13, 7, NULL);

INSERT INTO venta_pagos (id, metodo_pago, monto, venta_id) VALUES
(1, 'EFECTIVO', 196.90, 1),
(2, 'YAPE', 198.80, 2),
(3, 'TRANSFERENCIA', 714.50, 3),
(4, 'PLIN', 200.70, 4),
(5, 'EFECTIVO', 86.00, 5),
(6, 'EFECTIVO', 123.70, 6),
(7, 'YAPE', 50.50, 7);

-- ------------------------------------------------------------
-- Movimientos de caja de la sesión abierta
-- ------------------------------------------------------------
INSERT INTO movimientos_caja (id, categoria, created_at, descripcion, fecha_movimiento, monto, referencia_id, tipo_movimiento, sesion_caja_id) VALUES
(1, 'VENTA', NOW(), 'Venta B001-000004', CURRENT_DATE + TIME '10:45', 123.70, 6, 'INGRESO', 1),
(2, 'VENTA', NOW(), 'Venta B001-000005', CURRENT_DATE + TIME '11:20', 50.50, 7, 'INGRESO', 1),
(3, 'GASTO_OPERATIVO', NOW(), 'Movilidad y limpieza', CURRENT_DATE + TIME '12:00', 25.00, NULL, 'EGRESO', 1);

-- ------------------------------------------------------------
-- Movimientos de inventario (carga inicial demo)
-- ------------------------------------------------------------
INSERT INTO movimientos_inventario (id, cantidad, compra_detalle_id, costo_unitario, created_at, referencia, stock_anterior, stock_nuevo, tipo_movimiento, producto_id) VALUES
(1, 13.000, NULL, 130.00, NOW(), 'Carga inicial demo', 0.000, 13.000, 'ENTRADA', 1),
(2, 26.000, NULL, 18.00, NOW(), 'Carga inicial demo', 0.000, 26.000, 'ENTRADA', 2),
(3, 19.000, NULL, 16.00, NOW(), 'Carga inicial demo', 0.000, 19.000, 'ENTRADA', 3),
(4, 16.000, NULL, 24.00, NOW(), 'Carga inicial demo', 0.000, 16.000, 'ENTRADA', 4),
(5, 90.000, NULL, 7.50, NOW(), 'Carga inicial demo', 0.000, 90.000, 'ENTRADA', 5),
(6, 320.000, NULL, 0.90, NOW(), 'Carga inicial demo', 0.000, 320.000, 'ENTRADA', 6),
(7, 37.000, NULL, 11.00, NOW(), 'Carga inicial demo', 0.000, 37.000, 'ENTRADA', 7),
(8, 132.000, NULL, 1.80, NOW(), 'Carga inicial demo', 0.000, 132.000, 'ENTRADA', 8),
(9, 45.000, NULL, 15.00, NOW(), 'Carga inicial demo', 0.000, 45.000, 'ENTRADA', 9),
(10, 13.000, NULL, 140.00, NOW(), 'Carga inicial demo', 0.000, 13.000, 'ENTRADA', 10),
(11, 26.000, NULL, 25.00, NOW(), 'Carga inicial demo', 0.000, 26.000, 'ENTRADA', 11),
(12, 63.000, NULL, 5.50, NOW(), 'Carga inicial demo', 0.000, 63.000, 'ENTRADA', 12),
(13, 49.000, NULL, 5.20, NOW(), 'Carga inicial demo', 0.000, 49.000, 'ENTRADA', 13),
(14, 32.000, NULL, 8.50, NOW(), 'Carga inicial demo', 0.000, 32.000, 'ENTRADA', 14),
(15, 27.000, NULL, 15.00, NOW(), 'Carga inicial demo', 0.000, 27.000, 'ENTRADA', 15),
(16, 19.000, NULL, 20.00, NOW(), 'Carga inicial demo', 0.000, 19.000, 'ENTRADA', 16);

-- ------------------------------------------------------------
-- Sincronizar secuencias de identidad
-- ------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('public.usuarios', 'id'), (SELECT MAX(id) FROM usuarios), TRUE);
SELECT setval(pg_get_serial_sequence('public.empresas', 'id'), (SELECT MAX(id) FROM empresas), TRUE);
SELECT setval(pg_get_serial_sequence('public.configuracion_empresa', 'id'), (SELECT MAX(id) FROM configuracion_empresa), TRUE);
SELECT setval(pg_get_serial_sequence('public.unidades', 'id'), (SELECT MAX(id) FROM unidades), TRUE);
SELECT setval(pg_get_serial_sequence('public.categorias', 'id'), (SELECT MAX(id) FROM categorias), TRUE);
SELECT setval(pg_get_serial_sequence('public.marcas', 'id'), (SELECT MAX(id) FROM marcas), TRUE);
SELECT setval(pg_get_serial_sequence('public.atributos', 'id'), (SELECT MAX(id) FROM atributos), TRUE);
SELECT setval(pg_get_serial_sequence('public.productos', 'id'), (SELECT MAX(id) FROM productos), TRUE);
SELECT setval(pg_get_serial_sequence('public.socios_negocio', 'id'), (SELECT MAX(id) FROM socios_negocio), TRUE);
SELECT setval(pg_get_serial_sequence('public.sesiones_caja', 'id'), (SELECT MAX(id) FROM sesiones_caja), TRUE);
SELECT setval(pg_get_serial_sequence('public.movimientos_caja', 'id'), (SELECT MAX(id) FROM movimientos_caja), TRUE);
SELECT setval(pg_get_serial_sequence('public.ventas', 'id'), (SELECT MAX(id) FROM ventas), TRUE);
SELECT setval(pg_get_serial_sequence('public.ventas_detalle', 'id'), (SELECT MAX(id) FROM ventas_detalle), TRUE);
SELECT setval(pg_get_serial_sequence('public.venta_pagos', 'id'), (SELECT MAX(id) FROM venta_pagos), TRUE);
SELECT setval(pg_get_serial_sequence('public.movimientos_inventario', 'id'), (SELECT MAX(id) FROM movimientos_inventario), TRUE);

COMMIT;
