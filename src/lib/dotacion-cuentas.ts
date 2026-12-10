import type { Pool, RowDataPacket } from "mysql2/promise";
import { abonoDeCuenta, type DotacionDeCuenta, type MotivoAnulacion, type ResultadoAbono } from "@/lib/dotacion";
import {
  SIN_SESION, asegurarTablasDotacion, enTransaccion, registrarEnBitacora, type Autor, type Db,
} from "@/lib/dotacion-db";
import { sincronizarServiciosDe } from "@/lib/rangos-db";

const pesos = (n: number) => `$${n.toLocaleString("es-CO")}`;

/** `c_cc_status` es texto libre de Joget: estas son las formas de «aprobada». */
export function esCuentaAprobada(valor: unknown): boolean {
  if (typeof valor === "boolean") return valor;
  if (typeof valor === "number") return valor === 1;
  return ["1", "true", "si", "sí", "aprobado"].includes(String(valor ?? "").trim().toLowerCase());
}

export const ABONO_AUTOMATICO_DESDE = "2026-11-13 11:20:00";

interface CuentaParaAbono {
  id: string;
  aprobada: boolean;
  retenido: number;
  idAlegra: string;
  /** Creada antes de `ABONO_AUTOMATICO_DESDE` (o sin fecha): el abono automático no la toca. */
  anterior: boolean;
}

async function leerCuenta(db: Db, cuentaId: string): Promise<CuentaParaAbono | null> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, c_cc_status, c_withhold, c_id_alegra,
            (dateCreated IS NULL OR dateCreated < ?) AS anterior
       FROM app_fd_cuenta_cobro
      WHERE id = ?
      LIMIT 1`,
    [ABONO_AUTOMATICO_DESDE, cuentaId]
  );
  if (filas.length === 0) return null;
  const f = filas[0];
  return {
    id: String(f.id),
    aprobada: esCuentaAprobada(f.c_cc_status),
    retenido: Math.max(0, Math.trunc(Number(f.c_withhold) || 0)),
    idAlegra: String(f.c_id_alegra ?? "").trim(),
    anterior: !!Number(f.anterior),
  };
}

interface DotacionParaAbono {
  id: number;
  nombre: string;
  valorTotal: number;
}

function aDotacion(f: RowDataPacket): DotacionParaAbono {
  return { id: Number(f.id), nombre: String(f.nombre), valorTotal: Number(f.valor_total) || 0 };
}

/**
 * La dotación a la que le corresponde esta cuenta: la que ya recibió un abono
 * suyo o, si no hay, la del contacto dueño de la cuenta. `null` si el prestador
 * no tiene dotación o todavía no está enlazado con su contacto.
 */
async function dotacionDeLaCuenta(db: Db, cuenta: CuentaParaAbono): Promise<DotacionParaAbono | null> {
  const [conAbono] = await db.query<RowDataPacket[]>(
    `SELECT p.id, p.nombre, p.valor_total
       FROM dotacion_descuentos d
       JOIN dotacion_prestadores p ON p.id = d.dotacion_id
      WHERE d.cuenta_cobro = ? AND d.origen = 'automatico' AND d.anulado_at IS NULL
      LIMIT 1`,
    [cuenta.id]
  );
  if (conAbono.length > 0) return aDotacion(conAbono[0]);
  if (!cuenta.idAlegra) return null;
  const [delContacto] = await db.query<RowDataPacket[]>(
    `SELECT p.id, p.nombre, p.valor_total
       FROM dotacion_prestadores p
       JOIN app_fd_alegra_contacts c ON c.id = p.contact_id
      WHERE c.c_id_alegra = ? AND c.is_deleted = 0
      LIMIT 1`,
    [cuenta.idAlegra]
  );
  return delContacto.length > 0 ? aDotacion(delContacto[0]) : null;
}

interface DescuentoVivo {
  id: number;
  valor: number;
  automatico: boolean;
  retenido: number | null;
}

/** Los descuentos vigentes de una dotación, y cuáles son de esta cuenta. */
async function descuentosVivos(
  db: Db,
  dotacionId: number,
  cuentaId: string
): Promise<{ descontado: number; automaticos: DescuentoVivo[]; aMano: DescuentoVivo[] }> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, valor, cuenta_cobro, origen, retenido FROM dotacion_descuentos WHERE dotacion_id = ? AND anulado_at IS NULL`,
    [dotacionId]
  );
  const deEstaCuenta = filas
    .filter((f) => String(f.cuenta_cobro ?? "").trim().toUpperCase() === cuentaId.trim().toUpperCase())
    .map((f) => ({
      id: Number(f.id),
      valor: Number(f.valor) || 0,
      automatico: f.origen === "automatico",
      retenido: f.retenido == null ? null : Number(f.retenido),
    }));
  return {
    descontado: filas.reduce((s, f) => s + (Number(f.valor) || 0), 0),
    automaticos: deEstaCuenta.filter((d) => d.automatico),
    aMano: deEstaCuenta.filter((d) => !d.automatico),
  };
}

const suma = (lista: { valor: number }[]) => lista.reduce((s, d) => s + d.valor, 0);

/**
 * Deja el abono de una cuenta de cobro a la dotación como corresponde a su
 * estado de ahora. Devuelve `null` cuando la cuenta no tiene que ver con
 * ninguna dotación (o ya tiene un descuento puesto a mano, que no se toca).
 *
 * Tiene que correr dentro de una transacción (`enTransaccion`).
 */
export async function sincronizarAbonoDeCuenta(db: Db, cuentaId: string, autor: Autor): Promise<ResultadoAbono | null> {
  const cuenta = await leerCuenta(db, cuentaId);
  if (!cuenta || cuenta.anterior) return null;
  const dotacion = await dotacionDeLaCuenta(db, cuenta);
  if (!dotacion) return null;

  // Bloquea al prestador: si llegan dos cambios a la vez, se hacen uno tras otro.
  await db.query(`SELECT id FROM dotacion_prestadores WHERE id = ? FOR UPDATE`, [dotacion.id]);
  const { descontado, automaticos, aMano } = await descuentosVivos(db, dotacion.id, cuenta.id);
  if (aMano.length > 0) return null;

  const antes = suma(automaticos);
  const ahora = abonoDeCuenta({
    aprobada: cuenta.aprobada,
    retenido: cuenta.retenido,
    valorTotal: dotacion.valorTotal,
    descontadoSinEstaCuenta: descontado - antes,
  });
  const saldo = Math.max(0, dotacion.valorTotal - (descontado - antes) - ahora);
  const resultado: ResultadoAbono = { dotacionId: dotacion.id, nombre: dotacion.nombre, antes, ahora, saldo };
  if (antes === ahora) return resultado;

  if (automaticos.length > 0) {
    const motivo: MotivoAnulacion = cuenta.aprobada ? "retencion-cambiada" : "cuenta-desaprobada";
    await db.query(
      `UPDATE dotacion_descuentos
          SET anulado_at = UTC_TIMESTAMP(), anulado_por = ?, anulado_por_nombre = ?, anulado_motivo = ?
        WHERE id IN (?) AND anulado_at IS NULL`,
      [autor.email, autor.nombre, motivo, automaticos.map((d) => d.id)]
    );
  }
  if (ahora > 0) {
    await db.query(
      `INSERT INTO dotacion_descuentos
         (dotacion_id, valor, cuenta_cobro, origen, retenido, creado_at, creado_por, creado_por_nombre)
       VALUES (?, ?, ?, 'automatico', ?, UTC_TIMESTAMP(), ?, ?)`,
      [dotacion.id, ahora, cuenta.id, cuenta.retenido, autor.email, autor.nombre]
    );
  }

  const detalle =
    antes === 0
      ? `${cuenta.id} aprobada: se abonaron ${pesos(ahora)} (retenido ${pesos(cuenta.retenido)}). Saldo ${pesos(saldo)}`
      : ahora === 0
        ? `${cuenta.id} ${cuenta.aprobada ? "sin retención" : "desaprobada"}: se anuló el abono de ${pesos(antes)}. Saldo ${pesos(saldo)}`
        : `${cuenta.id}: cambió lo retenido; el abono pasó de ${pesos(antes)} a ${pesos(ahora)}. Saldo ${pesos(saldo)}`;
  await registrarEnBitacora(db, dotacion.id, "abono-cuenta", detalle, autor);
  return resultado;
}

/** Lo que la pantalla de una cuenta de cobro muestra sobre la dotación de su prestador. Solo lee. */
export async function dotacionDeCuenta(db: Db, cuentaId: string): Promise<DotacionDeCuenta | null> {
  await asegurarTablasDotacion(db);
  const cuenta = await leerCuenta(db, cuentaId);
  if (!cuenta) return null;
  const dotacion = await dotacionDeLaCuenta(db, cuenta);
  if (!dotacion) return null;
  const { descontado, automaticos, aMano } = await descuentosVivos(db, dotacion.id, cuenta.id);
  return {
    dotacionId: dotacion.id,
    nombre: dotacion.nombre,
    valorTotal: dotacion.valorTotal,
    saldo: Math.max(0, dotacion.valorTotal - descontado),
    abonado: suma(automaticos),
    retenido: automaticos[0]?.retenido ?? null,
    registradoAMano: aMano.length > 0 ? suma(aMano) : null,
    anterior: cuenta.anterior,
  };
}

const MODULOS_DE_CUENTAS = ["cuentas-cobro", "cuentas-cobro-aprobacion", "cuentas-cobro-pagos"] as const;

/**
 * Quién guarda la cuenta, para dejar su nombre en el rastro. La ruta de las
 * cuentas no exige sesión, así que si no se puede saber quién fue el abono se
 * hace igual y queda sin autor.
 */
async function quienGuarda(request: Request): Promise<Autor> {
  try {
    // Se carga aquí y no arriba: así la ruta de las cuentas de cobro no depende de que la
    // verificación de sesiones esté configurada para poder arrancar.
    const { autenticarPanel, esErrorPanel } = await import("@/lib/auth-panel");
    const auth = await autenticarPanel(request, MODULOS_DE_CUENTAS);
    if (!esErrorPanel(auth)) return { email: auth.email, nombre: auth.nombre };
  } catch {}
  return { email: SIN_SESION, nombre: null };
}

export type RespuestaAbono = { abono: ResultadoAbono } | { error: string };

/**
 * Lo llama la ruta que guarda una cuenta de cobro cuando cambian su aprobación
 * o lo retenido. Nunca hace fallar el guardado de la cuenta: si algo sale mal
 * aquí, lo dice en la respuesta para que la pantalla avise.
 */
export async function abonarDotacionAlGuardarCuenta(
  request: Request,
  pool: Pool,
  cuentaId: string
): Promise<RespuestaAbono | null> {
  try {
    const autor = await quienGuarda(request);
    const abono = await enTransaccion(pool, (conn) => sincronizarAbonoDeCuenta(conn, cuentaId, autor));
    return abono ? { abono } : null;
  } catch (error) {
    console.error("Abono automático de dotación, cuenta", cuentaId, error);
    return {
      error:
        "La cuenta se guardó, pero no se pudo actualizar la dotación del prestador. Vuelve a guardar «Retener / Descontar» para reintentar.",
    };
  }
}

/**
 * Al aprobar o desaprobar una cuenta, o al agregarle o quitarle un servicio,
 * pone al día los servicios contados solos de su prestador (`prestadores_servicios`).
 * Nunca hace fallar lo que se estaba guardando: si algo sale mal, lo corrige la
 * próxima vez que alguien abra la dotación.
 */
export async function recalcularServiciosDeCuenta(pool: Pool, cuentaId: string): Promise<void> {
  try {
    const [filas] = await pool.query<RowDataPacket[]>(
      `SELECT TRIM(c_id_alegra) AS id_alegra FROM app_fd_cuenta_cobro WHERE id = ? LIMIT 1`,
      [cuentaId]
    );
    const idAlegra = String(filas[0]?.id_alegra ?? "");
    if (!idAlegra) return;
    await sincronizarServiciosDe(pool, idAlegra);
  } catch (error) {
    console.error("Servicios automáticos, cuenta", cuentaId, error);
  }
}
