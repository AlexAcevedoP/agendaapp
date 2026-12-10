import { ConflictoRuta } from "@/lib/rutas";
import { RutaNoEncontrada, SolicitudInvalida, aDatetimeUtc, registrarBitacora, type Actor } from "@/lib/rutas-fases";
import { cuentaQueCobraRuta } from "@/lib/rutas-cobros";
import { MAX_EXPLICACION_HORAS, formatearMinutos, minutosDeJornada } from "@/lib/rutas-tarifas";
import { asegurarTablasCobroPorHora } from "@/lib/rutas-tarifas-db";

/**
 * Corregir la hora de inicio o la de llegada a la oficina de una ruta.
 *
 * El valor sugerido sale de esas dos horas, así que si el conductor marcó tarde
 * «Llegué a la oficina» (o inició la ruta antes de salir), logística las
 * corrige. La explicación es opcional. Queda en `rutas_correcciones_horas`,
 * que prestadores lee para mostrarle al conductor que su ruta se corrigió, y
 * en la bitácora. Solo mientras la ruta no esté liquidada: después ya está
 * aprobada o pagada con esas horas.
 */

const HOLGURA_RELOJ_MS = 5 * 60_000;

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

function instante(v: unknown): Date | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const s = String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(s)) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(Math.floor(t / 60_000) * 60_000) : null;
}

export interface CorreccionPedida {
  iniciada_at?: Date;
  finalizada_at?: Date;
  /** Para el conductor; opcional. */
  explicacion: string | null;
}

export function validarCorreccionHoras(body: any): { error: string } | { data: CorreccionPedida } {
  if (!body || typeof body !== "object") return { error: "Cuerpo inválido" };
  const inicio = instante(body.iniciada_at);
  const fin = instante(body.finalizada_at);
  if (inicio === null) return { error: "La hora de inicio no es válida" };
  if (fin === null) return { error: "La hora de llegada a la oficina no es válida" };
  if (inicio === undefined && fin === undefined) return { error: "Indica la hora que vas a corregir" };
  const explicacion =
    typeof body.explicacion === "string" && body.explicacion.trim()
      ? body.explicacion.trim().slice(0, MAX_EXPLICACION_HORAS)
      : null;
  return {
    data: { ...(inicio ? { iniciada_at: inicio } : {}), ...(fin ? { finalizada_at: fin } : {}), explicacion },
  };
}

function hora(d: Date): string {
  return d.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export interface ResultadoCorreccion {
  /** Cuenta de cobro del conductor, todavía sin aprobar, que lleva esta ruta. */
  cuenta: string | null;
  minutos_antes: number | null;
  minutos_despues: number | null;
}

export async function corregirHorasRuta(
  conn: any,
  rutaId: number,
  cambios: CorreccionPedida,
  actor: Actor,
  ahora: Date = new Date()
): Promise<ResultadoCorreccion> {
  // Antes de la transacción: la primera vez crea la tabla, y el DDL la cerraría.
  await asegurarTablasCobroPorHora(conn);

  await conn.beginTransaction();
  try {
    const [filas] = await conn.query(
      `SELECT id, codigo, estado, estado_pago, corte_id,
              DATE_FORMAT(iniciada_at, ${FORMATO_UTC}) AS iniciada_at,
              DATE_FORMAT(finalizada_at, ${FORMATO_UTC}) AS finalizada_at,
              DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fecha_inicio
       FROM rutas WHERE id = ? FOR UPDATE`,
      [rutaId]
    );
    const ruta = (filas as any[])[0];
    if (!ruta) throw new RutaNoEncontrada("Ruta no encontrada");
    if (ruta.estado_pago !== "pendiente" || ruta.corte_id != null) {
      throw new ConflictoRuta("La ruta ya está en una cuenta de cobro aprobada: sus horas ya no se pueden corregir.");
    }
    if (ruta.estado === "cancelada" || ruta.estado === "planeada" || !ruta.iniciada_at) {
      throw new ConflictoRuta("La ruta todavía no ha iniciado: no hay horas que corregir.");
    }
    if (cambios.finalizada_at && (ruta.estado !== "completada" || !ruta.finalizada_at)) {
      throw new ConflictoRuta("El conductor todavía no ha marcado la llegada a la oficina: no hay llegada que corregir.");
    }

    const inicioAntes = new Date(ruta.iniciada_at);
    const finAntes = ruta.finalizada_at ? new Date(ruta.finalizada_at) : null;
    const inicio = cambios.iniciada_at ?? inicioAntes;
    const fin = cambios.finalizada_at ?? finAntes;

    const alMinuto = (d: Date | null) => (d ? Math.floor(d.getTime() / 60_000) : null);
    const cambiaInicio = alMinuto(inicio) !== alMinuto(inicioAntes);
    const cambiaFin = alMinuto(fin) !== alMinuto(finAntes);
    if (!cambiaInicio && !cambiaFin) throw new SolicitudInvalida("Las horas quedaron iguales: no hay nada que corregir.");

    if (inicio.getTime() > ahora.getTime() + HOLGURA_RELOJ_MS || (fin && fin.getTime() > ahora.getTime() + HOLGURA_RELOJ_MS)) {
      throw new SolicitudInvalida("Una hora corregida no puede quedar en el futuro.");
    }
    const piso = Date.parse(`${ruta.fecha_inicio}T00:00:00-05:00`) - 24 * 3_600_000;
    if (inicio.getTime() < piso) {
      throw new SolicitudInvalida("El inicio no puede quedar más de un día antes de la fecha de la ruta.");
    }
    if (fin && fin.getTime() <= inicio.getTime()) {
      throw new SolicitudInvalida("La llegada a la oficina tiene que quedar después del inicio.");
    }

    const [visitas] = await conn.query(
      `SELECT DATE_FORMAT(MIN(t), ${FORMATO_UTC}) AS primera, DATE_FORMAT(MAX(t), ${FORMATO_UTC}) AS ultima FROM (
         SELECT entrega_at AS t FROM rutas_paradas WHERE ruta_id = ? AND entrega_estado <> 'pendiente' AND entrega_at IS NOT NULL
         UNION ALL
         SELECT recogida_at FROM rutas_paradas WHERE ruta_id = ? AND recogida_estado <> 'pendiente' AND recogida_at IS NOT NULL
         UNION ALL
         SELECT b.created_at FROM rutas_bitacora b
           JOIN rutas_paradas p ON p.ruta_id = b.ruta_id AND p.cot_id = b.cot_id AND p.estado = 'cancelada'
           WHERE b.ruta_id = ? AND b.accion = 'parada_no_se_pudo'
       ) v`,
      [rutaId, rutaId, rutaId]
    );
    const extremos = (visitas as any[])[0] ?? {};
    const primera = extremos.primera ? new Date(extremos.primera) : null;
    const ultima = extremos.ultima ? new Date(extremos.ultima) : null;
    if (primera && alMinuto(inicio)! > alMinuto(primera)!) {
      throw new SolicitudInvalida(`El inicio no puede quedar después del primer registro de la ruta (${hora(primera)}).`);
    }
    if (fin && ultima && alMinuto(fin)! < alMinuto(ultima)!) {
      throw new SolicitudInvalida(`La llegada a la oficina no puede quedar antes del último registro de la ruta (${hora(ultima)}).`);
    }

    await conn.query(`UPDATE rutas SET iniciada_at = ?, finalizada_at = ?, updated_by = ? WHERE id = ?`, [
      aDatetimeUtc(inicio),
      fin ? aDatetimeUtc(fin) : null,
      actor.id,
      rutaId,
    ]);

    await conn.query(
      `INSERT INTO rutas_correcciones_horas
         (ruta_id, inicio_antes, inicio_despues, llegada_antes, llegada_despues, explicacion,
          corregida_at, corregida_por, corregida_por_nombre)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [
        rutaId,
        cambiaInicio ? aDatetimeUtc(inicioAntes) : null,
        cambiaInicio ? aDatetimeUtc(inicio) : null,
        cambiaFin && finAntes ? aDatetimeUtc(finAntes) : null,
        cambiaFin && fin ? aDatetimeUtc(fin) : null,
        cambios.explicacion,
        actor.id,
        actor.nombre,
      ]
    );

    const minutosAntes = minutosDeJornada(inicioAntes.toISOString(), finAntes?.toISOString() ?? null);
    const minutosDespues = minutosDeJornada(inicio.toISOString(), fin?.toISOString() ?? null);
    const partes: string[] = [];
    if (cambiaInicio) partes.push(`Inicio: ${hora(inicioAntes)} → ${hora(inicio)}`);
    if (cambiaFin && finAntes && fin) partes.push(`Llegada a la oficina: ${hora(finAntes)} → ${hora(fin)}`);
    if (minutosAntes !== null && minutosDespues !== null) {
      partes.push(`Toda la ruta: ${formatearMinutos(minutosAntes)} → ${formatearMinutos(minutosDespues)}`);
    }
    if (cambios.explicacion) partes.push(`Explicación: ${cambios.explicacion}`);
    await registrarBitacora(conn, { rutaId, accion: "horas_corregidas", detalle: partes.join(" · "), actor });

    const cuenta = await cuentaQueCobraRuta(conn, rutaId);
    await conn.commit();
    return { cuenta, minutos_antes: minutosAntes, minutos_despues: minutosDespues };
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}
