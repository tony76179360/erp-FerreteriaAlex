# ERP Ferretería Demo — Gestión Comercial, Inventario y Facturación Electrónica

[![CI](https://github.com/tony76179360/erp-FerreteriaAlex/actions/workflows/ci.yml/badge.svg)](https://github.com/tony76179360/erp-FerreteriaAlex/actions/workflows/ci.yml)
[![Java 21](https://img.shields.io/badge/Java-21-orange.svg?logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.1-brightgreen.svg?logo=springboot)](https://spring.io/projects/spring-boot)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?logo=react)](https://react.dev/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff.svg?logo=vite)](https://vite.dev/)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791.svg?logo=postgresql)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4.svg?logo=tailwindcss)](https://tailwindcss.com/)

> **Demo pública con datos ficticios.** ERP full-stack para una ferretería: punto de venta (POS), control de inventario, caja diaria, compras, reportes y generación de comprobantes electrónicos compatibles con SUNAT (UBL 2.1). Esta versión está configurada como entorno de demostración: **no contiene datos reales de clientes, empresas ni credenciales de producción**.

---

## Demo en línea

| Servicio | Enlace |
| :--- | :--- |
| Frontend (Vercel) | _Pendiente de publicar: añadir URL tras el despliegue_ |
| API (Render) | _Pendiente de publicar: añadir URL tras el despliegue_ |

**Acceso de demostración:**

- Usuario: `demo`
- Contraseña: `Demo2026!`

> Los datos de empresa, clientes, proveedores, productos y ventas son completamente ficticios. Las integraciones externas (SUNAT, SMTP, WhatsApp y Supabase Storage) están deshabilitadas en la demo.

### Vista previa local

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8080
- PostgreSQL: localhost:5433

La base se inicializa automáticamente con `database/schema.sql` y `database/seed-demo.sql`.

---

## Funcionalidades principales

### Punto de venta y gestión comercial
- Búsqueda instantánea de productos por código, nombre, medidas y atributos.
- Carrito de venta, múltiples medios de pago (efectivo, Yape, Plin, transferencia) y cálculo automático de IGV.
- Comprobantes: Nota de Venta, Boleta, Factura y Notas de Crédito.
- Cotizaciones y órdenes de compra con impresión A4/ticket y envío por WhatsApp/correo.
- Impresión térmica (58 mm / 80 mm) y formatos A4 con folio, QR y representación impresa.

### Inventario y abastecimiento
- Productos con categorías, marcas, unidades de medida, atributos, precios y stock mínimo/máximo.
- Kardex de movimientos: entradas por compra, salidas por venta y ajustes.
- Compras, órdenes de compra y tablas de costeo.
- Alertas de stock bajo, inventario valorizado y reportes de productos más vendidos.

### Caja y reportes
- Apertura y cierre de sesiones de caja, ingresos, egresos y arqueo.
- Resúmenes de ventas, compras y rendimiento por periodo.

### Facturación electrónica (SUNAT UBL 2.1)
- Generación de XML UBL 2.1, firma digital PKCS#12 y comunicación con los web services de SUNAT (beta/producción).
- Almacenamiento opcional de XML/CDR en Supabase Storage.
- En el entorno demo estas integraciones quedan desactivadas mediante configuración; el proyecto conserva el módulo completo para despliegues reales.

### Administración
- Autenticación de usuarios con contraseñas BCrypt y roles.
- Configuración de empresa, datos de emisor y parámetros de facturación.
- Importación de facturas de compra en PDF/XML y emparejamiento con inventario.

---

## Tecnologías

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 4.1, Spring Web MVC, Spring Data JPA, Hibernate, JdbcTemplate, MapStruct, Lombok, jBCrypt |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, TanStack Query, Zustand, Axios, Recharts, jsPDF, Lucide |
| **Base de datos** | PostgreSQL 17 (enums nativos, claves foráneas, restricciones de integridad) |
| **Facturación** | UBL 2.1, XML-DSig, PKCS#12, SOAP/REST SUNAT |
| **Pruebas** | JUnit 5, Mockito, H2 en memoria |
| **Despliegue** | Docker Compose, Render, Vercel |

---

## Arquitectura

```text
erp-FerreteriaAlex/
├── database/
│   ├── schema.sql              # Esquema PostgreSQL completo
│   └── seed-demo.sql           # Datos ficticios de demostración
├── erp-backend/
│   └── erp-backend/
│       ├── Dockerfile
│       ├── mvnw / mvnw.cmd
│       ├── pom.xml
│       └── src/main/java/com/alex/erp_backend/
│           ├── config/         # CORS, cifrado AES, seed inicial
│           └── modules/
│               ├── administracion/  # Empresa, usuarios
│               ├── caja/            # Sesiones y movimientos de caja
│               ├── clientes/        # Clientes
│               ├── compras/         # Compras, órdenes, tablas de costeo
│               ├── comunicaciones/  # Envío de comprobantes
│               ├── inventario/      # Movimientos y kardex
│               ├── productos/       # Productos, categorías, marcas, unidades
│               ├── reportes/        # Reportes y dashboards
│               ├── socios/          # Clientes y proveedores
│               ├── sunat/           # XML UBL 2.1, firma digital, SUNAT
│               └── ventas/          # Ventas, cotizaciones, notas de crédito, guías
├── erp-frontend/
│   ├── Dockerfile
│   ├── vercel.json
│   ├── .env.example
│   └── src/
│       ├── components/    # POS, caja, inventario, reportes, plantillas de impresión
│       ├── config/        # Datos ficticios del emisor y credenciales demo
│       ├── services/      # Clientes HTTP hacia la API
│       └── utils/         # Búsqueda, conversión de unidades, impresión
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## Puesta en marcha local

### Requisitos
- Java 21
- Node.js 20+ (probado con Node 22)
- PostgreSQL 17 (o Docker Desktop)

### 1. Base de datos

```bash
createdb erp_demo
psql -d erp_demo -f database/schema.sql
psql -d erp_demo -f database/seed-demo.sql
```

### 2. Backend

```bash
cd erp-backend/erp-backend
cp src/main/resources/application.properties.example src/main/resources/application.properties
```

Edita `application.properties` o define variables de entorno. Para el entorno demo local puedes usar:

```env
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/erp_demo
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=tu_password
SPRING_JPA_HIBERNATE_DDL_AUTO=update
SERVER_PORT=8080
APP_SECURITY_ENCRYPTION_KEY=demo-encryption-key-32bytes-demo
APP_ENCRYPTION_KEY=demo-encryption-key-32bytes-demo
APP_SEED_ADMIN_USERNAME=demo
APP_SEED_ADMIN_PASSWORD=Demo2026!
SUNAT_API_TOKEN=
SUPABASE_URL=
SUPABASE_KEY=
```

> Las claves de cifrado deben tener **exactamente 32 bytes**. En producción genera claves propias y no las versiones en el repositorio. Si cambias la clave de cifrado de una base con datos existentes, deberás migrar/re-encriptar los campos sensibles.

```bash
./mvnw spring-boot:run
# o bien
./mvnw clean package -DskipTests
java -jar target/erp-backend-0.0.1-SNAPSHOT.jar
```

API disponible en `http://localhost:8080`.

### 3. Frontend

```bash
cd erp-frontend
cp .env.example .env
npm ci
npm run dev
```

Abre `http://localhost:5173` e inicia sesión con `demo` / `Demo2026!`.

---

## Variables de entorno

### Backend

| Variable | Descripción | Ejemplo / valor demo |
| :--- | :--- | :--- |
| `SPRING_DATASOURCE_URL` | URL JDBC de PostgreSQL | `jdbc:postgresql://localhost:5432/erp_demo` |
| `SPRING_DATASOURCE_USERNAME` | Usuario de base de datos | `postgres` |
| `SPRING_DATASOURCE_PASSWORD` | Contraseña de base de datos | _(definir)_ |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | Estrategia de esquema | `update` |
| `SERVER_PORT` | Puerto HTTP | `8080` |
| `APP_SECURITY_ENCRYPTION_KEY` | Clave AES-256 (32 bytes) para campos de entidades | `demo-encryption-key-32bytes-demo` |
| `APP_ENCRYPTION_KEY` | Clave AES-256-GCM (32 bytes) para credenciales SUNAT/SMTP | `demo-encryption-key-32bytes-demo` |
| `APP_SEED_ADMIN_USERNAME` | Usuario inicial si la tabla está vacía | `demo` |
| `APP_SEED_ADMIN_PASSWORD` | Contraseña inicial si la tabla está vacía | `Demo2026!` |
| `SUNAT_API_TOKEN` | Token de consulta RENIEC/RUC (opcional) | _(vacío)_ |
| `SUPABASE_URL` / `SUPABASE_KEY` / `SUPABASE_BUCKET` | Almacenamiento de XML/CDR (opcional) | _(vacío)_ / `comprobantes` |

### Frontend

| Variable | Descripción |
| :--- | :--- |
| `VITE_API_URL` | URL pública del backend |
| `VITE_PUBLIC_APP_URL` | URL pública del frontend para enlaces de consulta |
| `VITE_EMISOR_RUC`, `VITE_EMISOR_RAZON_SOCIAL`, `VITE_EMISOR_NOMBRE_COMERCIAL`, `VITE_EMISOR_DIRECCION`, `VITE_EMISOR_TELEFONO`, `VITE_EMISOR_CORREO` | Datos del emisor mostrados en plantillas |
| `VITE_DEMO_USERNAME`, `VITE_DEMO_PASSWORD`, `VITE_DEMO_AUTOFILL` | Credenciales demo visibles y autocarga del login |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_BUCKET` | Opcional, para consulta pública de XML en Storage |

---

## Despliegue de la demo

### Backend + PostgreSQL en Render

El archivo `render.yaml` define un Blueprint con:
- PostgreSQL gestionado (`erp-ferreteria-demo-db`).
- Web service Docker (`erp-ferreteria-demo-api`) usando `erp-backend/erp-backend/Dockerfile`.
- Variables de entorno demo y claves de ejemplo.

1. Sube el repositorio a GitHub.
2. En Render: **New → Blueprint** y selecciona el repositorio.
3. Render crea la base y el servicio; al primer arranque Hibernate crea las tablas y `DataSeeder` crea el usuario `demo`. El backend convierte automáticamente la cadena `postgresql://...` entregada por Render al formato JDBC que necesita Spring Boot.
4. Opcionalmente carga `database/seed-demo.sql` en la base de Render para poblar productos, clientes y ventas de ejemplo:

```bash
psql "postgresql://USUARIO:PASSWORD@HOST:PUERTO/erp_demo?sslmode=require" -f database/seed-demo.sql
```

### Frontend en Vercel

1. Importa el repositorio en Vercel y selecciona `erp-frontend` como directorio raíz.
2. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
3. Define las variables:
   - `VITE_API_URL` = URL pública del backend en Render.
   - `VITE_PUBLIC_APP_URL` = URL pública del frontend en Vercel.
4. El archivo `erp-frontend/vercel.json` ya incluye el rewrite SPA.

Una vez desplegado, reemplaza los enlaces de la sección **Demo en línea** de este README.

---

## Pruebas y compilación

```bash
# Backend
cd erp-backend/erp-backend
./mvnw test
./mvnw clean package

# Frontend
cd erp-frontend
npm ci
npm run build
```

Los tests del backend usan H2 en memoria (`src/test/resources/application.properties`) y no requieren PostgreSQL ni credenciales externas.

---

## Seguridad y datos

- Este repositorio usa **datos ficticios**. No incluye `application.properties`, dumps productivos, certificados digitales ni claves reales.
- `.gitignore` excluye configuración local, certificados (`*.p12`, `*.pfx`, `*.jks`, `*.pem`, `*.key`), dumps SQL fuera de `database/`, logs y artefactos de compilación.
- El cifrado de campos sensibles usa AES-256. Las variables demo del repositorio son solo para facilitar la ejecución local; en un entorno real utiliza gestores de secretos y rota periódicamente las credenciales.
- La demo pública no envía comprobantes a SUNAT ni correos reales. No cargues datos personales reales en la demo.

---

## Autor

**Antony Frank Encalada Pérez**  
Desarrollador Full-Stack

- GitHub: [@tony76179360](https://github.com/tony76179360)
- LinkedIn: [linkedin.com/in/antony-encalada](https://www.linkedin.com/in/antony-encalada/)
