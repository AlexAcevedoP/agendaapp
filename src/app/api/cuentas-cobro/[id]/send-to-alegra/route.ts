import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;

    const [rows]: any = await pool.query(
      `SELECT 
         c.id,
         COALESCE(
           CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)), 
           c.createdByName
         ) AS createdByName,
         c.c_total,
         c.c_extra_hour_value,
         c.c_adjust,
         c.c_withhold,
         c.c_devolver,
         c.c_id_alegra,
         c.c_observations,
         c.c_cc_status,
         c.c_pay_status,
         c.c_documento,
         c.corte_id,
         pm.c_bank_name,
         pm.c_account_type,
         pm.c_account_number
       FROM app_fd_cuenta_cobro c
       LEFT JOIN app_fd_payment_methods pm ON pm.id = c.c_payment_method
       LEFT JOIN app_fd_alegra_contacts ac ON ac.c_id_alegra = c.c_id_alegra
       WHERE c.id = ?
       LIMIT 1`,
      [id]
    );

    const cuenta = Array.isArray(rows) && rows.length ? rows[0] : null;
    if (!cuenta) {
      return NextResponse.json({ error: "Cuenta de cobro no encontrada" }, { status: 404 });
    }

    const isApproved = cuenta.c_cc_status === 'true' || cuenta.c_cc_status === true || cuenta.c_cc_status === 1;
    if (!isApproved) {
      return NextResponse.json({ error: "La cuenta de cobro debe estar aprobada antes de enviar a Alegra" }, { status: 400 });
    }

    const [services]: any = await pool.query(
      `SELECT 
         id,
         c_funcion,
         c_service_value,
         c_extra_hours,
         c_nombre_ph_empresa
       FROM app_fd_con_cuentas_cobro
       WHERE c_fk = ?
       ORDER BY dateCreated ASC, id ASC`,
      [id]
    );

    if (!Array.isArray(services) || services.length === 0) {
      return NextResponse.json({ error: "No hay servicios asociados a esta cuenta de cobro" }, { status: 400 });
    }

    let jornales = 0;
    let telefonia = 0;
    let transporte = 0;
    const observaciones = {
      telefonia: '',
      jornales: '',
      transporte: '',
    };

    const nombresPhEmpresa = new Set<string>();

    const extraHourValue = parseFloat(cuenta.c_extra_hour_value) || 0;
    const adjust = parseFloat(cuenta.c_adjust) || 0;
    const devolver = parseFloat(cuenta.c_devolver) || 0;

    services.forEach((doc: any) => {
      const funcion = (doc.c_funcion || '').trim();
      const serviceValue = parseFloat(doc.c_service_value) || 0;
      const extraHours = parseFloat(doc.c_extra_hours) || 0;

      if (doc.c_nombre_ph_empresa && doc.c_nombre_ph_empresa.trim()) {
        nombresPhEmpresa.add(doc.c_nombre_ph_empresa.trim());
      }

      if (funcion === "Telefonia Movil") {
        telefonia += serviceValue;
        observaciones.telefonia += 'Telefonia Movil';
      } else if (funcion === "Transporte") {
        transporte += serviceValue;
        observaciones.transporte += 'Transporte';
      } else {
        if (extraHours !== 0) {
          jornales += extraHourValue * extraHours;
        }
        jornales += serviceValue;
        if (observaciones.jornales) {
          observaciones.jornales += ', ' + (doc.c_nombre_ph_empresa || '');
        } else {
          observaciones.jornales = doc.c_nombre_ph_empresa || '';
        }
      }
    });

    const unidadStr = Array.from(nombresPhEmpresa).join(', ');

    const today = new Date();
    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const alegraPayload: any = {
      date: formatDate(today),
      dueDate: formatDate(today),
      observations: '',
      termsConditions: null,
      status: "open",
      provider: {
        id: String(cuenta.c_id_alegra)
      },
      numberTemplate: {
        prefix: "DS",
        id: "30"
      },
      total: parseFloat(cuenta.c_total) || 0,
      totalPaid: 0,
      balance: parseFloat(cuenta.c_total) || 0,
      decimalPrecision: 0,
      warehouse: {
        id: "1",
        name: "Principal"
      },
      type: "supportDocument",
      physicalDocument: {
        number: ""
      },
      payments: [],
      purchases: {
        categories: []
      },
      retentions: [],
      costCenter: null
    };

    const accountIdJornales = "5266";
    const accountIdTelefonia = "5227";
    const accountIdTransporte = "5508";
    const accountIdAjusteNovedades = "5481";

    if (jornales !== 0) {
      alegraPayload.purchases.categories.push({
        id: accountIdJornales,
        name: "Jornales",
        price: Math.round(jornales),
        discount: "0.00",
        observations: observaciones.jornales,
        tax: [],
        quantity: "1",
        subtotal: Math.round(jornales),
        total: Math.round(jornales)
      });
    }

    if (telefonia !== 0) {
      alegraPayload.purchases.categories.push({
        id: accountIdTelefonia,
        name: "Telefonía Móvil",
        price: Math.round(telefonia),
        discount: "0.00",
        observations: observaciones.telefonia,
        tax: [],
        quantity: "1",
        subtotal: Math.round(telefonia),
        total: Math.round(telefonia)
      });
    }

    if (transporte !== 0) {
      alegraPayload.purchases.categories.push({
        id: accountIdTransporte,
        name: "TRANSPORTE DE PROVEEDORES COSTO",
        price: Math.round(transporte),
        discount: "0.00",
        observations: observaciones.transporte,
        tax: [],
        quantity: "1",
        subtotal: Math.round(transporte),
        total: Math.round(transporte)
      });
    }

    if (adjust !== 0) {
      alegraPayload.purchases.categories.push({
        id: accountIdAjusteNovedades,
        name: "73051301 - TRANSPORTE PARA ASAMBLEAS",
        price: Math.round(adjust),
        discount: "0.00",
        observations: "",
        tax: [],
        quantity: "1",
        subtotal: Math.round(adjust),
        total: Math.round(adjust)
      });
    }

    const alegraUser = process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER;
    const alegraToken = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;

    if (!alegraUser || !alegraToken) {
      return NextResponse.json({ error: "Credenciales de Alegra no configuradas" }, { status: 500 });
    }

    const authString = `${alegraUser}:${alegraToken}`;
    const authToken = Buffer.from(authString).toString('base64');

    const alegraResponse = await fetch('https://api.alegra.com/api/v1/bills', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${authToken}`
      },
      body: JSON.stringify(alegraPayload)
    });

    if (!alegraResponse.ok) {
      const errorData = await alegraResponse.json().catch(() => ({}));
      console.error('Error de Alegra:', errorData);
      return NextResponse.json({
        error: "Error al enviar a Alegra",
        details: errorData
      }, { status: alegraResponse.status });
    }

    const alegraData = await alegraResponse.json();
    const billNumber = `${alegraData.numberTemplate?.prefix || 'DS'}-${alegraData.numberTemplate?.number || alegraData.number}`;

    const linkAlegra = `https://app.alegra.com/bill/view/id/${alegraData.id}`;

    const cuentaCobroNumericId = (() => {
      const digits = String(id).replace(/[^0-9]/g, "");
      if (!digits) return null;
      const n = parseInt(digits, 10);
      return Number.isFinite(n) ? n : null;
    })();

    const totalEnviado = Math.round(jornales + telefonia + transporte + adjust);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `UPDATE app_fd_cuenta_cobro SET c_pay_status = 'true', link_alegra = ? WHERE id = ?`,
        [linkAlegra, id]
      );

      await conn.query(`DELETE FROM payments_control WHERE alegra_bill_id = ?`, [String(alegraData.id)]);
      if (cuentaCobroNumericId != null) {
        await conn.query(`DELETE FROM payments_control WHERE cuenta_cobro_id = ?`, [cuentaCobroNumericId]);
      }

      await conn.query(
        `INSERT INTO payments_control (
          alegra_bill_id,
          alegra_bill_number,
          cuenta_cobro_id,
          prestador_nombre,
          valor_total,
          fecha_envio,
          retencion_descuento,
          valor_devolver,
          entidad_bancaria,
          tipo_cuenta,
          numero_cuenta,
          unidad,
          inscrito_como,
          estado,
          observaciones,
          identificacion,
          corte_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
        [
          String(alegraData.id),
          billNumber,
          cuentaCobroNumericId,
          cuenta.createdByName || '',
          totalEnviado,
          formatDate(today),
          parseFloat(cuenta.c_withhold) || 0,
          devolver,
          cuenta.c_bank_name || '',
          cuenta.c_account_type || '',
          cuenta.c_account_number || '',
          unidadStr,
          cuenta.c_observations || '',
          cuenta.c_documento || '',
          cuenta.corte_id || null
        ]
      );

      await conn.commit();
      notifyControlPagosChange();
    } catch (txErr) {
      await conn.rollback();
      console.error('Error en transacción payments_control:', txErr);
      return NextResponse.json({
        error: "El documento se creó en Alegra pero falló al guardar en la base de datos. Reintente con 'Deshacer y volver a enviar'.",
        details: { alegraId: alegraData.id, billNumber, dbError: String(txErr) }
      }, { status: 500 });
    } finally {
      conn.release();
    }

    return NextResponse.json({
      success: true,
      message: "Documento soporte enviado correctamente a Alegra",
      alegraDocument: {
        id: alegraData.id,
        number: alegraData.numberTemplate?.number || alegraData.number,
        fullNumber: billNumber
      },
      breakdown: {
        jornales: Math.round(jornales),
        telefonia: Math.round(telefonia),
        transporte: Math.round(transporte),
        ajusteNovedades: Math.round(adjust),
        total: Math.round(jornales + adjust)
      }
    });

  } catch (e: any) {
    console.error('Error en send-to-alegra:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
