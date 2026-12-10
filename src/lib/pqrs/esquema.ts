import type { PoolConnection } from "mysql2/promise";
import { getDbPool } from "../db";
import type { IconoPqrs } from "./iconos";
import type { ColorFormulario, TipoCampo } from "./tipos";

export const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

let listo = false;

export async function ensurePqrsSchema(): Promise<void> {
  if (listo) return;
  const pool = getDbPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pqrs_formularios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      -- Identificador estable (queja, sugerencia…). No cambia aunque se renombre.
      clave VARCHAR(60) NOT NULL,
      nombre VARCHAR(120) NOT NULL,
      descripcion VARCHAR(500) NULL,
      -- Nombre de un ícono de Lucide del catálogo (src/lib/pqrs/iconos.ts).
      icono VARCHAR(40) NULL,
      -- rojo | ambar | azul | verde | violeta | gris
      color VARCHAR(20) NOT NULL DEFAULT 'azul',
      permite_anonimo TINYINT(1) NOT NULL DEFAULT 1,
      -- Inactivo = no aparece en Prestadores; sus envíos se conservan.
      activo TINYINT(1) NOT NULL DEFAULT 1,
      orden INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      UNIQUE KEY uq_pqrs_formulario_clave (clave),
      INDEX idx_pqrs_formulario_orden (activo, orden)
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pqrs_campos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      formulario_id INT NOT NULL,
      -- Llave de la respuesta. Se genera de la etiqueta al crear el campo y no cambia.
      clave VARCHAR(60) NOT NULL,
      etiqueta VARCHAR(200) NOT NULL,
      icono VARCHAR(40) NULL,
      -- texto | parrafo | seleccion | opciones | si_no | correo | telefono | numero | fecha
      tipo VARCHAR(20) NOT NULL DEFAULT 'texto',
      placeholder VARCHAR(200) NULL,
      ayuda VARCHAR(500) NULL,
      -- JSON: ["En asamblea", "En la oficina"]. Solo seleccion y opciones.
      opciones TEXT NULL,
      requerido TINYINT(1) NOT NULL DEFAULT 0,
      -- No se pide ni se guarda en un envío anónimo (p. ej. el correo).
      ocultar_anonimo TINYINT(1) NOT NULL DEFAULT 0,
      -- Solo si_no: responder "si" marca el envío como urgente.
      marca_urgente TINYINT(1) NOT NULL DEFAULT 0,
      activo TINYINT(1) NOT NULL DEFAULT 1,
      orden INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      UNIQUE KEY uq_pqrs_campo_clave (formulario_id, clave),
      INDEX idx_pqrs_campo_orden (formulario_id, orden),
      CONSTRAINT fk_pqrs_campo_formulario FOREIGN KEY (formulario_id)
        REFERENCES pqrs_formularios (id) ON DELETE CASCADE
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pqrs_envios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      -- PQ-<id>. Lo pone Prestadores justo después de insertar.
      codigo VARCHAR(20) NULL,
      formulario_id INT NOT NULL,
      -- Copia del nombre: el envío se sigue leyendo igual si el formulario cambia.
      formulario_nombre VARCHAR(120) NOT NULL,
      -- Anónimo = contacto_* quedan en NULL. No hay forma de saber quién lo envió.
      anonimo TINYINT(1) NOT NULL DEFAULT 0,
      contacto_id VARCHAR(255) NULL,
      contacto_nombre VARCHAR(255) NULL,
      contacto_email VARCHAR(255) NULL,
      urgente TINYINT(1) NOT NULL DEFAULT 0,
      -- JSON: [{ clave, etiqueta, tipo, valor }], copia de lo que vio la persona.
      respuestas MEDIUMTEXT NOT NULL,
      -- nuevo | en_revision | resuelto | archivado
      estado VARCHAR(20) NOT NULL DEFAULT 'nuevo',
      -- Lo único del seguimiento que ve el prestador en "Mis envíos".
      respuesta_publica TEXT NULL,
      respondido_at DATETIME NULL,
      respondido_por VARCHAR(255) NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      updated_by VARCHAR(255) NULL,
      UNIQUE KEY uq_pqrs_envio_codigo (codigo),
      INDEX idx_pqrs_envio_estado (estado, created_at),
      INDEX idx_pqrs_envio_formulario (formulario_id),
      INDEX idx_pqrs_envio_contacto (contacto_id),
      INDEX idx_pqrs_envio_email (contacto_email),
      CONSTRAINT fk_pqrs_envio_formulario FOREIGN KEY (formulario_id)
        REFERENCES pqrs_formularios (id) ON DELETE RESTRICT
    ) ENGINE=InnoDB AUTO_INCREMENT=1000 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pqrs_seguimiento (
      id INT AUTO_INCREMENT PRIMARY KEY,
      envio_id INT NOT NULL,
      -- estado | nota | respuesta
      tipo VARCHAR(20) NOT NULL,
      detalle TEXT NULL,
      estado_anterior VARCHAR(20) NULL,
      estado_nuevo VARCHAR(20) NULL,
      autor_email VARCHAR(255) NULL,
      autor_nombre VARCHAR(255) NULL,
      created_at DATETIME NOT NULL,
      INDEX idx_pqrs_seguimiento_envio (envio_id, created_at),
      CONSTRAINT fk_pqrs_seguimiento_envio FOREIGN KEY (envio_id)
        REFERENCES pqrs_envios (id) ON DELETE CASCADE
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await migrarEmojiAIcono();
  await sembrarFormularios();
  listo = true;
}

const ICONO_DE_EMOJI: Record<string, IconoPqrs> = {
  "😤": "frown",
  "💡": "lightbulb",
  "🎉": "party-popper",
  "📍": "map-pin",
  "👥": "users",
  "📝": "pen-line",
  "⚠️": "triangle-alert",
  "⚠": "triangle-alert",
  "📧": "mail",
  "💌": "heart-handshake",
  "📞": "phone",
  "📅": "calendar",
  "🔢": "hash",
  "✅": "list-checks",
  "❓": "circle-help",
  "🙏": "hand-helping",
  "⭐": "star",
};

const ICONO_DE_CAMPO_SEMBRADO: Record<string, { emoji: string; icono: IconoPqrs }> = {
  persona_implicada: { emoji: "📝", icono: "user-round" },
  descripcion: { emoji: "📝", icono: "file-text" },
  persona_felicitar: { emoji: "🎉", icono: "award" },
};

async function migrarEmojiAIcono(): Promise<void> {
  const pool = getDbPool();

  for (const tabla of ["pqrs_formularios", "pqrs_campos"] as const) {
    const [viejas] = await pool.query(`SHOW COLUMNS FROM ${tabla} LIKE 'emoji'`);
    if ((viejas as unknown[]).length === 0) continue;

    const [nuevas] = await pool.query(`SHOW COLUMNS FROM ${tabla} LIKE 'icono'`);
    if ((nuevas as unknown[]).length === 0) {
      try {
        await pool.query(`ALTER TABLE ${tabla} ADD COLUMN icono VARCHAR(40) NULL AFTER emoji`);
      } catch (error) {
        if ((error as { code?: string }).code !== "ER_DUP_FIELDNAME") throw error;
      }
    }

    const [filas] = await pool.query(`SELECT id, clave, emoji FROM ${tabla} WHERE icono IS NULL`);
    for (const fila of filas as Array<{ id: number; clave: string; emoji: string | null }>) {
      const emoji = (fila.emoji ?? "").trim();
      const sembrado = tabla === "pqrs_campos" ? ICONO_DE_CAMPO_SEMBRADO[fila.clave] : undefined;
      const icono = (sembrado && sembrado.emoji === emoji ? sembrado.icono : ICONO_DE_EMOJI[emoji]) ?? null;
      if (icono) await pool.query(`UPDATE ${tabla} SET icono = ? WHERE id = ?`, [icono, fila.id]);
    }

    try {
      await pool.query(`ALTER TABLE ${tabla} DROP COLUMN emoji`);
    } catch (error) {
      if ((error as { code?: string }).code !== "ER_CANT_DROP_FIELD_OR_KEY") throw error;
    }
  }
}

interface CampoSemilla {
  clave: string;
  etiqueta: string;
  icono: IconoPqrs;
  tipo: TipoCampo;
  requerido: boolean;
  placeholder?: string;
  opciones?: string[];
  ocultarAnonimo?: boolean;
  marcaUrgente?: boolean;
}

interface FormularioSemilla {
  clave: string;
  nombre: string;
  descripcion: string;
  icono: IconoPqrs;
  color: ColorFormulario;
  campos: CampoSemilla[];
}

const CORREO: CampoSemilla = {
  clave: "correo",
  etiqueta: "Tu correo",
  icono: "mail",
  tipo: "correo",
  requerido: false,
  placeholder: "correo@ejemplo.com",
  ocultarAnonimo: true,
};

const CAMPOS_SITUACION: CampoSemilla[] = [
  {
    clave: "donde_ocurrio",
    etiqueta: "¿Dónde ocurrió?",
    icono: "map-pin",
    tipo: "seleccion",
    requerido: true,
    placeholder: "Selecciona una opción",
    opciones: [
      "En asamblea",
      "En un servicio o evento",
      "En la oficina",
      "Por teléfono, correo o WhatsApp",
      "Otro",
    ],
  },
  {
    clave: "rol_persona",
    etiqueta: "Rol de la persona",
    icono: "users",
    tipo: "seleccion",
    requerido: true,
    placeholder: "Selecciona una opción",
    opciones: [
      "Personal de Clase Alpha",
      "Prestador de servicios",
      "Cliente o administración",
      "Proveedor",
      "Otro",
    ],
  },
  {
    clave: "persona_implicada",
    etiqueta: "Nombre de la persona implicada o cargo",
    icono: "user-round",
    tipo: "texto",
    requerido: true,
    placeholder: "Ej.: Juan Pérez o coordinador de logística",
  },
  {
    clave: "urgente",
    etiqueta: "¿Es urgente?",
    icono: "triangle-alert",
    tipo: "si_no",
    requerido: true,
    marcaUrgente: true,
  },
  {
    clave: "descripcion",
    etiqueta: "Describe la situación",
    icono: "file-text",
    tipo: "parrafo",
    requerido: true,
    placeholder: "Incluye los detalles relevantes.",
  },
  CORREO,
];

const FORMULARIOS_INICIALES: FormularioSemilla[] = [
  {
    clave: "queja",
    nombre: "Queja",
    descripcion: "Algo no salió bien y quieres que lo revisemos.",
    icono: "frown",
    color: "rojo",
    campos: CAMPOS_SITUACION,
  },
  {
    clave: "sugerencia",
    nombre: "Sugerencia",
    descripcion: "Una idea para mejorar cómo trabajamos.",
    icono: "lightbulb",
    color: "ambar",
    campos: CAMPOS_SITUACION,
  },
  {
    clave: "felicitacion",
    nombre: "Felicitación",
    descripcion: "Reconoce a alguien que hizo un gran trabajo.",
    icono: "party-popper",
    color: "verde",
    campos: [
      {
        clave: "persona_felicitar",
        etiqueta: "Nombre de la persona o área a felicitar",
        icono: "award",
        tipo: "texto",
        requerido: true,
      },
      {
        clave: "mensaje",
        etiqueta: "Tus felicitaciones",
        icono: "heart-handshake",
        tipo: "parrafo",
        requerido: true,
        placeholder: "Incluye los detalles relevantes.",
      },
      CORREO,
    ],
  },
];

async function sembrarFormularios(): Promise<void> {
  const pool = getDbPool();
  const [filas] = await pool.query(`SELECT COUNT(*) AS total FROM pqrs_formularios`);
  if (Number((filas as any[])[0]?.total ?? 0) > 0) return;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const [i, f] of FORMULARIOS_INICIALES.entries()) {
      await insertarFormularioSemilla(conn, f, i);
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    if ((error as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
  } finally {
    conn.release();
  }
}

async function insertarFormularioSemilla(conn: PoolConnection, f: FormularioSemilla, orden: number) {
  const [res] = await conn.query(
    `INSERT INTO pqrs_formularios
       (clave, nombre, descripcion, icono, color, permite_anonimo, activo, orden, created_at, updated_at, created_by)
     VALUES (?, ?, ?, ?, ?, 1, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), 'sistema')`,
    [f.clave, f.nombre, f.descripcion, f.icono, f.color, orden]
  );
  const formularioId = (res as { insertId: number }).insertId;

  for (const [i, c] of f.campos.entries()) {
    await conn.query(
      `INSERT INTO pqrs_campos
         (formulario_id, clave, etiqueta, icono, tipo, placeholder, ayuda, opciones,
          requerido, ocultar_anonimo, marca_urgente, activo, orden, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        formularioId,
        c.clave,
        c.etiqueta,
        c.icono,
        c.tipo,
        c.placeholder ?? null,
        c.opciones ? JSON.stringify(c.opciones) : null,
        c.requerido ? 1 : 0,
        c.ocultarAnonimo ? 1 : 0,
        c.marcaUrgente ? 1 : 0,
        i,
      ]
    );
  }
}
