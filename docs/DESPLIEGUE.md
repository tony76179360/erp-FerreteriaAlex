# Instalación, configuración y despliegue

[← Volver al README](../README.md)

Guía detallada para ejecutar el ERP localmente y desplegar la demo pública sin afectar un entorno de producción.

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
SPRING_JPA_HIBERNATE_DDL_AUTO=none
SERVER_PORT=8080
APP_SECURITY_ENCRYPTION_KEY=demo-encryption-key-32bytes-demo
APP_ENCRYPTION_KEY=demo-encryption-key-32bytes-demo
APP_SEED_ADMIN_USERNAME=demo
APP_SEED_ADMIN_PASSWORD=Demo2026!
SUNAT_API_TOKEN=
SUPABASE_URL=
SUPABASE_KEY=
```

> Las claves de cifrado deben tener **exactamente 32 bytes**. En producción genera claves propias y no uses las del repositorio. Si cambias la clave de cifrado de una base con datos existentes, deberás migrar/re-encriptar los campos sensibles.
>
> Mantén `SPRING_JPA_HIBERNATE_DDL_AUTO=none` (valor por defecto en `application.properties.example`): el esquema ya viene definido en `database/schema.sql` y Hibernate con `update` puede eliminar columnas de tipo enum.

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

## Variables de entorno

### Backend

| Variable | Descripción | Ejemplo / valor demo |
| :--- | :--- | :--- |
| `SPRING_DATASOURCE_URL` | URL de PostgreSQL. Acepta `jdbc:postgresql://...` o `postgresql://...` (el backend añade el prefijo `jdbc:`). Sin usuario ni contraseña embebidos | `jdbc:postgresql://localhost:5432/erp_demo` |
| `SPRING_DATASOURCE_USERNAME` | Usuario de base de datos | `postgres` |
| `SPRING_DATASOURCE_PASSWORD` | Contraseña de base de datos | _(definir)_ |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | Estrategia de esquema. Debe ser `none`: el esquema se carga con `database/schema.sql` y `update` puede eliminar columnas enum | `none` |
| `SERVER_PORT` | Puerto HTTP (en Render: `10000`) | `8080` |
| `JAVA_TOOL_OPTIONS` | Opciones de la JVM (en Render free: `-Xmx280m -XX:MaxMetaspaceSize=112m -XX:ReservedCodeCacheSize=48m -XX:+UseSerialGC -Xss512k`) | _(opcional en local)_ |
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

## Despliegue de la demo

Arquitectura recomendada, con planes gratuitos y sin tocar el entorno de producción:

| Componente | Servicio | Plan |
| :--- | :--- | :--- |
| Base de datos PostgreSQL | Neon (https://neon.tech) | Free |
| API Spring Boot (Docker) | Render (https://render.com) | Free: 512 MB RAM, 0.1 CPU, se duerme a los 15 min sin tráfico |
| Frontend estático (Vite) | Vercel (https://vercel.com) | Hobby |

> **Importante:** crea proyectos nuevos. No reutilices el proyecto de Vercel de producción (`erp-ferreteria-rose`) ni el backend local de la ferretería: el portal de producción tiene rutas `/consulta` impresas en comprobantes reales. El PostgreSQL gratuito de Render caduca a los 30 días, por eso la demo usa Neon.

### 1. Base de datos en Neon

1. Crea un proyecto en Neon y elige la región más cercana al backend (por ejemplo AWS `us-west-2` si Render está en `oregon`).
2. Copia la cadena de conexión que muestra Neon, con esta forma:
   `postgresql://USUARIO:CONTRASENA@HOST/DB?sslmode=require`
3. Carga el esquema y los datos ficticios (requiere `psql`, cliente de PostgreSQL):

```bash
psql "postgresql://USUARIO:CONTRASENA@HOST/DB?sslmode=require" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "postgresql://USUARIO:CONTRASENA@HOST/DB?sslmode=require" -v ON_ERROR_STOP=1 -f database/seed-demo.sql
```

> Si no tienes `psql`, ejecuta el contenido de `database/schema.sql` y luego el de `database/seed-demo.sql` en el **SQL Editor** de la consola de Neon.

### 2. Backend en Render

1. En Render entra en **New → Blueprint** y selecciona el repositorio `tony76179360/erp-FerreteriaAlex`. Render lee `render.yaml` y crea el web service `erp-ferreteria-demo-api` con el `Dockerfile` de `erp-backend/erp-backend`.
2. Cuando lo solicite (o después en **Environment**), define las variables secretas:

| Variable | Valor |
| :--- | :--- |
| `SPRING_DATASOURCE_URL` | `postgresql://HOST/DB?sslmode=require` (sin `USUARIO:CONTRASENA@`) |
| `SPRING_DATASOURCE_USERNAME` | Usuario de Neon |
| `SPRING_DATASOURCE_PASSWORD` | Contraseña de Neon |

   El backend convierte automáticamente el prefijo `postgresql://` a `jdbc:postgresql://`; también puedes pegar directamente la URL con prefijo `jdbc:`. El usuario y la contraseña van siempre en sus variables separadas.
3. Espera el primer despliegue y comprueba que `https://<servicio>.onrender.com/api/empresa` devuelve `200` con los datos de `FERRETERÍA DEMO S.A.C.`.
4. El plan free duerme el servicio tras 15 minutos sin tráfico: la primera petición puede tardar hasta ~2 minutos en despertarlo. Al abrir la demo, espera ese primer arranque antes de iniciar sesión.

> `render.yaml` ya fija `-Xmx280m` y metaspace reducido para caber en los 512 MB del plan free, además de `SERVER_PORT=10000` para que Render enrute el tráfico al puerto correcto.

### 3. Frontend en Vercel

1. En Vercel entra en **Add New → Project** e importa el repositorio `tony76179360/erp-FerreteriaAlex` como un proyecto nuevo.
2. Configura el proyecto:
   - **Root Directory**: `erp-frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Define las variables de entorno (Production y Preview):

| Variable | Valor |
| :--- | :--- |
| `VITE_API_URL` | `https://<servicio>.onrender.com` (sin barra final) |
| `VITE_PUBLIC_APP_URL` | `https://<proyecto>.vercel.app` |
| `VITE_EMISOR_RUC` | `20000000001` |
| `VITE_EMISOR_RAZON_SOCIAL` | `FERRETERÍA DEMO S.A.C.` |
| `VITE_DEMO_USERNAME` / `VITE_DEMO_PASSWORD` | `demo` / `Demo2026!` |

   El resto de valores ficticios de `erp-frontend/.env.example` son opcionales: si no se definen, la app usa los valores por defecto del repositorio. Deja vacías `VITE_SUPABASE_URL` y `VITE_SUPABASE_BUCKET`.
4. Despliega. `erp-frontend/vercel.json` fija el build de Vite y el rewrite SPA para que recargar `/ventas` o `/consulta` funcione.

> `VITE_API_URL` y `VITE_PUBLIC_APP_URL` se incrustan en el build: si cambias alguna URL, vuelve a desplegar el frontend.

### 4. Después del despliegue

- Inicia sesión con `demo` / `Demo2026!`.
- Verifica `/api/empresa` en Render y una venta de prueba en el frontend. No cargues nunca datos reales en la demo.
- El QR de los comprobantes de la demo codifica `https://<proyecto>.vercel.app/consulta?cpe=<tipo>-<serie>-<numero>` y abre la consulta pública demo; no envía nada a SUNAT.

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

## Seguridad y datos

- Este repositorio usa **datos ficticios**. No incluye `application.properties`, dumps productivos, certificados digitales ni claves reales.
- `.gitignore` excluye configuración local, certificados (`*.p12`, `*.pfx`, `*.jks`, `*.pem`, `*.key`), dumps SQL fuera de `database/`, logs y artefactos de compilación.
- El cifrado de campos sensibles usa AES-256. Las variables demo del repositorio son solo para facilitar la ejecución local; en un entorno real utiliza gestores de secretos y rota periódicamente las credenciales.
- La demo pública no envía comprobantes a SUNAT ni correos reales. No cargues datos personales reales en la demo.
