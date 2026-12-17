# Reservas de equipos — cómo funciona

Guía funcional del control de equipos entre **Agenda Asesorías** (las cotizaciones)
y **Agenda Logística** (la bodega).

Responde tres preguntas: qué equipo está comprometido, para qué evento, y qué
salió y todavía no ha vuelto.
 
--- 

## Tabla de contenido

1. [En una frase](#en-una-frase)
2. [La idea que hay que entender primero](#la-idea-que-hay-que-entender-primero)
3. [Quién hace qué](#quién-hace-qué)
4. [El recorrido completo, paso a paso](#el-recorrido-completo-paso-a-paso)
   - [Paso 1 — Los ítems de la cotización piden el equipo](#paso-1--los-ítems-de-la-cotización-piden-el-equipo)
   - [Paso 2 — Se aprueba la cotización](#paso-2--se-aprueba-la-cotización)
   - [Paso 3 — Logística elige los equipos físicos](#paso-3--logística-elige-los-equipos-físicos)
   - [Actualización 2026-11-30: equipos con RFID (etiquetar y leer)](#actualización-2026-11-30-equipos-con-rfid-etiquetar-y-leer)
   - [Actualización 2026-12-17: pestaña Tags RFID (editar y quitar)](#actualización-2026-12-17-pestaña-tags-rfid-editar-y-quitar)
   - [Paso 4 — El equipo sale de bodega](#paso-4--el-equipo-sale-de-bodega)
   - [Paso 5 — El equipo vuelve](#paso-5--el-equipo-vuelve)
5. [Los cinco estados de una reserva](#los-cinco-estados-de-una-reserva)
6. [Cómo se libera el equipo](#cómo-se-libera-el-equipo)
7. [Qué impide el sistema](#qué-impide-el-sistema)
8. [Cuando algo se sale de lo normal](#cuando-algo-se-sale-de-lo-normal)
9. [Preguntas frecuentes](#preguntas-frecuentes)
10. [Lo que el sistema todavía no hace](#lo-que-el-sistema-todavía-no-hace)
11. [Para quien vaya a tocar el código](#para-quien-vaya-a-tocar-el-código)

---

## En una frase

Los **ítems de la cotización** dicen qué tipo de equipo y cuántos necesita el
evento; Logística decide **cuáles equipos físicos** salen, y registra la salida y
el regreso.

---

## La idea que hay que entender primero

**No se descuenta inventario. Se reserva por fecha.**

Es lo único que hay que tener claro; todo lo demás se deduce de acá.

Los equipos de asamblea vuelven a la bodega. Si al reservar se restara del stock,
el inventario iría bajando hasta cero y nunca subiría, porque nadie "suma" cuando
el equipo regresa. Así que el sistema no resta nada: cuenta.

La disponibilidad se calcula en el momento, para un día concreto:

```
equipos disponibles de un tipo, un día
      = equipos activos de ese tipo en bodega
      − los que ya están comprometidos ESE día
```

Un ejemplo hace evidente la diferencia.

Hay **30 videobeams** activos en bodega. Se reservan 2 para la asamblea del
**sábado 15 de agosto**:

| Fecha | Videobeams disponibles | Por qué |
|---|---|---|
| Viernes 14 de agosto | 30 | La reserva no toca ese día |
| **Sábado 15 de agosto** | **28** | Los 2 están comprometidos |
| Domingo 16 de agosto | 30 | La reserva no toca ese día |

Nadie hizo nada el domingo. El equipo volvió a estar disponible **solo**, porque
la reserva únicamente existe para el día que le corresponde.

Consecuencias prácticas de esto:

- Dos cotizaciones **del mismo día** compiten por el mismo equipo.
- Una cotización **del mes entrante** no le quita nada a la de esta semana.
- Reservar equipo para un evento lejano no "gasta" inventario hoy.

### Un detalle sobre las fechas

La reserva se ancla a la **primera convocatoria** de la cotización. Si hay
**segunda convocatoria**, el equipo queda comprometido **desde la primera hasta
la segunda, ambas inclusive** — también los días del medio. Al día siguiente de
la segunda vuelve a estar libre.

La razón es que hasta que no pase la segunda convocatoria nadie sabe en cuál de
las dos fechas se resuelve la asamblea, así que ese equipo no se le puede
prometer a otro cliente en el intermedio.

| Fechas de la cotización | Días que ocupa el equipo | Libre desde |
|---|---|---|
| Solo primera: sábado 15 | 15 | domingo 16 |
| Primera 15, segunda el mismo día | 15 | domingo 16 |
| Primera 15, segunda 16 | 15 y 16 | jueves 17 |
| **Primera 15, segunda 22** | **del 15 al 22** (8 días) | domingo 23 |

Vale medir el costo: una asamblea con las convocatorias separadas por una semana
bloquea ese equipo la semana entera. Si eso deja otra cotización en sobrecupo, se
ve en rojo en la pestaña Reservas como cualquier otro faltante.

> **Fechas mal digitadas.** Si la segunda convocatoria queda a más de un mes de la
> primera —casi siempre por un año mal escrito— el sistema no bloquea el rango
> entero: vuelve a ocupar solo los dos días sueltos. Es un freno para que un typo
> no deje la bodega bloqueada por meses.

> **Servicios de dos convocatorias sin segunda fecha.** El 1027 y "Sonido básico
> 1ª + Sonido Completo 2ª" se venden para las dos convocatorias. Si la cotización
> no tiene fecha de segunda convocatoria, el equipo queda reservado solo para la
> primera y la tarjeta **Equipos requeridos** lo avisa en ámbar. Al registrar la
> segunda convocatoria, la reserva se extiende sola hasta ese día.

Dentro de cada día, la reserva ocupa el día completo: no hay margen de
alistamiento el día anterior ni de devolución el día siguiente. Se decidió así
porque un mismo equipo se usa en asambleas de días consecutivos y un margen lo
bloquearía de más. Si en la operación real el equipo sale la tarde anterior, se
puede cambiar sin migrar datos (ver la nota técnica al final).

---

## Quién hace qué

| | Agenda Asesorías | Agenda Logística |
|---|---|---|
| **Dónde** | Detalles de Cotización → pestaña **Items Cotización** | Submódulo **Reservas** |
| **Quién** | La asesora comercial | El equipo de bodega |
| **Decide** | Qué servicios lleva la cotización | Cuáles equipos físicos, y cuándo salen y vuelven |
| **Ve** | En la pestaña Detalles, el equipo que salió de esos ítems y su disponibilidad | Todo lo comprometido de un día, y lo que está fuera |

La separación es intencional en dos niveles.

La asesora no aparta equipos: **cotiza servicios**. El equipo se deduce de los
ítems que ya vende, así que no hay una segunda lista que mantener y no puede
quedar desalineada de lo que se le cobró al cliente. La tarjeta **Equipos
requeridos** de la pestaña Detalles es solo de lectura.

Y Logística no recibe "Videobeam 07 apartado con tres semanas": recibe "dos
videobeams para el 15 de agosto" y decide cuáles el día que importa.

---

## El recorrido completo, paso a paso

Seguimos un caso de principio a fin.

> **Ejemplo:** cotización **4821**, asamblea del **sábado 15 de agosto de 2026**.
> Necesita **2 videobeams** y **1 canasta de sonido**.

---

### Paso 1 — Los ítems de la cotización piden el equipo

**Dónde:** en ninguna parte. **No hay nada que hacer.**

La asesora arma la cotización como siempre, en la pestaña **Items Cotización**. El
equipo sale de ahí: diez servicios del catálogo mueven inventario, y cada uno
trae asociado lo que se descuenta de bodega.

| Código | Servicio de la cotización | Equipo que sale, por unidad |
|---|---|---|
| **557** | Sonido, proyección y grabación de audio · Sonido Completo | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables |
| **1167** | Sonido Completo por 3 horas | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables |
| **1027** | Sonido completo para 1ª + 2ª convocatoria | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables, del día de la primera al de la segunda |
| — | Sonido básico 1ª convocatoria + Sonido Completo 2ª | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables, del día de la primera al de la segunda |
| **587** | Alquiler de Pantalla | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables |
| **583** | Alquiler de Video Beam | 1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1 videobeam con cables + 1 tula con cables |
| **591** | Conexión doble Video Beam | 1 proyección doble |
| **573** | Alquiler de Bafle con Micrófono | 1 bafle con trípode |
| **579** | Alquiler Video Beam con pantalla sin operario | 1 pantalla con trípode + 1 videobeam con cables |
| **827** | Servicio de grabación de audio | 1 solo grabación |

Cualquier otro ítem (actas, registro, operarios, horas extra, transporte…) no
toca bodega.

Tres reglas del cálculo:

- **Manda el producto, no el nombre.** El ítem guarda a qué producto del catálogo
  corresponde, y ese dato es el mismo para todas las formas de escribirlo. Por eso
  da igual si dice "557-PH Sonido, proyección y grabación de audio", "557-CIA…",
  "557-R…" o incluso con un typo: todas caen en el mismo servicio. El número y el
  prefijo son texto para leer, no para identificar.
- **Multiplica por la cantidad del ítem.** 2 × "Alquiler Video Beam con pantalla"
  son 2 pantallas y 2 videobeams.
- **Suma entre ítems.** Si la cotización lleva el paquete completo y además un
  videobeam con pantalla, salen 2 pantallas y 2 videobeams.

En la pestaña **Detalles**, la tarjeta **Equipos requeridos** muestra el resultado
—solo lectura— y explica de dónde salió cada cosa:

```
1 × Videobeam con cables      [Tentativa]   Logística asigna los equipos   28 libre(s) de 30
1 × Canasta sonido completo   [Tentativa]   Logística asigna los equipos    3 libre(s) de 5

De dónde sale
1 × PH Sonido, proyección y grabación de audio → 1 Canasta sonido completo, 1 Pantalla
con trípode, 1 Bafle con trípode, 1 Videobeam con cables, 1 Tula con cables
```

Las líneas quedan como **Tentativas**. **Una tentativa no bloquea el equipo.** Es a
propósito: si cada cotización en espera congelara inventario, habría equipos
apartados para negocios que quizá nunca se cierran. Se ve, se cuenta aparte, pero
no le quita disponibilidad a nadie.

Si se cambia un ítem —se agrega, se quita, se cambia la cantidad— las reservas se
recalculan solas en el momento de guardarlo, esté la cotización en espera o
aprobada, y aunque la pestaña Detalles no esté abierta. Es una sincronización, no
un "agregar": correrla dos veces no duplica nada.

#### Cuándo NO se reserva nada

En tres casos la tarjeta calcula y muestra el equipo, pero no aparta nada en
bodega:

| Caso | Por qué |
|---|---|
| La cotización no tiene fecha de primera convocatoria válida | Una reserva sin fecha no significa nada: la disponibilidad siempre es de un día. Al registrar la fecha se reserva solo. |
| La cotización está **No aprobada** | Un negocio rechazado no aparta equipo. |
| El evento ya pasó | Abrir una cotización vieja para consultarla no debe crear reservas de un evento que ya ocurrió. Se mira el **último** día: entre la primera y la segunda convocatoria el evento sigue vivo y sus reservas se siguen sincronizando. |

---

### Paso 2 — Se aprueba la cotización

**Dónde:** la misma pestaña Detalles, arriba, en **Estado de la Cotización**.

Al oprimir **Aprobar**, las reservas de esa cotización pasan de Tentativas a
**Confirmadas** por su cuenta. No hay que volver a la tarjeta de equipos.

```
2 × Videobeam con cables       [Confirmada]   Logística asigna los equipos
1 × Canasta sonido completo    [Confirmada]   Logística asigna los equipos
```

Desde este momento **sí bloquean**: los 30 videobeams de la bodega pasan a 28
disponibles para el 15 de agosto, para cualquier otra cotización.

El estado de la cotización arrastra las reservas en las tres direcciones:

| Si la cotización pasa a… | Sus reservas… |
|---|---|
| **Aprobada** | Tentativas → **Confirmadas** (empiezan a bloquear) |
| **En Espera** | Confirmadas → **Tentativas** (dejan de bloquear) |
| **No Aprobada** | Tentativas y Confirmadas → **Canceladas** (el equipo queda libre) |

Dos cosas que **no** hace, y conviene saber por qué:

- **No toca reservas ya entregadas o devueltas.** Si el equipo salió
  físicamente de la bodega, ningún cambio comercial puede borrar ese hecho.
- **No falla nunca por falta de inventario.** Aprobar una cotización es una
  decisión comercial y no se puede trancar porque la bodega esté ajustada. Si al
  aprobar queda comprometido más equipo del que existe, la aprobación pasa igual
  y el problema se muestra en rojo en la pestaña Reservas para resolverlo
  (ver [Sobrecupo](#sobrecupo-se-prometió-más-de-lo-que-hay)).

Aprobar también **rehace el cálculo desde los ítems**, así que el equipo queda
apartado aunque nadie haya abierto la pestaña Detalles de esa cotización.

#### Si la cotización ya estaba aprobada

Un ítem que se agregue después nace **Confirmado** y bloquea de inmediato. Si no
hay equipo libre ese día, la reserva se crea igual y el sobrecupo se avisa en la
tarjeta y se muestra en rojo en la pestaña Reservas:

> *Sobrecupo de 1 en "Videobeam con cables" para la fecha del evento: hay más
> equipo comprometido que unidades en bodega.*

Es deliberado: los ítems de una cotización son un hecho comercial, y el sistema no
puede negarse a reflejarlos. Lo que sí hace es no dejar que pase desapercibido.

---

### Paso 3 — Logística elige los equipos físicos

**Dónde:** Agenda Logística → submódulo **Reservas** → pestaña *Reservas del
día*.

1. Se elige el día en el selector de fecha (arranca en hoy; el botón **Hoy**
   vuelve ahí).
2. Arriba, cuatro cifras del día: **eventos con equipo**, **equipos
   comprometidos**, **tentativos (sin aprobar)** y **sin equipos asignados**.
   Las cuatro **se pueden hacer clic**: al pulsar una, la lista de abajo queda
   con exactamente las reservas que suman ese número y las tarjetas se abren.
   Volver a pulsarla —o el botón *Filtro: …*— quita el filtro.
3. Abajo, una tarjeta por cotización. Arrancan **cerradas**; el encabezado
   resume el evento y *Expandir todo* abre todas de una vez.

> **¿No aparece una cotización?** El buscador de arriba a la derecha busca **en
> todas las fechas**: por número de cotización ("115273", "COT-115273"), por
> cliente o por equipo ("Epson 07"). Filtra las tarjetas del día y, debajo,
> muestra en **En otras fechas** las cotizaciones de otros días, cada una con
> **Ver día** para ir a trabajarla. El número se busca en cualquier fecha; cliente
> y equipo, en los eventos desde hace 4 meses (lo más viejo está en Historial).
> Si no sale en ninguna parte, esa cotización no tiene reservas: sus ítems no
> piden equipo, no tiene fecha de primera convocatoria o está No aprobada.

> **¿Y si lo que se quiere ver es el mes?** La pestaña **Calendario** muestra el
> mes, la semana o la lista, con una ficha por cotización en cada día. Sirve para
> lo que un día suelto no deja ver: en qué fechas se acumula el equipo y, sobre
> todo, qué días quedaron en **sobrecupo** —esos salen en rojo—. Un clic en
> cualquier día lo abre en *Reservas del día*, listo para trabajarlo.

```
▸ Cotización 4821                                  [Registrar salida (1)]
  Conjunto residencial (nombre del cliente)
  3 equipos · 2 líneas   [1 por salir]   [1 sin equipos asignados]
```

Al abrirla aparecen las líneas, una por tipo de equipo:

```
▾ Cotización 4821                                  [Registrar salida (1)]
  Conjunto residencial (nombre del cliente)

  2 × Videobeam con cables      [Confirmada]   Sin equipos asignados
                                ⚠ Faltan 2 por asignar · no sale hasta completarla
                                               [Asignar equipos] [✕]

  1 × Canasta sonido completo   [Confirmada]   03 Canasta sonido completo
                                               [Cambiar equipos] [✕]
```

Con **Asignar equipos** se abre la lista de unidades:

- Solo aparecen unidades **activas** del tipo pedido que **no estén tomadas por
  otro evento ese día**.
- Se marcan con checkbox. Arriba de la lista, un contador lleva la cuenta
  (*"Seleccionadas 1 de 2"*) y, si falta alguna, lo dice en ámbar.
- No deja marcar más de las pedidas.
- Cada unidad muestra su nombre y su RFID, para identificarla físicamente.

Al guardar, la reserva queda con los equipos concretos:

```
  2 × Videobeam con cables      [Confirmada]   07 Epson X49, 12 Epson X49
```

Ese nombre viaja de vuelta a la cotización: la asesora ve exactamente qué equipos
le asignaron, sin preguntar.

> **Ojo:** el botón **Asignar equipos** está deshabilitado mientras la reserva
> sea Tentativa, con el mensaje *"La cotización debe estar aprobada"*. Apartar un
> equipo puntual para una cotización que todavía no se cerró sería justamente lo
> que las tentativas evitan.

El indicador **"Sin equipos asignados"** en ámbar y la cifra **sin equipos
asignados** de arriba son el recordatorio de lo que falta alistar.

---

### Actualización 2026-11-30: equipos con RFID (etiquetar y leer)

Lina asigna los equipos físicos leyendo sus tags RFID UHF, en vez de buscarlos en
una lista. Lo que pasa después —salida, rutas, conductor, devolución— no cambia.

**Lectores.** Funcionan como teclado: escriben el código y dan Enter.

- Lector USB-C en el PC.
- El mismo lector USB-C en el celular.
- La pistola Android UHF (potencia baja, lectura única).

El campo de lectura no abre el teclado del celular.

**Etiquetar equipos** (una vez por equipo). Inventario y Bodega → botón
**Etiquetar equipos**:

1. Se elige el tipo (y el grupo).
2. La pantalla dice *"Pega el tag en <unidad>"*.
3. Se lee el tag: se guarda solo y pasa a la siguiente unidad.

- **Saltar** pasa a la siguiente sin guardar. También se puede buscar otra unidad.
- Si el tag ya es de otra unidad, avisa y no guarda.
- El código anterior queda en la colección `inventario_rfid_historial` (unidad,
  anterior, nuevo, quién, cuándo).
- Endpoint: `PATCH /api/inventario/unidades/:id/rfid`. Requiere sesión con el
  módulo agenda-logistica.
- Los RFID se guardan normalizados: sin espacios ni dos puntos, en MAYÚSCULAS.
  Lo mismo al crear o editar una unidad.

**Leer equipos** (en cada reserva). Reservas → tarjeta de la cotización → botón
**Leer equipos**. Aparece si la cotización tiene líneas confirmadas, o líneas
entregadas sin todos sus equipos (cuando la ruta se creó antes de asignar).

- Cada tag cae en la línea de su tipo.
- Mensajes posibles:
  - **asignado**: el tag entró a la línea.
  - **ya está en la lista**: ese tag ya estaba leído.
  - **línea completa**: la línea ya tiene todas sus unidades.
  - **no está libre esas fechas**: otro evento la tiene ese día.
  - **la cotización no lleva ese tipo**: el tag es de un tipo que la cotización no pide.
  - **tag no registrado**: el tag no existe en el inventario.
- La tula muestra lo que trae según su ficha, y ahí se ajustan extensiones y
  cables extra.
- **Guardar asignación** guarda cada línea con el mismo PATCH y las mismas
  validaciones de la asignación manual.
- **Asignar equipos** por línea sigue existiendo.

```
Leer equipos · Cot. 4821 · sábado 15 de agosto
  2 × Videobeam con cables      07 Epson X49 ✓, 12 Epson X49 ✓
  1 × Canasta sonido completo   (sin leer)
                                        [Guardar asignación]
```

**Tulas.** El tag va solo en la tula. Su contenido y los extras siguen siendo
cantidades: no se inventarían cable por cable.

---

### Actualización 2026-12-17: pestaña Tags RFID (editar y quitar)

Inventario y Bodega → pestaña **Tags RFID**. Muestra las unidades vigentes (las
dadas de baja no aparecen) con su tag y uno de tres estados:

- **Tag UHF**: código de 24 hexadecimales, el de las etiquetas nuevas.
- **Código antiguo**: cualquier otro código; Etiquetar equipos la toma como pendiente.
- **Sin tag**.

Por unidad:

- **Asignar / Cambiar**: se lee el tag con el lector (no abre el teclado del
  celular) o se escribe con **Escribir a mano**. Usa el mismo
  `PATCH /api/inventario/unidades/:id/rfid` y sus validaciones.
- **Quitar**: deja la unidad sin tag, con confirmación.
  `DELETE /api/inventario/unidades/:id/rfid`. No se puede en unidades dadas de baja.
- **Historial**: abajo se ven los últimos 50 cambios de todo el inventario, o los
  de una unidad. `GET /api/inventario/rfid-historial?unidadId=`.

Todos los cambios de tag quedan en `inventario_rfid_historial`, también los que se
hacen desde **Editar unidad**. Una unidad nueva ya **no exige RFID**: se etiqueta
después. Las rutas requieren sesión con el módulo agenda-logistica.

**Confirmación sonora** (2026-12-17). En **Leer equipos** y **Etiquetar equipos**
cada lectura suena según el resultado: un beep agudo si quedó bien, dos beeps
medios si es un aviso y un tono grave si hubo error (en Android además vibra).
Releer el mismo tag seguido no vuelve a sonar. Lo hace `src/lib/sonido.ts` con
Web Audio; si el navegador no tiene audio, la lectura sigue igual sin sonido.
Con un iPhone en silencio no suena.

---

### Paso 4 — El equipo sale de bodega

La salida se registra **por cotización, no por línea**: el botón
**Registrar salida (N)** del encabezado deja en **Entregada** las líneas
confirmadas de ese evento y guarda quién y cuándo. El camión se carga junto, así
que pedir un clic por tipo de equipo era puro trámite.

> **La regla:** solo sale lo que **ya tiene equipos asignados**, y el número
> entre paréntesis es exactamente eso. Una línea a la que le falta asignar se
> queda en **Confirmada**, en bodega, con el aviso *"Faltan 2 por asignar · no
> sale hasta completarla"*. Registrar su salida sería anotar que salió algo que
> nadie sabe qué es.

Una cotización mixta sale en dos tiempos y el aviso recuerda lo que quedó:

> *Salida registrada · 2 reservas de la cotización 4821. Quedan en bodega 1
> línea(s) sin equipos asignados: 0/2 × Videobeam con cables.*

Si ninguna línea tiene equipo asignado, el botón queda deshabilitado. El camino
es **Asignar equipos** primero; el atajo es la cifra *sin equipos asignados* del
resumen, que filtra justo esas líneas.

Si una línea falla al guardar, las demás sí salen y el aviso dice cuál quedó
pendiente: *"Salieron 2 de 3: revisa el resto"*.

Al registrar la salida, la reserva entra al panel **Fuera de bodega**, al final
de la pantalla, agrupado por cotización igual que las reservas del día y en
violeta para que no se confunda con ellas:

```
Fuera de bodega · 5 equipos en 2 cotizaciones      1 con el evento ya pasado

▾ Cotización 115075                                    ⚠ El evento ya pasó
  Urbanización Saint Michel
  [5 equipos fuera]  4 líneas  · 26 de agosto de 2026

    2 × Bafle con trípode        21 Maxlin 15 PMXK, 19 Maxlin 15 PMXK
                                          [Registrar devolución] [↺]
    1 × Canasta sonido completo  16 Canasta Behringer
                                          [Registrar devolución] [↺]

▸ Cotización 115180                                    (cerrada)
  Conjunto Los Cerros
  [1 equipo fuera]  1 línea  · 3 de septiembre de 2026
```

Este panel es el control central de "qué no ha vuelto". No depende del día
seleccionado: mientras algo siga ahí, alguien lo tiene. Las tarjetas se
colapsan, y las que tienen el **evento ya pasado** arrancan abiertas y en rojo
—son las que hay que perseguir—; el resto arranca cerrado. El orden es el mismo:
primero lo atrasado, y dentro de eso el evento más viejo.

Si la salida se marcó por error, el botón **↺** de cada línea la deshace y la
reserva vuelve a Confirmada.

**Asignar después de la salida** (2026-10-30). A veces la ruta sale antes de que
bodega alcance a asignar los equipos: el conductor marca la carga en su celular
y la reserva pasa a Entregada sin unidades. En *Fuera de bodega* esas líneas
dicen *"Salió sin 2 equipos asignados"* (y la tarjeta, cuántas líneas están así),
y cada línea tiene **Asignar equipos** (o **Cambiar equipos**) para anotar cuáles
se llevaron. En *Reservas del día* la línea entregada muestra el mismo aviso. El
servidor ya lo permitía: aplica las mismas reglas (tipo, unidad activa, no
tomada por otro evento esos días) y queda en el historial como cualquier
asignación.

**Novedades al asignar.** En la lista para elegir unidades, las que tienen
novedades *por resolver* en el inventario salen al final, en ámbar, con la
categoría y la descripción de la última. Se pueden elegir igual, pero si se
marca alguna, el diálogo lo avisa antes de guardar. En las líneas de la reserva,
junto al nombre de cada unidad asignada, una llave con el número de novedades
pendientes.

---

### Paso 5 — El equipo vuelve

**Registrar devolución** deja la reserva en **Devuelta** y la saca del panel
*Fuera de bodega*. En la cotización, la asesora ve *"Devuelto a bodega"*.

**Cuando el conductor llega a la oficina** (2026-10-30). Si la ruta que hizo la
recogida ya marcó *Llegué a la oficina*, *Fuera de bodega* lo muestra solo: la
tarjeta de la cotización se pinta de celeste con *"Llegó a la oficina · hora ·
RT-…"*, sube de primera y la cabecera cuenta cuántas están *por confirmar*. Bodega
confirma con **Confirmar devolución (N)** (todas las líneas que volvieron
completas) o línea por línea. La línea que en el conteo de la recogida volvió
incompleta (o la recogida quedó con novedad sin conteo) no entra en el botón de
la tarjeta y dice *"revisa antes de confirmar"*. La marca no cambia el estado de
la reserva: sale de la ruta (`POST /api/rutas/llegadas`), así que si logística
reabre la ruta, desaparece. Confirmar es la misma devolución de siempre, con su
entrada en el historial.

Ahí se cierra el ciclo. La reserva queda como historial: no se borra.

A diferencia de la salida, la devolución es **una por una**. No es un olvido: el
equipo vuelve por partes y cada línea se revisa al recibirla, así que marcar todo
devuelto de un golpe sería firmar por equipo que quizá no llegó.

#### ¿Y si nadie registra la devolución?

La reserva se queda en el panel *Fuera de bodega*, y en cuanto pasa el último día
del evento —la segunda convocatoria, si la hay— aparece con el badge rojo **"con
el evento ya pasado"**. Es la señal de que hay que perseguir ese equipo.

Vale aclarar qué **no** pasa: el equipo no queda bloqueado para siempre. Pasado
ese último día deja de restar disponibilidad, aunque físicamente no esté en la
bodega. Fue una decisión, no un olvido — está explicada en
[Preguntas frecuentes](#el-equipo-que-no-se-devolvió-sigue-bloqueando).

---

### Paso 6 — Todo queda registrado

**Dónde:** Agenda Logística → submódulo **Reservas** → pestaña **Historial**.

Cada movimiento deja una entrada con **qué pasó, cuándo, quién lo hizo y de dónde
vino el cambio**. No hay que activar nada ni acordarse de anotar: se registra
solo.

- Creación de la reserva (y si la derivaron los ítems o la hizo una persona).
- Cambios de estado: confirmada, salida, devolución, cancelación y el «deshacer
  salida».
- Asignación y liberación de equipos, con el nombre de cada unidad que **entró** y
  **salió**.
- Cambios de cantidad, movimientos de fecha del evento, notas y eliminaciones.

```
martes, 26 de agosto de 2026 · 3 movimientos

🚚 Salida de bodega   09:14   2 × Videobeam con cables
   Salió de bodega 2 × "Videobeam con cables" con 2 equipo(s): 07 Epson X49, 12 Epson X49.
   Cot. 115075 · Urbanización Saint Michel    andrea@… · Bodega

📦 Equipos asignados  09:02   2 × Videobeam con cables
   Se asignó 07 Epson X49, 12 Epson X49. Quedan 2 de 2 equipo(s) asignados.
   Cot. 115075 · Urbanización Saint Michel    andrea@… · Bodega
   + 07 Epson X49, 12 Epson X49
```

Se filtra por rango de fechas y se busca libremente: sirve el número de
cotización, el nombre del cliente, el de un equipo ("Epson 07") o el correo de
quien lo movió. Los chips apagan y prenden tipos de movimiento. El botón del
**reloj** en cada tarjeta de cotización —en las reservas del día y en *Fuera de
bodega*— entra al historial ya filtrado por ella.

> **Es de solo lectura.** Nadie edita ni borra el historial, ni desde la app.
> Cada entrada la escribe la misma operación que movió la reserva, en la misma
> escritura: si el movimiento quedó, su registro quedó. Si una reserva se
> elimina, su historial se queda — es justamente el rastro de que existió.

**Lo anterior a la bitácora.** El historial empieza el día que se activó. De las
reservas que ya existían se reconstruyó lo que se podía fechar sin inventar
—cuándo se crearon, cuándo salieron y cuándo volvieron— y aparece marcado como
*Reconstruido*. Lo que no quedó: el momento exacto en que se asignó cada equipo
de antes, porque la reserva guardaba el resultado y no la fecha del cambio.

---

## Los cinco estados de una reserva

| Estado | ¿Ocupa equipo? | Significa | Se llega… |
|---|---|---|---|
| **Tentativa** | No | La cotización está en espera. Se ve, no congela nada | Al reservar en una cotización no aprobada |
| **Confirmada** | **Sí** | Cotización aprobada: el equipo queda bloqueado ese día | Al aprobar la cotización |
| **Entregada** | **Sí** | El equipo salió físicamente de la bodega | Con *Registrar salida* |
| **Devuelta** | No | Volvió a la bodega. Ciclo cerrado | Con *Registrar devolución* |
| **Cancelada** | No | La reserva murió | Al no aprobar la cotización, o cancelando a mano |

El recorrido normal:

```
   Tentativa ──aprobar──▶ Confirmada ──salida──▶ Entregada ──devolución──▶ Devuelta
       │                       │
       └───────────────────────┴──────▶ Cancelada
```

Solo **Confirmada** y **Entregada** restan disponibilidad. Los otros tres estados
no le quitan equipo a nadie.

Los estados también protegen el registro físico:

- Una reserva **Entregada** no se puede cancelar. El equipo está afuera; el único
  cierre honesto es devolverlo (o deshacer la salida si se marcó por error).
- Una reserva **Devuelta** es final.
- Solo se pueden **borrar** reservas Tentativas o Canceladas. Una Confirmada o
  Entregada es historial de bodega: se cancela, no se borra.

---

## Cómo se libera el equipo

Tres caminos. Dos son automáticos.

**1. Por fecha — automático, y es el principal.**
Pasado el último día del evento —la segunda convocatoria, cuando la hay—, la
reserva deja de contar. No hay que hacer nada. Es consecuencia directa de que la
disponibilidad se calcula por día.

**2. Por estado de la cotización — automático.**
Pasar la cotización a **No Aprobada** cancela sus reservas y libera el equipo.
Devolverla a **En Espera** las vuelve tentativas, que tampoco bloquean.

**3. A mano, cuando importa el mismo día.**
- **Cancelar** (botón **✕**) libera el equipo de una reserva Tentativa o
  Confirmada, en cualquier momento.
- **Registrar devolución** libera el cupo **del mismo día**. Sirve cuando hay dos
  asambleas el mismo sábado: si el equipo de la mañana vuelve, queda disponible
  para la de la tarde. Para los días siguientes no hace falta, ya estaban libres.

---

## Qué impide el sistema

Estas reglas las hace cumplir el servidor, no la pantalla. No se pueden esquivar
recargando ni desde otra sesión.

| No se puede | Por qué |
|---|---|
| Reservar sin fecha de primera convocatoria | Sin día, la disponibilidad no significa nada |
| Confirmar más equipo del que hay libre ese día | Es la regla central del inventario |
| Asignar equipos a una reserva Tentativa | La cotización debe estar aprobada primero |
| Asignar una unidad ya tomada por otro evento ese día | Un equipo no puede estar en dos asambleas a la vez |
| Asignar más unidades de las pedidas, o de otro tipo | La reserva pide 2 videobeams, no 3 ni una pantalla |
| Bajar la cantidad por debajo de lo ya asignado | Primero se quitan asignaciones |
| Mandar más tulas de las que piden los ítems | Lo adicional va en la fila de la tula, como extensiones o cables |
| Agregar extensiones o cables a otro equipo que no sea la tula | Van con la tula; el resto sale exactamente de lo que se vendió |
| Cancelar una reserva ya Entregada | El equipo está afuera |
| Borrar una reserva Confirmada, Entregada o Devuelta | Es historial de bodega |

Y dos cosas que el sistema **nunca** bloquea, a propósito:

- **Aprobar una cotización.** Es una decisión comercial; el inventario no la
  detiene.
- **Registrar una salida o una devolución.** El equipo se está moviendo de
  verdad; el sistema tiene que poder anotarlo aunque ese día haya quedado en
  sobrecupo.

### Dos personas reservando el último equipo

Si dos asesoras confirman al mismo tiempo el último videobeam, **una gana y la
otra recibe el error**. La validación no corre en la pantalla sino dentro de una
transacción en la base de datos, así que no hay ventana para que las dos pasen.

---

## Cuando algo se sale de lo normal

### Sobrecupo: se prometió más de lo que hay

Como aprobar una cotización no valida inventario, puede quedar comprometido más
equipo del que existe. La pestaña Reservas lo muestra arriba, en rojo:

> **Sobrecupo este día: hay más equipo comprometido del que existe en bodega.**
> Videobeam con cables: 31 comprometido(s) y solo 30 en bodega — faltan 1.

Es un aviso para resolver, no un bloqueo. Las salidas de ese día se pueden
registrar igual. Las opciones son las de siempre: alquilar, mover una asamblea, o
hablar con la asesora para ajustar la cotización.

Para **encontrarlo antes de que llegue el día**, el **Calendario** pinta en rojo
cada fecha en sobrecupo y cuenta cuántas hay en el mes. En la vista de un solo
día solo se descubre cuando ya se está encima.

Se eligió mostrarlo en vez de prevenirlo porque el alternativo era peor: que el
sistema decidiera silenciosamente cuál cotización se queda sin equipo.

#### El mismo aviso, desde la cotización

En la tarjeta **Equipos requeridos** el faltante se ve por línea y en un aviso
arriba, con dos tonos según qué tan real sea el problema:

| Estado de la cotización | Cómo se ve | Qué significa |
|---|---|---|
| **En Espera** | Ámbar · *"Faltarían 2 al aprobar"* | Todavía no bloquea nada, pero si se aprueba así queda en sobrecupo. Es el momento barato para arreglarlo |
| **Aprobada** | Rojo · *"Faltan 2"* | El equipo ya está prometido y no alcanza. Hay que resolverlo |

> *No alcanza "Videobeam con cables": faltan 1. Se necesitan 3 y solo quedan 2
> para el 15 de agosto de 2026 (30 en bodega, el resto comprometido por otras
> cotizaciones). La cotización está aprobada, así que este equipo ya está
> prometido: hay que alquilar, mover una asamblea o ajustar la cotización.*

Al oprimir **Aprobar** el mismo aviso sale de una vez, sin tener que mirar la
tarjeta: es el momento en que el equipo pasa de "quizá" a "prometido".

La cuenta detrás del aviso tiene un detalle que vale la pena entender: lo que
bloquea la propia cotización no se cuenta en su contra. Si una cotización
aprobada pide 3 videobeams y hay 30 en bodega con 28 comprometidos por otras,
quedan 2 libres para ella y faltan 1 — no "faltan 3 porque hay −1 disponible".
Por eso el aviso funciona igual antes y después de aprobar.

### Extensiones y cables con la tula

Cada paquete de sonido pide **una** tula con cables, y esa es la que sale: ya no
se mandan tulas de más (2026-11-04). Lo que a veces hace falta es meter en la tula
**extensiones** o **cables** adicionales. Eso se anota en **Agenda Logística →
Reservas**, en *Reservas del día*: al abrir la cotización, la **misma fila** de la
tula trae **+ Extensiones** y **+ Cables**. Cada uno abre un **− / +** para decir
cuántos van y se guarda con **Guardar**. Puede ir uno de los dos o ambos.

```
  1 × Tula con cables   [Confirmada]   [🔌 2 extensiones ✎]  [+ Cables]
```

- **No están inventariados.** No se reservan, no tienen unidades ni restan
  disponibilidad: solo se anota cuánto va, como los fichos.
- **Se cambian igual.** Un clic en *2 extensiones* vuelve a abrir el **− / +**;
  en 0 dejan de ir. Se puede mientras la tula esté tentativa, confirmada o fuera
  de bodega; devuelta, ya no.
- **Quedan en el historial** como *Extensiones y cables*, con quién lo hizo.
- **Se ven donde se ve la tula:** en el resumen de la tarjeta cerrada, en *Fuera
  de bodega* (para saber qué tiene que volver), en **Rutas**, en la tarjeta de la
  cotización y en el celular del conductor, siempre en la línea de la tula.

Las 3 reservas que alguna vez usaron el ajuste viejo de "más tulas" ya estaban
devueltas o canceladas cuando se quitó; en la tarjeta de la cotización se siguen
leyendo como *"Logística mandó 3 · los ítems piden 1"*.

### Fichos

Los fichos **no están inventariados**: no se reservan ni restan disponibilidad.
Pero sí salen al evento, así que se registra cuántos se mandan.

En la misma tarjeta de la cotización, en *Reservas del día*, la última fila es
**Fichos**: **+ Agregar fichos** abre un campo numérico que se guarda con
**Guardar** o Enter. Después se ve *"20 fichos"* —también en el resumen de la
tarjeta cerrada— y un clic permite cambiarlo (0 = ya no se mandan). Es un número
por cotización, y en **Rutas** se ve en cada parada. Cada cambio queda en la
pestaña **Historial** con quién lo hizo, filtrable con el chip *Fichos*.

### La asamblea se movió de fecha

Se cambia la primera convocatoria y las reservas **se mueven solas** a la fecha
nueva: liberan el día viejo y ocupan el nuevo. No hay nada que oprimir.

La excepción es el equipo que ya salió de bodega (**Entregada** o **Devuelta**): eso
no se mueve, porque es un hecho físico. En ese caso la tarjeta avisa y lo resuelve
Logística:

> *Hay 1 reserva apuntando al 15 de agosto de 2026 y el evento quedó para el 22 de
> agosto de 2026. Si ya salió de bodega, Logística debe resolverlo en Inventario y
> Bodega.*

Si en la fecha nueva no hay equipo libre, el movimiento se hace igual y queda
sobrecupo avisado — la fecha de una asamblea no la decide la bodega.

### Se canceló la cotización por fuera

Si una cotización se anula directamente en la base de datos, sin pasar por el
cambio de estado, sus reservas quedan sueltas ocupando ese día. Se limpian
cancelándolas a mano desde la pestaña Reservas.

---

## Preguntas frecuentes

### ¿Por qué el número de disponibles no baja al agregar el ítem?

Porque la reserva nace **Tentativa**, y las tentativas no bloquean. Baja al aprobar
la cotización.

### Agregué un ítem de equipo y la tarjeta no lo muestra

Solo diez servicios mueven inventario (la tabla del [Paso 1](#paso-1--los-ítems-de-la-cotización-piden-el-equipo)).
Si el ítem es uno de ellos pero no aparece, lo más probable es que se haya
escogido **otro producto** del catálogo: renombrar el ítem no cambia a qué
producto apunta. Se revisa cambiando el producto en la pestaña Items, o —si es un
servicio nuevo que debe mover equipo— agregándolo al mapeo
(`src/lib/equipos-por-item.ts`), no en la cotización.

### ¿Puedo reservar un equipo que no venga de un ítem?

No desde la cotización. Los ítems son la única fuente: si hiciera falta apartar
algo suelto, lo hace Logística desde Agenda Logística.

### ¿Por qué no puedo asignar los equipos físicos?

La reserva está Tentativa. Hay que aprobar la cotización primero.

### El equipo que no se devolvió, ¿sigue bloqueando?

**No.** Pasado el último día del evento deja de restar disponibilidad, aunque
físicamente no esté en la bodega. Aparece en el panel *Fuera de bodega* con badge
rojo, pero el cupo se libera.

Fue deliberado. Si un olvido en marcar la devolución empezara a comerse cupo real,
se acumularían equipos "fantasma" bloqueando agendas legítimas, y nadie sabría por
qué la bodega dice que no hay videobeams cuando están todos en el estante. Se
prefirió que la discrepancia sea **visible** antes que **silenciosa**.

Si se quiere el comportamiento contrario, es un cambio puntual en el cálculo de
disponibilidad.

### ¿Los datos se actualizan solos?

La pestaña Reservas se refresca cada 30 segundos —solo si está visible— y
también inmediatamente después de cada acción. El botón **Refrescar**, junto al
buscador, fuerza la actualización; encima dice a qué hora fue la última.

A diferencia de las otras pestañas del inventario, esta no es tiempo real
instantáneo. Es a propósito: las reservas guardan nombres de clientes y se leen
por el servidor en lugar de directamente desde el navegador, que exigiría abrir
los permisos de lectura de la base de datos. El detalle está en la nota técnica.

### ¿Las canceladas desaparecen?

De la pestaña de Logística sí: no tiene sentido ver ruido en el tablero del día. De
la tarjeta de la cotización también, porque ahí lo que se muestra es lo que piden
los ítems hoy. Quedan guardadas como registro.

### ¿Y los operarios (sonido, registro, acta…)?

No tienen nada que ver con esto. Los campos de cantidades de **Servicios
Adicionales** son **personal**, no equipos. Son dos cosas separadas y conviene que
sigan así.

### ¿Puedo reservar un equipo específico por RFID desde la cotización?

No desde la cotización, y es intencional. De los ítems sale el tipo y la cantidad;
la cotización no reserva unidades concretas.

Lo que sí se puede es asignar las unidades leyendo sus tags RFID en Agenda
Logística → Reservas, con el botón **Leer equipos** de la tarjeta. Ver
[Actualización 2026-11-30](#actualización-2026-11-30-equipos-con-rfid-etiquetar-y-leer)
y [Quién hace qué](#quién-hace-qué).

---

## Lo que el sistema todavía no hace

Vale tenerlo claro para no esperarlo:

- **La cotización no reserva unidades concretas.** Las unidades se asignan en
  Reservas, leyendo sus tags RFID o eligiéndolas de una lista.
- **No adivina servicios nuevos.** El mapeo ítem → equipo es una tabla explícita
  de diez servicios en `src/lib/equipos-por-item.ts`. Un servicio nuevo que
  requiera equipo hay que agregarlo ahí; las variantes de nombre de un servicio
  que ya está (código, prefijo, typos) sí las resuelve solo.
- **No avisa por fuera de la aplicación.** No hay correo ni WhatsApp cuando algo
  no se devuelve; hay que entrar a la pestaña.
- **No maneja mantenimiento ni daños.** Un equipo que se daña en una asamblea se
  marca aparte, dándolo de baja en *Equipos por unidad*.
- **No cruza contra cotizaciones borradas.** Ver
  [Se canceló la cotización por fuera](#se-canceló-la-cotización-por-fuera).

---

## Para quien vaya a tocar el código

El detalle técnico —modelo de datos, endpoints, transacciones, por qué no se usa
tiempo real, y cómo cambiar el margen de días— está en:

**`src/app/dashboard/modules/agendaLogistica/inventario/README.md`**, sección
*Reservas de equipos*.

Mapa rápido de archivos:

| Qué | Dónde |
|---|---|
| Mapeo ítem → equipo (la tabla de los diez servicios) | `src/lib/equipos-por-item.ts` |
| Sincronización ítems → reservas | `src/lib/reservas-desde-items.ts` |
| Cuenta de faltantes (¿alcanza el equipo?) | `src/lib/cobertura-equipos.ts` |
| Tarjeta en la cotización (solo lectura) | `src/components/EquiposRequeridos.tsx` |
| Pestaña en Logística | `.../inventario/components/ReservasEquipos.tsx` |
| Selección de unidades físicas | `.../inventario/components/AsignarUnidadesModal.tsx` |
| Modelo y estados | `.../inventario/types/reservas.ts` |
| Fechas (parseo y días ocupados) | `.../inventario/utils/fechasReserva.ts` |
| Lógica de servidor y sincronización por estado | `src/lib/reservas-admin.ts` |
| Endpoints | `src/app/api/inventario/reservas/` y `.../disponibilidad/` |

Dos advertencias para quien vaya a extender esto:

1. **Las escrituras van siempre por las API routes**, nunca desde el navegador.
   La validación de disponibilidad tiene que correr dentro de una transacción o
   se abre la puerta a que dos personas tomen el mismo equipo.
2. **Las cotizaciones viven en MySQL y el inventario en Firestore.** No hay llave
   foránea posible: la reserva referencia la cotización por su `c_id_cot` y
   guarda copia del nombre del cliente y de la fecha para no tener que consultar
   MySQL desde Logística.
