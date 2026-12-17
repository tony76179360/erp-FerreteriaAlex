--
-- PostgreSQL database dump
--


-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: estado_documento_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_documento_enum AS ENUM (
    'BORRADOR',
    'EMITIDO',
    'ANULADO'
);


--
-- Name: estado_pago_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_pago_enum AS ENUM (
    'PENDIENTE',
    'PAGADO',
    'PARCIAL',
    'ANULADO'
);


--
-- Name: estadocotizacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estadocotizacion AS ENUM (
    'ACEPTADA',
    'FACTURADA',
    'PENDIENTE',
    'RECHAZADA'
);


--
-- Name: estadodocumento; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estadodocumento AS ENUM (
    'ANULADO',
    'BORRADOR',
    'EMITIDO'
);


--
-- Name: moneda; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.moneda AS ENUM (
    'PEN',
    'USD'
);


--
-- Name: moneda_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.moneda_enum AS ENUM (
    'PEN',
    'USD'
);


--
-- Name: tipo_comprobante_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_comprobante_enum AS ENUM (
    'FACTURA',
    'BOLETA',
    'NOTA_VENTA',
    'TICKET'
);


--
-- Name: tipo_movimiento_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_movimiento_enum AS ENUM (
    'ENTRADA',
    'SALIDA',
    'AJUSTE',
    'AJUSTE_POSITIVO',
    'AJUSTE_NEGATIVO'
);


--
-- Name: tipocomprobante; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipocomprobante AS ENUM (
    'BOLETA',
    'FACTURA',
    'NOTA_VENTA',
    'TICKET'
);


--
-- Name: tipodocumento; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipodocumento AS ENUM (
    'CE',
    'DNI',
    'PAS',
    'RUC',
    'SIN_DOC'
);


--
-- Name: tipomovimiento; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipomovimiento AS ENUM (
    'AJUSTE',
    'ENTRADA',
    'SALIDA'
);


--
-- Name: tipopersona; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipopersona AS ENUM (
    'PJ',
    'PN'
);


--
-- Name: CAST (public.estadocotizacion AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.estadocotizacion AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.estadodocumento AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.estadodocumento AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.moneda AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.moneda AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.tipocomprobante AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.tipocomprobante AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.tipodocumento AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.tipodocumento AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.tipomovimiento AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.tipomovimiento AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (public.tipopersona AS character varying); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (public.tipopersona AS character varying) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.estadocotizacion); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.estadocotizacion) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.estadodocumento); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.estadodocumento) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.moneda); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.moneda) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.tipocomprobante); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.tipocomprobante) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.tipodocumento); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.tipodocumento) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.tipomovimiento); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.tipomovimiento) WITH INOUT AS IMPLICIT;


--
-- Name: CAST (character varying AS public.tipopersona); Type: CAST; Schema: -; Owner: -
--

CREATE CAST (character varying AS public.tipopersona) WITH INOUT AS IMPLICIT;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: atributos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.atributos (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    nombre character varying(100) NOT NULL
);


--
-- Name: atributos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.atributos ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.atributos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categorias (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    created_at timestamp(6) without time zone,
    descripcion character varying(250),
    nombre character varying(100) NOT NULL,
    updated_at timestamp(6) without time zone
);


--
-- Name: categorias_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.categorias ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.categorias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: compras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.compras (
    id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descuento numeric(14,2) NOT NULL,
    estado public.estadodocumento NOT NULL,
    fecha_emision date NOT NULL,
    fecha_registro timestamp(6) without time zone NOT NULL,
    fecha_vencimiento date,
    igv numeric(14,2) NOT NULL,
    moneda public.moneda NOT NULL,
    numero_documento character varying(30) NOT NULL,
    observaciones character varying(300),
    porcentaje_igv numeric(5,2) NOT NULL,
    referencia character varying(50),
    subtotal numeric(14,2) NOT NULL,
    tipo_comprobante public.tipocomprobante NOT NULL,
    total numeric(14,2) NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    usuario_id bigint NOT NULL,
    proveedor_id bigint NOT NULL
);


--
-- Name: compras_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.compras_detalle (
    id bigint NOT NULL,
    cantidad numeric(14,3) NOT NULL,
    cantidad_base numeric(14,3) NOT NULL,
    costo_unitario numeric(14,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descuento numeric(14,2) NOT NULL,
    factor_conversion numeric(14,3) NOT NULL,
    igv numeric(14,2) NOT NULL,
    presentacion_id bigint NOT NULL,
    subtotal numeric(14,2) NOT NULL,
    total numeric(14,2) NOT NULL,
    compra_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: compras_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.compras_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.compras_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: compras_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.compras ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.compras_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: configuracion_empresa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.configuracion_empresa (
    id bigint NOT NULL,
    api_client_id character varying(255),
    api_client_secret character varying(500),
    certificado_password character varying(500),
    certificado_path character varying(500),
    clave_sol character varying(500),
    created_at timestamp(6) without time zone NOT NULL,
    direccion character varying(500),
    entorno character varying(20),
    habilitar_envio boolean,
    razon_social character varying(255) NOT NULL,
    ruc character varying(11) NOT NULL,
    smtp_host character varying(100),
    smtp_password character varying(500),
    smtp_port integer,
    smtp_username character varying(100),
    updated_at timestamp(6) without time zone NOT NULL,
    usuario_sol character varying(50)
);


--
-- Name: configuracion_empresa_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.configuracion_empresa ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.configuracion_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: cotizaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cotizaciones (
    id bigint NOT NULL,
    atencion character varying(100),
    aumento numeric(14,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descuento numeric(14,2) NOT NULL,
    estado public.estadocotizacion NOT NULL,
    fecha_emision timestamp(6) without time zone NOT NULL,
    forma_pago character varying(100),
    igv numeric(14,2) NOT NULL,
    moneda public.moneda NOT NULL,
    numero_documento character varying(30) NOT NULL,
    observaciones character varying(500),
    plazo_entrega character varying(100),
    porcentaje_igv numeric(5,2) NOT NULL,
    subtotal numeric(14,2) NOT NULL,
    total numeric(14,2) NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    usuario_id bigint,
    validez_oferta character varying(100),
    vendedor character varying(100),
    cliente_id bigint
);


--
-- Name: cotizaciones_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cotizaciones_detalle (
    id bigint NOT NULL,
    aumento numeric(14,2) NOT NULL,
    cantidad numeric(14,3) NOT NULL,
    descuento numeric(14,2) NOT NULL,
    es_accesorio boolean NOT NULL,
    igv numeric(14,2) NOT NULL,
    parent_id bigint,
    precio_base numeric(14,2),
    precio_unitario numeric(14,2) NOT NULL,
    subtotal numeric(14,2) NOT NULL,
    total numeric(14,2) NOT NULL,
    cotizacion_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: cotizaciones_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.cotizaciones_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.cotizaciones_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: cotizaciones_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.cotizaciones ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.cotizaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: empresas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.empresas (
    id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    direccion character varying(255),
    email character varying(255),
    logo_url text,
    moneda_principal character varying(3),
    nombre_comercial character varying(255),
    porcentaje_igv numeric(5,2),
    razon_social character varying(255) NOT NULL,
    ruc character varying(20),
    telefono character varying(50),
    updated_at timestamp(6) without time zone NOT NULL
);


--
-- Name: empresas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.empresas ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.empresas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: facturas_costeo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.facturas_costeo (
    id bigint NOT NULL,
    archivo_origen character varying(255),
    created_at timestamp(6) without time zone NOT NULL,
    fecha date NOT NULL,
    moneda character varying(3) NOT NULL,
    numero character varying(30) NOT NULL,
    proveedor_nombre character varying(200) NOT NULL,
    proveedor_ruc character varying(11) NOT NULL,
    tipo_cambio numeric(12,6) NOT NULL,
    tabla_costeo_id bigint NOT NULL
);


--
-- Name: facturas_costeo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.facturas_costeo ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.facturas_costeo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: guias_remision; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guias_remision (
    id bigint NOT NULL,
    cdr_path character varying(500),
    conductor_dni character varying(20),
    created_at timestamp(6) without time zone NOT NULL,
    direccion_llegada character varying(500),
    direccion_partida character varying(500),
    estado public.estadodocumento NOT NULL,
    estado_sunat character varying(255),
    fecha_emision timestamp(6) without time zone NOT NULL,
    fecha_traslado timestamp(6) without time zone NOT NULL,
    hash_cpe character varying(255),
    mensaje_cdr character varying(1000),
    modalidad_traslado character varying(2),
    motivo_traslado character varying(100),
    numero_documento character varying(50) NOT NULL,
    peso_total numeric(38,2),
    ticket_sunat character varying(50),
    transportista_nombre character varying(255),
    transportista_ruc character varying(11),
    vehiculo_placa character varying(20),
    xml_path character varying(500),
    cliente_id bigint NOT NULL,
    venta_id bigint,
    CONSTRAINT guias_remision_estado_sunat_check CHECK (((estado_sunat)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'EN_PROCESO'::character varying, 'ACEPTADO'::character varying, 'RECHAZADO'::character varying, 'EXCEPCION'::character varying])::text[])))
);


--
-- Name: guias_remision_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guias_remision_detalle (
    id bigint NOT NULL,
    cantidad numeric(38,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descripcion_personalizada character varying(500),
    peso numeric(38,2),
    guia_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: guias_remision_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.guias_remision_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.guias_remision_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: guias_remision_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.guias_remision ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.guias_remision_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: marcas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.marcas (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    created_at timestamp(6) without time zone,
    nombre character varying(80) NOT NULL,
    updated_at timestamp(6) without time zone
);


--
-- Name: marcas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.marcas ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.marcas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: movimientos_caja; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.movimientos_caja (
    id bigint NOT NULL,
    categoria character varying(255) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descripcion character varying(255) NOT NULL,
    fecha_movimiento timestamp(6) without time zone NOT NULL,
    monto numeric(10,2) NOT NULL,
    referencia_id bigint,
    tipo_movimiento character varying(255) NOT NULL,
    sesion_caja_id bigint NOT NULL,
    CONSTRAINT movimientos_caja_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['VENTA'::character varying, 'COMPRA'::character varying, 'GASTO_PERSONAL'::character varying, 'GASTO_OPERATIVO'::character varying, 'OTROS'::character varying])::text[]))),
    CONSTRAINT movimientos_caja_tipo_movimiento_check CHECK (((tipo_movimiento)::text = ANY ((ARRAY['INGRESO'::character varying, 'EGRESO'::character varying])::text[])))
);


--
-- Name: movimientos_caja_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.movimientos_caja ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.movimientos_caja_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: movimientos_inventario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.movimientos_inventario (
    id bigint NOT NULL,
    cantidad numeric(17,3) NOT NULL,
    compra_detalle_id bigint,
    costo_unitario numeric(38,2),
    created_at timestamp(6) without time zone NOT NULL,
    referencia character varying(255),
    stock_anterior numeric(17,3) NOT NULL,
    stock_nuevo numeric(17,3) NOT NULL,
    tipo_movimiento public.tipo_movimiento_enum NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: movimientos_inventario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.movimientos_inventario ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.movimientos_inventario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: notas_credito; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notas_credito (
    id bigint NOT NULL,
    cdr_path character varying(500),
    codigo_motivo character varying(2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    estado character varying(255) NOT NULL,
    estado_sunat character varying(255),
    fecha_emision timestamp(6) without time zone NOT NULL,
    hash_cpe character varying(255),
    igv numeric(38,2) NOT NULL,
    mensaje_cdr character varying(1000),
    motivo_descripcion character varying(500) NOT NULL,
    numero_documento character varying(50) NOT NULL,
    subtotal numeric(38,2) NOT NULL,
    total numeric(38,2) NOT NULL,
    xml_path character varying(500),
    cliente_id bigint,
    venta_id bigint NOT NULL,
    CONSTRAINT notas_credito_estado_check CHECK (((estado)::text = ANY ((ARRAY['EMITIDO'::character varying, 'ANULADO'::character varying])::text[]))),
    CONSTRAINT notas_credito_estado_sunat_check CHECK (((estado_sunat)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'ACEPTADO'::character varying, 'RECHAZADO'::character varying, 'EXCEPCION'::character varying])::text[])))
);


--
-- Name: notas_credito_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notas_credito_detalle (
    id bigint NOT NULL,
    cantidad numeric(38,2) NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descripcion_personalizada character varying(500),
    precio_unitario numeric(38,2) NOT NULL,
    subtotal numeric(38,2) NOT NULL,
    nota_credito_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: notas_credito_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.notas_credito_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.notas_credito_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: notas_credito_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.notas_credito ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.notas_credito_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ordenes_compra; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ordenes_compra (
    id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    descuento numeric(14,2) NOT NULL,
    estado character varying(255) NOT NULL,
    fecha_emision date NOT NULL,
    fecha_esperada date,
    igv numeric(14,2) NOT NULL,
    moneda character varying(255) NOT NULL,
    numero_documento character varying(30) NOT NULL,
    observaciones character varying(300),
    porcentaje_igv numeric(5,2) NOT NULL,
    referencia character varying(50),
    subtotal numeric(14,2) NOT NULL,
    total numeric(14,2) NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    usuario_id bigint NOT NULL,
    proveedor_id bigint,
    CONSTRAINT ordenes_compra_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'COMPLETADA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT ordenes_compra_moneda_check CHECK (((moneda)::text = ANY ((ARRAY['PEN'::character varying, 'USD'::character varying])::text[])))
);


--
-- Name: ordenes_compra_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ordenes_compra_detalle (
    id bigint NOT NULL,
    cantidad numeric(10,2) NOT NULL,
    cantidad_base numeric(10,2) NOT NULL,
    codigo_producto character varying(100),
    costo_unitario numeric(14,4) NOT NULL,
    descuento numeric(14,2) NOT NULL,
    estado_disponibilidad character varying(20),
    factor_conversion numeric(10,4) NOT NULL,
    igv numeric(14,2) NOT NULL,
    nota_disponibilidad character varying(255),
    presentacion_id bigint NOT NULL,
    subtotal numeric(14,2) NOT NULL,
    total numeric(14,2) NOT NULL,
    orden_compra_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: ordenes_compra_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ordenes_compra_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.ordenes_compra_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ordenes_compra_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ordenes_compra ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.ordenes_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto_atributos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_atributos (
    orden smallint,
    valor character varying(255),
    atributo_id bigint NOT NULL,
    producto_id bigint NOT NULL
);


--
-- Name: productos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productos (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    afecto_igv boolean,
    codigo character varying(30),
    codigo_barras character varying(60),
    control_stock boolean,
    costo_actual numeric(14,2),
    created_at timestamp(6) without time zone NOT NULL,
    descripcion character varying(300),
    imagen character varying(255),
    nombre_corto character varying(120) NOT NULL,
    permite_decimal boolean,
    precio_distribuidor numeric(14,2),
    precio_mayorista numeric(14,2),
    precio_venta numeric(14,2),
    stock_actual numeric(14,3),
    stock_maximo numeric(14,3),
    stock_minimo numeric(14,3),
    ubicacion character varying(30),
    updated_at timestamp(6) without time zone NOT NULL,
    categoria_id bigint,
    marca_id bigint,
    unidad_id bigint
);


--
-- Name: productos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.productos ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.productos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: sesiones_caja; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sesiones_caja (
    id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    estado character varying(255) NOT NULL,
    fecha_apertura timestamp(6) without time zone NOT NULL,
    fecha_cierre timestamp(6) without time zone,
    saldo_final numeric(10,2),
    saldo_inicial numeric(10,2) NOT NULL,
    usuario_id bigint NOT NULL,
    CONSTRAINT sesiones_caja_estado_check CHECK (((estado)::text = ANY ((ARRAY['ABIERTA'::character varying, 'CERRADA'::character varying])::text[])))
);


--
-- Name: sesiones_caja_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.sesiones_caja ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.sesiones_caja_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: socios_negocio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.socios_negocio (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    apellidos character varying(100),
    codigo character varying(20),
    contacto character varying(100),
    correo character varying(500),
    created_at timestamp(6) without time zone NOT NULL,
    direccion character varying(250),
    es_agente_retencion boolean DEFAULT false NOT NULL,
    es_cliente boolean,
    es_proveedor boolean,
    limite_credito numeric(38,2),
    nombres character varying(100),
    numero_documento character varying(20),
    razon_social character varying(200),
    saldo_actual numeric(38,2),
    telefono character varying(100),
    tipo_documento public.tipodocumento,
    tipo_persona public.tipopersona,
    ultima_compra date,
    ultima_venta date,
    updated_at timestamp(6) without time zone NOT NULL
);


--
-- Name: socios_negocio_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.socios_negocio ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.socios_negocio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tablas_costeo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tablas_costeo (
    id bigint NOT NULL,
    activo boolean NOT NULL,
    auto_sincronizar boolean NOT NULL,
    costo_incluye_igv boolean NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    factor_ganancia numeric(8,4) NOT NULL,
    factor_igv numeric(8,4) NOT NULL,
    moneda character varying(10) NOT NULL,
    nombre character varying(100) NOT NULL,
    orden integer NOT NULL,
    tipo_cambio numeric(8,4) NOT NULL,
    tipo_redondeo character varying(30) NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL,
    proveedor_id bigint
);


--
-- Name: tablas_costeo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tablas_costeo ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tablas_costeo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tablas_costeo_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tablas_costeo_items (
    id bigint NOT NULL,
    cantidad numeric(14,3) NOT NULL,
    codigo_proveedor character varying(60),
    costo_unitario_soles numeric(14,4),
    created_at timestamp(6) without time zone NOT NULL,
    descripcion_proveedor character varying(300) NOT NULL,
    factor_ganancia_custom numeric(8,4),
    factor_igv_factura numeric(14,8),
    fecha_compra character varying(40),
    orden integer NOT NULL,
    precio_calculado numeric(14,5),
    precio_lote numeric(14,4) NOT NULL,
    precio_manual numeric(14,2),
    precio_redondeado numeric(14,2),
    updated_at timestamp(6) without time zone NOT NULL,
    factura_costeo_id bigint,
    producto_id bigint,
    tabla_costeo_id bigint NOT NULL
);


--
-- Name: tablas_costeo_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tablas_costeo_items ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.tablas_costeo_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: unidades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unidades (
    id bigint NOT NULL,
    abreviatura character varying(20),
    activo boolean NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    nombre character varying(100) NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL
);


--
-- Name: unidades_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.unidades ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.unidades_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id bigint NOT NULL,
    activo boolean,
    apellidos character varying(255),
    created_at timestamp(6) without time zone NOT NULL,
    nombres character varying(255) NOT NULL,
    password character varying(255) NOT NULL,
    rol character varying(50),
    updated_at timestamp(6) without time zone NOT NULL,
    username character varying(50) NOT NULL
);


--
-- Name: usuarios_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.usuarios ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.usuarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: venta_pagos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.venta_pagos (
    id bigint NOT NULL,
    metodo_pago character varying(50) NOT NULL,
    monto numeric(38,2) NOT NULL,
    venta_id bigint NOT NULL
);


--
-- Name: venta_pagos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.venta_pagos ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.venta_pagos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ventas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ventas (
    id bigint NOT NULL,
    cdr_path character varying(500),
    created_at timestamp(6) without time zone NOT NULL,
    descuento numeric(38,2) NOT NULL,
    es_consolidada boolean,
    estado public.estado_documento_enum NOT NULL,
    estado_facturacion character varying(30),
    estado_pago character varying(50),
    estado_sunat character varying(255),
    factura_consolidada_id bigint,
    fecha_emision timestamp(6) without time zone NOT NULL,
    fecha_pago timestamp(6) without time zone,
    fecha_vencimiento timestamp(6) without time zone,
    hash_cpe character varying(255),
    igv numeric(38,2) NOT NULL,
    medio_pago character varying(50),
    mensaje_cdr character varying(1000),
    monto_retencion numeric(10,2) DEFAULT 0.00 NOT NULL,
    numero_documento character varying(50),
    numero_guia character varying(50),
    observaciones character varying(500),
    orden_compra character varying(50),
    subtotal numeric(38,2) NOT NULL,
    tipo_comprobante public.tipo_comprobante_enum NOT NULL,
    total numeric(38,2) NOT NULL,
    vendedor character varying(100),
    xml_path character varying(500),
    cliente_id bigint,
    CONSTRAINT ventas_estado_sunat_check CHECK (((estado_sunat)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'ACEPTADO'::character varying, 'RECHAZADO'::character varying, 'EXCEPCION'::character varying])::text[])))
);


--
-- Name: ventas_detalle; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ventas_detalle (
    id bigint NOT NULL,
    cantidad numeric(38,2) NOT NULL,
    costo_venta numeric(38,2),
    descuento numeric(38,2) NOT NULL,
    es_accesorio boolean,
    precio_unitario numeric(38,2) NOT NULL,
    subtotal numeric(38,2) NOT NULL,
    producto_id bigint NOT NULL,
    venta_id bigint NOT NULL,
    parent_id bigint
);


--
-- Name: ventas_detalle_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ventas_detalle ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.ventas_detalle_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ventas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ventas ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.ventas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: atributos atributos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atributos
    ADD CONSTRAINT atributos_pkey PRIMARY KEY (id);


--
-- Name: categorias categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id);


--
-- Name: compras_detalle compras_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras_detalle
    ADD CONSTRAINT compras_detalle_pkey PRIMARY KEY (id);


--
-- Name: compras compras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras
    ADD CONSTRAINT compras_pkey PRIMARY KEY (id);


--
-- Name: configuracion_empresa configuracion_empresa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.configuracion_empresa
    ADD CONSTRAINT configuracion_empresa_pkey PRIMARY KEY (id);


--
-- Name: cotizaciones_detalle cotizaciones_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_detalle
    ADD CONSTRAINT cotizaciones_detalle_pkey PRIMARY KEY (id);


--
-- Name: cotizaciones cotizaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT cotizaciones_pkey PRIMARY KEY (id);


--
-- Name: empresas empresas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empresas
    ADD CONSTRAINT empresas_pkey PRIMARY KEY (id);


--
-- Name: facturas_costeo facturas_costeo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.facturas_costeo
    ADD CONSTRAINT facturas_costeo_pkey PRIMARY KEY (id);


--
-- Name: guias_remision_detalle guias_remision_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision_detalle
    ADD CONSTRAINT guias_remision_detalle_pkey PRIMARY KEY (id);


--
-- Name: guias_remision guias_remision_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision
    ADD CONSTRAINT guias_remision_pkey PRIMARY KEY (id);


--
-- Name: marcas marcas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marcas
    ADD CONSTRAINT marcas_pkey PRIMARY KEY (id);


--
-- Name: movimientos_caja movimientos_caja_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimientos_caja
    ADD CONSTRAINT movimientos_caja_pkey PRIMARY KEY (id);


--
-- Name: movimientos_inventario movimientos_inventario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimientos_inventario
    ADD CONSTRAINT movimientos_inventario_pkey PRIMARY KEY (id);


--
-- Name: notas_credito_detalle notas_credito_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito_detalle
    ADD CONSTRAINT notas_credito_detalle_pkey PRIMARY KEY (id);


--
-- Name: notas_credito notas_credito_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito
    ADD CONSTRAINT notas_credito_pkey PRIMARY KEY (id);


--
-- Name: ordenes_compra_detalle ordenes_compra_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes_compra_detalle
    ADD CONSTRAINT ordenes_compra_detalle_pkey PRIMARY KEY (id);


--
-- Name: ordenes_compra ordenes_compra_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes_compra
    ADD CONSTRAINT ordenes_compra_pkey PRIMARY KEY (id);


--
-- Name: producto_atributos producto_atributos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_atributos
    ADD CONSTRAINT producto_atributos_pkey PRIMARY KEY (atributo_id, producto_id);


--
-- Name: productos productos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_pkey PRIMARY KEY (id);


--
-- Name: sesiones_caja sesiones_caja_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_caja
    ADD CONSTRAINT sesiones_caja_pkey PRIMARY KEY (id);


--
-- Name: socios_negocio socios_negocio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.socios_negocio
    ADD CONSTRAINT socios_negocio_pkey PRIMARY KEY (id);


--
-- Name: tablas_costeo_items tablas_costeo_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo_items
    ADD CONSTRAINT tablas_costeo_items_pkey PRIMARY KEY (id);


--
-- Name: tablas_costeo tablas_costeo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo
    ADD CONSTRAINT tablas_costeo_pkey PRIMARY KEY (id);


--
-- Name: unidades uk4n1kqu21bkkepqk2gbck3a2c9; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidades
    ADD CONSTRAINT uk4n1kqu21bkkepqk2gbck3a2c9 UNIQUE (nombre);


--
-- Name: facturas_costeo uk_factura_costeo_proveedor_numero; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.facturas_costeo
    ADD CONSTRAINT uk_factura_costeo_proveedor_numero UNIQUE (proveedor_ruc, numero);


--
-- Name: productos ukb2vi4382tjm9b8q2sgfiox2ec; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT ukb2vi4382tjm9b8q2sgfiox2ec UNIQUE (codigo_barras);


--
-- Name: empresas ukd6avi1g5t06l7qo67kj8ty2j2; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empresas
    ADD CONSTRAINT ukd6avi1g5t06l7qo67kj8ty2j2 UNIQUE (ruc);


--
-- Name: marcas ukf9j5vnky0egidx9qqqa4gbf85; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.marcas
    ADD CONSTRAINT ukf9j5vnky0egidx9qqqa4gbf85 UNIQUE (nombre);


--
-- Name: productos ukh04wpyqwddobltuqq56cp6s05; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT ukh04wpyqwddobltuqq56cp6s05 UNIQUE (codigo);


--
-- Name: usuarios ukm2dvbwfge291euvmk6vkkocao; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT ukm2dvbwfge291euvmk6vkkocao UNIQUE (username);


--
-- Name: socios_negocio ukojljdy024oqlctwjwjk9aru64; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.socios_negocio
    ADD CONSTRAINT ukojljdy024oqlctwjwjk9aru64 UNIQUE (numero_documento);


--
-- Name: atributos ukpw58ecrv2yy2hnti0snnvsc3l; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atributos
    ADD CONSTRAINT ukpw58ecrv2yy2hnti0snnvsc3l UNIQUE (nombre);


--
-- Name: categorias ukqcog8b7hps1hioi9onqwjdt6y; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT ukqcog8b7hps1hioi9onqwjdt6y UNIQUE (nombre);


--
-- Name: unidades unidades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidades
    ADD CONSTRAINT unidades_pkey PRIMARY KEY (id);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- Name: venta_pagos venta_pagos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.venta_pagos
    ADD CONSTRAINT venta_pagos_pkey PRIMARY KEY (id);


--
-- Name: ventas_detalle ventas_detalle_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas_detalle
    ADD CONSTRAINT ventas_detalle_pkey PRIMARY KEY (id);


--
-- Name: ventas ventas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT ventas_pkey PRIMARY KEY (id);


--
-- Name: notas_credito fk1h2ad0uef3ucslb4k0uvhdwrd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito
    ADD CONSTRAINT fk1h2ad0uef3ucslb4k0uvhdwrd FOREIGN KEY (venta_id) REFERENCES public.ventas(id);


--
-- Name: productos fk2fwq10nwymfv7fumctxt9vpgb; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT fk2fwq10nwymfv7fumctxt9vpgb FOREIGN KEY (categoria_id) REFERENCES public.categorias(id);


--
-- Name: productos fk2k6lj04qqala7kgd526xduxgn; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT fk2k6lj04qqala7kgd526xduxgn FOREIGN KEY (marca_id) REFERENCES public.marcas(id);


--
-- Name: movimientos_inventario fk36oqksnam23hjdna6ny4oimsm; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimientos_inventario
    ADD CONSTRAINT fk36oqksnam23hjdna6ny4oimsm FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: ordenes_compra fk3htmgr12pkwtuprotdt1vr4ff; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes_compra
    ADD CONSTRAINT fk3htmgr12pkwtuprotdt1vr4ff FOREIGN KEY (proveedor_id) REFERENCES public.socios_negocio(id);


--
-- Name: productos fk4lfqhqtbf1xjs43fmhcbdlvhq; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT fk4lfqhqtbf1xjs43fmhcbdlvhq FOREIGN KEY (unidad_id) REFERENCES public.unidades(id);


--
-- Name: producto_atributos fk546r6okax6dnf19davvh7rd6h; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_atributos
    ADD CONSTRAINT fk546r6okax6dnf19davvh7rd6h FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: cotizaciones_detalle fk5jpw9ilyjd0omip3pyemuej7f; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_detalle
    ADD CONSTRAINT fk5jpw9ilyjd0omip3pyemuej7f FOREIGN KEY (cotizacion_id) REFERENCES public.cotizaciones(id);


--
-- Name: ordenes_compra_detalle fk77rbcqhaiqj7a61e64kwv91xg; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes_compra_detalle
    ADD CONSTRAINT fk77rbcqhaiqj7a61e64kwv91xg FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: tablas_costeo_items fk8hxyk800lh2b6vwvm0emtx7rr; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo_items
    ADD CONSTRAINT fk8hxyk800lh2b6vwvm0emtx7rr FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: guias_remision_detalle fka2nkqohn2wifb5dlyp8gdmofl; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision_detalle
    ADD CONSTRAINT fka2nkqohn2wifb5dlyp8gdmofl FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: guias_remision fkatiyf7y2ijtfjwfexaydfu6dp; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision
    ADD CONSTRAINT fkatiyf7y2ijtfjwfexaydfu6dp FOREIGN KEY (venta_id) REFERENCES public.ventas(id);


--
-- Name: guias_remision_detalle fkbx90a8otihmdbnfqaf8xe1ije; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision_detalle
    ADD CONSTRAINT fkbx90a8otihmdbnfqaf8xe1ije FOREIGN KEY (guia_id) REFERENCES public.guias_remision(id);


--
-- Name: notas_credito fkcfdx5c2muvvic5pth6fh2bc53; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito
    ADD CONSTRAINT fkcfdx5c2muvvic5pth6fh2bc53 FOREIGN KEY (cliente_id) REFERENCES public.socios_negocio(id);


--
-- Name: compras_detalle fkdtol0larmvmx1dt8wyaickmkd; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras_detalle
    ADD CONSTRAINT fkdtol0larmvmx1dt8wyaickmkd FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: cotizaciones fke6of2y60pt8b8qya7279ye2lo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones
    ADD CONSTRAINT fke6of2y60pt8b8qya7279ye2lo FOREIGN KEY (cliente_id) REFERENCES public.socios_negocio(id);


--
-- Name: notas_credito_detalle fkeij0n1wy3w0uq6ngtcmfto5iv; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito_detalle
    ADD CONSTRAINT fkeij0n1wy3w0uq6ngtcmfto5iv FOREIGN KEY (nota_credito_id) REFERENCES public.notas_credito(id);


--
-- Name: guias_remision fket911brx4e5itlw047qjysk0b; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guias_remision
    ADD CONSTRAINT fket911brx4e5itlw047qjysk0b FOREIGN KEY (cliente_id) REFERENCES public.socios_negocio(id);


--
-- Name: facturas_costeo fkgnnrlvm6ypjthfaqh43fo5pul; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.facturas_costeo
    ADD CONSTRAINT fkgnnrlvm6ypjthfaqh43fo5pul FOREIGN KEY (tabla_costeo_id) REFERENCES public.tablas_costeo(id);


--
-- Name: ordenes_compra_detalle fkihtm2419pfhx4qquvwpkjp18w; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes_compra_detalle
    ADD CONSTRAINT fkihtm2419pfhx4qquvwpkjp18w FOREIGN KEY (orden_compra_id) REFERENCES public.ordenes_compra(id);


--
-- Name: venta_pagos fkjm0ha6v57hylg9ikecurp60ew; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.venta_pagos
    ADD CONSTRAINT fkjm0ha6v57hylg9ikecurp60ew FOREIGN KEY (venta_id) REFERENCES public.ventas(id);


--
-- Name: compras_detalle fkjwrnpo0oefasfryi0o6ep8nj0; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras_detalle
    ADD CONSTRAINT fkjwrnpo0oefasfryi0o6ep8nj0 FOREIGN KEY (compra_id) REFERENCES public.compras(id);


--
-- Name: compras fkklmjf3y9poa8al9q7yxe0sfpi; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras
    ADD CONSTRAINT fkklmjf3y9poa8al9q7yxe0sfpi FOREIGN KEY (proveedor_id) REFERENCES public.socios_negocio(id);


--
-- Name: movimientos_caja fkl6tlw5h0r5tqi7n0aj2gptws3; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimientos_caja
    ADD CONSTRAINT fkl6tlw5h0r5tqi7n0aj2gptws3 FOREIGN KEY (sesion_caja_id) REFERENCES public.sesiones_caja(id);


--
-- Name: ventas_detalle fkneijqn67q3j67wgfyplqem2v7; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas_detalle
    ADD CONSTRAINT fkneijqn67q3j67wgfyplqem2v7 FOREIGN KEY (venta_id) REFERENCES public.ventas(id);


--
-- Name: tablas_costeo fko91cu85q7lxecc4mlctj242k2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo
    ADD CONSTRAINT fko91cu85q7lxecc4mlctj242k2 FOREIGN KEY (proveedor_id) REFERENCES public.socios_negocio(id);


--
-- Name: sesiones_caja fkpbpvgn2ngoptfd24m7us5v1ht; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_caja
    ADD CONSTRAINT fkpbpvgn2ngoptfd24m7us5v1ht FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);


--
-- Name: notas_credito_detalle fkpicdn9jbdm967roq5eevhbu85; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notas_credito_detalle
    ADD CONSTRAINT fkpicdn9jbdm967roq5eevhbu85 FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: producto_atributos fkq94v45bidpojmgpxfukb0drnc; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_atributos
    ADD CONSTRAINT fkq94v45bidpojmgpxfukb0drnc FOREIGN KEY (atributo_id) REFERENCES public.atributos(id);


--
-- Name: ventas fks0jcsfn4ojmhlcuylmupe450p; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas
    ADD CONSTRAINT fks0jcsfn4ojmhlcuylmupe450p FOREIGN KEY (cliente_id) REFERENCES public.socios_negocio(id);


--
-- Name: cotizaciones_detalle fks833tw5mb1rle1uf7diw17xim; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_detalle
    ADD CONSTRAINT fks833tw5mb1rle1uf7diw17xim FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: ventas_detalle fkthyr75600vnielmjapromclkm; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas_detalle
    ADD CONSTRAINT fkthyr75600vnielmjapromclkm FOREIGN KEY (producto_id) REFERENCES public.productos(id);


--
-- Name: tablas_costeo_items fktlso02k4w8yc4lw7rikktnfey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo_items
    ADD CONSTRAINT fktlso02k4w8yc4lw7rikktnfey FOREIGN KEY (factura_costeo_id) REFERENCES public.facturas_costeo(id);


--
-- Name: tablas_costeo_items fktqhpl6ht3o784xhts2hr2uda6; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tablas_costeo_items
    ADD CONSTRAINT fktqhpl6ht3o784xhts2hr2uda6 FOREIGN KEY (tabla_costeo_id) REFERENCES public.tablas_costeo(id);


--
-- Name: ventas_detalle ventas_detalle_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ventas_detalle
    ADD CONSTRAINT ventas_detalle_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.ventas_detalle(id);


--
-- PostgreSQL database dump complete
--


