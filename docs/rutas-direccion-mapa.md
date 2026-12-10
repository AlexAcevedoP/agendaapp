# Rutas: dirección confirmada y Google Maps

La dirección de cada parada se copia de la agenda al armar la ruta. A veces
llega incompleta, vacía, o es la de la copropiedad y no la del sitio del
servicio. Por eso:

- **Logística**, al armar o editar la ruta, revisa la dirección de cada
  servicio: la **confirma** tal cual o la **cambia** (al cambiarla queda
  confirmada). Además puede **vincular el punto exacto** pegando el enlace que
  da Google Maps en *Compartir*, o las coordenadas.
- **El conductor** ve en cada parada el botón **Abrir en Google Maps**. Abre el
  punto que vinculó logística o, si no hay, la búsqueda de la dirección. En el
  celular abre la app de Google Maps. Si logística confirmó la dirección, ve
  "Dirección confirmada por logística".

Confirmar no es obligatorio: la ruta se guarda igual, con el aviso "Quedan N
direcciones sin confirmar".

**La dirección confirmada es de la parada en esa ruta, no del servicio.** Un
mismo servicio puede ser en un sitio distinto según el día, y por eso logística
la confirma ruta por ruta. No se copia a otras rutas del mismo servicio (por
ejemplo, la que hace la recogida otro día): cada una se confirma por su lado, y
a cada conductor le llega la de su ruta. Si en una misma ruta la entrega y la
recogida fueran en sitios distintos, se arman en dos rutas (solo entregar / solo
recoger), cada una con su dirección.

## Modelo de datos

La migración está en `scripts/migrate-rutas-direccion-mapa.ts`. Es idempotente
y solo agrega columnas `NULL` a `rutas_paradas`, así que el código anterior de
las dos apps sigue funcionando después de correrla.

| Columna | Tipo | Notas |
|---|---|---|
| `mapa_url` | VARCHAR(1000) | Enlace de Google Maps que vinculó logística |
| `direccion_confirmada_at` | DATETIME **UTC** | `NULL` = sin confirmar |
| `direccion_confirmada_por` | VARCHAR(255) | `logistica:<email>`. No se le muestra al conductor |

La dirección corregida va en las columnas que ya existían: `direccion`,
`barrio` y `municipio`. Se cambia solo en la parada de esa ruta: la cotización
no se toca.

## Reglas

- **Solo se aceptan enlaces de Google Maps** por https (`maps.app.goo.gl`,
  `goo.gl/maps`, `google.<dominio>/maps`, `maps.google.<dominio>`). El enlace
  termina en el celular del conductor. Se valida al guardar
  (`normalizarMapaUrl`, en `src/lib/rutas.ts`) y otra vez al pintarlo en
  prestadores (`enlaceGoogleMaps`, en `frontend/src/utils/rutasFases.ts`).
- Si se pega el texto completo que da el celular al compartir (nombre, dirección
  y enlace), se toma solo el enlace. Unas coordenadas (`4.6486, -74.0628`) se
  convierten en enlace.
- Sin enlace, se busca la dirección completa agregando ", Colombia".
- Al guardar una parada que ya estaba en la ruta (`confirmacionDireccion`):
  - ya confirmada y sin cambios → se conserva quién y cuándo;
  - confirmada con una dirección nueva o corregida → se sella de nuevo a nombre
    de quien guarda;
  - desmarcada, o con la dirección cambiada sin confirmar → se quita.
- Un formulario abierto desde antes del despliegue no manda ni el enlace ni la
  confirmación. Entonces se conservan los guardados: no borra lo que otro
  confirmó.

## Despliegue (en este orden)

1. **Correr la migración**, con un respaldo previo:
   ```bash
   npx tsx scripts/migrate-rutas-direccion-mapa.ts
   ```
   **Ya corrida** en `jogetclasealpha_joget2` (MariaDB 10.6) el 2026-10-05: las
   12 paradas que había quedaron idénticas (mismo conteo y misma suma de control
   antes y después), y una segunda corrida no cambió nada. La lógica de
   guardado se probó después contra ese esquema con tablas `TEMPORARY` en una
   sola conexión, sin tocar datos.
2. **Desplegar appAgenda.** Lee las columnas nuevas y falla si la migración no corrió.
3. **Desplegar el backend de prestadores** (Prisma ya trae el esquema nuevo; en
   el build, `prisma generate`). También falla sin la migración.
4. **Desplegar el frontend de prestadores.** Funciona con el backend anterior:
   sin `mapa_url`, el botón abre la búsqueda de la dirección.

Para deshacer: `npx tsx scripts/migrate-rutas-direccion-mapa.ts --revertir`.
Se niega si ya hay enlaces o direcciones confirmadas, salvo con `--forzar`.
