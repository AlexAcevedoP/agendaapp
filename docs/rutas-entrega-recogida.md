# Rutas: entrega y recogida con evidencia

Contrato compartido entre **appAgenda** (Agenda Logística → Rutas) y la
**plataforma de prestadores** (módulo Mis rutas del conductor). Las dos apps
escriben en las mismas tablas de MySQL (`jogetclasealpha_joget2`), así que las
reglas de abajo se aplican igual en las dos:

- appAgenda: `src/lib/rutas.ts` y `src/lib/rutas-fases.ts`.
- Prestadores: `backend/src/pp-rutas/utils/rutas-fases-utils.ts` y `pp-rutas.service.ts`.

Si una regla cambia en un lado, tiene que cambiar en el otro.

> **Actualización (2026-11-09): valor hora del conductor y valor sugerido.** Sin migración manual: las tablas se crean solas.
>
> - **Valor hora** (Rutas → pestaña «Valor hora», `?vista=tarifas`): logística
>   le pone a cada conductor lo que gana por hora, desde una fecha
>   («Aplica desde»). Cambiarlo desde otra fecha no toca las rutas anteriores;
>   ponerlo otra vez para el mismo día reemplaza el anterior; eliminarlo lo
>   anula. Nada se borra: el historial dice quién puso qué y cuándo.
> - **Regla del sugerido** (la misma en `src/lib/rutas-tarifas.ts` y en
>   `backend/src/pp-payroll-conductores/utils/cobro-por-hora-utils.ts`):
>   - Jornada = de «Iniciar ruta» (`iniciada_at`) a «Llegué a la oficina»
>     (`finalizada_at`), cada hora al minuto (sin segundos): cuenta cada minuto.
>     Las pantallas de jornada de appAgenda ahora usan esta misma cuenta.
>   - Sugerido = minutos × valor hora ÷ 60, redondeado al peso.
>   - Aplica el valor hora vigente el día (Colombia) en que empezó la ruta. Si
>     la ruta es anterior a todos los valores del conductor, el primero: así
>     las rutas que ya tenía por cobrar también tienen sugerido.
>   - Sin sugerido si falta alguna de las dos horas (`sin_horas`), si no tiene
>     valor hora (`sin_tarifa`) o si da $ 0 (`sin_minutos`).
>   - Se marca para revisar la jornada de más de 14 h o la que llega a la
>     oficina otro día (el caso real: la RT de 10:17 a. m. del 27 oct «llegó» a
>     las 9:44 a. m. del 28: 23 h 27 min).
>   - **Se ven los dos tiempos, cada uno con su valor:** «Recorrido» (de
>     «Iniciar ruta» al último servicio: entrega, recogida o "no se pudo") y
>     «Toda la ruta» (hasta «Llegué a la oficina»). El sugerido es toda la
>     ruta; el recorrido va de referencia. Están en la tarjeta y el detalle de
>     la ruta, en la revisión de cuentas, al corregir horas y en la app del
>     conductor (Mis rutas y Nómina Conductores). Las pantallas que decían
>     «Servicios» y «Jornada» ahora dicen «Recorrido» y «Toda la ruta».
>     appAgenda saca el fin del recorrido de las paradas (`finDeServicios`) y
>     prestadores del último registro de `recorridoDeRuta`: la misma regla.
> - **Conductor (Nómina Conductores):** cada ruta trae su sugerido con el
>   cálculo («9 h 10 min × $ 12.000 la hora»). Escoge «Cobrar el valor
>   sugerido» o «Cobrar otro valor»; con otro valor tiene que contar por qué
>   (prestadores responde 400 si no). La cuenta muestra el total y el
>   sugerido.
> - **Logística (Rutas → Cuentas de cobro):** cada ruta muestra jornada, valor
>   hora, sugerido, lo que cobra, la diferencia y la explicación del conductor,
>   más los avisos (jornada larga, sin valor hora, horas o valor hora que
>   cambiaron después de enviada, horas corregidas). Aprobar con diferencias
>   pide confirmación. **Cambiar** (en cada ruta de la cuenta): logística le pone
>   otro valor (con atajos al sugerido y al recorrido; explicación opcional) sin
>   devolver la cuenta. Queda por aprobar con el valor nuevo y el total
>   recalculado; el conductor ve en Nómina Conductores el aviso de **novedad**
>   (en la lista, en la tarjeta y en la ruta: antes → después y la
>   explicación). Si después guarda la cuenta con ese mismo valor, no se le
>   pide explicación (prestadores guarda «Valor que puso logística»). Si la
>   guardó mientras tanto, el cambio no se aplica (409). **Devolver** sigue
>   igual y puede marcar rutas «pedir el sugerido»: el motivo las nombra con el
>   valor de hoy y el conductor las ve marcadas con un botón «Cobrar el
>   sugerido».
> - **Corregir horas** (detalle de la ruta → Recorrido → «Corregir horas»):
>   logística corrige la hora de inicio o la de llegada mientras la ruta no
>   esté liquidada, con explicación **opcional**. No puede quedar en el
>   futuro, el inicio no puede quedar después del primer registro ni la
>   llegada antes del último. Queda en `rutas_correcciones_horas` y en la
>   bitácora (`horas_corregidas`). El conductor la ve en Mis rutas (chip
>   «Horas corregidas» con antes → después y la explicación) y en Nómina
>   Conductores; si ya había enviado la cuenta, la tarjeta le avisa que revise
>   el valor.
>
> **Tablas nuevas** (InnoDB, utf8mb4; las crea `asegurarTablasCobroPorHora` en
> `src/lib/rutas-tarifas-db.ts` al primer uso; prestadores crea
> `rutas_cobros_lineas` con el mismo DDL si le toca primero, y lee las demás
> como vacías si todavía no existen):
>
> | Tabla | Qué guarda |
> |---|---|
> | `rutas_tarifas_conductor` | `conductor_contact_id`, `valor_hora` (pesos), `vigente_desde` (DATE), `nota`, quién y cuándo (`creada_*`), y `anulada_at`/`anulada_motivo` (`reemplazada` · `eliminada`) |
> | `rutas_cobros_lineas` | PK (`cuenta_id`, `ruta_id`): lo que vio y escogió el conductor al guardar (`minutos`, `valor_hora`, `tarifa_id`, `valor_sugerido`, `sin_sugerencia`, `valor_cobrado`, `motivo`, `guardada_at`) y `pedir_sugerido_at`/`_por` (logística, al devolver). Guardar la cuenta reemplaza las filas y borra la marca |
> | `rutas_correcciones_horas` | `ruta_id`, `inicio_antes`/`_despues`, `llegada_antes`/`_despues` (NULL en la que no cambió), `explicacion`, `corregida_at`/`_por`/`_por_nombre` |
> | `rutas_cobros_ajustes` | Cada cambio de valor de logística en la revisión: `cuenta_id`, `ruta_id`, `valor_antes`, `valor_despues`, `explicacion`, `ajustado_at`/`_por`/`_por_nombre`. El conductor ve el último de cada ruta si es posterior a su último guardado |
>
> **Endpoints nuevos o cambiados:**
>
> | App | Método y ruta | Qué hace |
> |---|---|---|
> | appAgenda | `GET /api/rutas/tarifas` | Todas las tarifas (también las anuladas) y `hoy` |
> | appAgenda | `POST /api/rutas/tarifas` | `{ conductor_contact_id, valor_hora, vigente_desde, nota? }`. 409 si ya tiene ese valor ese día |
> | appAgenda | `DELETE /api/rutas/tarifas/:id` | La anula (`eliminada`) |
> | appAgenda | `PATCH /api/rutas/:id/horas` | `{ iniciada_at?, finalizada_at?, explicacion? }` (ISO). Responde `{ ruta, cuenta, minutos_antes, minutos_despues }` |
> | appAgenda | `POST /api/rutas/cuentas-cobro/:id/devolucion` | Ahora acepta `pedir_sugerido: number[]` (ids de ruta); el motivo pasa a ser opcional si hay rutas marcadas |
> | appAgenda | `GET /api/rutas/cuentas-cobro` | Cada línea trae `cobro: { enviado, actual, pedir_sugerido_at, correccion_horas, ajuste }` |
> | appAgenda | `PATCH /api/rutas/cuentas-cobro/:id/lineas/:rutaId` | `{ valor, valor_actual?, explicacion? }`: cambia el valor de la ruta y recalcula el total. 409 si la cuenta ya está aprobada o si el valor cambió mientras tanto |
> | prestadores | `GET /api/pp-payroll-conductores` (líneas) | También `ajusteLogistica: { antes, despues, explicacion, por, at }` (la novedad) |
> | prestadores | `GET /api/pp-payroll-conductores/rutas-disponibles` | Cada ruta trae `cobro` (sugerido de hoy, con `recorrido: { minutos, valor }`) y `correccionHoras` |
> | prestadores | `POST`/`PUT /api/pp-payroll-conductores` | `rutas[].motivo` (hasta 500); obligatorio si la ruta tiene sugerido y `value` no es ese |
> | prestadores | `GET /api/pp-payroll-conductores` | Cada línea trae `cobro`, `pideSugeridoAt` (solo si está devuelta) y `correccionHoras` |
> | prestadores | `GET /api/pp-rutas/mias` (y las respuestas de cada acción) | Cada ruta trae `correccion_horas` |
>
> **Despliegue, en este orden:** appAgenda (crea las tablas al abrir «Valor
> hora» o la revisión), el backend de prestadores y su frontend. Cualquier otro
> orden también funciona: sin las tablas no hay sugerido y todo sigue como
> antes, y el frontend nuevo solo manda `motivo` cuando hay sugerido (que
> exige el backend nuevo).

> **Actualización (2026-10-30): pestaña «Ruta» en los calendarios.** Sin migración y solo de lectura; prestadores no cambia.
>
> - En los cuatro calendarios (Asesorías y RH, Lectura, Logística y
>   Contabilidad), el detalle de cada cotización tiene la pestaña **Ruta**
>   (`?seccion=ruta`). Muestra el recorrido del equipo en cinco pasos (sale de
>   bodega, entrega, evento, recogida, vuelve a bodega) con una frase de dónde
>   está ahora, las rutas que llevan la cotización (conductor, vehículo,
>   parada, fases con quién recibió o entregó, notas, faltantes y si hay fotos
>   o firma), el equipo reservado con sus unidades y estado, y los movimientos
>   de bodega y de las rutas en orden de hora.
> - Lee `GET /api/candelario/ruta?cotizacion=COT-…`
>   (`src/lib/seguimiento-cotizacion.ts`): exige la sesión del panel y alguno de
>   los módulos de calendario (`autenticarPanel` ahora acepta una lista).
>   Ignora las rutas canceladas y las reservas canceladas.
> - Como lo ven más módulos que logística, no trae teléfonos, correos (del
>   historial de bodega solo va lo que está antes de la @), indicaciones,
>   documento del conductor ni las URLs de fotos y firmas: solo cuántas hay.
>   La evidencia completa sigue en Rutas → detalle.
> - Componente: `src/app/dashboard/modules/calendarioComun/components/RutaCotizacion.tsx`.

> **Actualización (2026-10-27): revisión de cuentas de cobro con devolución y guía «Cómo funciona».** Lleva migración.
>
> - **Camino de la cuenta:** el conductor la arma en Nómina Conductores →
>   logística la revisa en Rutas → Cuentas de cobro (aprueba o **devuelve**) →
>   aprobada, pasa al módulo de Cuentas de cobro (aprobación final) → pago.
>   Ninguna llega a Cuentas de cobro sin la aprobación de logística
>   (`sqlVisibleEnCuentasDeCobro`, sin cambios).
> - **Devolver al conductor:** `POST /api/rutas/cuentas-cobro/:id/devolucion
>   { motivo }` (hasta 1000 caracteres) escribe en `rutas_cobros_devoluciones`.
>   No se puede devolver una cuenta aprobada ni una que ya está devuelta. El
>   conductor la ve de primera en su app, con el motivo; al guardarla
>   (`PUT /api/pp-payroll-conductores/:id`) prestadores marca la devolución
>   `atendida_at` y vuelve a «Por aprobar» con la marca «Corregida por el
>   conductor». Aprobarla desde «Devueltas» también la cierra.
> - **Pestañas de la revisión:** Por aprobar / Devueltas / Aprobadas, con
>   conteos (`GET /api/rutas/cuentas-cobro` devuelve `{ cuentas, conteos }`).
> - **Diligencias:** toda ruta completada se cobra, también las de solo
>   diligencias. Rutas disponibles y líneas dicen «N servicios · M
>   diligencias» (`servicios`/`diligencias` en `rutas-disponibles`; la
>   descripción de la línea ahora termina en ese resumen).
> - **Conductor (Nómina Conductores):** cada cuenta muestra su estado (En
>   revisión de logística / Devuelta: corrígela / En Cuentas de cobro /
>   Aprobada / Pagada) con una barra de cuatro pasos, y hay un panel «¿Cómo
>   funciona el cobro de tus rutas?» (abierto solo si no hay cuentas).
> - **Guía:** pestaña «Cómo funciona» en Rutas (`components/GuiaRutas.tsx`),
>   con los seis pasos, qué lleva una ruta, los estados y preguntas frecuentes.
>
> **Despliegue, en este orden:**
> 1. `scripts/migrate-rutas-cobros-devoluciones.sql` (tabla nueva, se puede
>    correr dos veces). appAgenda y el backend de prestadores la leen: sin ella,
>    la revisión y la lista del conductor fallan.
> 2. appAgenda y el backend de prestadores.
> 3. El frontend de prestadores.

> **Actualización (2026-10-26, segunda parte): recogida sin exigencias, teléfono e indicaciones visibles.** Lleva migración.
>
> - **La recogida ya no exige nada.** Nombre, fotos y firma de quien entrega
>   son opcionales en la recogida, para el conductor y para logística. Solo se
>   pide la nota si hubo novedad (o si hay equipo afuera y no llegó el conteo,
>   como antes). La entrega sigue igual: el conductor deja el nombre y una foto
>   o la firma; logística, foto, firma o una nota.
> - **Teléfono opcional en la entrega y en la recogida.** Al registrar se puede
>   dejar el teléfono de quien recibió o de quien entregó: de 7 a 15 dígitos,
>   con espacios, `+`, paréntesis, puntos o guiones (`normalizarTelefono` en
>   appAgenda, `TELEFONO_REGEX` en prestadores; misma regla). Va en
>   `rutas_paradas.entrega_telefono` / `recogida_telefono`, en la bitácora
>   ("Tel.: …") y en la cola sin señal. Deshacer la fase lo borra. Logística lo
>   ve en el detalle de la parada, alineado con quién recibió y cuándo firmó, y
>   en el celular se llama con un toque.
> - **Indicaciones de logística más visibles para el conductor.** Las de la ruta
>   y las de cada parada van en un recuadro amarillo, con franja y título
>   («Indicaciones de logística»), que ningún estado usa; respetan los saltos
>   de línea. En la parada van antes de la dirección. Con la parada plegada se
>   ve «Indicaciones», y con la ruta cerrada, «Con indicaciones».
>
> **Despliegue, en este orden:**
> 1. La migración. **Ya se aplicó en la base el 2026-10-26** (verificado: las
>    dos columnas existen, VARCHAR(40) NULL, y ninguna parada tiene teléfono
>    todavía). El archivo se borró después de correrlo; para otra base, este
>    es el SQL (se puede correr dos veces):
>    ```sql
>    ALTER TABLE rutas_paradas
>      ADD COLUMN IF NOT EXISTS entrega_telefono VARCHAR(40) NULL
>        COMMENT 'Teléfono de quien recibió (opcional)' AFTER entrega_recibe,
>      ADD COLUMN IF NOT EXISTS recogida_telefono VARCHAR(40) NULL
>        COMMENT 'Teléfono de quien entregó en la recogida (opcional)' AFTER recogida_entrega;
>    ```
>    Revertirla borra los teléfonos que ya se hayan registrado: `ALTER TABLE
>    rutas_paradas DROP COLUMN IF EXISTS recogida_telefono, DROP COLUMN IF
>    EXISTS entrega_telefono;`
> 2. appAgenda y el backend de prestadores. **No antes de la migración**: los
>    dos escriben las columnas al registrar y Prisma las lee al listar.
> 3. El frontend de prestadores, **después del backend**: con `telefono` en el
>    registro, el backend anterior responde 400 (no acepta campos que no
>    conoce). El frontend solo lo manda si el conductor lo llenó.

> **Actualización (2026-10-26): diligencias de mensajería y adiós a «Entregar y recoger».** Esta sí lleva migración.
>
> - **«Entregar y recoger» ya no es una opción.** Casi nunca la misma ruta deja
>   el equipo y lo recoge (se entrega antes del evento y se recoge después). En
>   el formulario cada parada se marca **Entregar** o **Recoger**; si en el
>   mismo viaje también recoge, se elige Entregar y se toca **«Agregar
>   recogida»**. Por dentro sigue siendo `tipo = 'entrega_recogida'`: el valor
>   se conserva (las rutas que ya lo tienen no cambian) y las reglas de las
>   fases son las mismas. El formulario sugiere una sola fase: la que ninguna
>   otra ruta cubre o, con las dos libres, Entregar (Recoger si el servicio
>   arrancó antes que la ruta). En Planeación, un clic en el servicio marca lo
>   siguiente que le falta, no las dos; para las dos se marcan las dos casillas.
> - **Diligencias de mensajería.** El conductor también hace de mensajero:
>   lleva o trae documentos y paquetes que no son de ningún servicio de la
>   agenda. En el paso 3 del formulario, **«Agregar diligencia»**: qué hay que
>   hacer (obligatorio), Entregar o Recoger, el sitio, a quién buscar, la
>   dirección (con el mismo bloque de confirmar y vincular Google Maps) e
>   indicaciones. Una ruta puede ser **solo de diligencias**.
>   - Su llave en la ruta sigue siendo `rutas_paradas.cot_id`, con el prefijo
>     `DIL-` y 10 caracteres al azar (`nuevaClaveDiligencia`, la pone el
>     formulario al agregarla). Así el orden, la bitácora, la evidencia, la cola
>     sin señal y los endpoints del conductor funcionan igual. Un servicio
>     siempre se normaliza a `COT-`, así que la llave basta para saber qué es
>     (`esClaveDiligencia`); la columna `clase` lo deja explícito.
>   - No tiene equipo: no se consulta el inventario (ni en la lista del
>     conductor, ni en el detalle de logística), no se carga, no se cuenta al
>     recogerla (`detalle` responde 400), no se le avisa nada a bodega al
>     entregarla y no se devuelve. No aparece en Planeación ni en la cobertura.
>   - Se registra igual que un servicio: quién recibió (o quién la entregó) y al
>     menos una foto o la firma; con novedad, la nota. Admite "no se pudo".
>   - Una diligencia no la termina otra ruta: si es de entregar, no muestra
>     "la recogida la hace otra ruta".
>   - Pantallas: en appAgenda va con la etiqueta «Diligencia», su sitio y a quién
>     buscar, sin bloque de equipo; la lista dice "2 servicios · 1 diligencia".
>     En el celular del conductor: lo que hay que hacer es el nombre de la
>     parada, con «Diligencia» en su línea, el sitio, "Buscar a" y **Llamar** si
>     el contacto trae un teléfono (`telefonoDe`).
>
> **Despliegue, en este orden:**
> 1. La migración. **Ya se aplicó en la base el 2026-10-26** (verificado: las
>    columnas existen y las 26 paradas que había quedaron como `servicio`, sin
>    cambiar sus datos). El archivo se borró después de correrlo; para otra
>    base, este es el SQL (se puede correr dos veces):
>    ```sql
>    ALTER TABLE rutas_paradas
>      ADD COLUMN IF NOT EXISTS clase ENUM('servicio','diligencia') NOT NULL DEFAULT 'servicio'
>        COMMENT 'servicio = COT de la agenda; diligencia = mensajería, llave DIL-' AFTER cot_id,
>      ADD COLUMN IF NOT EXISTS descripcion VARCHAR(255) NULL
>        COMMENT 'Diligencia: qué hay que hacer' AFTER clase,
>      ADD COLUMN IF NOT EXISTS contacto VARCHAR(255) NULL
>        COMMENT 'Diligencia: a quién buscar en el sitio' AFTER descripcion;
>    ```
>    Para revertirla, solo si no hay diligencias (si no, quedarían como
>    servicios sin nombre): `ALTER TABLE rutas_paradas DROP COLUMN IF EXISTS
>    contacto, DROP COLUMN IF EXISTS descripcion, DROP COLUMN IF EXISTS clase;`
> 2. appAgenda. **No antes de la migración**: escribe las columnas nuevas al
>    crear o editar una ruta.
> 3. El backend de prestadores (en el build, `prisma generate`). **No antes de
>    la migración**: su cliente de Prisma lee las columnas al listar las rutas.
> 4. Su frontend. Con el backend anterior la pantalla igual carga (sin `clase`,
>    todo es servicio), y el frontend anterior muestra una diligencia como un
>    servicio sin equipo, con su llave `DIL-…` de nombre: conviene publicarlo
>    enseguida del backend y antes de crear la primera diligencia.

> **Actualización (2026-10-14): Rutas en el celular.** Sin migración; solo cambia la pantalla de appAgenda.
>
> - **"Cómo va cada ruta" se sigue desde el celular.** Cada ruta es una tarjeta
>   (código, conductor, estado, fecha, vehículo, avance y tiempos) con botones de
>   44 px; tocarla abre el detalle, que usa todo el ancho y se cierra también
>   desde abajo. La lista abre en el mes, como en el PC, con atajos Hoy / Semana
>   / Mes, la búsqueda a la vista y el resto de filtros tras «Filtros»; el
>   resumen va en una franja. En el PC no cambia nada: desde 640 px de pantalla
>   (42rem de lista) se ve como siempre.
> - **Planeación, Cuentas de cobro y los formularios también.** Planeación:
>   pasos en una fila, fechas y "ocultar" tras «Filtros» (con un resumen de qué
>   se ve y qué se esconde), cifras en franja, entrega y recogida lado a lado y
>   la barra de "Crear ruta con esto" con botones grandes. Cuentas de cobro:
>   cada ruta de la cuenta en un renglón en vez de la tabla. Nueva/Editar ruta y
>   Registrar entrega/recogida ocupan toda la pantalla; campos de 16 px (el
>   iPhone no hace zoom) y botones de 44 px.
> - **Enlace para compartir: `/rutas`.** Abre Agenda Logística → Rutas. Sin
>   sesión pasa por el login y, al entrar, vuelve ahí (`/login?next=…`, que solo
>   acepta rutas de esta misma app: `src/lib/destino-login.ts`). Los permisos no
>   cambian: hace falta el módulo Agenda Logística.
> - El submódulo y la pestaña quedan en la URL (`?sub=rutas`,
>   `?vista=planeacion|cobros` y, en Cuentas de cobro, `?cobros=aprobadas`):
>   recargar el celular no saca de donde se estaba. Lo hace `usePestanaUrl`
>   (`src/hooks/usePestanaUrl.ts`), el mismo de las pestañas de los demás módulos.

> **Actualización (2026-10-14): eliminar una ruta con registros.** Sin migración; solo cambia appAgenda.
>
> - Antes, una ruta con entregas o recogidas registradas (o con evidencia de
>   registros que se deshicieron) no se podía eliminar. Ahora sí, pero no con un
>   clic: logística escribe **«eliminar RT-1017»** (sin importar mayúsculas ni
>   espacios de más). El diálogo dice cuánto tiene registrado y qué se pierde, y
>   el botón se habilita solo con la frase (`fraseParaEliminar` en `src/lib/rutas.ts`).
> - `DELETE /api/rutas/:id` exige la misma frase en el cuerpo:
>   `{ "confirmacion": "eliminar RT-1017" }`. Sin ella, o con otra, responde
>   **409** con la frase en `confirmacion`, y la pantalla la pide. Con ella, en
>   una sola transacción, borra las filas de `rutas_evidencias` y la ruta (las
>   paradas y la bitácora caen en cascada). Después del commit borra los
>   archivos de Storage, solo los que están bajo `Rutas/<id>/`. Si alguno falla,
>   queda huérfano en el bucket.
> - Como la bitácora se va con la ruta, el borrado queda en el log del servidor,
>   con quién lo hizo.
> - **Nunca** se elimina una ruta que esté en una cuenta de cobro del conductor,
>   aunque logística todavía no la apruebe: responde 409 con el número de la
>   cuenta. Si no, quedaría una línea cobrando una ruta que no existe. El
>   conductor primero tiene que quitarla de su cuenta. Las liquidadas siguen
>   igual (409).
> - Lo que hacía la ruta vuelve a verse **sin asignar** en la agenda y en
>   Planeación, aunque ya se haya hecho. El equipo no se mueve en Reservas.
> - Prestadores no cambia. A una ruta que ya no existe responde 404 ("Esa ruta
>   ya no está disponible."). Si el conductor tenía un registro sin enviar de
>   esa ruta, queda rechazado en la cola del celular.

> **Actualización (2026-10-13).** No hay migración: todo usa columnas que ya existen.
>
> - **"No se pudo" con motivo.** El conductor confirma y cuenta por qué. El
>   motivo es obligatorio (400 sin él) y queda en `rutas_bitacora.detalle` de la
>   entrada `parada_no_se_pudo`. Las dos apps lo devuelven en la parada como
>   `no_se_pudo_motivo` (la última marca, solo si sigue en "no se pudo") y
>   logística lo ve en el detalle de la ruta y en la bitácora.
> - **El conductor ya no cancela la ruta completa.** En `PATCH /mias/:id`,
>   `estado` solo admite `planeada`, `en_curso` y `completada`, y una ruta
>   `cancelada` responde 409 a cualquier cambio. Su pantalla nunca lo ofreció; lo
>   que no se pudo hacer se marca parada por parada.
> - **Sin `valor_pago` en el PATCH** (400 si llega): el valor va en la cuenta de
>   cobro. La columna se sigue leyendo; Nómina Conductores la sugiere.
> - **Pedir el estado en que ya está no hace nada**: no vuelve a sellar horas ni
>   escribe en la bitácora.
> - **Logística ya no deja una ruta terminada con servicios pendientes.** Si
>   deshace una fase o edita los servicios de una ruta `completada` y queda algo
>   por hacer, la ruta vuelve a `en_curso`, se borra `finalizada_at` y la
>   bitácora lo anota (`ruta_reabierta`). El conductor marca otra vez la llegada
>   a la oficina.
> - **El conteo de recogida tiene la misma regla en las dos apps**: un equipo
>   repetido es 400, un equipo que no es del servicio es 400, y la línea de un
>   equipo del servicio que ya no está afuera (bodega lo marcó devuelto mientras
>   tanto) se ignora.
> - **`/api/rutas/mias*` de appAgenda se retiró**: responde 410.
> - **Pantalla del conductor**: la siguiente parada arriba y abierta, las demás
>   en una línea; un solo botón "Ordenar paradas"; el registro se guarda como
>   borrador en el celular, con fotos y firma; la lista se refresca sola; la
>   carga del carro se revisa en una sola lista y "Iniciar ruta" pregunta si
>   falta equipo; "Llegué a la oficina" pregunta si ya se devolvió el equipo.
>   Ver [Pantallas](#pantallas) y [Equipo: cargar y devolver](#equipo-cargar-y-devolver).
>
> **Despliegue:** appAgenda cuando sea; después el backend de prestadores y,
> enseguida, su frontend. El frontend nuevo manda `motivo`, que el backend
> anterior rechaza; el frontend anterior no lo manda, y el backend nuevo le pide
> que se actualice.

> **Actualización (2026-10-13): guardar sin señal.** Esta sí lleva migración.
>
> - **Sin señal, el conductor registra igual.** La entrega o la recogida queda
>   en una cola en su celular (IndexedDB), con fotos y firma, y la parada se ve
>   registrada y marcada "Pendiente de enviar". Sale sola cuando vuelve la
>   señal, en el orden en que se guardó (una recogida nunca antes de su entrega).
>   Si la señal se cae durante el envío, el registro también va a la cola.
> - **Un registro no se aplica dos veces.** Cada uno lleva `registro_id` (un
>   UUID que pone el celular). Prestadores lo guarda en la entrada de la
>   bitácora del registro (`rutas_bitacora.registro_id`). Si el mismo registro
>   llega otra vez (el celular no supo si había llegado), no se registra de
>   nuevo, no se suben sus fotos, y la respuesta trae `repetido: true`. Se
>   revisa antes de subir nada y otra vez dentro de la transacción.
> - **La hora es la del registro, no la de llegada.** Lo que llega tarde trae
>   `registrado_at` (la hora del celular al guardarlo), y esa queda en
>   `entrega_at`/`recogida_at`, acotada: no antes del inicio de la ruta (ni, en
>   la recogida, antes de la entrega) ni después de la hora del servidor. La
>   firma de ese registro se acota igual. La bitácora queda con la hora de
>   llegada y dice "Sin señal: se registró el … y llegó después". Sin
>   `registrado_at` todo sigue como antes: hora del servidor.
> - **Lo que el servidor rechaza** (otro ya lo registró, la parada quedó en "no
>   se pudo"…) no se reintenta solo: el conductor lo ve en la parada y lo
>   corrige o lo descarta. "Llegué a la oficina" espera a que salga todo.
> - Una falla de Storage al subir las fotos ahora responde **503** (antes 400),
>   para que el registro se reintente solo.
>
> **Despliegue, en este orden:**
> 1. Con respaldo, `npx tsx scripts/migrate-rutas-sin-senal.ts` (agrega
>    `rutas_bitacora.registro_id`, nula, y un índice; no cambia datos; idempotente).
> 2. El backend de prestadores. **No antes de la migración**: su cliente de
>    Prisma ya conoce la columna y falla al escribir en la bitácora si no existe.
> 3. Enseguida, su frontend: manda `registro_id` y `registrado_at`, que el
>    backend anterior rechaza.
>
> appAgenda no cambia de código: lee `entrega_at`/`recogida_at` como siempre.

## La idea

Cada servicio (parada) tiene dos momentos:

1. **Entrega.** El equipo se deja en el sitio antes del evento.
2. **Recogida.** El equipo se recoge después del evento y vuelve a bodega.

Logística decide, parada por parada, qué hace **esa** ruta (`tipo`):

| `tipo` | La ruta… |
|---|---|
| `entrega` | entrega; otra ruta hace la recogida (lo normal) |
| `recogida` | recoge; otra ruta hizo la entrega (lo normal) |
| `entrega_recogida` | entrega y después recoge, en el mismo viaje. Casi nunca pasa: en el formulario se elige Entregar y se le agrega la recogida (ver la actualización del 2026-10-26) |

Así, por ejemplo, un conductor deja el equipo el viernes y otro lo recoge el lunes.

Una parada también puede ser una **diligencia de mensajería** (`clase = 'diligencia'`,
llave `DIL-…`): algo que el conductor lleva o trae y que no es de ningún
servicio de la agenda. Tiene las mismas fases, sin equipo.

El conductor registra cada momento desde su celular con:

- quién recibió o quién devolvió el equipo,
- fotos (hasta 6),
- firma,
- notas.

Cuando algo no cuadra, lo registra como **novedad**. En la recogida cuenta lo que
volvió; si falta algo, la recogida queda con novedad automáticamente.

## Flujo completo

```text
Logística (appAgenda)                      Conductor (prestadores)
─────────────────────                      ───────────────────────
Planeación: ve qué entregas y
recogidas faltan por asignar
      │
Crea la ruta: servicios + tipo  ───────►  Ve la ruta y la ordena
                                          En bodega: "Cargué todo el equipo"
                                             (reserva confirmada → entregada)
                                          En el sitio: Registrar entrega
                                             (quién recibe, fotos, firma)
Ve el avance en vivo (30 s),     ◄───────  Después del evento: Registrar recogida
la evidencia y la bitácora                   (conteo de equipo, fotos, firma)
Reservas: "Llegó a la oficina ·  ◄───────  "Llegué a la oficina" (puede ser otro día)
por confirmar"; bodega confirma              y deja el equipo en bodega
la devolución (entregada → devuelta)
Si hace falta: registra una fase
a nombre del conductor, o la
deshace con motivo                         Arma su cuenta de cobro (Nómina
      │                                   Conductores) con el valor de cada ruta
Rutas → Cuentas de cobro: la      ◄───────
aprueba; sus rutas quedan
liquidadas y la cuenta pasa al
módulo de Cuentas de cobro,
pendiente
      │
Cuentas de cobro (Aprobación):
aprobación final y pago
```

## Modelo de datos

La migración está en `scripts/migrate-rutas-entrega-recogida.ts`. Es idempotente
y solo agrega columnas y tablas.

### Columnas nuevas en `rutas_paradas`

| Columna | Tipo | Notas |
|---|---|---|
| `clase` | ENUM `servicio` · `diligencia` | Migración del 2026-10-26 (el SQL está en esa actualización, arriba). Diligencia: llave `DIL-…` en `cot_id` |
| `descripcion` | VARCHAR(255) | Diligencia: qué hay que hacer. NULL en los servicios |
| `contacto` | VARCHAR(255) | Diligencia: a quién buscar en el sitio |
| `tipo` | ENUM `entrega_recogida` · `entrega` · `recogida` | Lo pone logística |
| `entrega_estado` | ENUM `pendiente` · `hecha` · `novedad` | |
| `entrega_at` | DATETIME **UTC** | Hora del servidor. Si se guardó sin señal y llegó después, la del celular, acotada (ver arriba). Igual `recogida_at` |
| `entrega_recibe` | VARCHAR(255) | Quién recibió |
| `entrega_telefono` | VARCHAR(40) | Su teléfono, opcional (migración del 2026-10-26, segunda parte; el SQL está en esa actualización, arriba). Igual `recogida_telefono` |
| `entrega_notas` | TEXT | |
| `entrega_por` | VARCHAR(255) | `conductor:<contact_id>` o `logistica:<email>` |
| `recogida_estado` | ENUM `pendiente` · `hecha` · `novedad` | |
| `recogida_at` | DATETIME **UTC** | |
| `recogida_entrega` | VARCHAR(255) | Quién devolvió el equipo |
| `recogida_notas` | TEXT | |
| `recogida_por` | VARCHAR(255) | |
| `recogida_detalle` | TEXT (JSON) | `[{reservaId, nombre, esperado, recogido}]` |

`rutas_paradas.estado` se conserva, pero ya no se marca a mano como `completada`:
se deriva de las fases.

- `cancelada`: es el "no se pudo" del conductor. Solo se puede marcar si no hay
  nada registrado, y ninguna fase lo pisa. Va con su motivo, que queda en la
  bitácora (`parada_no_se_pudo`, en `detalle`).
- `completada`: todas las fases que le tocan según `tipo` dejaron de estar pendientes.
- `pendiente`: en cualquier otro caso.

### Columnas nuevas en `rutas`

`iniciada_at` y `finalizada_at`, DATETIME en UTC. Las sella el servidor (su
reloj, no el del celular) y las pantallas las muestran en hora de Colombia:

- `iniciada_at` cuando el conductor presiona **Iniciar ruta** (`en_curso`).
  Volver de `completada` a `en_curso` conserva la primera hora de inicio.
- `finalizada_at` cuando presiona **Llegué a la oficina** (`completada`; antes el
  botón se llamaba "Terminar ruta"). Es la hora de llegada a la oficina, que
  puede ser al otro día. Volver a `en_curso` la borra y se sella de nuevo la
  próxima vez.
- Volver a `planeada` ("Inicié por error") borra las dos. Solo se puede si la
  ruta no tiene nada registrado.
- Si logística registra una fase en una ruta que el conductor no ha iniciado,
  la ruta se inicia con la hora de ese registro (queda en la bitácora que fue
  logística).

**Tiempo de la ruta y desplazamientos** (se calculan, no se guardan):

- Cada entrega, recogida o "no se pudo" es una visita, con su hora. La del
  "no se pudo" sale de la bitácora (`parada_no_se_pudo`, la última).
- **Servicios** = del inicio a la última visita ("Servicios 8 h 35 min").
- **Jornada** = del inicio a la llegada a la oficina (`finalizada_at`): suma el
  regreso y la entrega del equipo. Solo sale cuando el conductor marcó la
  llegada. Si llegó al otro día, la jornada lo refleja tal cual (la hora de
  llegada muestra la fecha). Es el mismo total de la cuenta de cobro en
  prestadores (`nomina-conductores/tiemposRuta.ts`).
- **Desplazamiento** = de una visita (o del inicio) a la siguiente. Incluye lo
  que tarda en el sitio antes de registrar.
- Mientras le queden servicios, el tiempo sigue corriendo ("Lleva…"). Hecho el
  último, se detiene aunque no haya llegado a la oficina.
- appAgenda lo calcula en `recorridoDeRuta` (`rutas/types.ts`) y prestadores en
  `finDeServicios` (`frontend/src/utils/rutasFases.ts`): la misma regla en las dos.

**Valor y pago de la ruta** (ya no hay cortes quincenales):

- El conductor no digita valor en la ruta. Lo pone línea por línea en su cuenta
  de cobro, al armarla en Nómina Conductores. Se guarda en la cuenta
  (`app_fd_cuenta_cobro` / `app_fd_con_cuentas_cobro`, tipo `NOMINA_CONDUCTORES`),
  no en `rutas.valor_pago`.
- La cuenta llega a Agenda Logística → Rutas → **Cuentas de cobro**, una por una,
  y se aprueba en dos pasos: primero logística, después la aprobación final en
  **Cuentas de cobro (Aprobación)**. Hasta que logística la apruebe **no
  aparece** en el módulo de Cuentas de cobro (`sqlVisibleEnCuentasDeCobro`).
- **Aprobar** en logística (`POST /api/rutas/cuentas-cobro/:id/aprobacion`), en
  una sola transacción:
  - guarda la aprobación en `rutas_cobros_aprobados` (quién y cuándo). La cuenta
    aparece en Cuentas de cobro **pendiente** (`c_cc_status` no se toca) y el
    conductor ya no la puede editar;
  - deja sus rutas en `estado_pago = 'liquidada'`: ninguna de las dos apps deja
    modificarlas;
  - lo anota en la bitácora de cada ruta.
  No se aprueba si alguna de sus rutas ya no está completada.
- **Aprobación final**: la de siempre del módulo de Cuentas de cobro
  (`c_cc_status = 'true'`); de ahí sigue el pago.
- **Quitar aprobación** de logística (`DELETE` del mismo endpoint) solo mientras
  la cuenta no tenga la aprobación final ni esté pagada; sale de Cuentas de
  cobro y las rutas vuelven a `pendiente`.
- La lógica está en `src/lib/rutas-cobros.ts`. La tabla `rutas_cortes` y la
  columna `rutas.corte_id` quedan en la base sin uso.

### Tabla nueva: `rutas_cobros_aprobados`

La aprobación de logística de cada cuenta de cobro de conductor. La crea
`scripts/migrate-rutas-cobros-aprobados.ts` (idempotente; `--revertir` la borra
si está vacía).

| Columna | Tipo | Notas |
|---|---|---|
| `cuenta_id` | VARCHAR(255), PK | `app_fd_cuenta_cobro.id`, con su mismo collation (`utf8mb3_general_ci`) |
| `aprobada_at` | DATETIME **UTC** | |
| `aprobada_por` | VARCHAR(255) | Correo de quien aprobó |
| `aprobada_por_nombre` | VARCHAR(255) | |

Va aparte de la cuenta porque las tablas de Joget son MyISAM: así se escribe en
la misma transacción que las rutas, y no se mezcla con `c_cc_status`, que es la
aprobación final. Prestadores la lee para no dejar editar la cuenta.

### Columna nueva en `rutas_evidencias`: `capturada_at`

DATETIME en UTC, solo en la fila de la **firma**: cuándo se firmó. La hora la
pone el dispositivo donde firmaron (el último trazo), porque el registro puede
tardar en enviarse. El servidor la acepta si está entre 24 h antes y 5 min
después de su propia hora; si no llega o el reloj del celular está desfasado,
usa la hora en que llegó el registro. Las dos apps aplican la misma regla.

### Tablas nuevas

- **`rutas_evidencias`**: una fila por foto o firma, con su URL y su ruta en Storage.
  - Al deshacer una fase la evidencia **no se borra**: se marca `anulada_at`.
  - No tiene `ON DELETE CASCADE`. Las dos apps impiden borrar una parada con
    evidencia, y la base lo frena como última línea de defensa. Una ruta con
    evidencia solo la borra logística, escribiendo la frase de confirmación: ahí
    appAgenda borra esas filas a la vista, en la misma transacción, y los
    archivos después del commit (ver la actualización del 2026-10-14).
- **`rutas_bitacora`**: quién hizo qué y cuándo, desde cualquiera de las dos apps.
  - `registro_id` (VARCHAR(64), nula; `scripts/migrate-rutas-sin-senal.ts`): el
    identificador que pone el celular a un registro de entrega o recogida. Va en
    la entrada de ese registro y nunca se borra, así que un reenvío no lo vuelve
    a aplicar aunque después lo hayan deshecho. Índice `(ruta_id, registro_id)`.
    appAgenda no lo escribe: logística registra con señal.

### Concurrencia

Las dos apps escriben en las mismas filas, así que:

- las transacciones bloquean siempre **primero la ruta y después sus paradas**
  (`FOR UPDATE`), en el mismo orden en appAgenda y en prestadores;
- las escrituras de fases y del "no se pudo" llevan una condición sobre el
  estado que se leyó;
- si MySQL igual cancela una transacción por interbloqueo o espera vencida,
  las dos apps responden **409** con "intenta de nuevo", no un 500.

### Por qué UTC

appAgenda (mysql2, con la zona del pool en `-05:00`) y prestadores (Prisma, que
asume UTC) interpretan las horas de forma distinta. Por eso:

- se escriben siempre con `UTC_TIMESTAMP()` o `new Date()` en el servidor (la
  excepción es un registro que llega tarde por falta de señal: trae su hora en
  ISO y prestadores la guarda en UTC, acotada);
- appAgenda las lee con `DATE_FORMAT(..., '%Y-%m-%dT%H:%i:%sZ')`.

Así las dos apps muestran la misma hora.

## Reglas para registrar una fase

Son iguales en las dos apps. El servidor responde **409** si:

- la ruta está liquidada o pagada (`estado_pago <> 'pendiente'` o `corte_id`), o está `cancelada`;
- **solo el conductor:** la ruta no está `en_curso` ("Primero inicia la ruta."
  o "La ruta ya está terminada…"). Aplica a registrar, deshacer, "no se pudo" y
  su deshacer. Ordenar las paradas sí se puede antes de iniciar;
- la fase no le toca a esta ruta según `tipo`;
- la parada está en "no se pudo";
- la fase ya estaba registrada. La escritura lleva una condición sobre el estado
  leído, así que un doble toque o dos pestañas no registran dos veces;
- es la recogida, el `tipo` es `entrega_recogida` y la entrega sigue pendiente.

El servidor responde **400** si falta la evidencia mínima.

Antes de todo eso, en prestadores: si el registro trae un `registro_id` que ya
está en la bitácora de la ruta, no se aplica otra vez y responde con la ruta
como quedó y `repetido: true` (ver "guardar sin señal" arriba).

| Quién registra | Entrega `hecha` | Recogida `hecha` | Resultado `novedad` |
|---|---|---|---|
| Conductor | Nombre de quien recibe **y** al menos una foto o la firma | Nada obligatorio (desde el 2026-10-26) | Nota obligatoria |
| Logística (a nombre del conductor) | Foto, firma **o** una nota que explique cómo se confirmó | Nada obligatorio | Nota obligatoria |

El teléfono de quien recibe o entrega es opcional en las dos fases; si llega,
tiene que tener de 7 a 15 dígitos (400 si no).

Además, al registrar:

- **Registro de logística en una ruta sin iniciar:** la ruta pasa a `en_curso`
  con la hora de ese registro. El conductor, en cambio, tiene que iniciarla.
- **Firma:** su fila en `rutas_evidencias` guarda `capturada_at` (ver arriba).
- **Recogida:** el nombre de cada equipo y cuánto salió se toman del inventario
  (Firestore); el conductor solo manda cuántos volvieron. Esto aplica en las
  dos apps. Si algo volvió incompleto, la recogida queda como `novedad`.
- **Recogida sin conteo:** si hay equipo afuera y la pantalla no pudo mostrarlo
  para contarlo (el inventario no cargó), la recogida queda como `novedad` y
  exige una nota. No se da por hecho que todo volvió.
- **Entrega registrada por el conductor** (hecha o con novedad): el equipo del
  servicio salió de bodega. Lo que seguía en `confirmada` pasa a `entregada` a
  través de `PATCH /api/inventario/reservas/:id`, con su entrada en la
  bitácora de bodega.
  - Si eso falla, la entrega **no** se deshace: el conductor recibe un aviso.
  - Desde appAgenda no se hace este paso; logística lo mueve en Reservas.

Reglas para **deshacer**:

- La fase vuelve a `pendiente` y su evidencia queda anulada.
- Se exige un motivo, que queda en la bitácora.
- La entrega no se deshace con la recogida ya registrada: primero se deshace la recogida.
- Si logística deshace algo en una ruta `completada`, la ruta vuelve a
  `en_curso` y se borra la llegada a la oficina (`ruta_reabierta` en la
  bitácora). El conductor solo deshace con la ruta en curso.

Reglas para **iniciar y terminar** la ruta (el conductor, en `PATCH /mias/:id`
de las dos apps):

- **Terminar** (`completada`) solo desde `en_curso` y con **todas** las paradas
  resueltas: entregadas/recogidas según su tipo, o en "no se pudo". Si falta
  alguna responde 409 "Te faltan N servicios por registrar antes de terminar
  la ruta.". Se revisa después de aplicar los cambios de paradas del mismo pedido.
- **Volver a `planeada`** solo sin fases registradas ni "no se pudo" (409).
- Cambiar al mismo estado en que ya está no hace nada: no vuelve a sellar horas.
- **Cancelar la ruta completa no es del conductor**: `estado` no admite
  `cancelada` (400), y una ruta cancelada responde 409 a cualquier cambio.
- **"No se pudo"** (`paradas[].estado = 'cancelada'`) exige `paradas[].motivo`
  (400 sin él). Deshacerlo (`pendiente`) no lo pide.

Reglas al **editar la ruta** desde logística (`PUT /api/rutas/:id`):

- No se puede quitar un servicio con fases o evidencia registradas (409).
- No se le puede cambiar el `tipo` de forma que desaparezca una fase ya hecha (409).
- Tampoco se le puede agregar la entrega a un servicio con la recogida ya
  registrada (quedaría una recogida antes de su entrega) (409).
- Si la ruta estaba `completada` y el cambio le deja algo por hacer (un
  servicio nuevo, o uno que ahora también recoge), vuelve a `en_curso`, igual
  que al deshacer.
- `DELETE /api/rutas/:id` responde 409 si la ruta tiene fases o evidencia y no
  llega `{ "confirmacion": "eliminar RT-…" }`, y siempre si está en una cuenta de
  cobro del conductor o liquidada.

## Equipo: cargar y devolver

Los estados de `inventario_reservas` no cambian. Lo que cambia es cuándo los
ofrece la pantalla del conductor:

- **Cargar**: solo el equipo de paradas que la ruta todavía tiene que entregar.
  La casilla de cada equipo es la verificación del conductor en esa ruta:
  arranca sin marcar aunque bodega ya lo haya despachado, y la marca él, uno
  por uno, al subirlo al carro. Se guarda en su teléfono, por ruta.
  - Si al marcarlo la reserva seguía `confirmada`, pasa a `entregada`.
  - Desmarcarlo la devuelve a `confirmada` solo si fue esa marca la que la movió.
  - No hay botón para cargar todo de una vez.
  - **Toda la carga junta** (2026-10-13): en "Antes de salir", "Equipo
    cargado: 5 de 8" y **Revisar carga**, con todo el equipo de la ruta por
    parada y las mismas casillas. El conteo es sobre lo que se puede cargar
    (confirmado o ya despachado); lo que bodega no ha confirmado se avisa
    aparte. **Iniciar ruta** con algo sin marcar, sin confirmar o sin
    inventario pregunta "¿Salir igual?" antes de sellar la hora de inicio.
    `cargaDeRuta` en `frontend/src/utils/rutasFases.ts`.
- **Devolver** (`entregada → devuelta`) **lo confirma bodega, no el
  conductor** (2026-10-30). En prestadores ya no hay botón «Devolví el equipo» ni
  la pregunta «¿Ya devolviste el equipo?»: **Llegué a la oficina** cierra la ruta
  sin preguntar, y si recogió equipo, la tarjeta y el aviso le dicen que lo
  entregue en bodega. El backend de prestadores solo acepta `entregada` y
  `confirmada` en `PATCH /equipos/:reservaId` (`devuelta` responde 400).
  - En appAgenda → Reservas → *Fuera de bodega*, el equipo de una recogida cuya
    ruta ya llegó a la oficina aparece solo como *"Llegó a la oficina · por
    confirmar"*, y bodega lo confirma (en lote lo que volvió completo, o línea
    por línea). Lo que volvió incompleto en el conteo no entra en el lote: lo
    revisa y lo cierra logística. Lo lee `POST /api/rutas/llegadas { cots }` →
    `{ llegadas: { [cot]: { ruta_id, codigo, conductor_nombre, finalizada_at,
    recogida_at, recogida_estado, detalle } } }`: la recogida registrada más
    reciente de una ruta con `finalizada_at`.
  - Despliegue: primero el frontend de prestadores (deja de ofrecer la
    devolución) y después su backend (deja de aceptarla). Al revés, quien tenga
    la versión anterior y responda «Sí, ya lo devolví» recibe el error y la ruta
    no se cierra hasta que elija «Todavía no».
- En una parada de **solo entrega**, el equipo se queda donde el cliente: no se
  ofrece devolverlo.
- **Color de las canastas** (2026-10-13): en el inventario cada canasta se
  reconoce por su color, que va en el nombre de la unidad ("03 Canasta Azul",
  "18 Canasta Azul Rey", "20 Canasta Verde , Rojo"). Las dos pantallas de rutas
  lo leen de `unidadNombres` y pintan un punto de color junto al nombre:
  - appAgenda: en el equipo de cada parada del detalle y en Planeación;
  - prestadores: en la línea plegada de cada parada con algo por hacer (sin
    abrirla), en el equipo de la parada, en "Revisar carga", en el registro (lo
    que se deja y el conteo de la recogida) y en las preguntas de salir y de
    devolver.
  No hay campo nuevo: si bodega renombra una canasta, el color cambia solo.
  Una unidad sin asignar no tiene color todavía. La tabla de colores está en
  `src/lib/colores-canasta.ts` (appAgenda) y en
  `frontend/src/utils/coloresCanasta.ts` (prestadores): un color nuevo, o un
  ajuste del tono, se hace en las dos.

## Endpoints

### Prestadores (backend NestJS, `/api/pp-rutas`, con la sesión del conductor)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/mias` | Rutas del conductor, ahora con `tipo`, `entrega`, `recogida` (con sus evidencias vigentes), `iniciada_at`, `finalizada_at`, y en cada parada `no_se_pudo_at`, `no_se_pudo_motivo`, `clase`, `descripcion` y `contacto` (una diligencia trae `equipos: []`) |
| PATCH | `/mias/:id` | `estado` (`planeada`, `en_curso` o `completada`), `orden` y `paradas[]` (`{ cot_id, estado, motivo }`). En `paradas[].estado` no se acepta `completada` (400) ni `cancelada` sobre una parada con fases registradas (409); `cancelada` exige `motivo` (400). Sin `valor_pago` (400). Ruta cancelada: 409. Iniciar y terminar siguen las reglas de arriba |
| POST | `/mias/:id/paradas/:cotId/:fase` | multipart: `resultado`, `persona`, `telefono` (opcional), `notas`, `detalle` (JSON, solo recogida), `fotos[]` (≤6, ≤8 MB), `firma`, `firma_at` (ISO 8601), `registro_id` (UUID del celular) y, si se guardó sin señal, `registrado_at` (ISO 8601). → `{ ruta, avisos, repetido }`. Las evidencias traen `capturada_at`. Si Storage falla, 503 |
| DELETE | `/mias/:id/paradas/:cotId/:fase` | `{ motivo }` → `{ ruta, avisos: [] }` |
| PATCH | `/equipos/:reservaId` | Solo `entregada` (cargué el equipo) o `confirmada` (deshacer esa marca). `devuelta` responde 400 desde 2026-10-30: la devolución la confirma bodega |

Las fotos se suben al bucket de Firebase de prestadores, en
`Rutas/<rutaId>/<cot>/<fase>/…`. Cada archivo lleva su propio token de descarga
aleatorio: la URL abre sin iniciar sesión (logística la ve desde appAgenda),
pero no se puede adivinar. Se valida el tipo real del archivo por sus primeros
bytes (JPEG, PNG o WEBP).

### appAgenda (Next.js, con la sesión del panel y el módulo `agenda-logistica`)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/rutas` · `/api/rutas/:id` | Como antes, ahora con las fases de cada parada |
| PUT | `/api/rutas/:id` | Como antes, con las protecciones de arriba |
| DELETE | `/api/rutas/:id` | Cuerpo opcional `{ confirmacion }`: obligatorio si la ruta tiene fases o evidencia (409 con la frase en `confirmacion`). Con él, borra también la evidencia y sus archivos |
| GET | `/api/rutas/:id/seguimiento` | Evidencias por servicio (con `capturada_at` en la firma) y bitácora de la ruta |
| POST | `/api/rutas/cobertura` | `{ cots, excluirRutaId }` → qué ruta hace la entrega y la recogida de cada servicio |
| POST | `/api/rutas/llegadas` | `{ cots }` → por servicio, la recogida registrada por una ruta que ya llegó a la oficina (para *Fuera de bodega*) |
| POST | `/api/rutas/:id/paradas/:cot/:fase` | Logística registra a nombre del conductor. multipart: `resultado`, `persona`, `telefono` (opcional), `notas`, `detalle` (JSON, solo recogida), `fotos[]`, `firma`, `firma_at`. Los archivos los sube el servidor |
| DELETE | `/api/rutas/:id/paradas/:cot/:fase` | `{ motivo }`: deshace la fase |
| GET | `/api/rutas/conductores` | Contactos con `c_role = 'Conductores'` |
| POST | `/api/rutas/conductores` | Crea un conductor (ver "Alta de conductores desde Rutas"). `{ nombre, apellidos, documento, correo, celular, direccion, departamento, ciudad }` → 201 con `{ conductor, alegra, acceso, avisos }`; 200 con `yaEraConductor` si ya lo era y solo se completó; 400 con `errores` por campo; 409 si choca con una ficha; 502 si falla Alegra o Firebase |

### Alta de conductores desde Rutas (2026-10-15)

Logística crea conductores en Rutas («Nuevo conductor» en la cabecera, o junto
al campo Conductor de «Nueva ruta», que lo deja elegido). La lógica está en
`src/lib/alta-conductor.ts` y las reglas de los campos en
`src/lib/nuevo-conductor.ts` (las comparten el formulario y el endpoint).

Para que el conductor entre a Prestadores y vea Rutas hacen falta cuatro cosas,
y el alta las deja todas, en este orden:

1. Contacto en Alegra: si ya hay **uno** con ese documento se reutiliza sin
   modificarlo; si hay varios, 409; si no hay, se crea como en Contactos
   Prestadores (proveedor, NIT con DV).
2. Usuario en Firebase (proyecto del login de Prestadores): correo + documento
   como contraseña. Si el correo ya tenía usuario, no se toca su contraseña.
3. Fila en `app_fd_0_2_1_habilidades` con `c_conductor = 'si'`: sin ella
   `pp-abilities` responde 404 y el login de Prestadores se corta.
4. Ficha en `app_fd_alegra_contacts` con `c_role = 'Conductores'`, id = id de Alegra.

La ficha va de última: las tablas son MyISAM, y si algo falla antes no queda
nadie habilitado a medias; al reintentar se reutilizan Alegra y Firebase.

Antes de tocar nada se revisa la base (incluida la papelera):

- **El correo no puede ser de otra ficha.** `pp-abilities` busca la ficha por
  correo con `findFirst`, sin filtrar la papelera ni ordenar.
- **Una ficha existente no se vuelve conductor desde Rutas.** Cambiar el rol le
  quita a la persona Calendario, Informes y Cuentas de cobro en Prestadores; eso
  se hace en Contactos Prestadores. Si ya es conductor con ese mismo correo, solo
  se completa lo que le falte (la habilidad y el usuario).
- No se crea usuario en Sistevot: el conductor no lo usa.

Sobre la autenticación:

- **Todos** los endpoints de `/api/rutas*` exigen el ID token de Firebase del
  usuario del panel (`src/lib/auth-panel.ts`) y que tenga el módulo
  `agenda-logistica` o sea administrador. Esto incluye rutas, conductores,
  equipos, cortes, seguimiento y cobertura. Antes respondían sin sesión y
  ahora traen datos personales (quién recibió, notas).
  - Excepción: `/api/rutas/mias*` sigue con su propia autenticación de conductor.
  - El cliente los llama con `fetchPanel` (`src/lib/fetch-panel.ts`).
  - El token se verifica contra el proyecto de appAgenda (`appagendaAuth`): es el dueño de la
    llave web y del authDomain del panel, aunque `NEXT_PUBLIC_FIREBASE_PROJECT_ID` diga otro.
- Solo se pintan como imagen o enlace las URLs de Firebase Storage que estén
  bajo `Rutas/`.
- `por` (que trae el correo del personal de logística) no se le muestra al conductor.

## Pantallas

**appAgenda → Agenda Logística**

- **Agenda:** cada servicio muestra si su entrega y su recogida están sin
  asignar, asignadas, hechas o con novedad (tarjetas y columna "Ruta" en la lista).
- **Rutas → Planeación** (pestaña nueva):
  - servicios del rango con equipo o conductor, agrupados por día;
  - para cada uno, qué ruta tiene la entrega y cuál la recogida;
  - se marcan las fases y "Crear ruta con esto" abre el formulario lleno.
- **Rutas → formulario:**
  - por parada se elige Entregar o Recoger; si también recoge en el mismo
    viaje, Entregar y «Agregar recogida»;
  - «Agregar diligencia» para lo que no es de la agenda (ver la actualización
    del 2026-10-26);
  - avisa si otra ruta ya tiene esa fase y sugiere la que falta;
  - por servicio se confirma o se corrige la dirección y se puede vincular la
    ubicación de Google Maps (ver [`rutas-direccion-mapa.md`](./rutas-direccion-mapa.md)).
- **Rutas → lista:**
  - cada conductor tiene su color: franja a la izquierda de la tarjeta y círculo
    con sus iniciales, el mismo en todas sus rutas. Arriba de la lista, «Cada
    conductor tiene su color» muestra los conductores del rango con cuántas rutas
    tienen; tocar uno filtra por él (2026-10-30). El color sale del orden de los
    conductores por id (`components/ColorConductor.tsx`, 16 colores), así que no
    cambia al mover las fechas ni al crear un conductor nuevo;
  - avance por ruta (entregas, recogidas, novedades, "no se pudo");
  - inicio, último servicio, tiempo de los servicios ("Servicios 8 h 35 min",
    hasta el último servicio), llegada a la oficina y jornada ("Jornada 9 h 10
    min", hasta la llegada), o "Falta llegar a la oficina"; con
    servicios por hacer, "Lleva 2 h 05 min", que avanza solo. Todo en hora de
    Colombia;
  - ya no tiene columna de valor: el valor va en la cuenta de cobro;
  - se refresca sola cada 30 segundos.
- **Rutas → detalle:**
  - por parada: la entrega y la recogida con hora, quién recibió o devolvió,
    a qué hora firmó, notas, faltantes, fotos y firma;
  - en un "no se pudo", el motivo que dio el conductor y la hora;
  - **Recorrido y desplazamientos:** las visitas en orden de hora, el
    desplazamiento entre una y otra, el tiempo de la ruta y, aparte, la llegada a
    la oficina; con la ruta en curso, "En camino" desde el último registro;
  - bitácora de la ruta;
  - "Registrar" y "Deshacer" para logística.
- **Rutas → Cuentas de cobro** (antes "Cortes quincenales"):
  - las cuentas de cobro de los conductores, por aprobar y aprobadas;
  - por cuenta: sus rutas con fechas, servicios, tiempo de la ruta, estado y
    valor, y las observaciones del conductor;
  - las aprobadas muestran en qué va la aprobación final: pendiente, aprobada
    en Cuentas de cobro o pagada;
  - "Aprobar y pasar a Cuentas de cobro", y "Quitar aprobación" mientras no
    tenga la aprobación final ni esté pagada.

**Prestadores → Mis rutas**

- Arriba, **Iniciar ruta**. Mientras no la inicie, los botones de registrar
  están deshabilitados ("Inicia la ruta para registrar") y no aparecen "No se
  pudo" ni los de deshacer. Si la inició por error y no ha registrado nada,
  "Inicié por error, volver a por empezar".
- En la cabecera de la ruta: inicio, último servicio, tiempo de la ruta y
  llegada a la oficina, en hora de Colombia. Ya no muestra ni pide valor: el
  valor se pone en la cuenta de cobro.
- **Una parada a la vez:** la **siguiente parada** va arriba, abierta y con su
  etiqueta; las demás, en una línea (qué falta o cómo quedó, cuánto equipo va
  cargado) que se abre al tocarla, de a una. Abajo, "Después" y "Terminadas".
  - La siguiente es la primera del recorrido sin nada registrado; si ya no hay,
    la primera entregada que espera la recogida (`organizarParadas` en
    `frontend/src/utils/rutasFases.ts`).
  - Registrada una parada, se abre sola la que sigue.
- **Ordenar paradas:** un solo botón abre la lista de lo que falta con
  Subir/Bajar (antes había Subir/Bajar en cada parada). Lo entregado que
  espera la recogida se ordena aparte, al final. Al guardar, lo ya resuelto
  queda primero en el recorrido.
- **"No se pudo"** pide confirmación y el motivo, con opciones de un toque
  ("No había nadie para recibir"…). La parada muestra el motivo.
- La lista se **refresca sola**: cada minuto con una ruta en curso, y al volver
  a la pantalla o al regresar la señal. No interrumpe lo que el conductor tiene
  abierto ni pisa lo que está guardando.
- Por parada, el botón de lo que sigue: **Registrar entrega**, luego **Registrar recogida**.
- El diálogo de registro:
  - "Todo bien" / "Hubo una novedad";
  - quién recibe;
  - fotos con la cámara o desde la galería (se comprimen a 1600 px y se les
    quitan los metadatos GPS);
  - firma con el dedo;
  - conteo de equipo en la recogida;
  - lo que se va llenando se guarda como **borrador en el celular**
    (IndexedDB), con las fotos y la firma: si se cierra la ventana o el
    celular recarga la página al abrir la cámara, al volver a abrir el registro
    se recupera ("Empezar de nuevo" lo descarta). La parada avisa "Registro a
    medio llenar". Se borra al guardar, cuando la fase ya no está pendiente, o a
    los 3 días.
- **Guardar sin señal:** sin conexión el botón dice "Guardar sin señal" y el
  registro queda en la cola del celular. Mientras tanto:
  - la parada se ve registrada, con "Pendiente de enviar", y se sigue con la
    siguiente (también se puede registrar la recogida de esa misma parada);
  - en lugar de "Deshacer" está "Corregir": vuelve al formulario con todo lo
    que tenía, y al guardarlo otra vez sale (o vuelve a la cola);
  - arriba, "N registros sin enviar" y, con señal, "Enviar ahora". Sale solo
    al volver la señal, al volver a la pantalla y cada 30 segundos;
  - si el servidor lo rechaza, la parada dice "No se pudo enviar" y por qué,
    con "Corregir" (si la fase sigue por hacer) y "Descartar";
  - "Llegué a la oficina" espera a que todo haya salido.
  "No se pudo", iniciar, terminar y marcar equipo siguen necesitando señal.
- **Abrir en Google Maps** en cada parada, y "Dirección confirmada por
  logística" cuando aplica (ver [`rutas-direccion-mapa.md`](./rutas-direccion-mapa.md)).
- La carga se verifica equipo por equipo —en cada parada o toda junta en
  **Revisar carga**—, con las reglas de arriba. Iniciar con equipo sin cargar
  pregunta antes. La devolución no se marca aquí: al cerrar, la ruta solo le
  recuerda que entregue en bodega lo que recogió, y bodega la confirma en
  appAgenda (2026-10-30).
- **Llegué a la oficina** (antes "Terminar ruta") cierra la ruta y sella la
  hora de llegada. Queda deshabilitado mientras falte algún servicio por
  registrar ("Te faltan N servicios…"). Ya no existe "Terminar igual".
- En la entrega o recogida registrada se ve "Firmó: <hora>".

## Despliegue (en este orden)

1. **Correr la migración** contra la base, con un respaldo previo:
   ```bash
   npx tsx scripts/migrate-rutas-entrega-recogida.ts
   ```
   Solo agrega columnas y tablas, así que el código actual de las dos apps sigue
   funcionando después de correrla. Las paradas que ya estaban completadas se
   marcan como entregadas y recogidas.
2. **Desplegar appAgenda.** El código nuevo lee las columnas nuevas y falla si
   la migración no corrió.
3. **Desplegar el backend de prestadores.** El cliente de Prisma ya viene
   regenerado con el esquema nuevo; en el build, `prisma generate`.
4. **Desplegar el frontend de prestadores.** Va después del backend. Si llega
   a publicarse antes, la pantalla igual carga: normaliza las paradas sin
   `entrega`/`recogida`. Pero los botones de registro fallarán hasta que esté
   el backend.
5. **Volver a correr la migración.** Entre los pasos 1 y 3 el backend viejo de
   prestadores todavía deja marcar paradas `completada` a mano, sin fases.
   Correrla otra vez las normaliza. Es idempotente y no cambia nada más.

Requisitos:

- **Storage de prestadores:** el bucket de `FIREBASE_STORAGE_BUCKET` recibe las
  fotos. No necesita reglas nuevas: el backend sube con Admin SDK.
- **Storage de appAgenda:** las fotos que registra logística las sube el
  **servidor** de appAgenda con Admin SDK.
  - **Obligatorio:** definir `FIREBASE_ADMIN_STORAGE_BUCKET` en appAgenda con el
    **mismo bucket** que usa el backend de prestadores (`FIREBASE_STORAGE_BUCKET`).
    Comprobado el 2026-09-26: la cuenta de servicio de appAgenda no tiene permiso
    de escritura en el bucket del panel (`NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`),
    que es el que usa si no se define esta variable. En el de prestadores sí
    escribe. Así, además, toda la evidencia de rutas queda en un solo bucket.
  - No depende de las reglas de Storage del cliente. Conviene que esas reglas
    **no** permitan escribir en `Rutas/` desde el navegador: ese proyecto de
    Auth es compartido con los prestadores.
  - La petición completa no puede pasar de ~4,5 MB, el límite de Vercel. La
    pantalla comprime las fotos y avisa si se pasa de 4 MB.

### Actualización: hora de la firma e iniciar/terminar

Si la migración ya se había corrido antes, **hay que correrla otra vez**: agrega
`rutas_evidencias.capturada_at`. El código nuevo de las **dos** apps lee esa
columna (Prisma la selecciona al listar las rutas del conductor), así que la
migración va antes de desplegar cualquiera de las dos. Después, el orden de
siempre: appAgenda, backend de prestadores y frontend de prestadores.

## Vuelta atrás

`scripts/revertir-rutas-entrega-recogida.ts` deshace la migración: quita las
columnas y las tablas nuevas. Se niega a correr si ya hay evidencia o bitácora
guardada, salvo con `--forzar`, porque borrarlas pierde lo registrado. Los
archivos en Storage no se tocan.

## Probado contra la base real (2026-09-26)

La base es **MariaDB 10.6** y el servidor está en UTC+2. Las pruebas se hicieron
así:

- La migración se corrió dos veces para confirmar que es idempotente.
- La lógica de appAgenda se probó dentro de una transacción revertida.
- El servicio de prestadores se probó con Prisma y Storage reales, sobre una
  ruta ficticia que después se borró.
- Al final se revirtió todo y se comparó la base con la foto inicial: quedó
  idéntica.

Qué se comprobó:

- El orden entrega → recogida y las fases que no le tocan a la ruta.
- El doble registro, también con dos registros **a la vez**: gana uno y el otro
  recibe 409 sin dejar fotos huérfanas.
- El conteo con faltantes y la recogida sin conteo.
- El "no se pudo" sobre una parada ya registrada y la parada marcada completada a mano.
- Deshacer con evidencia anulada y la bitácora.
- Las reglas de edición de logística y la llave foránea que impide borrar evidencia.
- Las horas en UTC en las dos apps.
- La subida real a Storage y la apertura con la URL con token.
- El rechazo de sesiones inválidas del panel.

Un hallazgo corregido en esas pruebas: con la latencia de la base, las
transacciones de Prisma superaban el límite de 5 s por defecto. Ahora tienen
20 s, la lectura final de la ruta va fuera de la transacción, y si igual vence,
responden 503 con "intenta de nuevo".

No se probaron las pantallas en un navegador: eso necesita iniciar sesión con
un usuario del panel y uno conductor.

La hora de la firma y las reglas de iniciar/terminar (2026-09-26) se probaron
contra el **esquema** real sin tocar datos: tablas `TEMPORARY` con el mismo
nombre, solo en esa conexión, con una ruta ficticia. Se comprobó que la firma
queda en UTC (no en hora de Colombia, que es la zona del pool de mysql2), que
la foto no lleva hora, el conteo de pendientes para terminar, y que iniciar,
terminar, reabrir y volver a "por empezar" sellan y borran las horas como dice
arriba. El backend de prestadores tiene sus pruebas unitarias (Jest).

## Pruebas manuales sugeridas

Hacerlas con datos de ejemplo en un ambiente de pruebas:

1. Crear desde Planeación una ruta con un servicio marcado en Entrega y
   Recogida (en el formulario sale Entregar con «También recoge») y otro solo
   en Recogida.
2. Como conductor:
   1. Marcar cada equipo al cargarlo: arranca sin marcar, y lo que seguía
      confirmado debe verse como Entregada en Reservas.
   2. Registrar la entrega con una foto y firma: logística la ve en el detalle
      en menos de 30 segundos.
   3. Registrar la recogida contando 1 equipo menos: queda con novedad y pide nota.
   4. "Llegué a la oficina": cierra sin preguntar por la devolución. En
      Reservas → *Fuera de bodega* la cotización sale como "Llegó a la oficina ·
      por confirmar"; "Confirmar devolución (N)" no incluye la línea que volvió
      incompleta.
3. Intentar registrar la recogida antes de la entrega (409) y dos veces la
   misma fase (409).
4. Iniciar y terminar:
   1. Sin presionar "Iniciar ruta", los botones de registrar están deshabilitados.
   2. Con un servicio pendiente, "Llegué a la oficina" está deshabilitado y dice cuántos faltan.
   3. Al terminar, logística ve inicio, fin y duración en la lista, y
      "Firmó: <hora>" en el detalle de la parada.
5. Desde logística:
   1. Deshacer la recogida con motivo: la bitácora lo muestra y las fotos quedan
      anuladas.
   2. Intentar quitar de la ruta un servicio ya entregado (409). Eliminar la
      ruta pide escribir «eliminar RT-…»: el botón no se habilita con otra
      frase; con ella, la ruta desaparece, sus fotos ya no abren y sus
      servicios vuelven a verse sin asignar en Planeación. Con la ruta en una
      cuenta de cobro del conductor, no deja (409 con el número de la cuenta).
   3. Deshacer la recogida de una ruta ya terminada: vuelve a "En curso", sin
      llegada a la oficina, y la bitácora dice por qué.
6. Lo de 2026-10-13, como conductor:
   1. "No se pudo" pide confirmación y motivo; logística ve el motivo en el
      detalle de la parada y en la bitácora.
   2. Llenar un registro con foto y firma y recargar la página: al abrirlo otra
      vez se recupera todo; la parada decía "Registro sin enviar".
   3. Con tres paradas: la primera queda abierta como "Siguiente parada";
      registrarla abre la que sigue. "Ordenar paradas" cambia cuál es la siguiente.
   4. Con la ruta en curso, que logística corrija una dirección: en menos de un
      minuto se ve en el celular sin recargar.
   5. Con una ruta por empezar y equipo sin marcar: "Iniciar ruta" pregunta
      "Te faltan N equipos por cargar. ¿Salir igual?" y lista cuáles. "Revisar
      carga" muestra todo el equipo junto; al marcarlo todo, inicia sin preguntar.
   6. Con equipo recogido: "Llegué a la oficina" cierra la ruta sin preguntar y
      el aviso le recuerda entregar el equipo en bodega. El equipo sigue
      entregado hasta que bodega confirme la devolución en Reservas
      (2026-10-30; antes preguntaba "¿Ya devolviste el equipo?").
7. Guardar sin señal (con la migración corrida), como conductor:
   1. Con la ruta en curso, poner el celular en modo avión, registrar una
      entrega con foto y firma: la parada queda "Pendiente de enviar" y se
      puede registrar su recogida. Logística todavía no ve nada.
   2. Quitar el modo avión: en segundos sale todo; logística ve la entrega con
      la hora en que se guardó, y la bitácora dice "Sin señal: se registró el…".
   3. Cortar la señal justo después de tocar "Guardar" (o simular que la
      respuesta no llega): al reenviarse no queda registrada dos veces, y el
      servidor responde `repetido: true`.
   4. Guardar sin señal una entrega que logística registra antes de que vuelva
      la señal: al salir, la parada dice "No se pudo enviar" y solo ofrece
      "Descartar".
8. Diligencias (con la migración del 2026-10-26 corrida):
   1. Nueva ruta sin elegir servicios, con dos diligencias (una de Entregar y
      otra de Recoger): guardar sin "¿Qué hay que hacer?" no deja y lo marca;
      con eso lleno, se crea. La lista dice "2 diligencias".
   2. Como conductor: la ruta no pide cargar equipo; cada diligencia muestra lo
      que hay que hacer, el sitio, "Buscar a" y **Llamar** si hay teléfono.
      Registrar la de recoger no pide conteo y logística la ve en el detalle.
   3. Editar una ruta y en un servicio elegir Entregar + «Agregar recogida»:
      el conductor ve "Entregar y luego recoger" y la recogida espera a la
      entrega, como siempre.
   4. Quitar de la ruta una diligencia ya registrada: no deja (409), igual que
      un servicio.
