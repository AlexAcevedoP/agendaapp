import { getDbPool } from "@/lib/db";
import { getSistevotAdminAuth } from "@/../lib/firebase-admin";
import { ErrorAlegra, actualizarNombreContactoAlegra } from "@/lib/alegra-contactos";
import { refreshPrestadorForCot } from "@/lib/relatorias-prestador";

export class ErrorRenombrar extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export interface ResultadoRenombre {
  c_name: string;
  c_apellidos: string;
  c_full_name: string;
  actualizados: {
    asignaciones: number;
    cuentasCobro: number;
    serviciosCuentasCobro: number;
    rutas: number;
  };
  alegra: boolean;
  usuarioPrestadores: boolean;
  avisos: string[];
}

const MAX_PARTE = 120;

const limpiar = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

export function validarNombre(body: any): { nombre: string; apellidos: string } | { error: string } {
  const nombre = limpiar(body?.c_name);
  const apellidos = limpiar(body?.c_apellidos);
  if (!nombre) return { error: "El nombre es obligatorio" };
  if (nombre.length > MAX_PARTE || apellidos.length > MAX_PARTE) {
    return { error: `Nombres y apellidos pueden tener máximo ${MAX_PARTE} caracteres cada uno` };
  }
  return { nombre, apellidos };
}

const afectadas = (res: any) => Number(res?.affectedRows ?? 0);

const codigoDe = (error: any): string => String(error?.code || error?.name || "error desconocido");

function registrarFallo(id: string, donde: string, error: any) {
  console.error(`Renombrar contacto ${id}: falló ${donde}:`, error?.code ?? "", error?.errno ?? "", error?.sqlMessage || error?.message);
}

async function renombrarUsuarioPrestadores(
  pool: any,
  id: string,
  correo: string,
  nombreCompleto: string,
  avisos: string[]
): Promise<boolean> {
  if (!correo) return false;
  try {
    const [otras] = await pool.query(
      `SELECT COUNT(*) AS n FROM app_fd_alegra_contacts
       WHERE is_deleted = 0 AND id <> ? AND LOWER(TRIM(IFNULL(c_email, ''))) = ?`,
      [id, correo]
    );
    if (Number((otras as any[])[0]?.n ?? 0) > 0) {
      avisos.push(
        `Otra ficha también tiene el correo ${correo}: no se cambió el nombre de su usuario en Prestadores. ` +
          "Deja el correo en una sola ficha y vuelve a guardar."
      );
      return false;
    }
    const auth = getSistevotAdminAuth();
    const usuario = await auth.getUserByEmail(correo).catch((e: any) => {
      if (e?.code === "auth/user-not-found") return null;
      throw e;
    });
    if (!usuario) return false;
    if (usuario.displayName !== nombreCompleto) {
      await auth.updateUser(usuario.uid, { displayName: nombreCompleto });
    }
    return true;
  } catch (error: any) {
    console.error("Renombrar contacto: Firebase no actualizó el usuario:", error?.code, error?.message);
    avisos.push(
      "No se pudo cambiar el nombre de su usuario en Prestadores: sus cuentas de cobro nuevas seguirían con el nombre anterior. Vuelve a guardar."
    );
    return false;
  }
}

export async function renombrarContacto(
  id: string,
  datos: { nombre: string; apellidos: string },
  autor: { email: string; nombre: string | null }
): Promise<ResultadoRenombre> {
  const pool = getDbPool();
  let ficha: any;
  try {
    const [rows] = await pool.query(
      `SELECT id, c_id_alegra, c_kindofperson, LOWER(TRIM(IFNULL(c_email, ''))) AS correo
       FROM app_fd_alegra_contacts
       WHERE id = ? AND is_deleted = 0
       LIMIT 1`,
      [id]
    );
    ficha = (rows as any[])[0];
  } catch (error) {
    registrarFallo(id, "la lectura de la ficha", error);
    throw new ErrorRenombrar(`No se pudo leer el contacto (${codigoDe(error)}). Intenta de nuevo.`, 500);
  }
  if (!ficha) throw new ErrorRenombrar("El contacto no existe o está en la papelera", 404);

  const { nombre, apellidos } = datos;
  const nombreCompleto = [nombre, apellidos].filter(Boolean).join(" ");
  const idAlegra = String(ficha.c_id_alegra ?? "").trim() || String(ficha.id);
  const avisos: string[] = [];

  try {
    await pool.query(
      `UPDATE app_fd_alegra_contacts
       SET c_name = ?, c_apellidos = ?, c_full_name = ?,
           dateModified = ?, modifiedBy = ?, modifiedByName = ?
       WHERE id = ?`,
      [nombre, apellidos, nombreCompleto, new Date(), `contactos:${autor.email}`, autor.nombre || autor.email, id]
    );
  } catch (error) {
    registrarFallo(id, "la ficha", error);
    throw new ErrorRenombrar(`No se pudo guardar el nombre en la ficha (${codigoDe(error)}). Intenta de nuevo.`, 500);
  }

  const copia = async (donde: string, sql: string, params: unknown[]): Promise<any> => {
    try {
      const [res] = await pool.query(sql, params);
      return res;
    } catch (error) {
      registrarFallo(id, donde, error);
      avisos.push(`No se pudo actualizar el nombre en ${donde} (${codigoDe(error)}): siguen con el anterior. Vuelve a guardar.`);
      return null;
    }
  };

  const cots = await copia(
    "las relatorías",
    `SELECT DISTINCT UPPER(REPLACE(c_cot_number, ' ', '')) AS cot
     FROM app_fd_temporal
     WHERE c_id_alegra = ? AND UPPER(c_funcion) LIKE '%ACTA%' AND c_cot_number IS NOT NULL AND c_cot_number <> ''`,
    [idAlegra]
  );
  const asignaciones = await copia(
    "las asignaciones a cotizaciones",
    `UPDATE app_fd_temporal SET c_c_full_name = ? WHERE c_id_alegra = ?`,
    [nombreCompleto, idAlegra]
  );
  const servicios = await copia(
    "los servicios de sus cuentas de cobro",
    `UPDATE app_fd_con_cuentas_cobro SET c_c_full_name = ? WHERE c_id_alegra = ?`,
    [nombreCompleto, idAlegra]
  );
  const cuentas = await copia(
    "sus cuentas de cobro",
    `UPDATE app_fd_cuenta_cobro SET c_prestador_servicio = ? WHERE c_id_alegra = ?`,
    [nombreCompleto, idAlegra]
  );
  const rutas = await copia(
    "sus rutas",
    `UPDATE rutas SET conductor_nombre = ? WHERE conductor_contact_id = ?`,
    [nombreCompleto.slice(0, 255), id]
  );

  for (const { cot } of (Array.isArray(cots) ? cots : []) as any[]) {
    try {
      await refreshPrestadorForCot(pool, cot);
    } catch (error) {
      console.warn("Renombrar contacto: relatoría sin refrescar", cot, (error as Error)?.message);
      avisos.push(`La relatoría de ${cot} sigue con el nombre anterior. Vuelve a guardar.`);
    }
  }

  let alegra = false;
  if (/^\d+$/.test(idAlegra)) {
    try {
      await actualizarNombreContactoAlegra(idAlegra, {
        nombre,
        apellidos,
        esEmpresa: String(ficha.c_kindofperson ?? "").trim().toUpperCase() === "LEGAL_ENTITY",
      });
      alegra = true;
    } catch (error) {
      const motivo = error instanceof ErrorAlegra ? error.message : "error inesperado.";
      avisos.push(`No se pudo cambiar el nombre en Alegra (contacto ${idAlegra}): ${motivo} Vuelve a guardar o cámbialo allá.`);
    }
  }

  const usuarioPrestadores = await renombrarUsuarioPrestadores(pool, id, ficha.correo, nombreCompleto, avisos);

  return {
    c_name: nombre,
    c_apellidos: apellidos,
    c_full_name: nombreCompleto,
    actualizados: {
      asignaciones: afectadas(asignaciones),
      cuentasCobro: afectadas(cuentas),
      serviciosCuentasCobro: afectadas(servicios),
      rutas: afectadas(rutas),
    },
    alegra,
    usuarioPrestadores,
    avisos,
  };
}
