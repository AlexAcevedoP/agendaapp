import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const year = searchParams.get("year");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const invoiceStatus = searchParams.get("invoiceStatus");
    const search = searchParams.get("search");

    const pool = getDbPool();

    const invConditions: string[] = ["COALESCE(inv.c_voided, 0) = 0", "inv.c_created IS NOT NULL"];
    const invParams: any[] = [];

    if (dateFrom && dateTo) {
      invConditions.push(`DATE(inv.c_created) BETWEEN ? AND ?`);
      invParams.push(dateFrom, dateTo);
    } else if (dateFrom) {
      invConditions.push(`DATE(inv.c_created) >= ?`);
      invParams.push(dateFrom);
    } else if (dateTo) {
      invConditions.push(`DATE(inv.c_created) <= ?`);
      invParams.push(dateTo);
    } else if (year) {
      invConditions.push(`YEAR(inv.c_created) = ?`);
      invParams.push(year);
    }

    if (invoiceStatus) {
      invConditions.push(`inv.c_status = ?`);
      invParams.push(invoiceStatus);
    }

    const invWhere = `WHERE ${invConditions.join(" AND ")}`;

    const cteSubquery = `
      SELECT
        inv.c_id_cot,
        MIN(inv.c_created) AS fecha_factura,
        GROUP_CONCAT(DISTINCT inv.c_number_invoice ORDER BY inv.c_created SEPARATOR ', ') AS numeros_factura,
        GROUP_CONCAT(DISTINCT inv.c_status) AS statuses
      FROM app_fd_advance_invoice inv
      ${invWhere}
      GROUP BY inv.c_id_cot
    `;

    const searchConditions: string[] = [];
    const searchQueryParams: any[] = [];
    if (search) {
      const raw = String(search).trim();
      const num = raw.replace(/[^0-9]/g, "");
      if (num) {
        searchConditions.push("(cf.c_id_cot LIKE ? OR REPLACE(cf.c_id_cot, 'COT-', '') LIKE ?)");
        searchQueryParams.push(`%${num}%`, `%${num}%`);
      } else {
        searchConditions.push("cli.c_nombre_ph_empresa LIKE ?");
        searchQueryParams.push(`%${raw}%`);
      }
    }
    const searchWhere = searchConditions.length
      ? "WHERE " + searchConditions.join(" AND ")
      : "";

    const subtotalExpr = `(CAST(item.c_precio AS DECIMAL(14,2)) * CAST(item.c_cantidad AS DECIMAL(14,2)))`;
    const descuentoExpr = `COALESCE(CAST(item.c_descuento_val AS DECIMAL(14,2)), 0)`;
    const ivaExpr = `COALESCE(CAST(item.c_val_iva AS DECIMAL(14,2)), 0)`;
    const totalExpr = `(${subtotalExpr} - ${descuentoExpr} + ${ivaExpr})`;

    const cotizacionesQuery = `
      WITH cots_facturadas AS (${cteSubquery})
      SELECT
        cf.c_id_cot           AS cotizacion,
        cf.fecha_factura      AS fecha,
        cf.numeros_factura    AS facturas,
        cf.statuses           AS estado,
        MAX(cli.c_nombre_ph_empresa) AS cliente,
        MAX(cli.c_NIT_cliente)       AS nit,
        MAX(srv.c_eleccion_servicio) AS servicio,
        COUNT(item.id)                                           AS cantidadItems,
        COALESCE(SUM(CAST(item.c_cantidad AS DECIMAL(14,2))), 0) AS cantidadTotal,
        COALESCE(SUM(${subtotalExpr}), 0)  AS subtotal,
        COALESCE(SUM(${ivaExpr}), 0)       AS iva,
        COALESCE(SUM(${descuentoExpr}), 0) AS descuento,
        COALESCE(SUM(${totalExpr}), 0)     AS total
      FROM cots_facturadas cf
      INNER JOIN app_fd_sol_cot_client  cli ON cf.c_id_cot = cli.id
      INNER JOIN app_fd_sol_cot_service srv ON cf.c_id_cot = srv.id
      LEFT  JOIN app_fd_plantilla_cotizacion item ON item.c_fk = cf.c_id_cot
      ${searchWhere}
      GROUP BY cf.c_id_cot, cf.fecha_factura, cf.numeros_factura, cf.statuses
      ORDER BY cf.fecha_factura DESC
    `;

    const detalleQuery = `
      WITH cots_facturadas AS (${cteSubquery})
      SELECT
        cf.c_id_cot              AS cotizacion,
        cf.fecha_factura         AS fecha,
        cf.numeros_factura       AS factura,
        cf.statuses              AS estado,
        cli.c_nombre_ph_empresa  AS cliente,
        cli.c_NIT_cliente        AS nit,
        COALESCE(
          NULLIF(TRIM(CONCAT_WS(', ', NULLIF(TRIM(ac.c_address),''), NULLIF(TRIM(ac.c_city),''), NULLIF(TRIM(ac.c_department),''))), ''),
          cli.c_direccion_ph_empresa
        ) AS direccion,
        item.id                  AS itemId,
        COALESCE(NULLIF(TRIM(item.c_name), ''), NULLIF(TRIM(item.c_nombre_dp), ''), 'Sin nombre') AS itemNombre,
        CAST(item.c_cantidad      AS DECIMAL(14,2)) AS cantidad,
        CAST(item.c_precio        AS DECIMAL(14,2)) AS precioUnitario,
        CAST(item.c_descuento     AS DECIMAL(5,2))  AS descuentoPct,
        ${descuentoExpr} AS descuentoValor,
        CAST(item.c_impuesto      AS DECIMAL(5,2))  AS impuestoPct,
        ${ivaExpr}       AS ivaValor,
        ${subtotalExpr}  AS subtotal,
        ${totalExpr}     AS total,
        cf.fecha_factura AS fechaFactura
      FROM cots_facturadas cf
      INNER JOIN app_fd_plantilla_cotizacion item ON item.c_fk = cf.c_id_cot
      INNER JOIN app_fd_sol_cot_client  cli  ON cf.c_id_cot = cli.id
      INNER JOIN app_fd_sol_cot_service srv  ON cf.c_id_cot = srv.id
      LEFT  JOIN app_fd_alegra_contacts ac   ON ac.c_nit = cli.c_NIT_cliente
      ${searchWhere}
      ORDER BY cf.fecha_factura DESC, item.dateCreated ASC
    `;

    const yearsQuery = `
      SELECT DISTINCT YEAR(c_created) AS y
      FROM app_fd_advance_invoice
      WHERE c_voided = 0 AND c_created IS NOT NULL
      ORDER BY y DESC
    `;

    const runQuery = async (sql: string, args: any[] = []): Promise<any> => {
      try {
        return await pool.query(sql, args);
      } catch (e: any) {
        if (e?.code === 'PROTOCOL_CONNECTION_LOST' || e?.code === 'ECONNRESET' || e?.fatal) {
          console.warn("🔄 Reintentando query tras conexión perdida:", e.code);
          return await pool.query(sql, args);
        }
        throw e;
      }
    };

    const queryParams = [...invParams, ...searchQueryParams];

    const [cotizacionesRes, detalleRes, yearsRes] = await Promise.all([
      runQuery(cotizacionesQuery, queryParams),
      runQuery(detalleQuery, queryParams),
      runQuery(yearsQuery),
    ]);

    const cotizaciones = (cotizacionesRes as any)[0];
    const detalle      = (detalleRes as any)[0];
    const years        = ((yearsRes as any)[0] as any[]).map((r: any) => r.y);

    console.log("🔍 [informes] cotizaciones:", cotizaciones.length, "detalle:", detalle.length);

    const itemMap = new Map<string, {
      vecesUsado: number;
      cantidadTotal: number;
      precioSum: number;
      subtotalTotal: number;
      ivaTotal: number;
      totalFacturado: number;
    }>();

    for (const d of detalle as any[]) {
      const name = d.itemNombre || 'Sin nombre';
      const entry = itemMap.get(name);
      if (entry) {
        entry.vecesUsado++;
        entry.cantidadTotal += Number(d.cantidad || 0);
        entry.precioSum += Number(d.precioUnitario || 0);
        entry.subtotalTotal += Number(d.subtotal || 0);
        entry.ivaTotal += Number(d.ivaValor || 0);
        entry.totalFacturado += Number(d.total || 0);
      } else {
        itemMap.set(name, {
          vecesUsado: 1,
          cantidadTotal: Number(d.cantidad || 0),
          precioSum: Number(d.precioUnitario || 0),
          subtotalTotal: Number(d.subtotal || 0),
          ivaTotal: Number(d.ivaValor || 0),
          totalFacturado: Number(d.total || 0),
        });
      }
    }

    const items = Array.from(itemMap.entries())
      .map(([itemNombre, v]) => ({
        itemNombre,
        vecesUsado: v.vecesUsado,
        cantidadTotal: v.cantidadTotal,
        precioPromedio: Math.round((v.precioSum / v.vecesUsado) * 100) / 100,
        subtotalTotal: v.subtotalTotal,
        ivaTotal: v.ivaTotal,
        totalFacturado: v.totalFacturado,
      }))
      .sort((a, b) => b.totalFacturado - a.totalFacturado);

    const totalCotizaciones = cotizaciones.length;
    const totalItems = detalle.length;
    const totalItemsDistintos = items.length;
    const totalFacturado = cotizaciones.reduce(
      (acc: number, c: any) => acc + Number(c.total || 0), 0
    );
    const totalSubtotal = cotizaciones.reduce(
      (acc: number, c: any) => acc + Number(c.subtotal || 0), 0
    );
    const totalIva = cotizaciones.reduce(
      (acc: number, c: any) => acc + Number(c.iva || 0), 0
    );
    const totalDescuento = cotizaciones.reduce(
      (acc: number, c: any) => acc + Number(c.descuento || 0), 0
    );

    return NextResponse.json({
      resumen: {
        totalCotizaciones,
        totalItems,
        totalItemsDistintos,
        totalSubtotal,
        totalIva,
        totalDescuento,
        totalFacturado,
      },
      cotizaciones,
      items,
      detalle,
      years,
    });
  } catch (err: any) {
    console.error("/api/informes error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
