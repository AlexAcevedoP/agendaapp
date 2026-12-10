import { ConflictoRuta, SELECT_RUTA, cargarParadas, mapRutaRow, type Ruta } from "@/lib/rutas";
import { RutaNoEncontrada, SolicitudInvalida } from "@/lib/rutas-fases";
import {
  formatearPesos, motivoPidiendoSugerido, sugerenciaDeRuta, type CobroLinea, type SugerenciaRuta,
} from "@/lib/rutas-tarifas";
import {
  ajustesDeCuentas, asegurarTablasCobroPorHora, correccionesDeRutas, lineasCobroDeCuentas, tarifasVigentes,
} from "@/lib/rutas-tarifas-db";

export const TIPO_CUENTA_CONDUCTORES = "NOMINA_CONDUCTORES";

function sqlAprobada(alias: string): string {
  return `COALESCE(TRIM(LOWER(${alias}.c_cc_status)) IN ('1','true','si','sí','aprobado'), FALSE)`;
}

function sqlPagada(alias: string): string {
  return `COALESCE(TRIM(LOWER(${alias}.c_pay_status)) IN ('1','true','si','sí','pagado'), FALSE)`;
}

function sqlAprobadaLogistica(alias: string): string {
  return `EXISTS (SELECT 1 FROM rutas_cobros_aprobados rca WHERE rca.cuenta_id = ${alias}.id)`;
}

function sqlDevuelta(alias: string): string {
  return `EXISTS (SELECT 1 FROM rutas_cobros_devoluciones dv WHERE dv.cuenta_id = ${alias}.id AND dv.atendida_at IS NULL)`;
}

function sqlPasoPorLogistica(alias: string): string {
  return `(${sqlAprobadaLogistica(alias)} OR ${sqlAprobada(alias)} OR ${sqlPagada(alias)})`;
}

export function sqlVisibleEnCuentasDeCobro(alias = "cc"): string {
  return `NOT (${alias}.c_type_of_service <=> '${TIPO_CUENTA_CONDUCTORES}' AND NOT ${sqlPasoPorLogistica(alias)})`;
}

export function rutaDeReferencia(ref: unknown): number | null {
  const m = String(ref ?? "").trim().match(/^RUTA-(\d+)$/i);
  return m ? Number(m[1]) : null;
}

export async function cuentaQueCobraRuta(conn: any, rutaId: number): Promise<string | null> {
  const [lineas] = await conn.query(
    `SELECT c_fk AS cuenta_id FROM app_fd_con_cuentas_cobro WHERE TRIM(c_cot_number) = ?`,
    [`RUTA-${rutaId}`]
  );
  const ids = [...new Set((lineas as any[]).filter((l) => l.cuenta_id != null).map((l) => String(l.cuenta_id)))];
  if (ids.length === 0) return null;
  const [cuentas] = await conn.query(
    `SELECT id FROM app_fd_cuenta_cobro
     WHERE id IN (${ids.map(() => "?").join(",")}) AND c_type_of_service = ?
     LIMIT 1`,
    [...ids, TIPO_CUENTA_CONDUCTORES]
  );
  const cuenta = (cuentas as any[])[0];
  return cuenta ? String(cuenta.id) : null;
}

export interface LineaCuentaConductor {
  id: string;
  ruta_id: number | null;
  descripcion: string | null;
  valor: number;
  ruta: Ruta | null;
  /** Sugerido por valor hora contra lo que cobra. `null` = la línea no es de una ruta. */
  cobro: CobroLinea | null;
}

export interface DevolucionCuenta {
  motivo: string;
  at: string;
  por: string | null;
  atendida_at: string | null;
}

export type EstadoRevisionCuentas = "por_aprobar" | "devueltas" | "aprobadas";

export interface CuentaConductor {
  id: string;
  fecha: string | null;
  conductor: string | null;
  documento: string | null;
  total: number;
  observaciones: string | null;
  aprobada_logistica: boolean;
  aprobada_logistica_at: string | null;
  aprobada_logistica_por: string | null;
  aprobada: boolean;
  pagada: boolean;
  devolucion: DevolucionCuenta | null;
  lineas: LineaCuentaConductor[];
}

export async function contarCuentasConductores(conn: any): Promise<Record<EstadoRevisionCuentas, number>> {
  const [filas] = await conn.query(
    `SELECT
       COALESCE(SUM(NOT ${sqlPasoPorLogistica("cc")} AND NOT ${sqlDevuelta("cc")}), 0) AS por_aprobar,
       COALESCE(SUM(NOT ${sqlPasoPorLogistica("cc")} AND ${sqlDevuelta("cc")}), 0) AS devueltas,
       COALESCE(SUM(${sqlPasoPorLogistica("cc")}), 0) AS aprobadas
     FROM app_fd_cuenta_cobro cc WHERE cc.c_type_of_service = ?`,
    [TIPO_CUENTA_CONDUCTORES]
  );
  const f = (filas as any[])[0] ?? {};
  return { por_aprobar: Number(f.por_aprobar) || 0, devueltas: Number(f.devueltas) || 0, aprobadas: Number(f.aprobadas) || 0 };
}

export interface AvisoCuentaConductor {
  id: string;
  conductor: string | null;
  total: number;
  rutas: number;
  devuelta: boolean;
  /** Cuándo llegó a logística: la creó o la volvió a enviar tras una devolución. */
  llego_at: string | null;
}

/** Lo que pinta la campana de Agenda Logística: liviano, sin rutas ni sugeridos, porque se consulta cada minuto. */
export async function avisosCuentasConductores(conn: any): Promise<AvisoCuentaConductor[]> {
  const [filas] = await conn.query(
    `SELECT cc.id, cc.c_prestador_servicio AS conductor, cc.c_total AS total,
            DATE_FORMAT(cc.dateCreated, '%Y-%m-%dT%H:%i:%s-05:00') AS creada,
            (SELECT DATE_FORMAT(MAX(dv.atendida_at), '%Y-%m-%dT%H:%i:%sZ') FROM rutas_cobros_devoluciones dv
              WHERE dv.cuenta_id = cc.id) AS reenviada,
            (SELECT COUNT(*) FROM app_fd_con_cuentas_cobro l WHERE l.c_fk = cc.id) AS rutas,
            ${sqlDevuelta("cc")} AS devuelta
     FROM app_fd_cuenta_cobro cc
     WHERE cc.c_type_of_service = ? AND NOT ${sqlPasoPorLogistica("cc")}
     ORDER BY cc.dateCreated DESC
     LIMIT 200`,
    [TIPO_CUENTA_CONDUCTORES]
  );
  return (filas as any[])
    .map((f) => {
      const fechas = [f.creada, f.reenviada].filter(Boolean) as string[];
      const llego = fechas.length ? fechas.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null;
      return {
        id: String(f.id),
        conductor: f.conductor || null,
        total: numero(f.total),
        rutas: Number(f.rutas) || 0,
        devuelta: Boolean(Number(f.devuelta)),
        llego_at: llego ? new Date(llego).toISOString() : null,
      };
    })
    .sort((a, b) => Date.parse(b.llego_at ?? "") - Date.parse(a.llego_at ?? "") || 0);
}

function numero(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export async function listarCuentasConductores(
  conn: any,
  estado: EstadoRevisionCuentas
): Promise<CuentaConductor[]> {
  const filtro =
    estado === "aprobadas"
      ? sqlPasoPorLogistica("cc")
      : `NOT ${sqlPasoPorLogistica("cc")} AND ${estado === "devueltas" ? "" : "NOT "}${sqlDevuelta("cc")}`;
  const [filas] = await conn.query(
    `SELECT cc.id,
            DATE_FORMAT(cc.dateCreated, '%Y-%m-%dT%H:%i:%s-05:00') AS fecha,
            cc.c_prestador_servicio AS conductor, cc.c_documento AS documento,
            cc.c_total AS total, cc.c_observations AS observaciones,
            ${sqlPasoPorLogistica("cc")} AS aprobada_logistica,
            DATE_FORMAT(ap.aprobada_at, '%Y-%m-%dT%H:%i:%sZ') AS aprobada_logistica_at,
            COALESCE(ap.aprobada_por_nombre, ap.aprobada_por) AS aprobada_logistica_por,
            ${sqlAprobada("cc")} AS aprobada, ${sqlPagada("cc")} AS pagada
     FROM app_fd_cuenta_cobro cc
     LEFT JOIN rutas_cobros_aprobados ap ON ap.cuenta_id = cc.id
     WHERE cc.c_type_of_service = ? AND ${filtro}
     ORDER BY cc.dateCreated DESC
     LIMIT 200`,
    [TIPO_CUENTA_CONDUCTORES]
  );
  const cuentas = filas as any[];
  if (cuentas.length === 0) return [];

  const [filasLineas] = await conn.query(
    `SELECT l.id, l.c_fk AS cuenta_id, l.c_cot_number AS referencia,
            -- La ruta va en «Nombre PH/Empresa»; las cuentas anteriores la tienen en c_funcion
            COALESCE(NULLIF(l.c_nombre_ph_empresa, ''), l.c_funcion) AS descripcion,
            l.c_service_value AS valor
     FROM app_fd_con_cuentas_cobro l
     WHERE l.c_fk IN (${cuentas.map(() => "?").join(",")})
     ORDER BY l.c_cot_number`,
    cuentas.map((c) => c.id)
  );
  const lineas = filasLineas as any[];

  const rutaIds = [...new Set(lineas.map((l) => rutaDeReferencia(l.referencia)).filter((id): id is number => id !== null))];
  const rutas = new Map<number, Ruta>();
  if (rutaIds.length) {
    const [filasRutas] = await conn.query(
      `SELECT ${SELECT_RUTA} FROM rutas r WHERE r.id IN (${rutaIds.map(() => "?").join(",")})`,
      rutaIds
    );
    const paradas = await cargarParadas(conn, rutaIds);
    for (const r of filasRutas as any[]) {
      const base = mapRutaRow(r);
      rutas.set(base.id, { ...base, paradas: paradas.get(base.id) ?? [] });
    }
  }

  const sugeridas = new Map<number, SugerenciaRuta>();
  const tarifas = await tarifasVigentes(conn, [...rutas.values()].map((r) => r.conductor_contact_id));
  for (const r of rutas.values()) sugeridas.set(r.id, sugerenciaDeRuta(r, tarifas.get(r.conductor_contact_id) ?? []));
  const guardadas = await lineasCobroDeCuentas(conn, cuentas.map((c) => String(c.id)));
  const correcciones = await correccionesDeRutas(conn, rutaIds);
  const ajustes = await ajustesDeCuentas(conn, cuentas.map((c) => String(c.id)));
  /** Solo si fue después de que el conductor la guardó: si la volvió a guardar, el valor ya es el suyo. */
  const ajusteVigente = (cuentaId: string, rutaId: number, guardadaAt: string | null | undefined) => {
    const ajuste = ajustes.get(`${cuentaId}|${rutaId}`);
    if (!ajuste) return null;
    return !guardadaAt || Date.parse(ajuste.at) > Date.parse(guardadaAt) ? ajuste : null;
  };

  const [filasDev] = await conn.query(
    `SELECT cuenta_id, motivo, COALESCE(devuelta_por_nombre, devuelta_por) AS por,
            DATE_FORMAT(devuelta_at, '%Y-%m-%dT%H:%i:%sZ') AS at,
            DATE_FORMAT(atendida_at, '%Y-%m-%dT%H:%i:%sZ') AS atendida_at
     FROM rutas_cobros_devoluciones
     WHERE cuenta_id IN (${cuentas.map(() => "?").join(",")})
     ORDER BY devuelta_at DESC, id DESC`,
    cuentas.map((c) => c.id)
  );
  const devoluciones = new Map<string, DevolucionCuenta>();
  for (const d of filasDev as any[]) {
    if (!devoluciones.has(String(d.cuenta_id))) {
      devoluciones.set(String(d.cuenta_id), {
        motivo: String(d.motivo ?? ""),
        at: String(d.at),
        por: d.por ?? null,
        atendida_at: d.atendida_at ?? null,
      });
    }
  }

  return cuentas.map((c) => ({
    id: String(c.id),
    devolucion: devoluciones.get(String(c.id)) ?? null,
    fecha: c.fecha ?? null,
    conductor: c.conductor ?? null,
    documento: c.documento ?? null,
    total: numero(c.total),
    observaciones: c.observaciones ?? null,
    aprobada_logistica: !!Number(c.aprobada_logistica),
    aprobada_logistica_at: c.aprobada_logistica_at ?? null,
    aprobada_logistica_por: c.aprobada_logistica_por ?? null,
    aprobada: !!Number(c.aprobada),
    pagada: !!Number(c.pagada),
    lineas: lineas
      .filter((l) => String(l.cuenta_id) === String(c.id))
      .map((l) => {
        const rutaId = rutaDeReferencia(l.referencia);
        const guardada = rutaId !== null ? guardadas.get(`${c.id}|${rutaId}`) ?? null : null;
        return {
          id: String(l.id),
          ruta_id: rutaId,
          descripcion: l.descripcion ?? null,
          valor: numero(l.valor),
          ruta: rutaId !== null ? rutas.get(rutaId) ?? null : null,
          cobro:
            rutaId === null
              ? null
              : {
                  enviado:
                    guardada && guardada.guardada_at
                      ? {
                          minutos: guardada.minutos,
                          valor_hora: guardada.valor_hora,
                          valor_sugerido: guardada.valor_sugerido,
                          sin_sugerencia: guardada.sin_sugerencia,
                          motivo: guardada.motivo,
                          guardada_at: guardada.guardada_at,
                        }
                      : null,
                  actual: sugeridas.get(rutaId) ?? null,
                  pedir_sugerido_at: guardada?.pedir_sugerido_at ?? null,
                  correccion_horas: correcciones.get(rutaId) ?? null,
                  ajuste: ajusteVigente(String(c.id), rutaId, guardada?.guardada_at),
                },
        };
      }),
  }));
}

async function estadoDeCuenta(
  conn: any,
  id: string
): Promise<{ aprobadaLogistica: boolean; aprobada: boolean; pagada: boolean }> {
  const [filas] = await conn.query(
    `SELECT ${sqlAprobadaLogistica("cc")} AS aprobada_logistica,
            ${sqlAprobada("cc")} AS aprobada, ${sqlPagada("cc")} AS pagada
     FROM app_fd_cuenta_cobro cc WHERE cc.id = ? AND cc.c_type_of_service = ?`,
    [id, TIPO_CUENTA_CONDUCTORES]
  );
  const cuenta = (filas as any[])[0];
  if (!cuenta) throw new RutaNoEncontrada("No existe esa cuenta de cobro de conductor");
  return {
    aprobadaLogistica: !!Number(cuenta.aprobada_logistica),
    aprobada: !!Number(cuenta.aprobada),
    pagada: !!Number(cuenta.pagada),
  };
}

async function lineasDeCuenta(conn: any, id: string): Promise<{ rutaId: number; valor: number }[]> {
  const [lineas] = await conn.query(
    `SELECT c_cot_number AS referencia, c_service_value AS valor FROM app_fd_con_cuentas_cobro WHERE c_fk = ?`,
    [id]
  );
  const vistas = new Set<number>();
  const out: { rutaId: number; valor: number }[] = [];
  for (const l of lineas as any[]) {
    const rutaId = rutaDeReferencia(l.referencia);
    if (rutaId === null || vistas.has(rutaId)) continue;
    vistas.add(rutaId);
    out.push({ rutaId, valor: numero(l.valor) });
  }
  return out;
}

async function rutasDeCuenta(conn: any, id: string): Promise<number[]> {
  return (await lineasDeCuenta(conn, id)).map((l) => l.rutaId);
}

async function liquidarRutas(
  conn: any,
  cuentaId: string,
  rutaIds: number[],
  liquidar: boolean,
  quien: { email: string; nombre: string | null },
  detalles?: Map<number, string>
) {
  if (rutaIds.length === 0) return;
  const lista = rutaIds.map(() => "?").join(",");
  const actor = `logistica:${quien.email}`;
  await conn.query(
    liquidar
      ? `UPDATE rutas SET estado_pago = 'liquidada', updated_by = ? WHERE id IN (${lista}) AND estado_pago = 'pendiente'`
      : `UPDATE rutas SET estado_pago = 'pendiente', updated_by = ?
         WHERE id IN (${lista}) AND estado_pago = 'liquidada' AND corte_id IS NULL`,
    [actor, ...rutaIds]
  );
  await conn.query(
    `INSERT INTO rutas_bitacora (ruta_id, accion, detalle, actor, actor_nombre, created_at)
     VALUES ${rutaIds.map(() => "(?, ?, ?, ?, ?, UTC_TIMESTAMP())").join(", ")}`,
    rutaIds.flatMap((rutaId) => [
      rutaId,
      liquidar ? "cobro_aprobado" : "cobro_aprobacion_quitada",
      detalles?.get(rutaId) ?? `Cuenta de cobro ${cuentaId}`,
      actor,
      quien.nombre,
    ])
  );
}

export async function aprobarCuentaConductor(conn: any, id: string, quien: { email: string; nombre: string | null }) {
  const cuenta = await estadoDeCuenta(conn, id);
  if (cuenta.aprobadaLogistica || cuenta.aprobada || cuenta.pagada) {
    throw new ConflictoRuta("Esta cuenta de cobro ya estaba aprobada.");
  }
  const lineas = await lineasDeCuenta(conn, id);
  const rutaIds = lineas.map((l) => l.rutaId);
  // Antes de la transacción: la primera vez crea la tabla, y el DDL la cerraría.
  const guardadas = await lineasCobroDeCuentas(conn, [id]);
  const detalles = new Map(
    lineas.map((l) => {
      const sugerido = guardadas.get(`${id}|${l.rutaId}`)?.valor_sugerido ?? null;
      return [
        l.rutaId,
        `Cuenta de cobro ${id} · cobró ${formatearPesos(l.valor)}${sugerido !== null ? ` · sugerido ${formatearPesos(sugerido)}` : ""}`,
      ];
    })
  );

  await conn.beginTransaction();
  try {
    if (rutaIds.length) {
      const [rutas] = await conn.query(
        `SELECT id, codigo, estado FROM rutas WHERE id IN (${rutaIds.map(() => "?").join(",")}) FOR UPDATE`,
        rutaIds
      );
      const abiertas = (rutas as any[]).filter((r) => r.estado !== "completada");
      if (abiertas.length) {
        throw new ConflictoRuta(
          `No se puede aprobar: ${abiertas.map((r) => r.codigo ?? `la ruta ${r.id}`).join(", ")} ya no ${
            abiertas.length === 1 ? "está completada" : "están completadas"
          }. El conductor tiene que revisar la cuenta.`
        );
      }
    }

    try {
      await conn.query(
        `INSERT INTO rutas_cobros_aprobados (cuenta_id, aprobada_at, aprobada_por, aprobada_por_nombre)
         VALUES (?, UTC_TIMESTAMP(), ?, ?)`,
        [id, quien.email, quien.nombre]
      );
    } catch (e: any) {
      if (e?.code === "ER_DUP_ENTRY") throw new ConflictoRuta("Esta cuenta de cobro ya estaba aprobada.");
      throw e;
    }

    await liquidarRutas(conn, id, rutaIds, true, quien, detalles);
    await conn.query(
      `UPDATE rutas_cobros_devoluciones SET atendida_at = UTC_TIMESTAMP() WHERE cuenta_id = ? AND atendida_at IS NULL`,
      [id]
    );
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}

export const MAX_MOTIVO_DEVOLUCION = 1000;

export const MAX_RUTAS_PEDIR_SUGERIDO = 50;

/**
 * Devuelve la cuenta al conductor con el motivo. En `pedirSugerido` van las
 * rutas en las que logística no acepta lo que cobra y le pide el valor
 * sugerido: quedan marcadas en `rutas_cobros_lineas` (el conductor las ve con
 * un botón para tomar el sugerido) y el motivo las nombra con el valor de hoy.
 */
export async function devolverCuentaConductor(
  conn: any,
  id: string,
  motivo: string | null,
  quien: { email: string; nombre: string | null },
  pedirSugerido: number[] = []
): Promise<{ motivo: string }> {
  const cuenta = await estadoDeCuenta(conn, id);
  if (cuenta.aprobadaLogistica || cuenta.aprobada || cuenta.pagada) {
    throw new ConflictoRuta("Esta cuenta de cobro ya está aprobada: para devolverla, primero quita la aprobación.");
  }
  const [abiertas] = await conn.query(
    `SELECT 1 FROM rutas_cobros_devoluciones WHERE cuenta_id = ? AND atendida_at IS NULL LIMIT 1`,
    [id]
  );
  if ((abiertas as any[]).length) {
    throw new ConflictoRuta("Esta cuenta ya está devuelta: el conductor todavía no la corrige.");
  }

  const pedidas = [...new Set(pedirSugerido)];
  const marcas: { rutaId: number; codigo: string; valor: number; sugerencia: SugerenciaRuta }[] = [];
  if (pedidas.length) {
    const lineas = await lineasDeCuenta(conn, id);
    const porRuta = new Map(lineas.map((l) => [l.rutaId, l]));
    const ajena = pedidas.find((rutaId) => !porRuta.has(rutaId));
    if (ajena !== undefined) throw new SolicitudInvalida(`La ruta ${ajena} no está en esta cuenta de cobro`);

    const [filasRutas] = await conn.query(
      `SELECT ${SELECT_RUTA} FROM rutas r WHERE r.id IN (${pedidas.map(() => "?").join(",")})`,
      pedidas
    );
    const rutas = new Map((filasRutas as any[]).map((r) => [Number(r.id), mapRutaRow(r)]));
    const tarifas = await tarifasVigentes(conn, [...rutas.values()].map((r) => r.conductor_contact_id));
    for (const rutaId of pedidas) {
      const ruta = rutas.get(rutaId);
      const codigo = ruta?.codigo ?? `la ruta ${rutaId}`;
      if (!ruta) throw new SolicitudInvalida(`${codigo} ya no existe: dile en el motivo qué corregir.`);
      const sugerencia = sugerenciaDeRuta(ruta, tarifas.get(ruta.conductor_contact_id) ?? []);
      if (sugerencia.valor === null) {
        throw new SolicitudInvalida(`${codigo} no tiene valor sugerido: dile en el motivo qué corregir.`);
      }
      const valor = porRuta.get(rutaId)!.valor;
      if (valor === sugerencia.valor) throw new SolicitudInvalida(`${codigo} ya cobra el valor sugerido.`);
      marcas.push({ rutaId, codigo, valor, sugerencia });
    }
  }

  const pedido = motivoPidiendoSugerido(marcas.map((m) => ({ codigo: m.codigo, sugerido: m.sugerencia.valor! })));
  const final = [motivo?.trim() ?? "", pedido].filter(Boolean).join("\n\n").slice(0, MAX_MOTIVO_DEVOLUCION);
  if (!final) throw new SolicitudInvalida("Cuéntale al conductor qué tiene que corregir");

  // Antes de la transacción: la primera vez crea la tabla, y el DDL la cerraría.
  if (marcas.length) await asegurarTablasCobroPorHora(conn);

  await conn.beginTransaction();
  try {
    await conn.query(
      `INSERT INTO rutas_cobros_devoluciones (cuenta_id, motivo, devuelta_at, devuelta_por, devuelta_por_nombre)
       VALUES (?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [id, final, quien.email, quien.nombre]
    );
    for (const m of marcas) {
      // Si el conductor la guardó con la app nueva, la fila ya existe y solo se
      // marca. Si no (cuenta vieja), se crea con lo de hoy y sin `guardada_at`:
      // así nadie la confunde con lo que vio el conductor.
      await conn.query(
        `INSERT INTO rutas_cobros_lineas
           (cuenta_id, ruta_id, minutos, valor_hora, tarifa_id, valor_sugerido, sin_sugerencia, valor_cobrado,
            motivo, guardada_at, pedir_sugerido_at, pedir_sugerido_por)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, UTC_TIMESTAMP(), ?)
         ON DUPLICATE KEY UPDATE pedir_sugerido_at = UTC_TIMESTAMP(), pedir_sugerido_por = VALUES(pedir_sugerido_por)`,
        [
          id, m.rutaId, m.sugerencia.minutos, m.sugerencia.tarifa?.valor_hora ?? null, m.sugerencia.tarifa?.id ?? null,
          m.sugerencia.valor, m.valor, quien.email,
        ]
      );
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  }
  return { motivo: final };
}

/**
 * Logística le cambia el valor a una ruta de la cuenta, sin devolverla: queda
 * por aprobar con el valor nuevo y el total recalculado. El cambio queda en
 * `rutas_cobros_ajustes` (prestadores le muestra al conductor la novedad, con
 * el antes, el después y la explicación, que es opcional) y en la bitácora de
 * la ruta. Si logística le había pedido el sugerido en esa ruta, la marca se
 * quita: ya no le toca al conductor.
 *
 * Las líneas y la cabecera son MyISAM: no se revierten. Por eso se escriben al
 * final, con la condición sobre el valor que se leyó; si el conductor la guardó
 * mientras tanto, no se cambia nada (409).
 */
export async function cambiarValorLinea(
  conn: any,
  cuentaId: string,
  rutaId: number,
  cambio: { valor: number; valor_actual: number | null; explicacion: string | null },
  quien: { email: string; nombre: string | null }
): Promise<{ antes: number; despues: number; total: number }> {
  const cuenta = await estadoDeCuenta(conn, cuentaId);
  if (cuenta.pagada) throw new ConflictoRuta("Esta cuenta de cobro ya está pagada: su valor no se puede cambiar.");
  if (cuenta.aprobadaLogistica || cuenta.aprobada) {
    throw new ConflictoRuta("Esta cuenta de cobro ya está aprobada: para cambiar un valor, primero quita la aprobación.");
  }

  const [filas] = await conn.query(
    `SELECT id, c_service_value AS valor FROM app_fd_con_cuentas_cobro WHERE c_fk = ? AND TRIM(c_cot_number) = ?`,
    [cuentaId, `RUTA-${rutaId}`]
  );
  const lineas = filas as any[];
  if (lineas.length === 0) throw new RutaNoEncontrada("Esa ruta no está en esta cuenta de cobro");
  if (lineas.length > 1) {
    throw new ConflictoRuta("La ruta aparece dos veces en la cuenta: devuélvesela al conductor para que la guarde de nuevo.");
  }
  const linea = lineas[0];
  const crudo = String(linea.valor ?? "");
  const antes = numero(crudo);
  if (cambio.valor_actual !== null && antes !== cambio.valor_actual) {
    throw new ConflictoRuta(
      `El valor de esta ruta cambió mientras tanto: ahora es ${formatearPesos(antes)}. Recarga y revísala.`
    );
  }
  if (antes === cambio.valor) throw new SolicitudInvalida("Ese ya es el valor de la ruta.");

  const [rutas] = await conn.query(`SELECT codigo FROM rutas WHERE id = ?`, [rutaId]);
  const codigo = (rutas as any[])[0]?.codigo ?? `la ruta ${rutaId}`;

  // Antes de la transacción: la primera vez crea la tabla, y el DDL la cerraría.
  await asegurarTablasCobroPorHora(conn);

  await conn.beginTransaction();
  try {
    await conn.query(
      `INSERT INTO rutas_cobros_ajustes
         (cuenta_id, ruta_id, valor_antes, valor_despues, explicacion, ajustado_at, ajustado_por, ajustado_por_nombre)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [cuentaId, rutaId, antes, cambio.valor, cambio.explicacion, quien.email, quien.nombre]
    );
    await conn.query(
      `UPDATE rutas_cobros_lineas SET pedir_sugerido_at = NULL, pedir_sugerido_por = NULL
       WHERE cuenta_id = ? AND ruta_id = ?`,
      [cuentaId, rutaId]
    );
    await conn.query(
      `INSERT INTO rutas_bitacora (ruta_id, accion, detalle, actor, actor_nombre, created_at)
       VALUES (?, 'cobro_valor_cambiado', ?, ?, ?, UTC_TIMESTAMP())`,
      [
        rutaId,
        `Cuenta de cobro ${cuentaId}: ${codigo} de ${formatearPesos(antes)} a ${formatearPesos(cambio.valor)}${
          cambio.explicacion ? ` · Explicación: ${cambio.explicacion}` : ""
        }`,
        `logistica:${quien.email}`,
        quien.nombre,
      ]
    );

    // MyISAM, al final y con la condición sobre lo leído
    const [res]: any = await conn.query(
      `UPDATE app_fd_con_cuentas_cobro SET c_service_value = ? WHERE id = ? AND c_fk = ? AND c_service_value = ?`,
      [String(cambio.valor), linea.id, cuentaId, crudo]
    );
    if (!Number(res?.affectedRows)) {
      throw new ConflictoRuta("El conductor cambió esta cuenta mientras tanto. Recarga y revísala de nuevo.");
    }
    const [valores] = await conn.query(`SELECT c_service_value AS valor FROM app_fd_con_cuentas_cobro WHERE c_fk = ?`, [
      cuentaId,
    ]);
    const total = (valores as any[]).reduce((s, v) => s + numero(v.valor), 0);
    await conn.query(`UPDATE app_fd_cuenta_cobro SET c_total = ? WHERE id = ?`, [String(total), cuentaId]);

    await conn.commit();
    return { antes, despues: cambio.valor, total };
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}

export async function quitarAprobacionCuentaConductor(conn: any, id: string, quien: { email: string; nombre: string | null }) {
  const cuenta = await estadoDeCuenta(conn, id);
  if (cuenta.pagada) throw new ConflictoRuta("Esta cuenta de cobro ya está pagada: su aprobación no se puede quitar.");
  if (cuenta.aprobada) {
    throw new ConflictoRuta("Ya tiene la aprobación final en Cuentas de cobro: para quitar esta, primero hay que quitar aquella.");
  }
  if (!cuenta.aprobadaLogistica) throw new ConflictoRuta("Esta cuenta de cobro no está aprobada.");
  const rutaIds = await rutasDeCuenta(conn, id);

  await conn.beginTransaction();
  try {
    const [res] = await conn.query(
      `DELETE ap FROM rutas_cobros_aprobados ap
       JOIN app_fd_cuenta_cobro cc ON cc.id = ap.cuenta_id
       WHERE ap.cuenta_id = ? AND NOT ${sqlAprobada("cc")} AND NOT ${sqlPagada("cc")}`,
      [id]
    );
    if (!Number((res as any)?.affectedRows)) throw new ConflictoRuta("La cuenta cambió mientras tanto. Recarga e intenta de nuevo.");

    await liquidarRutas(conn, id, rutaIds, false, quien);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}
