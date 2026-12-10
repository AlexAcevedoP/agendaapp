import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  SELECT_RUTA,
  buscarConductor,
  cargarParadas,
  cargarRuta,
  esEstadoRuta,
  fechaISO,
  insertarParadas,
  mapRutaRow,
  validarPayloadRuta,
} from "@/lib/rutas";
import { cotsQueSacanEquipo, registrarSalidaPorRuta } from "@/lib/reservas-salida-ruta";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(request.url);
  const desde = fechaISO(url.searchParams.get("desde"));
  const hasta = fechaISO(url.searchParams.get("hasta"));
  const conductor = (url.searchParams.get("conductor") || "").trim();
  const estadoParam = url.searchParams.get("estado");
  const q = (url.searchParams.get("q") || "").trim();

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const where: string[] = [];
      const params: any[] = [];

      if (desde) {
        where.push("(r.fecha_fin IS NULL OR r.fecha_fin >= ?)");
        params.push(desde);
      }
      if (hasta) {
        where.push("r.fecha_inicio <= ?");
        params.push(hasta);
      }
      if (conductor) {
        where.push("r.conductor_contact_id = ?");
        params.push(conductor);
      }
      if (estadoParam && esEstadoRuta(estadoParam)) {
        where.push("r.estado = ?");
        params.push(estadoParam);
      }
      if (q) {
        const like = `%${q}%`;
        where.push(`(
          r.codigo LIKE ? OR r.conductor_nombre LIKE ? OR r.vehiculo LIKE ?
          OR EXISTS (
            SELECT 1 FROM rutas_paradas p
            WHERE p.ruta_id = r.id AND (
              p.cot_id LIKE ? OR p.cliente LIKE ? OR p.lugar LIKE ? OR p.municipio LIKE ? OR p.descripcion LIKE ?
            )
          )
        )`);
        params.push(like, like, like, like, like, like, like, like);
      }

      const [rows] = await connection.query(
        `SELECT ${SELECT_RUTA} FROM rutas r
         ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
         ORDER BY r.fecha_inicio DESC, r.id DESC
         LIMIT 500`,
        params
      );

      const base = (rows as any[]).map(mapRutaRow);
      const paradas = await cargarParadas(connection, base.map((r) => r.id));
      const rutas = base.map((r) => ({ ...r, paradas: paradas.get(r.id) ?? [] }));

      return NextResponse.json({ rutas, total: rutas.length });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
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

      let rutaId = 0;
      await connection.beginTransaction();
      try {
        const [res]: any = await connection.query(
          `INSERT INTO rutas
             (fecha_inicio, fecha_fin, conductor_contact_id, conductor_nombre, conductor_documento,
              vehiculo, instrucciones, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.fecha_inicio,
            data.fecha_fin,
            data.conductor_contact_id,
            conductor.nombre,
            conductor.documento,
            data.vehiculo,
            data.instrucciones,
            `logistica:${auth.email}`,
            `logistica:${auth.email}`,
          ]
        );
        rutaId = Number(res.insertId);

        await connection.query(
          `UPDATE rutas SET codigo = CONCAT('RT-', LPAD(id, 4, '0')) WHERE id = ?`,
          [rutaId]
        );
        await insertarParadas(connection, rutaId, data.paradas, `logistica:${auth.email}`);
        await connection.commit();

      } catch (e) {
        await connection.rollback();
        throw e;
      }

      const ruta = await cargarRuta(connection, rutaId);

      // La ruta ya quedó guardada: el equipo de sus entregas sale de bodega.
      const salida = await registrarSalidaPorRuta(
        cotsQueSacanEquipo(data.paradas),
        { id: rutaId, codigo: ruta?.codigo ?? null },
        auth.email
      );

      return NextResponse.json({ success: true, ruta, salida }, { status: 201 });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas POST error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
