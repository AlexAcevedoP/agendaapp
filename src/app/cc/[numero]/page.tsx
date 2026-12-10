import type { Metadata } from "next";
import { getDbPool } from "@/lib/db";
import { matchNumeroSql, parsearNumero } from "@/lib/cuenta-cobro-numero";
import CuentaCobroTemplate from "@/app/dashboard/modules/CuentaCobroTemplate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const SELECT_CUENTA = `
  SELECT
    c.id,
    COALESCE(
      CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)),
      c.createdByName
    ) AS createdByName,
    c.dateCreated,
    c.c_total,
    c.c_extra_hour_value,
    c.c_adjust,
    c.c_withhold,
    c.c_devolver,
    c.c_cc_status,
    c.c_pay_status,
    c.link_alegra,
    c.c_id_alegra,
    c.c_documento,
    ac.c_address AS c_direccion,
    ac.c_email AS c_email,
    c.c_observations,
    c.c_signature,
    pm.c_bank_name,
    pm.c_account_type,
    pm.c_account_number,
    pm.c_cc
  FROM app_fd_cuenta_cobro c
  LEFT JOIN app_fd_payment_methods pm
    ON pm.id = c.c_payment_method
  LEFT JOIN app_fd_alegra_contacts ac
    ON ac.c_id_alegra = c.c_id_alegra
  WHERE ${matchNumeroSql("c")}
  LIMIT 1`;

function Aviso({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <div style={{ maxWidth: 560, margin: "80px auto", padding: "0 24px", textAlign: "center" }}>
      <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>{titulo}</h1>
      <p style={{ fontSize: 14, color: "#6b7280" }}>{detalle}</p>
    </div>
  );
}

function comoJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export default async function CuentaCobroPublicaPage(
  { params }: { params: Promise<{ numero: string }> }
) {
  const { numero } = await params;
  const parsed = parsearNumero(numero);
  if (!parsed) {
    return (
      <Aviso
        titulo="Número inválido"
        detalle="Formatos aceptados: CC-2963, cc2963 o 2963."
      />
    );
  }

  let cuenta: any = null;
  let servicios: any[] = [];
  try {
    const pool = getDbPool();
    const [rows]: any = await pool.query(SELECT_CUENTA, [parsed.id, parsed.n]);
    cuenta = Array.isArray(rows) && rows.length ? comoJson(rows[0]) : null;

    if (cuenta) {
      const [svc]: any = await pool.query(
        `SELECT
           id,
           c_fecha,
           c_cot_number,
           c_c_full_name,
           c_fk,
           c_extra_hours,
           c_doc_status,
           c_nombre_ph_empresa,
           c_funcion,
           c_id_alegra,
           c_service_value,
           c_descripcion_servicio
         FROM app_fd_con_cuentas_cobro
         WHERE c_fk = ?
         ORDER BY dateCreated ASC, id ASC`,
        [cuenta.id]
      );
      servicios = comoJson(Array.isArray(svc) ? svc : []);
    }
  } catch (e) {
    console.error("[/cc/[numero]]", e);
    return (
      <Aviso
        titulo="No se pudo cargar la cuenta de cobro"
        detalle="Intenta de nuevo en unos minutos."
      />
    );
  }

  if (!cuenta) {
    return (
      <Aviso
        titulo={`No existe la cuenta de cobro ${parsed.id}`}
        detalle="Verifica el número e intenta de nuevo."
      />
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#fff" }}>
      <CuentaCobroTemplate
        actionMode="readonly"
        id={cuenta.id}
        createdByName={cuenta.createdByName}
        dateCreated={cuenta.dateCreated}
        c_total={cuenta.c_total}
        c_id_alegra={cuenta.c_id_alegra}
        c_documento={cuenta.c_documento}
        c_direccion={cuenta.c_direccion}
        c_email={cuenta.c_email}
        c_observations={cuenta.c_observations}
        c_signature={cuenta.c_signature}
        c_bank_name={cuenta.c_bank_name}
        c_account_type={cuenta.c_account_type}
        c_account_number={cuenta.c_account_number}
        c_cc={cuenta.c_cc}
        services={servicios}
        c_extra_hour={cuenta.c_extra_hour_value}
        c_adjust={cuenta.c_adjust}
        c_withhold={cuenta.c_withhold}
        c_devolver={cuenta.c_devolver}
        c_cc_status={cuenta.c_cc_status}
        c_pay_status={cuenta.c_pay_status}
        c_link_alegra={cuenta.link_alegra}
      />
    </div>
  );
}
