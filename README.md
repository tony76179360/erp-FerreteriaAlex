# ERP Ferretería Demo — Gestión Comercial, Inventario y Facturación Electrónica

[![CI](https://github.com/tony76179360/erp-FerreteriaAlex/actions/workflows/ci.yml/badge.svg)](https://github.com/tony76179360/erp-FerreteriaAlex/actions/workflows/ci.yml)
[![Java 21](https://img.shields.io/badge/Java-21-orange.svg?logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.1-brightgreen.svg?logo=springboot)](https://spring.io/projects/spring-boot)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?logo=react)](https://react.dev/)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791.svg?logo=postgresql)](https://www.postgresql.org/)

ERP full-stack para una ferretería: punto de venta, inventario, caja, compras, reportes y comprobantes electrónicos UBL 2.1. Esta versión es una **demo pública con datos ficticios** (sin datos reales ni credenciales de producción).

## 🚀 Demo en línea

### [Abrir la aplicación →](https://erp-ferreteria-demo.vercel.app)

**Usuario:** `demo` · **Contraseña:** `Demo2026!`

| Servicio | Enlace |
| :--- | :--- |
| Aplicación | https://erp-ferreteria-demo.vercel.app |
| Consulta pública de comprobantes | https://erp-ferreteria-demo.vercel.app/consulta |
| API / healthcheck | https://erp-ferreteria-demo-api.onrender.com/api/empresa |

> La API corre en el plan free de Render y se duerme tras 15 minutos sin tráfico: la primera petición puede tardar hasta ~2 minutos en despertar. Las integraciones externas (SUNAT, SMTP, WhatsApp y Supabase Storage) están deshabilitadas.

## Capturas

![Panel principal del ERP](docs/screenshots/dashboard.png)

| Punto de venta (POS) | Inventario y productos |
| :---: | :---: |
| ![Punto de venta](docs/screenshots/pos.png) | ![Inventario](docs/screenshots/productos.png) |

| Comprobante con logo y QR | Consulta pública de comprobantes |
| :---: | :---: |
| ![Comprobante](docs/screenshots/comprobante.png) | ![Consulta pública](docs/screenshots/consulta.png) |

## Funcionalidades principales

- **Punto de venta:** búsqueda instantánea de productos, carrito, múltiples medios de pago (efectivo, Yape, Plin, transferencia) y cálculo automático de IGV.
- **Comprobantes:** boletas, facturas, notas de venta y notas de crédito; impresión en ticket 80 mm y A4. En la demo el QR abre la [consulta pública](https://erp-ferreteria-demo.vercel.app/consulta) con el comprobante precargado; no envía nada a SUNAT.
- **Inventario:** productos, categorías, marcas, unidades, atributos, kardex, stock bajo, ajustes y conteo rápido.
- **Compras y proveedores:** órdenes de compra, historial, tablas de costeo e importación de facturas PDF/XML.
- **Caja y reportes:** apertura/cierre de caja, movimientos, cuentas por cobrar, resúmenes de ventas, inventario valorizado y productos más vendidos.
- **Administración:** login con BCrypt, roles, configuración de empresa y parámetros de facturación. El módulo SUNAT UBL 2.1 (XML, firma PKCS#12, envío) se conserva completo pero está deshabilitado en la demo.

## Tecnologías

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 4.1, Spring Data JPA, Hibernate, JdbcTemplate, MapStruct, Lombok |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, TanStack Query, Zustand, Recharts, jsPDF |
| **Base de datos** | PostgreSQL 17 (enums nativos, claves foráneas, restricciones) |
| **Facturación** | UBL 2.1, XML-DSig, PKCS#12, SUNAT |
| **Despliegue** | Docker Compose, Render, Vercel, Neon |

## Estructura del proyecto

```text
erp-FerreteriaAlex/
├── database/        # schema.sql y seed-demo.sql (datos ficticios)
├── docs/            # capturas y guía de despliegue
├── erp-backend/     # API Spring Boot
├── erp-frontend/    # SPA React + Vite
├── docker-compose.yml
└── render.yaml
```

## Inicio rápido (local)

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8080
- PostgreSQL: localhost:5433

La base se inicializa automáticamente con `database/schema.sql` y `database/seed-demo.sql`. Acceso: `demo` / `Demo2026!`.

Para instalación manual, variables de entorno y despliegue en Neon/Render/Vercel, consulta **[docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)**.

## Pruebas y compilación

```bash
cd erp-backend/erp-backend && ./mvnw test
cd erp-frontend && npm ci && npm run build
```

Los tests del backend usan H2 en memoria y no requieren PostgreSQL ni credenciales externas.

## Seguridad y datos

- Todos los datos (empresa `FERRETERÍA DEMO S.A.C.`, clientes, productos, ventas) son ficticios.
- No se incluyen `.env`, `application.properties`, dumps productivos, certificados ni claves reales.
- No cargues datos personales reales en la demo. En producción usa gestores de secretos y rota credenciales periódicamente.

## Autor

**Antony Frank Encalada Pérez** — Desarrollador Full-Stack

- GitHub: [@tony76179360](https://github.com/tony76179360)
- LinkedIn: [linkedin.com/in/antony-encalada](https://www.linkedin.com/in/antony-encalada/)
