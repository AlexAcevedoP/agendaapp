import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT 
         id,
         orden,
         empleado,
         cedula,
         fecha_cumple    AS fechaCumple,
         correo,
         cargo,
         celular,
         direccion,
         talla_camisa    AS tallaCamisa,
         talla_pantalon  AS tallaPantalon,
         talla_zapatos   AS tallaZapatos,
         contacto_emergencia_nombre AS contactoEmergenciaNombre,
         contacto_emergencia_telefono AS contactoEmergenciaTelefono,
         metodo_pago AS metodoPago,
         numero_cuenta AS numeroCuenta,
         prestamos,
         tipo_contrato   AS tipoContrato,
         inicia_contrato AS iniciaContrato,
         fecha_actual    AS fechaActual,
         finaliza_contrato AS finalizaContrato,
         salario_base    AS salarioBase,
         aumento,
         historial_aumentos AS historialAumentos,
         historial_vacaciones AS historialVacaciones,
         historial_salarios AS historialSalarios,
         aux_transporte  AS auxTransporte,
         motivo_renuncia AS motivoRenuncia,
         DATEDIFF(CURDATE(), inicia_contrato) AS diasLaborados,
         vacaciones_acum AS vacacionesAcum,
         drive_folder_url AS driveFolderUrl,
         observaciones,
         segundo_contrato_inicio AS segundoContratoInicio,
         segundo_contrato_fin AS segundoContratoFin,
         segundo_contrato_motivo AS segundoContratoMotivo,
         tercer_contrato_inicio AS tercerContratoInicio,
         tercer_contrato_fin AS tercerContratoFin,
         tercer_contrato_motivo AS tercerContratoMotivo
       FROM empleados_contratos
       ORDER BY orden ASC, empleado ASC`
    );

    return NextResponse.json({ ok: true, data: rows });
  } catch (err: any) {
    console.error("/api/contratos/empleados GET error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error consultando empleados_contratos" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idRaw = searchParams.get("id");
    const id = idRaw ? Number(idRaw) : NaN;
    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { ok: false, message: "ID inválido o faltante" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const driveFolderUrlProvided = Object.prototype.hasOwnProperty.call(body, "driveFolderUrl");
    const salarioBaseProvided = Object.prototype.hasOwnProperty.call(body, "salarioBase");
    const auxTransporteProvided = Object.prototype.hasOwnProperty.call(body, "auxTransporte");
    const vacacionesAcumProvided = Object.prototype.hasOwnProperty.call(body, "vacacionesAcum");
    const ordenProvided = Object.prototype.hasOwnProperty.call(body, "orden");
    const cargoProvided = Object.prototype.hasOwnProperty.call(body, "cargo");
    const historialSalariosProvided = Object.prototype.hasOwnProperty.call(body, "historialSalarios");
    const historialAumentosProvided = Object.prototype.hasOwnProperty.call(body, "historialAumentos");
    const celularProvided = Object.prototype.hasOwnProperty.call(body, "celular");
    const direccionProvided = Object.prototype.hasOwnProperty.call(body, "direccion");
    const tallaCamisaProvided = Object.prototype.hasOwnProperty.call(body, "tallaCamisa");
    const tallaPantalonProvided = Object.prototype.hasOwnProperty.call(body, "tallaPantalon");
    const tallaZapatosProvided = Object.prototype.hasOwnProperty.call(body, "tallaZapatos");
    const contactoEmergenciaNombreProvided = Object.prototype.hasOwnProperty.call(body, "contactoEmergenciaNombre");
    const contactoEmergenciaTelefonoProvided = Object.prototype.hasOwnProperty.call(body, "contactoEmergenciaTelefono");
    const metodoPagoProvided = Object.prototype.hasOwnProperty.call(body, "metodoPago");
    const numeroCuentaProvided = Object.prototype.hasOwnProperty.call(body, "numeroCuenta");
    const prestamosProvided = Object.prototype.hasOwnProperty.call(body, "prestamos");

    const fields: string[] = [];
    const values: any[] = [];

    if (driveFolderUrlProvided) {
      const driveFolderUrl = body?.driveFolderUrl ? String(body.driveFolderUrl).trim() : null;
      fields.push("drive_folder_url = ?");
      values.push(driveFolderUrl);
    }

    if (salarioBaseProvided) {
      const salarioBase = body?.salarioBase != null ? Number(body.salarioBase) : null;
      fields.push("salario_base = ?");
      values.push(salarioBase);
    }

    if (auxTransporteProvided) {
      const auxTransporte = body?.auxTransporte != null ? Number(body.auxTransporte) : null;
      fields.push("aux_transporte = ?");
      values.push(auxTransporte);
    }

    if (vacacionesAcumProvided) {
      const vacacionesAcum = body?.vacacionesAcum != null ? Number(body.vacacionesAcum) : null;
      fields.push("vacaciones_acum = ?");
      values.push(vacacionesAcum);
    }

    if (ordenProvided) {
      const orden = body?.orden != null ? Number(body.orden) : null;
      fields.push("orden = ?");
      values.push(orden);
    }

    if (cargoProvided) {
      const cargo = body?.cargo != null ? String(body.cargo).trim() : null;
      fields.push("cargo = ?");
      values.push(cargo);
    }

    if (historialSalariosProvided) {
      const historialSalarios = body?.historialSalarios != null ? String(body.historialSalarios) : null;
      fields.push("historial_salarios = ?");
      values.push(historialSalarios);
    }

    if (historialAumentosProvided) {
      const historialAumentos = body?.historialAumentos != null ? String(body.historialAumentos) : null;
      fields.push("historial_aumentos = ?");
      values.push(historialAumentos);
    }

    if (celularProvided) {
      const celular = body?.celular ? String(body.celular).trim() : null;
      fields.push("celular = ?");
      values.push(celular);
    }

    if (direccionProvided) {
      const direccion = body?.direccion ? String(body.direccion).trim() : null;
      fields.push("direccion = ?");
      values.push(direccion);
    }

    if (tallaCamisaProvided) {
      const tallaCamisa = body?.tallaCamisa ? String(body.tallaCamisa).trim() : null;
      fields.push("talla_camisa = ?");
      values.push(tallaCamisa);
    }

    if (tallaPantalonProvided) {
      const tallaPantalon = body?.tallaPantalon ? String(body.tallaPantalon).trim() : null;
      fields.push("talla_pantalon = ?");
      values.push(tallaPantalon);
    }

    if (tallaZapatosProvided) {
      const tallaZapatos = body?.tallaZapatos ? String(body.tallaZapatos).trim() : null;
      fields.push("talla_zapatos = ?");
      values.push(tallaZapatos);
    }

    if (contactoEmergenciaNombreProvided) {
      const contactoEmergenciaNombre = body?.contactoEmergenciaNombre ? String(body.contactoEmergenciaNombre).trim() : null;
      fields.push("contacto_emergencia_nombre = ?");
      values.push(contactoEmergenciaNombre);
    }

    if (contactoEmergenciaTelefonoProvided) {
      const contactoEmergenciaTelefono = body?.contactoEmergenciaTelefono ? String(body.contactoEmergenciaTelefono).trim() : null;
      fields.push("contacto_emergencia_telefono = ?");
      values.push(contactoEmergenciaTelefono);
    }

    if (metodoPagoProvided) {
      const metodoPago = body?.metodoPago ? String(body.metodoPago).trim() : null;
      fields.push("metodo_pago = ?");
      values.push(metodoPago);
    }

    if (numeroCuentaProvided) {
      const numeroCuenta = body?.numeroCuenta ? String(body.numeroCuenta).trim() : null;
      fields.push("numero_cuenta = ?");
      values.push(numeroCuenta);
    }

    if (prestamosProvided) {
      const prestamos = body?.prestamos ? String(body.prestamos).trim() : null;
      fields.push("prestamos = ?");
      values.push(prestamos);
    }

    if (fields.length === 0) {
      return NextResponse.json(
        { ok: false, message: "No hay campos para actualizar" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    if (salarioBaseProvided) {
      const salarioBase = body?.salarioBase != null ? Number(body.salarioBase) : null;
      const nota = body?.nota ? String(body.nota).trim() : "";

      const [currentRows]: any = await pool.query(
        "SELECT salario_base FROM empleados_contratos WHERE id = ?",
        [id]
      );

      if (currentRows.length > 0) {
        const salarioAnterior = currentRows[0].salario_base;

        if (salarioAnterior !== salarioBase) {
          const fmt = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 });
          const anteriorStr = fmt.format(salarioAnterior);
          const nuevoStr = fmt.format(salarioBase || 0);

          const historialEntry = `${new Date().toISOString().split('T')[0]} - Cambio de salario: ${anteriorStr} -> ${nuevoStr}${nota ? `. Nota: ${nota}` : ""}`;

          fields.push("historial_salarios = CONCAT(IFNULL(historial_salarios, ''), ?, '\n')");
          values.push(historialEntry);
        }
      }
    }

    const [result]: any = await pool.query(
      `UPDATE empleados_contratos
         SET ${fields.join(", ")}
       WHERE id = ?`,
      [...values, id]
    );

    if (!result || (result.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    let historialSalarios = null;
    if (salarioBaseProvided) {
      const [updatedRows]: any = await pool.query(
        "SELECT historial_salarios FROM empleados_contratos WHERE id = ?",
        [id]
      );
      if (updatedRows.length > 0) {
        historialSalarios = updatedRows[0].historial_salarios;
      }
    }

    return NextResponse.json({ ok: true, historialSalarios });
  } catch (err: any) {
    console.error("/api/contratos/empleados PUT error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error actualizando contrato" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const empleado = String(body?.empleado || "").trim();
    const cedula = String(body?.cedula || "").trim();
    const fechaCumple = String(body?.fechaCumple || "").trim();
    const correo = String(body?.correo || "").trim();
    const cargo = String(body?.cargo || "").trim();
    const tipoContrato = String(body?.tipoContrato || "").trim();
    const iniciaContrato = String(body?.iniciaContrato || "").trim();
    const finalizaContrato = body?.finalizaContrato ? String(body.finalizaContrato).trim() : null;
    const salarioBase = Number(body?.salarioBase || 0);
    const aumento = body?.aumento !== undefined && body?.aumento !== null ? Number(body.aumento) : null;
    const auxTransporte = body?.auxTransporte !== undefined && body?.auxTransporte !== null ? Number(body.auxTransporte) : null;
    const motivoRenuncia = body?.motivoRenuncia ? String(body.motivoRenuncia).trim() : null;
    const diasLaborados = body?.diasLaborados !== undefined && body?.diasLaborados !== null ? Number(body.diasLaborados) : 0;
    const vacacionesAcum = body?.vacacionesAcum !== undefined && body?.vacacionesAcum !== null ? Number(body.vacacionesAcum) : 0;
    const driveFolderUrl = body?.driveFolderUrl ? String(body.driveFolderUrl).trim() : null;

    if (!empleado || !cedula || !fechaCumple || !correo || !cargo || !tipoContrato || !iniciaContrato || !salarioBase) {
      return NextResponse.json(
        { ok: false, message: "Faltan campos obligatorios" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const [result]: any = await pool.query(
      `INSERT INTO empleados_contratos (
         empleado,
         cedula,
         fecha_cumple,
         correo,
         cargo,
         tipo_contrato,
         inicia_contrato,
         fecha_actual,
         finaliza_contrato,
         salario_base,
         aumento,
         aux_transporte,
         motivo_renuncia,
         dias_laborados,
         vacaciones_acum,
         drive_folder_url
       ) VALUES (
         ?, ?, ?, ?, ?, ?, ?, CURDATE(), ?, ?, ?, ?, ?, ?, ?, ?
       )`,
      [
        empleado,
        cedula,
        fechaCumple,
        correo,
        cargo,
        tipoContrato,
        iniciaContrato,
        finalizaContrato,
        salarioBase,
        aumento,
        auxTransporte,
        motivoRenuncia,
        diasLaborados,
        vacacionesAcum,
        driveFolderUrl,
      ]
    );

    const insertId = result?.insertId as number | undefined;

    if (!insertId) {
      return NextResponse.json(
        { ok: false, message: "No se pudo obtener el ID insertado" },
        { status: 500 }
      );
    }

    const [rows] = await pool.query(
      `SELECT 
         id,
         empleado,
         cedula,
         fecha_cumple    AS fechaCumple,
         correo,
         cargo,
         tipo_contrato   AS tipoContrato,
         inicia_contrato AS iniciaContrato,
         fecha_actual    AS fechaActual,
         finaliza_contrato AS finalizaContrato,
         salario_base    AS salarioBase,
         aumento,
         historial_aumentos AS historialAumentos,
         aux_transporte  AS auxTransporte,
         motivo_renuncia AS motivoRenuncia,
         dias_laborados  AS diasLaborados,
         vacaciones_acum AS vacacionesAcum,
         drive_folder_url AS driveFolderUrl
       FROM empleados_contratos
       WHERE id = ?
       LIMIT 1`,
      [insertId]
    );

    const created = Array.isArray(rows) ? (rows as any[])[0] : null;

    return NextResponse.json({ ok: true, data: created });
  } catch (err: any) {
    console.error("/api/contratos/empleados POST error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error creando contrato" },
      { status: 500 }
    );
  }
}
