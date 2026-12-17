// Datos ficticios de la empresa para el entorno de demostración.
// Puedes sobrescribirlos con variables de entorno de Vite en tu despliegue.
export const EMPRESA_DEMO = {
  ruc: import.meta.env.VITE_EMISOR_RUC || '20000000001',
  razonSocial: import.meta.env.VITE_EMISOR_RAZON_SOCIAL || 'FERRETERÍA DEMO S.A.C.',
  nombreComercial: import.meta.env.VITE_EMISOR_NOMBRE_COMERCIAL || 'FERRETERÍA DEMO',
  direccion: import.meta.env.VITE_EMISOR_DIRECCION || 'AV. COMERCIO 123 - LIMA - LIMA',
  telefono: import.meta.env.VITE_EMISOR_TELEFONO || '01 555 0101',
  correo: import.meta.env.VITE_EMISOR_CORREO || 'contacto@ejemplo.com'
};

const resolvePublicAppUrl = () => {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL || '').replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
};

export const PUBLIC_APP_URL = resolvePublicAppUrl();
export const CONSULTA_URL = `${PUBLIC_APP_URL}/consulta`;

// En la demo el QR apunta a la página pública de consulta con el comprobante precargado.
export const buildDemoConsultaUrl = (tipoComprobante, numeroComprobante) => {
  const tipo = String(tipoComprobante || '').trim();
  const raw = String(numeroComprobante || '').trim().toUpperCase();
  const match = raw.match(/[A-Z]{1,3}\d{0,2}-\d+/);
  const numero = match ? match[0] : raw;
  if (!tipo || !numero) return CONSULTA_URL;
  return `${CONSULTA_URL}?cpe=${encodeURIComponent(`${tipo}-${numero}`)}`;
};

export const DEMO_CREDENTIALS = {
  username: import.meta.env.VITE_DEMO_USERNAME || 'demo',
  password: import.meta.env.VITE_DEMO_PASSWORD || 'Demo2026!'
};

export const DEMO_AUTOFILL_ENABLED = import.meta.env.VITE_DEMO_AUTOFILL !== 'false';
