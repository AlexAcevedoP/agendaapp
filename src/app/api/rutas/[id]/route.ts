import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  ConflictoRuta,
  buscarConductor,
  cargarRuta,
  confirmaEliminacion,
  fraseParaEliminar,
  rutaTieneFasesRegistradas,
  sincronizarParadas,
  validarPayloadRuta,
} from "@/lib/rutas";
import {
  MENSAJE_CHOQUE,
  RutaNoEncontrada,
  esChoqueDeConcurrencia,
  reabrirSiQuedanPendientes,
  statusDeError,
} from "@/lib/rutas-fases";
import { cuentaQueCobraRuta } from "@/lib/rutas-cobros";
import { borrarEvidencias } from "@/lib/rutas-evidencias-storage";
import { cotsQueSacanEquipo, registrarSalidaPorRuta } from "@/lib/reservas-salida-ruta";

export const runtime = "nodejs";

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: raw } = await params;
  const id = parseId(raw);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const ruta = await cargarRuta(connection, id);
      if (!ruta) return NextResponse.json({ error: "Ruta no encontrada" }, { status: 404 });
      return NextResponse.json({ ruta });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id] GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: raw } = await params;
  const id = parseId(raw);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const validado = validarPayloadRuta(body);
  if ("error" in validado) {
    return NextResponse.json({ error: validado.error }, { status: 400 });
  }
  const data = validado.data;

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const conductor = await buscarConductor(connection, data.conductor_contact_id);
      if (!conductor) {
        return NextResponse.json(
          { error: "El contacto no existe o ya no tiene el rol Conductores" },
          { status: 400 }
        );
      }

      let cotsAntes = new Set<string>();
      await connection.beginTransaction();
      try {
        const [existe] = await connection.query(
          `SELECT id, estado_pago, corte_id FROM rutas WHERE id = ? FOR UPDATE`,
          [id]
        );
        const actual = (existe as any[])[0];
        if (!actual) throw new RutaNoEncontrada("Ruta no encontrada");

        if (actual.estado_pago !== "pendiente" || actual.corte_id != null) {
          throw new ConflictoRuta("La ruta ya está en una cuenta de cobro aprobada y no se puede modificar");
        }

        await connection.query(
          `UPDATE rutas SET
             fecha_inicio = ?, fecha_fin = ?, conductor_contact_id = ?, conductor_nombre = ?,
             conductor_documento = ?, vehiculo = ?, instrucciones = ?, updated_by = ?
           WHERE id = ?`,
          [
            data.fecha_inicio,
            data.fecha_fin,
            data.conductor_contact_id,
            conductor.nombre,
            conductor.documento,
            data.vehiculo,
            data.instrucciones,
            `logistica:${auth.email}`,
            id,
          ]
        );
        const [antes] = await connection.query(
          `SELECT cot_id FROM rutas_paradas WHERE ruta_id = ?`,
          [id]
        );
        cotsAntes = new Set((antes as any[]).map((p) => String(p.cot_id)));

        await sincronizarParadas(connection, id, data.paradas, `logistica:${auth.email}`);
        await reabrirSiQuedanPendientes(
          connection,
          id,
          { id: `logistica:${auth.email}`, nombre: auth.nombre ?? auth.email },
          "Logística cambió los servicios de la ruta"
        );
        await connection.commit();
      } catch (e) {
        await connection.rollback();
        const status = statusDeError(e);
        if (status) return NextResponse.json({ error: (e as Error).message }, { status });
        if (esChoqueDeConcurrencia(e)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
        throw e;
      }

      const ruta = await cargarRuta(connection, id);

      // Solo los servicios que entraron con este cambio: los que ya estaban
      // salieron al crear la ruta, y si bodega deshizo esa salida no se repite.
      const salida = await registrarSalidaPorRuta(
        cotsQueSacanEquipo(data.paradas).filter((cot) => !cotsAntes.has(cot)),
        { id, codigo: ruta?.codigo ?? null },
        auth.email
      );

      return NextResponse.json({ success: true, ruta, salida });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id] PUT error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

class FaltaConfirmacion extends ConflictoRuta {
  constructor(message: string, readonly frase: string) {
    super(message);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: raw } = await params;
  const id = parseId(raw);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const body = await request.json().catch(() => ({}));

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    let conEvidencia: { codigo: string; archivos: string[] } | null = null;
    try {
      await connection.beginTransaction();
      try {
        const [rows] = await connection.query(
          `SELECT codigo, estado_pago, corte_id FROM rutas WHERE id = ? FOR UPDATE`,
          [id]
        );
        const actual = (rows as any[])[0];
        if (!actual) throw new RutaNoEncontrada("Ruta no encontrada");
        if (actual.estado_pago !== "pendiente" || actual.corte_id != null) {
          throw new ConflictoRuta("La ruta ya está en una cuenta de cobro aprobada y no se puede eliminar");
        }
        const cuenta = await cuentaQueCobraRuta(connection, id);
        if (cuenta) {
          throw new ConflictoRuta(
            `La ruta está en la cuenta de cobro ${cuenta} del conductor y no se puede eliminar. Primero el conductor tiene que quitarla de esa cuenta.`
          );
        }
        await connection.query(`SELECT id FROM rutas_paradas WHERE ruta_id = ? FOR UPDATE`, [id]);

        if (await rutaTieneFasesRegistradas(connection, id)) {
          const ruta = { id, codigo: actual.codigo ?? null };
          if (!confirmaEliminacion(body?.confirmacion, ruta)) {
            throw new FaltaConfirmacion(
              "La ruta tiene entregas o recogidas registradas, o fotos y firmas de registros que se deshicieron. Eliminarla las borra para siempre.",
              fraseParaEliminar(ruta)
            );
          }
          const [evidencias] = await connection.query(
            `SELECT storage_path FROM rutas_evidencias WHERE ruta_id = ?`,
            [id]
          );
          conEvidencia = {
            codigo: actual.codigo || `#${id}`,
            archivos: (evidencias as any[])
              .map((e) => String(e.storage_path ?? ""))
              .filter((p) => p.startsWith(`Rutas/${id}/`)),
          };
          await connection.query(`DELETE FROM rutas_evidencias WHERE ruta_id = ?`, [id]);
        }

        await connection.query(`DELETE FROM rutas WHERE id = ?`, [id]);
        await connection.commit();
      } catch (e) {
        await connection.rollback();
        if (e instanceof FaltaConfirmacion) {
          return NextResponse.json({ error: e.message, confirmacion: e.frase }, { status: 409 });
        }
        const status = statusDeError(e);
        if (status) return NextResponse.json({ error: (e as Error).message }, { status });
        if (esChoqueDeConcurrencia(e)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
        throw e;
      }
    } finally {
      connection.release();
    }

    if (conEvidencia) {
      console.info(
        `/api/rutas/[id] DELETE: ${conEvidencia.codigo} eliminada con su evidencia (${conEvidencia.archivos.length} archivo(s)) por logistica:${auth.email}`
      );
      await borrarEvidencias(conEvidencia.archivos);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id] DELETE error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
