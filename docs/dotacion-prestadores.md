# Dotación de prestadores (chalecos, camisas y descuentos)

Sección «Dotación» del módulo **Contactos Prestadores**. Reemplaza lo que se llevaba en Talento Humano en
*Prestadores → Presencial* y en *Inventario*. Los datos viven en la base de appAgenda: la app no lee Firestore.

Migrado el 2026-11-10: 157 prestadores presenciales (132 activos, 25 inactivos) y 150 descuentos.

## Qué hay en pantalla

Contactos Prestadores → botón **Dotación** (`?sub=dotacion`). Cuatro pestañas (`?vista=`):

| Pestaña | Qué muestra |
| --- | --- |
| **Presencial** (`presencial`) | Un prestador por fila: servicios, activo, talla y número de chaleco, talla de camisa, valor total, descontado, saldo y disciplinario (sale de su plan; clic en el estado abre el plan). Buscador por nombre o número de chaleco, filtro activos / inactivos / todos, «solo con saldo», filtro disciplinario (con plan / sin plan) y orden. Clic en la fila: editar (`?detalle=<id>` deja el enlace directo). |
| **Por confirmar** (`confirmar`) | Los que todavía no tienen contacto. Cada uno trae los contactos parecidos (documento, cuentas de cobro, por qué se sugiere) y un buscador manual. |
| **Inventario** (`inventario`) | Chalecos (hombres 1H–32H, damas 1D–68D, general 101–150): asignados, libres, repetidos y fuera de rango. Camisas: revisiones de conteo por talla. |
| **Disciplinario** (`disciplinario`) | Control disciplinario: planes de alineación de habilidades (ver «Control disciplinario» más abajo). `?plan=<id>` abre un plan y `?plan=nuevo` el formulario. El número de la pestaña son los planes en curso. |

El editor de un prestador guarda sus datos con «Guardar cambios». Los descuentos y el enlace con el contacto se
guardan de una vez, cada uno por su cuenta.

La dotación también se ve en otros dos sitios:

- **En la ficha del contacto** (Directorio → un contacto): tarjeta «Dotación» con lo que debe, chaleco, camisa,
  servicios y sus descuentos. «Editar» lleva a la sección Dotación con ese prestador abierto. Si el contacto no
  tiene dotación, la tarjeta no aparece. En la columna principal está además la sección «Control disciplinario»
  con sus planes (ver más abajo).
- **En cada cuenta de cobro**, debajo de «Retener / Descontar»: cuánto debe el prestador y cuánto le abonó esa
  cuenta.

## El enlace con el contacto

Cada registro de dotación se enlaza con **un** contacto (`app_fd_alegra_contacts.id`), y un contacto tiene a lo
sumo una dotación. Por ese enlace se llega de una cuenta de cobro (`app_fd_cuenta_cobro.c_id_alegra` → contacto)
a la dotación del prestador.

- **Automático** (`vinculo = 'automatico'`): solo al importar, y solo cuando el nombre completo es idéntico
  (sin contar tildes, mayúsculas ni espacios) al de un único contacto que no esté en la papelera ni tomado.
- **Confirmado** (`'confirmado'`): una persona escogió el contacto. Queda quién y cuándo.
- **Pendiente** (`'pendiente'`): sin contacto. También vuelve a pendiente si el contacto se borra de la base.

Las sugerencias nunca enlazan solas. La regla está en `cruzarNombre` (`src/lib/dotacion.ts`): mismo nombre,
mismas palabras en otro orden, un nombre contenido en el otro, una letra de diferencia o al menos dos palabras
iguales. Un contacto que ya tiene otra dotación solo se sugiere si el parecido es fuerte.

**A quien no tiene contacto no se le abona nada**: lo que se le retenga en sus cuentas de cobro no entra a la
dotación hasta que alguien lo confirme en «Por confirmar».

## Abono automático desde las cuentas de cobro

Quien aprueba una cuenta de cobro escribe a mano en **«Retener / Descontar»** lo que se le descuenta al prestador
(`app_fd_cuenta_cobro.c_withhold`). Ese valor es el que Fopagos le resta al pago
(`valor a pagar = valor − retener + devolver`). Antes había que ir a Talento Humano a anotar ese descuento; ahora
la dotación se actualiza sola. El monto lo sigue decidiendo quien aprueba: el sistema no calcula cuotas.

La regla es una sola función, `sincronizarAbonoDeCuenta` (`src/lib/dotacion-cuentas.ts`). Mira cómo está la cuenta
y deja la dotación como corresponde:

| Qué pasa con la cuenta | Qué pasa en la dotación |
| --- | --- |
| Se **aprueba** con algo en «Retener / Descontar» | Se crea un descuento `automatico` por ese valor, con la cuenta, quién aprobó y cuándo. |
| Lo retenido es más de lo que el prestador debe | Solo se abona lo que debe. El resto de la retención es por otra cosa. |
| Se **desaprueba** («No aprobar») | El descuento se anula (motivo: la cuenta se desaprobó). La deuda vuelve. |
| Estando aprobada, **cambia lo retenido** | Se anula el anterior y se crea otro con el valor nuevo. Si queda en cero, solo se anula. |
| Se guarda otra vez sin cambios (doble clic, reintento) | Nada: no se duplica. |
| El prestador no tiene dotación, no está enlazado, o ya no debe | Nada. |
| La cuenta se creó antes del corte | Nada, nunca. |
| La cuenta ya tiene un descuento anotado a mano (o migrado) con su número | Nada: ese descuento se respeta. |

La llama `PATCH /api/cuentas-cobro/:id` cada vez que llegan `c_cc_status` o `c_withhold` (los botones «Aprobar»,
«No aprobar» y «Guardar» de Cobros). Si algo falla ahí, la cuenta se guarda igual y la pantalla avisa.

Detalles que importan:

- **Siempre encendido**, en producción y en un equipo de desarrollo: los dos usan la misma base, así que
  aprobar una cuenta desde cualquiera de los dos abona de verdad.
- **Las cuentas anteriores no suman.** Solo cuentan las cuentas de cobro creadas desde
  `ABONO_AUTOMATICO_DESDE` (2026-11-10 16:50, hora de Colombia; la última que existía era CC-1961). Una cuenta
  anterior no abona nunca, aunque después se apruebe, se desapruebe o se le cambie lo retenido: lo suyo se
  anotaba a mano y ya vino en la migración. Si a una de esas se le retiene dotación, se anota a mano en
  Dotación; la nota de la cuenta lo recuerda. Para mover el corte se cambia esa constante.
- **Trazabilidad**: cada abono es una fila de `dotacion_descuentos` (cuenta, valor, lo que la cuenta retuvo, quién
  y cuándo). Los anulados no se borran: quedan con fecha, quién y motivo. La pantalla muestra, descuento por
  descuento, cuánto quedó debiendo. `dotacion_bitacora` guarda además una línea por cada cambio con el saldo.
- Un descuento automático **no se anula a mano**: sigue a su cuenta. Para quitarlo se desaprueba la cuenta o se le
  cambia lo retenido.
- Solo se engancha a la aprobación del módulo Cuentas de cobro. **Cambiar «Retener» directamente en Fopagos,
  después de pagar, no actualiza la dotación.**

## Tablas

Se crean solas la primera vez que se usa la sección (`asegurarTablasDotacion`, `src/lib/dotacion-db.ts`).
InnoDB, `utf8mb4`. Las fechas `*_at` están en UTC.

- `dotacion_prestadores`: un registro por prestador. `contact_id` (único), `vinculo`, `nombre` (el de Talento
  Humano), `servicios`, `activo`, `roles`, `talla_chaleco`, `numero_chaleco`, `chaleco_devuelto`, `talla_camisa`,
  `valor_total`, `disciplinario` (copia del estado que dan sus planes; ya no se edita a mano), `orden`. `origen` / `origen_id` / `origen_json` guardan de dónde vino y cómo
  venía el documento original.
- `dotacion_descuentos`: cada descuento (`valor`, `cuenta_cobro` como texto, `origen`: `talentohumano`, `manual`
  o `automatico`). No se borran: se anulan (`anulado_at`, `anulado_motivo`). `retenido` es lo que la cuenta tenía
  en «Retener / Descontar» cuando se hizo un abono automático. **Lo descontado es la suma de los vigentes**; no
  hay una columna con el total. `retenido` y `anulado_motivo` se agregaron después con
  `ALTER TABLE … ADD COLUMN IF NOT EXISTS`: aparecen solas la primera vez que corre esta versión.
- `dotacion_camisas_revisiones`: conteos de camisas por talla (`items` es JSON).
- `dotacion_bitacora`: quién enlazó, editó o descontó, y cuándo.

Reglas que cuida el servidor:

- Un número de chaleco no se le puede poner a alguien si ya lo tiene otro activo, o un inactivo que no lo ha
  devuelto. (El 49D venía repetido desde Talento Humano y se dejó así, marcado.)
- Sin número de chaleco no se guarda talla. Solo un inactivo puede tener «chaleco devuelto».
- Saldo = valor total − descontado, nunca negativo.

## API

Todas piden la sesión del panel con el módulo `contactos-prestadores` (`autenticarPanel`). La de la cuenta de
cobro también la puede leer quien tenga cualquiera de los módulos de cuentas de cobro.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/dotacion` | Lista con contacto y descuentos (vigentes y anulados). |
| `POST /api/dotacion` `{contactId}` | Abre dotación a un contacto. |
| `PATCH /api/dotacion/:id` | Guarda los campos que lleguen (el disciplinario ya no: lo llevan los planes). |
| `PUT` / `DELETE /api/dotacion/:id/contacto` | Enlaza (`{contactId}`) o quita el contacto. |
| `POST /api/dotacion/:id/descuentos` `{valor, cuenta_cobro?}` | Registra un descuento a mano. |
| `DELETE /api/dotacion/:id/descuentos/:descuentoId` | Lo anula (no sirve para los automáticos). |
| `GET /api/dotacion/sugerencias` | Contactos parecidos de cada pendiente. Aparte porque lee todos los contactos. |
| `GET /api/dotacion/contactos?q=` | Buscador manual de contactos. |
| `GET /api/dotacion/de-contacto/:contactId` | La dotación de un contacto, para su ficha. `null` si no tiene. |
| `GET /api/dotacion/de-cuenta/:cuentaId` | Cuánto debe el prestador de una cuenta y cuánto le abonó esa cuenta. |
| `GET` / `POST /api/dotacion/camisas`, `DELETE /api/dotacion/camisas/:id` | Revisiones de camisas. |

## Volver a traer datos de Talento Humano

Mientras Talento Humano se siga usando se puede repetir la importación; no duplica.

```bash
# 1. Exportar (solo lee Firestore; usa la sesión del Firebase CLI). El archivo va FUERA del repositorio.
node scripts/dotacion/exportar-talentohumano.mjs C:/ruta/fuera/del/repo

# 2. Simular: muestra cuántos entrarían, sin escribir.
node scripts/dotacion/importar-talentohumano.cjs C:/ruta/fuera/del/repo/prestadores.json

# 3. Aplicar.
node scripts/dotacion/importar-talentohumano.cjs C:/ruta/fuera/del/repo/prestadores.json --aplicar
```

Qué hace al repetirse (`importarDeTalentoHumano`):

- Solo entran los presenciales. Los de solo Actas o Virtual no tienen dotación.
- Documento nuevo: se crea y, si el nombre coincide exacto, se enlaza.
- Documento que ya estaba y nadie ha editado aquí: se actualiza con lo de Talento Humano y se vuelven a traer sus
  descuentos de origen.
- Documento que alguien ya editó en appAgenda: **no se toca**. Desde ese momento manda appAgenda.
- Nunca cambia un enlace ya hecho ni los descuentos registrados aquí (a mano o automáticos), y nunca borra.

Ojo después de desplegar el abono automático: si un descuento se sigue anotando también en Talento Humano y se
vuelve a importar, puede quedar dos veces (el automático y el importado), salvo que en Talento Humano tenga escrito
el mismo número de cuenta. Lo sano es dejar de anotar descuentos allá.

El archivo exportado tiene datos personales: bórralo al terminar.

## Datos que venían así

- Chaleco 49D repetido en dos prestadores; 69D y 100 fuera de los rangos del inventario.
- De los 16 descuentos de Talento Humano que traían cuenta de cobro, solo 3 existen hoy en la tabla de cuentas
  (CC-1884, CC-1903 y CC-1904, y en las tres lo retenido coincide con lo anotado). Los otros 13 dicen CC-28xx o
  CC-29xx, que no están en la tabla (llega hasta CC-1960). Se guardaron como texto.

## Artículos de inventario (2026-11-11)

Además de chalecos y camisas, en **Inventario** se pueden crear artículos nuevos (gorras, chaquetas, carnés…) con «Nuevo artículo». Cada uno es una pestaña propia (`?vista=inventario&inventario=<id>`); la pestaña «Resumen» (por defecto) muestra todo de un vistazo y lo que hay que pedir.

- **Variantes y mínimos**: cada artículo tiene sus variantes (tallas, colores o «Única», con plantillas rápidas) y un mínimo opcional por variante. Si la existencia llega al mínimo o baja, sale el aviso «Hay que pedir» y un punto rojo en la pestaña.
- **Control por movimientos**: la existencia no se escribe a mano, es la suma de los movimientos vigentes.
  - *Entrada*: compra/pedido, devolución de un prestador (pide el prestador) u otro.
  - *Salida*: entrega a un prestador (pide el prestador), baja por daño, pérdida u otro. No deja sacar más de lo que hay.
  - *Ajuste por conteo*: se escribe lo contado en bodega y se guarda la diferencia (y el conteo).
  - Los movimientos no se borran: se anulan (quedan tachados, con quién anuló). No se deja anular si la variante quedaría en negativo.
- «Quién tiene» suma entregas menos devoluciones por prestador.
- Editar: nombre, descripción, variantes y mínimos. Una variante con existencia no se puede quitar ni renombrar. Archivar oculta el artículo sin perder su historia; se restaura desde «Resumen → Archivados».
- Código: `src/lib/dotacion-inventario.ts` (reglas puras), `src/lib/dotacion-inventario-db.ts`, `src/app/api/dotacion/inventario/**`, componentes `ResumenInventario`, `InventarioArticulo`, `ArticuloModal`, `MovimientoModal`.
- Tablas nuevas (se crean solas con `CREATE TABLE IF NOT EXISTS` la primera vez que alguien abre Inventario): `dotacion_inventario_articulos` y `dotacion_inventario_movimientos`. Los movimientos se registran en transacción con `SELECT … FOR UPDATE` sobre el artículo, para que dos salidas simultáneas no se pasen de la existencia.

## Control disciplinario (2026-11-18)

Pestaña **Disciplinario** de Dotación y sección **Control disciplinario** en la ficha de cada prestador. Reemplaza
el módulo *Control Disciplinario* de Talento Humano (colección `planes_alineacion` de Firestore) con el mismo flujo.
Los datos viven en la base de appAgenda: la app no lee ni escribe en Talento Humano.

### El flujo

1. **Iniciar plan de mejora de servicio**: prestador (se busca escribiendo nombre, documento o número de chaleco;
   flechas y Enter para escoger), focos de mejora (actitud y modales, comunicación hablada o
   escrita, habilidades operativas, puntualidad y asistencia, u otro con su descripción), antecedentes / hallazgos y
   versión del prestador. El **guion sugerido para la reunión** se arma con los focos y el primer nombre del
   contacto, con los mismos textos de Talento Humano, y se puede copiar. El plan arranca en **periodo de observación**.
2. **Evaluación del siguiente servicio**: servicio / fecha y cómo fue el desempeño (mejoró, sigue igual, empeoró).
   «Registrar evaluación» solo la anota en el historial.
3. Según la calificación escogida aparece la decisión:

| Estado del plan | Mejoró | Sigue igual o empeoró |
| --- | --- | --- |
| Periodo de observación | Cerrar con éxito (comentario de cierre) | Segundo llamado (motivo) |
| Segundo llamado | Cerrar con éxito | Bloqueo definitivo |

   Si el comentario o el motivo quedan vacíos, se guarda el texto por defecto que usaba Talento Humano. Si se escribió
   el servicio, su evaluación queda registrada junto con la decisión (en Talento Humano se perdía). El bloqueo
   definitivo pide confirmación.
4. **Cerrado con éxito** y **bloqueo definitivo** son finales: el plan ya no admite evaluaciones.

### Dónde se ve

- **Dotación → Disciplinario**: tarjetas de todos los planes (el más nuevo primero), su detalle y el formulario.
- **Dotación → Presencial**: columna Disciplinario (clic en el estado abre el plan) y filtro con plan / sin plan.
- **Editor del prestador** (Dotación): el estado con «Ver plan» o «Iniciar plan». El selector manual de antes se quitó.
- **Ficha del contacto** (Directorio): sección «Control disciplinario» en la columna principal con los planes del
  prestador, el detalle y las mismas acciones (iniciar, evaluar, decidir, eliminar). Solo aparece si el contacto
  tiene dotación: los planes se llevan sobre el registro de dotación. Para abrirle un plan a alguien que no está en
  la dotación (por ejemplo, solo actas o virtual), primero se agrega con «Agregar prestador».

### Reglas que cuida el servidor

- Un prestador tiene a lo sumo **un plan abierto** (observación o segundo llamado). Al crear se bloquea su fila,
  así que dos personas no le abren dos planes a la vez.
- Cada decisión manda el estado que se estaba viendo (`desde`). Si otra persona ya cambió el plan, responde 409 y no
  pisa nada. La decisión tiene que corresponder a la calificación: no se puede bloquear desde observación ni cerrar
  con «empeoró».
- Eliminar no borra: marca `eliminado_at` y quién, y el plan deja de verse.
- El estado disciplinario del prestador es el del **plan más nuevo que no esté cerrado con éxito** (la regla de
  Talento Humano). Se calcula de los planes y en cada cambio se copia a `dotacion_prestadores.disciplinario`, sin
  tocar `actualizado_por` (así no se frena la reimportación de la dotación).
- Las marcas que se pusieron a mano con el selector viejo se siguen viendo, como «sin plan», hasta que se inicie un
  plan (lo reemplaza) o se quiten con «Quitar» (solo si el prestador no tiene planes).
- Cada paso deja una línea en `dotacion_bitacora`: `plan-abrir`, `plan-evaluar`, `plan-decidir`, `plan-eliminar` y
  `disciplinario` (cambio de estado del prestador).

### Tablas

Se crean solas junto con las de dotación (`asegurarTablasDotacion`).

- `dotacion_disciplinario_planes`: un plan por fila. `dotacion_id`, `prestador_nombre`, `focos` (claves separadas por
  coma), `otro_foco`, `antecedentes`, `version_prestador`, `estado`, `abierto_at`, `segundo_llamado_causa` / `_at` /
  `_por`, `comentario_cierre`, `cerrado_at` / `_por`, `eliminado_at` / `_por`, y `origen` / `origen_id` /
  `origen_json` para los traídos de Talento Humano.
- `dotacion_disciplinario_evaluaciones`: `plan_id`, `servicio`, `calificacion`, `etapa` (observación o segundo
  llamado; vacía en las importadas), `evaluado_at` y quién.

Código: `src/lib/dotacion-disciplinario.ts` (reglas, validación y guion), `src/lib/dotacion-disciplinario-db.ts`,
`src/app/api/dotacion/disciplinario/**`, componentes en `dotacion/components/disciplinario/`.

### API

Todas piden la sesión del panel con el módulo `contactos-prestadores`.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/dotacion/disciplinario` | Todos los planes con sus evaluaciones. |
| `POST /api/dotacion/disciplinario` `{dotacionId, focos, otroFoco?, antecedentes, versionPrestador}` | Inicia un plan. |
| `POST /api/dotacion/disciplinario/:planId/evaluaciones` `{servicio, calificacion}` | Registra una evaluación. |
| `PATCH /api/dotacion/disciplinario/:planId` `{estado, desde, calificacion, servicio?, texto?}` | Cierre con éxito, segundo llamado o bloqueo definitivo. |
| `DELETE /api/dotacion/disciplinario/:planId` | Elimina el plan (queda guardado). |
| `GET /api/dotacion/disciplinario/de-contacto/:contactId` | El prestador y sus planes, para la ficha del contacto. |
| `DELETE /api/dotacion/:id/disciplinario` | Quita una marca puesta a mano (solo si no hay planes). |

### Traer los planes que ya están en Talento Humano

Opcional y repetible, igual que la importación de la dotación:

```bash
# 1. Exportar (solo lee Firestore; usa la sesión del Firebase CLI). El archivo va FUERA del repositorio.
node scripts/dotacion/exportar-talentohumano.mjs C:/ruta/fuera/del/repo planes_alineacion

# 2. Simular: muestra cuántos entrarían, sin escribir.
node scripts/dotacion/importar-planes-talentohumano.cjs C:/ruta/fuera/del/repo/planes_alineacion.json

# 3. Aplicar.
node scripts/dotacion/importar-planes-talentohumano.cjs C:/ruta/fuera/del/repo/planes_alineacion.json --aplicar
```

- Cada plan se enlaza por su `prestadorId` con el prestador que vino de la misma ficha de Talento Humano
  (`dotacion_prestadores.origen_id`). Los de prestadores que no están en la dotación se cuentan como «sin dotación»
  y no entran.
- Repetir no duplica. Un plan que alguien ya evaluó, decidió o eliminó aquí se conserva tal cual.
- Se conservan las fechas de apertura y de cada evaluación. La fecha de cierre se toma de la última actualización en
  Talento Humano; la del segundo llamado no existía allá y queda vacía.
- El archivo tiene datos personales y de procesos disciplinarios: bórralo al terminar.
