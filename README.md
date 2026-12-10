# appAgenda

Aplicación web empresarial para la gestión integral de prestadores de servicios: contratos, agendas, cuentas de cobro, programación y control de pagos, relatorías de actas, informes y administración granular de usuarios.

Construida como una plataforma modular con Next.js 15 (App Router), React 19 y TypeScript, con persistencia dual en MySQL (datos operativos) y Firebase Firestore (configuración, permisos y auditoría).

---

## Tabla de contenido

1. [Características principales](#características-principales)
2. [Stack tecnológico](#stack-tecnológico)
3. [Requisitos previos](#requisitos-previos)
4. [Instalación](#instalación)
5. [Configuración de variables de entorno](#configuración-de-variables-de-entorno)
6. [Configuración de servicios externos](#configuración-de-servicios-externos)
7. [Ejecución](#ejecución)
8. [Primer arranque y creación del administrador](#primer-arranque-y-creación-del-administrador)
9. [Scripts disponibles](#scripts-disponibles)
10. [Estructura del proyecto](#estructura-del-proyecto)
11. [Módulos funcionales](#módulos-funcionales)
12. [Sistema de permisos](#sistema-de-permisos)
13. [Modelo de datos](#modelo-de-datos)
14. [Despliegue en producción](#despliegue-en-producción)
15. [Solución de problemas](#solución-de-problemas)
16. [Autoría y licencia](#autoría-y-licencia)

---

## Características principales

- Gestión de contratos, novedades salariales y vacaciones de operarios.
- Programación de pagos a prestadores con agrupaciones, ordenamiento manual y soft delete.
- Control de pagos realizados (Fopagos) con vista contable dedicada.
- Cuentas de cobro con flujos diferenciados de aprobación y registro de pago.
- Agendas y calendarios con variantes por rol (operarios, RH, asesorías, contabilidad, solo lectura).
- Relatorías de actas con soporte de archivos adjuntos y deep-linking por cotización.
- Informes analíticos con filtros por año, rango de fechas y estado.
- Directorio de contactos sincronizado con Alegra.
- Panel de administración con control granular de accesos, auditoría de cambios y orden personalizado del menú lateral.
- Autenticación centralizada con Firebase y sistema propio de permisos por módulo.
- Tema claro y oscuro, diseño responsivo y carga diferida de módulos.

---

## Stack tecnológico

**Frontend**

- Next.js 15.4 (App Router, Turbopack en desarrollo)
- React 19
- TypeScript 5 (modo estricto)
- Tailwind CSS 4 y shadcn/ui (estilo New York, base zinc)
- Lucide React para iconografía
- next-themes para modo claro y oscuro
- @dnd-kit para drag and drop
- date-fns y react-datepicker
- jspdf, html2canvas y jszip para exportaciones

**Backend y datos**

- Next.js API Routes
- MySQL 8 (conector mysql2/promise, pool con keep-alive)
- Firebase Firestore (configuración, permisos, auditoría y agendas)
- Firebase Authentication (email y contraseña)
- Firebase Admin SDK para operaciones privilegiadas
- Firebase Storage para archivos adjuntos
- Axios para integraciones HTTP externas (Alegra)

---

## Requisitos previos

Antes de instalar el proyecto debe contar con:

- Node.js 20 o superior.
- npm 10 o superior (o equivalente como pnpm o yarn).
- Acceso a una base de datos MySQL 8 (o compatible MariaDB 10.6+).
- Un proyecto de Firebase con los siguientes servicios habilitados:
  - Authentication con proveedor Email/Password.
  - Cloud Firestore en modo producción.
  - Cloud Storage.
- Opcional: un segundo proyecto de Firebase dedicado a las agendas (recomendado para separar datos operativos).
- Opcional: credenciales de Alegra si se desea sincronizar el directorio de contactos.

---

## Instalación

1. Clonar el repositorio:

   ```bash
   git clone <URL_DEL_REPOSITORIO> appAgenda
   cd appAgenda
   ```

2. Instalar dependencias:

   ```bash
   npm install
   ```

3. Crear el archivo de variables de entorno a partir de la plantilla descrita en la siguiente sección:

   ```bash
   cp .env.example .env.local
   ```

   Si no existe `.env.example`, cree manualmente el archivo `.env.local` en la raíz del proyecto con las variables listadas a continuación.

---

## Configuración de variables de entorno

Todas las variables se definen en `.env.local`. Las variables prefijadas con `NEXT_PUBLIC_` son expuestas al navegador; el resto solo están disponibles en el servidor.

### Base de datos MySQL

```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=appagenda
DB_USER=appagenda_user
DB_PASSWORD=su_contraseña
```

La aplicación asume zona horaria de Colombia (`-05:00`) en las fechas almacenadas. Este valor está definido en `src/lib/db.ts` y debe ajustarse si se opera en otra región.

### Firebase principal (autenticación y storage)

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

### Firebase Admin SDK (servidor)

Usado por las API routes para operaciones privilegiadas. La clave privada debe conservar los saltos de línea reemplazándolos por `\n`.

```env
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@proyecto.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### Firebase secundario para agendas (opcional pero recomendado)

```env
NEXT_PUBLIC_APPAGENDA_API_KEY=
NEXT_PUBLIC_APPAGENDA_AUTH_DOMAIN=
NEXT_PUBLIC_APPAGENDA_PROJECT_ID=
NEXT_PUBLIC_APPAGENDA_STORAGE_BUCKET=
NEXT_PUBLIC_APPAGENDA_MESSAGING_SENDER_ID=
NEXT_PUBLIC_APPAGENDA_APP_ID=

APPAGENDA_ADMIN_PROJECT_ID=
APPAGENDA_ADMIN_CLIENT_EMAIL=
APPAGENDA_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### Firebase médico — datos de prestadores (opcional)

Proyecto Firebase externo que almacena información asociada a los prestadores de servicios. Se inicializa como app nombrada `"medical"` y se usa en dos contextos:

- **Ficha del prestador** (`ContactosAlegra`): consulta los campos de información médica (condición médica, alergias, medicamentos) y contacto de emergencia de cada prestador.
- **Participantes por cotización** (API `/api/candelario/participants`): accede a la colección `{COT-XXXX}/Users/Participants` para obtener el conteo y detalle de participantes vinculados a cada cotización.

Si estas variables no se definen, la aplicación omite la inicialización de la app `"medical"` y los módulos que dependen de ella muestran los campos vacíos o sin datos de participantes.

```env
NEXT_PUBLIC_MEDICAL_FIREBASE_API_KEY=
NEXT_PUBLIC_MEDICAL_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_MEDICAL_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_MEDICAL_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_MEDICAL_FIREBASE_APP_ID=
```

### Integración Alegra (opcional)

```env
NEXT_PUBLIC_ALEGRA_APP_API_URL=https://api.alegra.com/api/v1
NEXT_PUBLIC_ALEGRA_APP_API_USER=
NEXT_PUBLIC_ALEGRA_APP_API_TOKEN=
```

---

## Configuración de servicios externos

### Firebase

1. Crear el proyecto en [Firebase Console](https://console.firebase.google.com/).
2. En Authentication, habilitar el proveedor de correo electrónico y contraseña.
3. En Firestore Database, crear la base en modo producción. Las colecciones se generan automáticamente en el primer uso:
   - `user_permissions`: configuración de cada usuario y módulos permitidos.
   - `permissions_log`: auditoría de cambios de permisos.
4. En Storage, habilitar el bucket por defecto.
5. En Configuración del proyecto, generar una cuenta de servicio y descargar las credenciales. De allí se extraen `FIREBASE_ADMIN_CLIENT_EMAIL` y `FIREBASE_ADMIN_PRIVATE_KEY`.
6. Copiar los valores del SDK de configuración web a las variables `NEXT_PUBLIC_FIREBASE_*`.

Reglas recomendadas de Firestore para las colecciones administrativas: permitir lectura y escritura únicamente a usuarios autenticados, y restringir escrituras en `user_permissions` a administradores.

### Alegra

Generar un token desde el panel de Alegra en Configuración, API. El usuario corresponde al correo de la cuenta y el token al API key generado.

---

## Ejecución

### Modo desarrollo

```bash
npm run dev
```

La aplicación queda disponible en `http://localhost:3000`. El servidor usa Turbopack y recarga en caliente.

### Compilación para producción

```bash
npm run build
npm run start
```

`npm run start` arranca el servidor con el build compilado en `.next/`.

### Análisis estático

```bash
npm run lint
```

---

## Primer arranque y creación del administrador

La primera vez que se accede a la aplicación y no existen usuarios en la colección `user_permissions`, se muestra un asistente de configuración que solicita los datos del primer administrador. Este usuario queda registrado con `isAdmin: true` y acceso a todos los módulos.

Pasos recomendados:

1. Con la aplicación ejecutándose, abrir `http://localhost:3000`.
2. El asistente pedirá correo, nombre y contraseña.
3. El correo debe corresponder al usuario creado en Firebase Authentication (o lo creará a través del Admin SDK si las credenciales del servidor están configuradas).
4. Una vez creado, iniciar sesión normalmente.

Los administradores posteriores se crean desde el Panel de Administración.

---

## Scripts disponibles

| Comando         | Descripción                                                   |
| --------------- | ------------------------------------------------------------- |
| `npm run dev`   | Levanta el servidor de desarrollo con Turbopack.              |
| `npm run build` | Compila la aplicación para producción.                        |
| `npm run start` | Arranca la aplicación ya compilada.                           |
| `npm run lint`  | Ejecuta ESLint según la configuración por defecto de Next.js. |

---

## Estructura del proyecto

```
appAgenda/
├── src/
│   ├── app/
│   │   ├── api/              API routes organizadas por recurso
│   │   ├── dashboard/
│   │   │   ├── modules/      Módulos funcionales (cada feature)
│   │   │   ├── Sidebar.tsx   Navegación lateral
│   │   │   └── page.tsx      Orquestador de módulos
│   │   ├── login/            Flujo de autenticación
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   │
│   ├── components/           Componentes reutilizables y UI (shadcn)
│   ├── contexts/             Context API (PermissionsContext)
│   ├── hooks/                Custom hooks (permisos, presencia, etc.)
│   ├── services/             Lógica de negocio (permisos, invitaciones)
│   ├── config/modules.ts     Definición central de módulos
│   ├── types/                Tipos TypeScript compartidos
│   ├── lib/                  Conexiones Firebase y MySQL, utilidades
│   └── data/                 Datos estáticos (municipios, etc.)
│
├── public/                   Activos públicos
├── migrations/               Scripts de migración SQL
├── scripts/                  Scripts auxiliares
├── docs/                     Documentación interna
│   └── reservas-de-equipos.md   Guía funcional: control de equipos entre
│                                cotizaciones y bodega, paso a paso
├── next.config.ts
├── tsconfig.json
├── tailwind.config (vía postcss)
└── package.json
```

---

## Módulos funcionales

Los módulos se registran en `src/config/modules.ts` y se cargan de forma diferida. Cada usuario ve solo los módulos autorizados en su registro de permisos.

| Módulo                                 | Propósito                                                     |
| -------------------------------------- | ------------------------------------------------------------- |
| Dashboard                              | Resumen general y accesos rápidos.                            |
| Programación de Pagos                  | Pagos futuros a prestadores con agrupaciones.                 |
| Cuentas de cobro                       | Emisión y seguimiento de cuentas de cobro.                    |
| Cuentas de cobro (Aprobación)          | Flujo de aprobación diferenciado.                             |
| Cuentas de cobro (Pagos)               | Registro y aprobación del estado del pago.                    |
| Fopagos                                | Registro de pagos realizados.                                 |
| Fopagos (Contabilidad)                 | Vista contable agregada.                                      |
| Relatorías de Actas                    | Gestión de actas de sesiones con archivos adjuntos.           |
| Relatorías de Actas (Solo Lectura)     | Vista restringida a lectura.                                  |
| Contratos                              | Contratos, novedades y vacaciones de operarios.               |
| Contactos Prestadores                  | Directorio con sincronización Alegra.                         |
| Agendas Asesorías                      | Calendario con sesión comercial editable.                     |
| Agenda RH                              | Calendario con sesión comercial de solo lectura.              |
| Calendario Contabilidad                | Vista contable de cotizaciones con totales.                   |
| Agendas Lectura                        | Vista completa de agendas en modo solo lectura.               |
| Informes                               | Generación y consulta de informes analíticos.                 |
| Panel de Administración                | Gestión de usuarios, permisos y auditoría.                    |

---

## Sistema de permisos

El control de acceso se construye sobre Firebase Authentication y una capa propia persistida en Firestore.

- Cada usuario tiene un documento en `user_permissions` con los campos: `email`, `displayName`, `modules` (lista de módulos permitidos), `isAdmin`, `isActive`, `photoURL`, `sidebarOrder` y metadatos de auditoría.
- El contexto global `PermissionsContext` (`src/contexts/PermissionsContext.tsx`) carga los permisos del usuario autenticado y expone utilidades como `hasModuleAccess(moduleId)` y la lista ordenada de módulos permitidos.
- El componente `ModuleGuard` envuelve cada módulo y bloquea el acceso si no está autorizado.
- Cualquier cambio relevante sobre un usuario queda registrado en `permissions_log` con el actor, la acción, el detalle y el módulo afectado.
- Los administradores (`isAdmin: true`) tienen acceso a todos los módulos y al Panel de Administración.

Consideración de seguridad: la verificación de permisos se realiza principalmente del lado del cliente. Para entornos productivos se recomienda añadir verificación de token y permisos en cada API route sensible utilizando el Firebase Admin SDK.

---

## Modelo de datos

### Firestore

- `user_permissions`: un documento por usuario con su configuración de acceso.
- `permissions_log`: histórico de cambios sobre permisos.
- Colecciones de agendas y datos médicos en los proyectos secundarios configurados en las variables `NEXT_PUBLIC_APPAGENDA_*` y `NEXT_PUBLIC_MEDICAL_FIREBASE_*`.

### MySQL

Tablas principales utilizadas por los módulos operativos:

- `payments`, `payment_groups`: programación y agrupación de pagos.
- `cortes`: agrupaciones de cuentas de cobro por periodo.
- `banks`: maestro de bancos.
- `app_fd_cot`, `app_fd_sol_cot_service`, `app_fd_plantilla_cotizacion`: cotizaciones y servicios.
- `app_fd_alegra_contacts`: contactos sincronizados desde Alegra.
- `caracterizacion`, `habilidades`: atributos de operarios.

El pool de conexiones se configura en `src/lib/db.ts` con reconexión automática, keep-alive y tiempo de inactividad de cinco minutos.

---

## Despliegue en producción

La forma recomendada de desplegar es sobre cualquier plataforma compatible con Node.js 20. Se han validado las siguientes opciones:

### Vercel

1. Conectar el repositorio en Vercel.
2. Configurar todas las variables de entorno en el panel del proyecto (las mismas de `.env.local`).
3. Vercel ejecuta automáticamente `npm run build` y sirve la aplicación.

### Servidor propio (Node.js + PM2)

1. Clonar el repositorio en el servidor.
2. Instalar dependencias con `npm ci --omit=dev` después de ejecutar `npm run build` (o en dos fases con todas las dependencias durante el build).
3. Definir las variables de entorno en el sistema o en un archivo gestionado por el proceso supervisor.
4. Arrancar con:

   ```bash
   pm2 start "npm run start" --name appagenda
   pm2 save
   ```

5. Configurar un proxy reverso (Nginx o Caddy) hacia el puerto 3000 con HTTPS.

### Docker (sugerido)

Aunque el proyecto no incluye Dockerfile por defecto, un despliegue estándar puede construirse con una imagen base `node:20-alpine`, copiando el proyecto, ejecutando `npm ci` y `npm run build`, y exponiendo el puerto 3000 con `npm run start` como comando.

Consideraciones generales:

- Verificar que las claves privadas del Admin SDK conserven los saltos de línea al cargarlas en el entorno (normalmente como `\n`).
- El servidor MySQL debe ser accesible desde el host de despliegue. Para conexiones externas considerar usar TLS y ajustar la configuración `ssl` en `src/lib/db.ts`.
- Revisar la zona horaria tanto del servidor Node como de la base de datos.

---

## Solución de problemas

**La aplicación muestra "Las variables de entorno de la base de datos no están configuradas correctamente".**
Revisar que `DB_HOST`, `DB_NAME`, `DB_USER` y `DB_PASSWORD` estén definidas en `.env.local` y que el servidor se haya reiniciado tras el cambio.

**El login falla con "auth/invalid-api-key" o similares.**
Validar que las variables `NEXT_PUBLIC_FIREBASE_*` correspondan al proyecto correcto y que el dominio esté autorizado en Firebase Authentication.

**La clave privada del Admin SDK falla al parsearse.**
Asegurarse de envolver el valor entre comillas y reemplazar los saltos de línea por `\n`. Ejemplo: `FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"`.

**Un usuario ve el menú vacío o la leyenda de acceso denegado.**
Verificar en el Panel de Administración que el usuario esté activo (`isActive: true`) y tenga módulos asignados. Si fue creado manualmente en Firebase Authentication pero no en la aplicación, crearlo también desde el Panel de Administración.

**Fechas desfasadas en informes.**
Confirmar que tanto MySQL como el servidor Node operen en la zona horaria esperada. El valor por defecto en `src/lib/db.ts` es `-05:00`.

**Error al cargar agendas o cotizaciones.**
Revisar que las variables `NEXT_PUBLIC_APPAGENDA_*` estén configuradas y que el proyecto Firebase secundario tenga Firestore habilitado.

---

## Autoría y licencia

Proyecto desarrollado y mantenido por **Luis Felipe Forero Páez**.

Todo el código fuente, la arquitectura, los módulos y la documentación contenidos en este repositorio son de propiedad intelectual del autor. Su uso, copia, modificación, distribución o comercialización requiere autorización previa y por escrito.

Para consultas, contactar a través de los canales establecidos por el autor.
