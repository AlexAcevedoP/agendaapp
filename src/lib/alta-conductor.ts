import { getDbPool } from "@/lib/db";
import { getSistevotAdminAuth } from "@/../lib/firebase-admin";
import { normalizeRolOperativo } from "@/lib/contact-roles";
import {
  ErrorAlegra, avisosDeContactoAlegra, buscarContactosAlegraPorDocumento, crearContactoAlegra,
  type ContactoAlegra,
} from "@/lib/alegra-contactos";
import { ROL_CONDUCTOR, type DatosNuevoConductor, type ResultadoAltaConductor } from "@/lib/nuevo-conductor";

export class ErrorAltaConductor extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export interface AutorAlta {
  email: string;
  nombre: string | null;
}

export interface FichaExistente {
  id: string;
  idAlegra: string | null;
  borrada: boolean;
  rol: string | null;
  correo: string;
  documento: string;
  nit: string | null;
  nombre: string | null;
  telefono: string | null;
}

const NOMBRE_SQL = `COALESCE(
  NULLIF(TRIM(c_full_name), ''),
  NULLIF(TRIM(CONCAT(COALESCE(c_name, ''), ' ', COALESCE(c_apellidos, ''))), '')
)`;

const DOCUMENTO_SQL = `SUBSTRING_INDEX(REPLACE(REPLACE(TRIM(IFNULL(c_nit, '')), '.', ''), ' ', ''), '-', 1)`;

export async function fichasRelacionadas(pool: any, documento: string, correo: string): Promise<FichaExistente[]> {
  const [rows] = await pool.query(
    `SELECT id, c_id_alegra, is_deleted, c_role,
            LOWER(TRIM(IFNULL(c_email, ''))) AS correo,
            ${DOCUMENTO_SQL} AS documento,
            NULLIF(TRIM(c_nit), '') AS nit,
            ${NOMBRE_SQL} AS nombre,
            NULLIF(TRIM(c_phone), '') AS telefono
     FROM app_fd_alegra_contacts
     WHERE ${DOCUMENTO_SQL} = ? OR LOWER(TRIM(IFNULL(c_email, ''))) = ?
     ORDER BY is_deleted ASC, dateCreated ASC
     LIMIT 20`,
    [documento, correo]
  );
  return (rows as any[]).map((r) => ({
    id: String(r.id),
    idAlegra: r.c_id_alegra ? String(r.c_id_alegra).trim() || null : null,
    borrada: Number(r.is_deleted) === 1,
    rol: r.c_role ?? null,
    correo: String(r.correo ?? ""),
    documento: String(r.documento ?? ""),
    nit: r.nit ?? null,
    nombre: r.nombre ?? null,
    telefono: r.telefono ?? null,
  }));
}

const esConductor = (rol: string | null) => normalizeRolOperativo(rol) === ROL_CONDUCTOR;

const nombreDe = (f: FichaExistente) => f.nombre || `la ficha ${f.id}`;

export type DecisionAlta =
  | { tipo: "nuevo" }
  | { tipo: "completar"; ficha: FichaExistente }
  | { tipo: "conflicto"; mensaje: string };

export function decidirAlta(
  fichas: FichaExistente[],
  datos: Pick<DatosNuevoConductor, "documento" | "correo">
): DecisionAlta {
  const delDocumento = fichas.filter((f) => f.documento === datos.documento);
  const activas = delDocumento.filter((f) => !f.borrada);

  if (activas.length > 0) {
    const conductor = activas.find((f) => esConductor(f.rol));
    if (conductor) {
      if (conductor.correo === datos.correo) return { tipo: "completar", ficha: conductor };
      return {
        tipo: "conflicto",
        mensaje: conductor.correo
          ? `${nombreDe(conductor)} ya es conductor, con el correo ${conductor.correo}. Elígelo en la lista de conductores.`
          : `${nombreDe(conductor)} ya es conductor, pero su ficha no tiene correo. ` +
            "Regístraselo en Contactos Prestadores para que pueda entrar a Prestadores.",
      };
    }
    const rol = normalizeRolOperativo(activas[0].rol);
    return {
      tipo: "conflicto",
      mensaje:
        `Ese documento ya está en Contactos Prestadores (${nombreDe(activas[0])}${rol ? `, con el rol ${rol}` : ""}). ` +
        "Para que haga rutas, asígnale el rol Conductores desde su detalle en Contactos Prestadores.",
    };
  }
  if (delDocumento.length > 0) {
    return {
      tipo: "conflicto",
      mensaje:
        `Ese documento está en la papelera de Contactos Prestadores (${nombreDe(delDocumento[0])}). ` +
        "Elimínalo definitivamente desde la papelera y vuelve a intentarlo.",
    };
  }
  const correoAjeno = fichas.find((f) => f.correo === datos.correo);
  if (correoAjeno) {
    return {
      tipo: "conflicto",
      mensaje:
        `El correo ${datos.correo} ya es de ${nombreDe(correoAjeno)}` +
        `${correoAjeno.borrada ? " (en la papelera de Contactos Prestadores)" : ""}. ` +
        "Cada conductor necesita un correo propio: es su usuario para entrar a Prestadores.",
    };
  }
  return { tipo: "nuevo" };
}

async function asegurarUsuarioPrestadores(
  correo: string,
  contrasena: string
): Promise<{ existia: boolean; deshabilitado: boolean }> {
  let auth;
  try {
    auth = getSistevotAdminAuth();
  } catch (error) {
    console.error("Alta de conductor: Firebase Admin sin configurar:", (error as Error)?.message);
    throw new ErrorAltaConductor("El servidor no tiene configurado el acceso a Prestadores.", 500);
  }
  try {
    await auth.createUser({ email: correo, password: contrasena });
    return { existia: false, deshabilitado: false };
  } catch (error: any) {
    if (error?.code === "auth/email-already-exists") {
      const usuario = await auth.getUserByEmail(correo).catch(() => null);
      return { existia: true, deshabilitado: !!usuario?.disabled };
    }
    console.error("Alta de conductor: Firebase no creó el usuario:", error?.code, error?.message);
    if (error?.code === "auth/invalid-email") {
      throw new ErrorAltaConductor("Prestadores no aceptó ese correo. Revísalo.", 400);
    }
    throw new ErrorAltaConductor(
      "No se pudo crear el usuario de Prestadores. Intenta de nuevo: lo que ya se creó se reutiliza.",
      502
    );
  }
}

function avisosDeAcceso(acceso: { existia: boolean; deshabilitado: boolean }): string[] {
  const avisos: string[] = [];
  if (acceso.existia) {
    avisos.push(
      "Ese correo ya tenía usuario en Prestadores: confirma con el conductor que es suyo. Entra con la contraseña que ya tenía."
    );
  }
  if (acceso.deshabilitado) {
    avisos.push("Su usuario de Prestadores está deshabilitado: pide que lo habiliten o no podrá entrar.");
  }
  return avisos;
}

async function asegurarHabilidadConductor(pool: any, id: string, por: string, porNombre: string) {
  const ahora = new Date();
  await pool.query(
    `INSERT INTO app_fd_0_2_1_habilidades
       (id, dateCreated, createdBy, createdByName, dateModified, modifiedBy, modifiedByName,
        c_registro_asistencia, c_actas, c_asamblea_virtual, c_conexion, c_operario_sonido,
        c_conductor, c_soporte, c_deco_navidad)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'no', 'no', 'no', 'no', 'no', 'si', 'no', 'no')
     ON DUPLICATE KEY UPDATE
       dateModified = IF(c_conductor = 'si', dateModified, VALUES(dateModified)),
       modifiedBy = IF(c_conductor = 'si', modifiedBy, VALUES(modifiedBy)),
       modifiedByName = IF(c_conductor = 'si', modifiedByName, VALUES(modifiedByName)),
       c_conductor = 'si'`,
    [id, ahora, por, porNombre, ahora, por, porNombre]
  );
}

async function contactoEnAlegra(datos: DatosNuevoConductor): Promise<{ contacto: ContactoAlegra; existia: boolean }> {
  try {
    const encontrados = await buscarContactosAlegraPorDocumento(datos.documento);
    if (encontrados.length > 1) {
      throw new ErrorAltaConductor(
        `En Alegra hay ${encontrados.length} contactos con el documento ${datos.documento}. ` +
          "Deja uno solo en Alegra y vuelve a intentarlo.",
        409
      );
    }
    if (encontrados.length === 1) return { contacto: encontrados[0], existia: true };
    return { contacto: await crearContactoAlegra(datos), existia: false };
  } catch (error) {
    if (error instanceof ErrorAlegra) throw new ErrorAltaConductor(error.message, 502);
    throw error;
  }
}

async function completarConductor(
  pool: any,
  ficha: FichaExistente,
  fichas: FichaExistente[],
  datos: DatosNuevoConductor,
  por: string,
  porNombre: string
): Promise<ResultadoAltaConductor> {
  const acceso = await asegurarUsuarioPrestadores(ficha.correo, datos.documento);
  await asegurarHabilidadConductor(pool, ficha.id, por, porNombre);

  const avisos = avisosDeAcceso(acceso);
  const otra = fichas.find((f) => f.id !== ficha.id && f.correo === ficha.correo);
  if (otra) {
    avisos.push(
      `Su correo también está en ${nombreDe(otra)}${otra.borrada ? " (en la papelera)" : ""}. ` +
        "Corrígelo en Contactos Prestadores: Prestadores podría tomar esa ficha y no mostrarle Rutas."
    );
  }

  return {
    conductor: {
      id: ficha.id,
      nombre: ficha.nombre || `Contacto ${ficha.id}`,
      documento: ficha.nit,
      telefono: ficha.telefono,
      email: ficha.correo || null,
    },
    yaEraConductor: true,
    alegra: { id: ficha.idAlegra || ficha.id, existia: true },
    acceso: { existia: acceso.existia },
    avisos,
  };
}

export async function crearConductor(datos: DatosNuevoConductor, autor: AutorAlta): Promise<ResultadoAltaConductor> {
  const pool = getDbPool();
  const por = `logistica:${autor.email}`;
  const porNombre = autor.nombre || autor.email;

  const fichas = await fichasRelacionadas(pool, datos.documento, datos.correo);
  const decision = decidirAlta(fichas, datos);
  if (decision.tipo === "conflicto") throw new ErrorAltaConductor(decision.mensaje, 409);
  if (decision.tipo === "completar") {
    return completarConductor(pool, decision.ficha, fichas, datos, por, porNombre);
  }

  const avisos: string[] = [];
  const { contacto, existia: alegraExistia } = await contactoEnAlegra(datos);
  if (alegraExistia) {
    avisos.push(`Ya estaba en Alegra (contacto ${contacto.id}): se usó ese contacto y no se modificó.`);
    avisos.push(...avisosDeContactoAlegra(contacto));
  }
  const id = String(contacto.id);

  const [usadas] = await pool.query(
    `SELECT ${NOMBRE_SQL} AS nombre, is_deleted
     FROM app_fd_alegra_contacts
     WHERE id = ? OR c_id_alegra = ?
     LIMIT 1`,
    [id, id]
  );
  const usada = (usadas as any[])[0];
  if (usada) {
    throw new ErrorAltaConductor(
      `El contacto ${id} de Alegra ya tiene una ficha en Contactos Prestadores ` +
        `(${usada.nombre || "sin nombre"}${Number(usada.is_deleted) === 1 ? ", en la papelera" : ""}) con otro documento. ` +
        "Revísala allá antes de crear el conductor.",
      409
    );
  }

  const acceso = await asegurarUsuarioPrestadores(datos.correo, datos.documento);
  avisos.push(...avisosDeAcceso(acceso));
  await asegurarHabilidadConductor(pool, id, por, porNombre);

  const nombreCompleto = `${datos.nombre} ${datos.apellidos}`;
  const ahora = new Date();
  try {
    await pool.query(
      `INSERT INTO app_fd_alegra_contacts
         (id, c_id_alegra, c_name, c_apellidos, c_full_name, c_email, c_phone,
          c_address, c_city, c_department, c_nit, c_tipo_identificacion, c_kindofperson,
          c_prestador_servicios, c_role,
          dateCreated, createdBy, createdByName, dateModified, modifiedBy, modifiedByName, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '1', ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        id,
        id,
        datos.nombre,
        datos.apellidos,
        nombreCompleto,
        datos.correo,
        datos.celular,
        datos.direccion,
        datos.ciudad,
        datos.departamento,
        datos.documento,
        contacto.identificationObject?.type || "NIT",
        contacto.kindOfPerson || "PERSON_ENTITY",
        ROL_CONDUCTOR,
        ahora,
        por,
        porNombre,
        ahora,
        por,
        porNombre,
      ]
    );
  } catch (error: any) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw new ErrorAltaConductor(
        "Este conductor se acaba de crear desde otra sesión. Búscalo en la lista de conductores.",
        409
      );
    }
    throw error;
  }

  return {
    conductor: {
      id,
      nombre: nombreCompleto,
      documento: datos.documento,
      telefono: datos.celular,
      email: datos.correo,
    },
    yaEraConductor: false,
    alegra: { id, existia: alegraExistia },
    acceso: { existia: acceso.existia },
    avisos,
  };
}
