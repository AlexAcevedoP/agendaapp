# Rutas del conductor — integración desde prestadoresca

> **Actualización (2026-10-26): diligencias de mensajería.** Una parada puede
> ser una diligencia (`clase = 'diligencia'`): algo que el conductor lleva o
> trae y que no es de ningún servicio de la agenda. Su `cot_id` no es una
> cotización sino una llave `DIL-…`, con `descripcion` (qué hay que hacer) y
> `contacto` (a quién buscar); no tiene equipo en Firestore. Además, el
> formulario de logística ya no ofrece «Entregar y recoger» como opción (se
> elige Entregar y se le agrega la recogida). Ver
> [`rutas-entrega-recogida.md`](./rutas-entrega-recogida.md).
>
> **Actualización (2026-10-09): sin cortes ni valor por ruta.** El conductor ya
> no digita `valor_pago`: lo pone en su cuenta de cobro, y logística la aprueba
> en Rutas → Cuentas de cobro (sus rutas quedan liquidadas). Esa aprobación va en
> `rutas_cobros_aprobados`; con ella prestadores ya no deja editar la cuenta, que
> pasa pendiente a Cuentas de cobro para la aprobación final (`c_cc_status`).
> `rutas_cortes` ya no se usa. Ver [`rutas-entrega-recogida.md`](./rutas-entrega-recogida.md).
>
> **Actualización (2026-09-24): entrega y recogida.** Cada parada ahora tiene
> una entrega y una recogida, con quién recibió, fotos, firma y novedades. El
> estado de la parada ya no se marca a mano como `completada`: sale de sus
> fases. El contrato vigente (tablas, reglas, endpoints y orden de despliegue)
> está en [`rutas-entrega-recogida.md`](./rutas-entrega-recogida.md). Lo de
> abajo sigue siendo válido para lo que no cambió: quién es el conductor,
> cómo se leen las rutas, el orden, el valor y el equipo.

La plataforma de prestadores lee y escribe las rutas **directamente en MySQL**,
en la misma base que usa appAgenda (`jogetclasealpha_joget2`), y lee los equipos
**directamente en Firestore** del proyecto `prestadores-449be`. No pasa por la
API de appAgenda.

> **Por qué no por HTTP:** appAgenda verifica tokens de Firebase del proyecto
> `prestadores-449be`, pero los usuarios de prestadores viven en
> `sistevot-447218`. No hay confianza entre proyectos de Firebase, así que un
> token de allá nunca pasaría la verificación de acá. Como el backend de
> prestadores ya tiene conexión a la misma base, se resolvió por ahí.

Los endpoints `/api/rutas/mias` de appAgenda (`src/app/api/rutas/mias/`) se
**retiraron el 2026-10-13**: responden 410. Con esta decisión habían quedado sin
uso y se fueron quedando atrás de las reglas (seguían escribiendo el valor de la
ruta y no dejaban nada en la bitácora). `src/lib/auth-conductor.ts` quedó sin
quién lo use.

> **Actualización (2026-10-13).** El conductor ya no pone la ruta en
> `cancelada` (su pantalla nunca lo hizo) y el "no se pudo" de una parada va con
> motivo. Ver [`rutas-entrega-recogida.md`](./rutas-entrega-recogida.md).

Tablas creadas por `scripts/create-rutas-tables.ts` y las migraciones
`migrate-rutas-rango.ts` y `migrate-rutas-abiertas.ts`.

---

## Prompt para el agente de prestadores

Vas a construir, dentro de esta aplicación, una pantalla llamada **"Mis rutas"**
para los usuarios que trabajan como conductores.

### Contexto

El equipo de logística arma las rutas en otro sistema (appAgenda), pero **en la
misma base de datos MySQL a la que ya te conectas**. Una ruta es el trabajo de
un conductor en un rango de fechas —que puede quedar **abierto**, sin fecha de
cierre— y contiene varios servicios (paradas), cada uno con su dirección, sus
instrucciones y **los equipos que hay que recoger en bodega**.

El reparto de responsabilidades es una regla de negocio firme:

- **Logística** define desde cuándo va la ruta (y hasta cuándo, si ya se sabe),
  el conductor, cuáles servicios le corresponden y las instrucciones.
- **El conductor** —o sea, esta pantalla— decide el **orden** en que va a hacer
  las paradas, marca los **estados** (de cada parada y de la ruta completa) y
  **digita cuánto cobra** por la ruta.

Los datos están en dos lugares: las rutas en **MySQL** y los equipos en
**Firestore**. Abajo está cómo llegar a cada uno.

---

## Parte 1 — MySQL: las rutas

### Cómo saber qué conductor es

El `conductor_contact_id` de una ruta es el `id` de la ficha del prestador en
`app_fd_alegra_contacts`. Para el usuario que tienes en sesión, búscalo por
correo:

```sql
SELECT id
FROM app_fd_alegra_contacts
WHERE LOWER(TRIM(c_email)) = LOWER(TRIM(?))
  AND is_deleted = 0
  AND TRIM(c_role) = 'Conductores'
LIMIT 1;
```

Si no devuelve nada, ese usuario **no está habilitado como conductor**. No es un
error: es que logística no le ha dado el rol. Muestra "No estás habilitado como
conductor, comunícate con logística" y no muestres la sección.

`c_role` solo tiene dos valores posibles, `Conductores` y `Temporales`, o vacío.
**Ojo:** existe otra columna `c_rol` (sin la "e") que es de permisos internos y
no tiene nada que ver. No la uses.

### Las tablas

Son **InnoDB**, a diferencia de las tablas viejas `app_fd_*` que son MyISAM: aquí
las transacciones sí funcionan, úsalas.

#### `rutas`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | INT PK | |
| `codigo` | VARCHAR(20) UNIQUE | `RT-1000`, `RT-1001`… Lo muestras, no lo generas |
| `fecha_inicio` | DATE NOT NULL | |
| `fecha_fin` | DATE **NULL** | **NULL = ruta abierta**, sin fecha de cierre |
| `conductor_contact_id` | VARCHAR(255) | El id del contacto |
| `conductor_nombre` | VARCHAR(255) | Copia, para el histórico |
| `conductor_documento` | VARCHAR(60) | Copia |
| `vehiculo` | VARCHAR(120) NULL | |
| `estado` | ENUM | `planeada` · `en_curso` · `completada` · `cancelada` — **lo pone el conductor** |
| `instrucciones` | TEXT NULL | Las escribe logística, tú solo las muestras |
| `valor_pago` | DECIMAL(15,2) NULL | **Lo digita el conductor.** NULL = todavía no dijo cuánto cobra |
| `estado_pago` | ENUM | `pendiente` · `liquidada` · `pagada` — **nunca lo escribas** |
| `corte_id` | INT NULL | **Nunca lo escribas** |
| `created_at` / `updated_at` | TIMESTAMP | |
| `created_by` / `updated_by` | VARCHAR(255) | Al escribir, pon `updated_by = 'conductor:<conductor_contact_id>'` |

#### `rutas_paradas`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | INT PK | |
| `ruta_id` | INT NOT NULL | FK a `rutas(id)` **ON DELETE CASCADE** |
| `orden` | INT NOT NULL DEFAULT 0 | **0 = el conductor todavía no la ordenó.** Lo escribe él |
| `cot_id` | VARCHAR(50) NOT NULL | Cotización, formato `COT-####`. Único por ruta (`uq_ruta_cot`) |
| `cliente`, `lugar` | VARCHAR(255) NULL | Copia del evento |
| `direccion` | VARCHAR(500) NULL | |
| `municipio`, `barrio` | VARCHAR(120) NULL | |
| `mapa_url` | VARCHAR(1000) NULL | Enlace de Google Maps que vinculó logística. Ver [`rutas-direccion-mapa.md`](./rutas-direccion-mapa.md) |
| `direccion_confirmada_at` | DATETIME NULL (UTC) | Logística confirmó la dirección. NULL = sin confirmar |
| `direccion_confirmada_por` | VARCHAR(255) NULL | `logistica:<email>`. **No se le muestra al conductor** |
| `estado` | ENUM | `pendiente` · `completada` · `cancelada` — **lo pone el conductor** |
| `instrucciones` | TEXT NULL | Las escribe logística |

#### `rutas_cortes`

Es la liquidación quincenal de pagos. **Solo lectura, y realmente ni eso hace
falta.** No la escribas nunca.

### Leer las rutas del conductor

```sql
SELECT r.*
FROM rutas r
WHERE r.conductor_contact_id = ?
  AND (r.fecha_fin IS NULL OR r.fecha_fin >= DATE_SUB(CURDATE(), INTERVAL 30 DAY))
ORDER BY r.fecha_inicio ASC, r.id ASC;
```

Una ruta abierta (`fecha_fin IS NULL`) **nunca se considera vencida**: por eso la
condición lleva el `IS NULL`. Si lo olvidas, las rutas abiertas desaparecen.

Las paradas, en el orden que el conductor definió, dejando de últimas las que
todavía no ha ordenado:

```sql
SELECT *
FROM rutas_paradas
WHERE ruta_id IN (?)
ORDER BY ruta_id ASC, (orden = 0) ASC, orden ASC, id ASC;
```

### Escribir: lo único que el conductor puede cambiar

**Antes de cualquier escritura**, verifica estas dos cosas en la misma
transacción:

```sql
SELECT id FROM rutas
WHERE id = ?
  AND conductor_contact_id = ?      -- que la ruta sea suya
  AND estado_pago = 'pendiente';    -- que no esté ya liquidada o pagada
```

Si no devuelve fila: o la ruta no es suya (trátala como inexistente), o ya entró
a un corte de pago. En ese segundo caso muestra "Esta ruta ya fue liquidada y no
admite cambios" y **no escribas nada**. Alterar una ruta liquidada descuadra un
pago que ya se calculó.

**1. Estado de la ruta**

```sql
UPDATE rutas SET estado = ?, updated_by = ? WHERE id = ?;
-- estado ∈ planeada | en_curso | completada | cancelada
```

**2. Cuánto cobra por la ruta**

```sql
UPDATE rutas SET valor_pago = ?, updated_by = ? WHERE id = ?;
```

Número positivo o NULL. Es la base del pago quincenal: **una ruta completada sin
`valor_pago` no entra al corte y no se paga**. Avísale con un mensaje visible si
la marca como completada y no ha puesto valor.

**3. El orden de las paradas**

Manda el recorrido completo y numera desde 1, en una transacción:

```sql
UPDATE rutas_paradas SET orden = ? WHERE ruta_id = ? AND cot_id = ?;
```

Las que el conductor no incluya déjalas en `orden = 0`.

**4. Estado de cada parada**

```sql
UPDATE rutas_paradas SET estado = ? WHERE ruta_id = ? AND cot_id = ?;
-- estado ∈ pendiente | completada | cancelada
```

### Lo que NO debes tocar nunca

- `fecha_inicio`, `fecha_fin`, `vehiculo`, `instrucciones`, `conductor_*` — son
  de logística.
- **Crear o borrar filas** en `rutas` o en `rutas_paradas`. Qué servicios lleva
  una ruta lo decide logística; si el conductor agrega o quita paradas, el
  trabajo de ellos se pierde.
- `estado_pago`, `corte_id` y toda la tabla `rutas_cortes`.

Logística edita sus rutas sin borrar lo tuyo: cuando cambia los servicios de una
ruta, conserva el `orden` y el `estado` de los que siguen. Respeta el mismo
trato en la otra dirección.

---

## Parte 2 — Firestore: los equipos a recoger

Los equipos **no están en MySQL**. Viven en Firestore, en el proyecto
**`prestadores-449be`** (el de appAgenda, distinto del `sistevot-447218` que usas
para el login). Necesitas una segunda conexión de Firebase Admin.

### Variables de entorno

Agrégalas a tu `.env` **sin tocar las de sistevot**. El prefijo distinto es
obligatorio: si reutilizas `FIREBASE_*` rompes el login.

```bash
# --- Firebase Admin del proyecto de inventario (prestadores-449be) ---
# Solo lectura de Firestore. Nada que ver con el login: los usuarios siguen
# viviendo en sistevot-447218.
INVENTARIO_FIREBASE_PROJECT_ID=prestadores-449be
INVENTARIO_FIREBASE_CLIENT_EMAIL=<el client_email del JSON del service account>
INVENTARIO_FIREBASE_PRIVATE_KEY="<el private_key del JSON, con los \n escapados>"
```

**De dónde salen los valores:** consola de Firebase del proyecto
`prestadores-449be` → *Configuración del proyecto* → *Cuentas de servicio* →
*Generar nueva clave privada*. Descarga el JSON y copia `client_email` y
`private_key`.

Dos recomendaciones al crear esa credencial:

- **Genera una nueva, no reutilices la de appAgenda.** Así se puede revocar la
  de prestadores sin tumbar appAgenda.
- Si puedes, créala desde *Google Cloud → IAM* con el rol **Cloud Datastore
  Viewer** en vez del service account por defecto de Firebase Admin, que tiene
  permisos completos sobre todo el proyecto. Aquí solo hace falta leer.

### Inicializar la segunda conexión

La app **tiene que llevar un nombre distinto**, o choca con la de sistevot:

```ts
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const NOMBRE_APP = 'inventario';

function appInventario() {
  const existente = getApps().find((a) => a.name === NOMBRE_APP);
  if (existente) return existente;
  return initializeApp(
    {
      credential: cert({
        projectId: process.env.INVENTARIO_FIREBASE_PROJECT_ID,
        clientEmail: process.env.INVENTARIO_FIREBASE_CLIENT_EMAIL,
        // El .env guarda los saltos de línea escapados; hay que devolverlos
        privateKey: (process.env.INVENTARIO_FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      }),
    },
    NOMBRE_APP
  );
}

export const inventarioDb = getFirestore(appInventario());
```

### La colección `inventario_reservas`

Una reserva = un tipo de equipo comprometido para una cotización. El vínculo con
la ruta es el código de la cotización: **`rutas_paradas.cot_id` es igual a
`cotizacionId`**, ambos con prefijo `COT-`. El id del documento es
`COT-115157__canasta_sonido`, pero no dependas de ese formato: consulta por el
campo.

Campos que te sirven:

| Campo | Tipo | Notas |
|---|---|---|
| `cotizacionId` | string | `COT-115157`. La llave contra `rutas_paradas.cot_id` |
| `tipoActivo` | string | Ver la tabla de tipos abajo |
| `cantidad` | number | **Cuántos se llevan.** Es la cifra a mostrar |
| `cantidadItems` | number \| null | Lo que piden los ítems de la cotización. Solo informativo; null en reservas viejas |
| `cantidadLogistica` | number \| null | Histórico: el ajuste viejo de "más tulas", retirado el 2026-11-04. Ya no se escribe |
| `extensiones` | number | Solo en `tula_cables`: extensiones que van **con esa tula**. Ausente o 0 = ninguna (ver abajo) |
| `cables` | number | Solo en `tula_cables`: cables adicionales que van **con esa tula**. Ausente o 0 = ninguno |
| `unidadNombres` | string[] | Las unidades físicas concretas que bodega asignó. **Puede venir vacío**: significa "todavía no se ha dicho cuáles", no "no hay equipo" |
| `unidadIds` | string[] | Ids internos de esas unidades; normalmente no los necesitas |
| `estado` | string | `tentativa` · `confirmada` · `entregada` · `devuelta` · `cancelada` |
| `clienteNombre` | string \| null | Nombre de la copropiedad |
| `diaKeyPrincipal` | string \| null | Día del evento, `YYYY-MM-DD` |

Tipos de equipo y su nombre legible:

| `tipoActivo` | Nombre a mostrar |
|---|---|
| `bafle_tripode` | Bafle con trípode |
| `canasta_sonido` | Canasta sonido completo |
| `pantalla_tripode` | Pantalla con trípode |
| `videobeam` | Videobeam con cables |
| `proyeccion_doble` | Proyección Doble |
| `solo_grabacion` | Solo Grabación |
| `tula_cables` | Tula con cables |

### Consultar los equipos de las paradas

Firestore acepta **máximo 10 valores** por operador `in`, así que hay que ir por
lotes:

```ts
const MAX = 10;

async function equiposPorCotizacion(cotIds: string[]) {
  const unicos = [...new Set(cotIds.filter(Boolean))];
  const mapa = new Map<string, any[]>();

  for (let i = 0; i < unicos.length; i += MAX) {
    const lote = unicos.slice(i, i + MAX);
    const snap = await inventarioDb
      .collection('inventario_reservas')
      .where('cotizacionId', 'in', lote)
      .get();

    for (const doc of snap.docs) {
      const d = doc.data();
      // Una reserva cancelada no se recoge
      if (d.estado === 'cancelada') continue;
      const lista = mapa.get(d.cotizacionId) ?? [];
      lista.push({
        tipo: d.tipoActivo,
        cantidad: d.cantidad,
        unidades: d.unidadNombres ?? [],
        estado: d.estado,
      });
      mapa.set(d.cotizacionId, lista);
    }
  }
  return mapa;
}
```

La implementación de referencia, con el mapeo de nombres ya hecho, está en
`src/lib/rutas-equipos.ts` de appAgenda.

### Las otras colecciones del inventario

Para que sepas qué es cada cosa si te las encuentras. **Solo las dos primeras te
interesan:**

| Colección | Qué es | Para ti |
|---|---|---|
| `inventario_reservas` | Qué equipo queda comprometido para cada cotización | **Leer** (arriba) |
| `inventario_fichos` | Cuántos fichos se mandan a cada cotización | **Leer** (abajo) |
| `inventario_reservas_historial` | Bitácora de auditoría: cada movimiento de equipo, con quién y cuándo | No escribir a mano — ver Parte 3 |
| `inventario_unidades` | Las unidades físicas del parque (RFID, estado, bajas) | No tocar |
| `inventario_equipos`, `inventario_movimientos` | Modelo viejo "por cantidades", retirado en 2026-07 | Ignorar |

### Extensiones y cables de la tula, y fichos

Logística define dos cosas desde su pantalla de reservas (bodega), y el
conductor tiene que verlas para cargar bien el vehículo:

- **Extensiones y cables (2026-11-04).** La tula sale con lo que piden los
  ítems (una por paquete de sonido); ya no se mandan tulas de más. Lo adicional
  viene en la **misma reserva `tula_cables`**, en `extensiones` y `cables`
  (números; ausente o 0 = no va). No están inventariados: no tienen unidades ni
  estado propio, van y vuelven con la tula. Muéstralos **en la línea de la
  tula**, no como un equipo aparte: `1× Tula con cables · + 2 extensiones · + 3 cables`.
- **Fichos.** No están inventariados (no son reservas), pero se registra cuántos
  se mandan. Un documento por cotización en `inventario_fichos`, con el **id del
  documento igual a `cot_id`** (`COT-115273`):

```ts
const refs = cotIds.map((cot) => inventarioDb.collection('inventario_fichos').doc(cot));
const docs = await inventarioDb.getAll(...refs);
// doc.exists === false → esa cotización no lleva fichos
// doc.data().cantidad → cuántos (0 = ninguno)
```

Solo lectura, igual que las reservas: los fichos los escribe logística.

### Reglas al mostrar los equipos

- **No escribas directamente en `inventario_reservas`.** Para mover estados hay
  un endpoint; ver la Parte 3.
- Si la consulta a Firestore falla, **no muestres "sin equipos"**: avisa que no
  se pudo cargar el inventario. Un conductor no puede salir de bodega con las
  manos vacías por un error de red.
- Una lista vacía de verdad (la consulta funcionó y no hay nada) sí significa que
  ese servicio no lleva equipo.

---

## Parte 3 — Que el conductor mueva el estado del equipo

El conductor recoge y devuelve el equipo, así que tiene sentido que lo marque
desde su pantalla. **Pero esto no se hace escribiendo en Firestore.**

Cambiar el estado de una reserva no es cambiar un campo. appAgenda, en una sola
transacción:

1. valida que la transición sea legal (ver la tabla de abajo),
2. sella `entregadaEn` / `entregadaPor` o `devueltaEn` / `devueltaPor`,
3. y escribe una entrada en `inventario_reservas_historial` **dentro de la misma
   transacción**, para que el movimiento y su rastro se confirmen juntos.

Si escribes el campo `estado` a pelo, el equipo cambia de estado pero el
historial de bodega **no se entera**: queda un movimiento sin registro, y una
bitácora que a veces miente no sirve para auditar nada. Tampoco se sellarían las
fechas ni se validaría la transición.

### Usa el endpoint que ya existe

```
PATCH https://LA-URL-DE-APPAGENDA/api/inventario/reservas/{reservaId}
Content-Type: application/json

{ "estado": "entregada", "usuario": "Conductor — LUISA FERNANDA LOZANO" }
```

El `{reservaId}` es el **id del documento** de `inventario_reservas` que ya
leíste (`doc.id`). Responde `{ reserva }` con la reserva actualizada, o **409**
si la transición no está permitida.

Llámalo **desde tu backend**, no desde el navegador: no lleva token de Firebase,
así que el lío de los dos proyectos no aplica aquí.

Manda siempre `usuario` con algo que identifique al conductor. Es lo que queda
escrito en la bitácora y lo que ve bodega.

### Transiciones permitidas

| Desde | Puede pasar a |
|---|---|
| `tentativa` | `confirmada`, `cancelada` |
| `confirmada` | `tentativa`, **`entregada`**, `cancelada` |
| `entregada` | **`devuelta`**, `confirmada` (si se marcó por error) |
| `devuelta` | — (final) |
| `cancelada` | `tentativa` |

Al conductor solo le corresponde **Recogí el equipo** → `confirmada` →
`entregada`.

**Devolver** (`entregada` → `devuelta`) ya no es del conductor (2026-10-30): al
marcar «Llegué a la oficina», appAgenda muestra el equipo en Reservas como
*"Llegó a la oficina · por confirmar"* y bodega confirma la devolución. El
backend de prestadores responde 400 si el conductor pide `devuelta`.

Una reserva `entregada` **no se puede cancelar**: el equipo está físicamente
fuera y el único cierre honesto es `devuelta`. Si el conductor se equivocó al
marcar la salida, el camino de vuelta es `entregada` → `confirmada`.

No le ofrezcas al conductor los otros estados: `confirmada`, `cancelada` y
`tentativa` los maneja logística.

### Cómo le llega a Agenda Logística

Sola. La pestaña **Reservas** de Agenda Logística lee esa misma colección y se
refresca por sondeo **cada 30 segundos**, además de al volver a la pestaña. No
hay que avisarle a appAgenda ni llamar nada más: el conductor marca "recogido" y
en menos de un minuto bodega lo ve, con su entrada en el historial y el nombre
que mandaste en `usuario`.

---

## Qué construir

1. Pantalla **"Mis rutas"**, visible solo si el usuario tiene el rol.
2. Lista de rutas con sus fechas, vehículo, estado e instrucciones generales.
   Separa las próximas de las terminadas, y marca las **abiertas** ("desde el 21
   de septiembre", no un rango roto).
3. Al abrir una ruta: sus paradas con dirección e instrucciones, cada una con
   botón para marcarla **completada** o **cancelada**.
4. Dentro de cada parada, **la lista de equipos a recoger**, bien visible: es
   media razón de que exista esta pantalla. Muestra `cantidad` + nombre, y
   debajo las unidades concretas cuando las haya. Una casilla por línea para que
   el conductor vaya chuleando lo que ya montó al carro ayuda mucho (esa marca
   puede vivir solo en el teléfono).
5. Una forma de **ordenar** las paradas (arrastrar, o subir/bajar).
6. Botones para el estado de la ruta: empezar (`en_curso`) y terminar
   (`completada`).
7. Un campo para **cuánto cobra por la ruta**, fácil de corregir.
8. Enlace de navegación a cada dirección (Google Maps o Waze) — es lo que más va
   a usar el conductor.
9. En cada equipo, un botón para marcar **recogido** (`entregada`), llamando
   al endpoint de la Parte 3. Nada de escribir Firestore directo. La
   devolución no se marca desde el celular: la confirma bodega en Reservas
   (2026-10-30).

### Reglas de la pantalla

- Está pensada para la calle, desde el celular: móvil primero, botones grandes y
  un mensaje claro cuando no haya conexión.
- Si una escritura falla, **no** dejes la pantalla como si se hubiera guardado.
  Revierte y avisa.
- Usa transacciones para el reordenamiento: son InnoDB y sí funcionan.

### Criterios de aceptación

- [ ] Un conductor entra y ve únicamente sus rutas.
- [ ] Un usuario sin el rol ve el mensaje de no habilitado.
- [ ] Ordenar las paradas persiste al recargar.
- [ ] Marcar una parada como completada persiste.
- [ ] El valor que digita el conductor persiste y se puede corregir.
- [ ] Una ruta sin `fecha_fin` se ve bien y no desaparece de la lista.
- [ ] Una ruta con `estado_pago <> 'pendiente'` se ve pero no se puede modificar.
- [ ] Los equipos de cada servicio se ven, con sus unidades cuando existen.
- [ ] Si Firestore falla, la pantalla avisa en vez de decir que no hay equipo.
- [ ] Marcar un equipo como recogido se ve en Agenda Logística en menos de un
      minuto, con el nombre del conductor en el historial.
- [ ] Intentar cancelar una reserva ya entregada responde 409 y la pantalla lo
      explica en vez de mostrar un error crudo.
- [ ] El login con sistevot sigue funcionando después de agregar la segunda
      conexión de Firebase.

### Lo primero que deberías hacer

Antes de construir la pantalla, comprueba las dos conexiones por separado:

```ts
// 1. MySQL: ¿hay rutas?
SELECT COUNT(*) FROM rutas;

// 2. Firestore: ¿llega el inventario?
const snap = await inventarioDb
  .collection('inventario_reservas')
  .where('cotizacionId', '==', 'COT-115157')
  .get();
console.log(snap.size, snap.docs.map((d) => d.data().tipoActivo));
```

`COT-115157` tiene 5 equipos reservados, así que sirve como prueba. Si la
segunda consulta falla por permisos, el service account no quedó con acceso de
lectura a Firestore de `prestadores-449be`.
