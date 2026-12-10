import { getDbPool } from "../db";
import { LOGO_CLASE_ALPHA, LOGO_SISTEVOT } from "./logos";
import type { AnchoHv, EstiloTextoFijo, PrellenadoHv, TipoCampoHv } from "./tipos";

let listo = false;

export async function ensureHojasVidaSchema(): Promise<void> {
  if (listo) return;
  const pool = getDbPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hv_formularios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      clave VARCHAR(60) NOT NULL,
      -- Título del formulario y del PDF ("Hoja de vida Registro 2026").
      titulo VARCHAR(160) NOT NULL,
      -- Para el equipo; el prestador no la ve.
      descripcion VARCHAR(500) NULL,
      -- data URL (PNG o JPEG) ya reducida en el navegador. Encabezado del PDF.
      logo_izquierdo MEDIUMTEXT NULL,
      logo_derecho MEDIUMTEXT NULL,
      activo TINYINT(1) NOT NULL DEFAULT 1,
      orden INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      UNIQUE KEY uq_hv_formulario_clave (clave),
      INDEX idx_hv_formulario_orden (activo, orden)
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hv_campos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      formulario_id INT NOT NULL,
      -- Llave de la respuesta. Se genera de la etiqueta al crear el campo y no cambia.
      clave VARCHAR(60) NOT NULL,
      -- seccion | texto_fijo | texto | parrafo | numero | telefono | correo | fecha |
      -- fecha_hora | si_no | opciones | seleccion | matriz_si_no | imagen
      tipo VARCHAR(20) NOT NULL DEFAULT 'texto',
      etiqueta VARCHAR(600) NOT NULL,
      ayuda VARCHAR(600) NULL,
      placeholder VARCHAR(200) NULL,
      -- JSON: opciones (opción única, lista) o filas (tabla Sí / No).
      opciones TEXT NULL,
      requerido TINYINT(1) NOT NULL DEFAULT 0,
      -- completo | medio. Dos "medio" seguidos van lado a lado.
      ancho VARCHAR(10) NOT NULL DEFAULT 'completo',
      -- Dato del servicio con que se llena solo (cot, unidad, direccion…).
      prellenar VARCHAR(30) NULL,
      bloqueado TINYINT(1) NOT NULL DEFAULT 0,
      -- Solo texto_fijo: nota | destacado
      estilo VARCHAR(20) NULL,
      -- Solo imagen: cuántas fotos puede subir el prestador (1 = una sola).
      max_fotos TINYINT UNSIGNED NOT NULL DEFAULT 1,
      activo TINYINT(1) NOT NULL DEFAULT 1,
      orden INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      UNIQUE KEY uq_hv_campo_clave (formulario_id, clave),
      INDEX idx_hv_campo_orden (formulario_id, orden),
      CONSTRAINT fk_hv_campo_formulario FOREIGN KEY (formulario_id)
        REFERENCES hv_formularios (id) ON DELETE CASCADE
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hv_envios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      formulario_id INT NOT NULL,
      formulario_titulo VARCHAR(160) NOT NULL,
      -- COT-#### tal como está en app_fd_reports.id
      cot VARCHAR(50) NOT NULL,
      cliente VARCHAR(255) NULL,
      contacto_id VARCHAR(255) NULL,
      contacto_nombre VARCHAR(255) NULL,
      contacto_email VARCHAR(255) NOT NULL,
      -- JSON: [{ clave, etiqueta, tipo, valor }] sin las imágenes (van en el PDF).
      respuestas MEDIUMTEXT NOT NULL,
      -- El PDF en los informes de la COT (app_fd_reports.c_reports).
      reporte_id VARCHAR(64) NULL,
      archivo_nombre VARCHAR(255) NULL,
      archivo_url VARCHAR(1000) NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      -- Una hoja de vida por formato, COT y prestador: volver a enviarla la reemplaza.
      UNIQUE KEY uq_hv_envio (cot, formulario_id, contacto_email),
      INDEX idx_hv_envio_contacto (contacto_email),
      INDEX idx_hv_envio_fecha (created_at),
      CONSTRAINT fk_hv_envio_formulario FOREIGN KEY (formulario_id)
        REFERENCES hv_formularios (id) ON DELETE RESTRICT
    ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  await quitarFunciones();
  await agregarMaxFotos();
  await sembrarFormularios();
  listo = true;
}

async function agregarMaxFotos(): Promise<void> {
  const pool = getDbPool();
  const [columna] = await pool.query(`SHOW COLUMNS FROM hv_campos LIKE 'max_fotos'`);
  if ((columna as unknown[]).length > 0) return;
  try {
    await pool.query(`ALTER TABLE hv_campos ADD COLUMN max_fotos TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER estilo`);
  } catch (error) {
    if ((error as { code?: string }).code !== "ER_DUP_FIELDNAME") throw error;
  }
}

async function quitarFunciones(): Promise<void> {
  const pool = getDbPool();
  const [vieja] = await pool.query(`SHOW COLUMNS FROM hv_formularios LIKE 'funciones'`);
  if ((vieja as unknown[]).length === 0) return;
  try {
    await pool.query(`ALTER TABLE hv_formularios DROP COLUMN funciones`);
  } catch (error) {
    if ((error as { code?: string }).code !== "ER_CANT_DROP_FIELD_OR_KEY") throw error;
  }
}

interface CampoSemilla {
  clave: string;
  tipo: TipoCampoHv;
  etiqueta: string;
  requerido?: boolean;
  ayuda?: string;
  placeholder?: string;
  opciones?: string[];
  ancho?: AnchoHv;
  prellenar?: PrellenadoHv;
  bloqueado?: boolean;
  estilo?: EstiloTextoFijo;
}

interface FormularioSemilla {
  clave: string;
  titulo: string;
  descripcion: string;
  campos: CampoSemilla[];
}

const POR_EJ = "Por ej., 23";
const PORCENTAJE = "Escríbelo en porcentaje";

const seccion = (clave: string, etiqueta: string, ayuda?: string): CampoSemilla => ({ clave, tipo: "seccion", etiqueta, ayuda });
const texto = (clave: string, etiqueta: string, extra: Partial<CampoSemilla> = {}): CampoSemilla => ({ clave, tipo: "texto", etiqueta, requerido: true, ...extra });
const numero = (clave: string, etiqueta: string, extra: Partial<CampoSemilla> = {}): CampoSemilla => ({ clave, tipo: "numero", etiqueta, requerido: true, placeholder: POR_EJ, ...extra });
const parrafo = (clave: string, etiqueta: string, extra: Partial<CampoSemilla> = {}): CampoSemilla => ({ clave, tipo: "parrafo", etiqueta, requerido: true, ...extra });
const siNo = (clave: string, etiqueta: string): CampoSemilla => ({ clave, tipo: "si_no", etiqueta, requerido: true });

const UNIDAD = texto("nombre_unidad", "Nombre de la unidad", { prellenar: "unidad" });
const COT = numero("cot", "COT:", { prellenar: "cot", bloqueado: true });
const DIRECCION = texto("direccion", "Dirección:", { prellenar: "direccion" });
const FECHA = { clave: "fecha", tipo: "fecha_hora", etiqueta: "Fecha:", requerido: true, prellenar: "fecha_servicio" } as CampoSemilla;
const TELEFONO_AYUDA = "Favor ingrese celular o teléfono.";
const LUGAR = texto("lugar_reunion", "Lugar específico donde se realizó la reunión:", {
  ayuda: "Ejemplo: Parqueadero S2 Torre 4 junto al ascensor. Cancha con carpa al lado del salón social.",
});
const RIESGOS = siNo("riesgos", "¿Considera que las personas o equipos podrían correr riesgos (clima, seguridad, vehículos)?");
const RIESGOS_DETALLE = parrafo("riesgos_detalle", "Amplía información de cómo están en riesgo los equipos.", { requerido: false });
const PORTERIA = siNo("porteria", "¿El lugar cuenta con portería y/o portero?");
const LOGISTICA = parrafo("logistica_detalle", "Amplía información de dónde encontraste los equipos o cómo se hizo la logística.", { requerido: false });
const OBSERVACIONES =
  "4. Observaciones adicionales: Comparte con nosotros recomendaciones que consideres debamos tener en cuenta para próximos servicios. Gracias a tus sugerencias haremos que el servicio prestado sea más eficiente y tenga la menor cantidad de novedades posibles.";
const TRANSPORTE =
  "5. Medios de Transporte: Comparte con nosotros cómo llegaste al lugar, ¿estación de metro cercana?, ¿ruta integrada de metro?, ¿ruta de bus? o incluso si no hay medios de transporte disponibles.";
const TRANSPORTE_AYUDA =
  "Ejemplo: Ruta integrada XXX de la Estación Metro XXXXX, pasa por el frente de la portería / bajarse en la estación XXXX y caminar 3 cuadras por la canalización / tomar bus XXX en la Av. Oriental";
const DILIGENCIADO = texto("diligenciado_por", "Diligenciado por:", { prellenar: "prestador" });
const GRACIAS: CampoSemilla = {
  clave: "gracias",
  tipo: "texto_fijo",
  etiqueta: "¡Gracias por confiar en nosotros, tus necesidades son nuestra prioridad! Servir nos mueve",
  estilo: "destacado",
};
const nota = (etiqueta: string): CampoSemilla => ({ clave: "nota", tipo: "texto_fijo", etiqueta, estilo: "nota" });
const SELECCIONA = "Selecciona aquellos ítems que de acuerdo a las dinámicas de ésta asamblea que consideres apliquen";

export const FORMULARIOS_HV_INICIALES: FormularioSemilla[] = [
  {
    clave: "hoja_vida_sonido",
    titulo: "Hoja de Vida Sonido 2026",
    descripcion: "Formato de sonido. Copia del formulario de Jotform.",
    campos: [
      seccion("seccion_1", "1. Datos de la asamblea"),
      UNIDAD,
      COT,
      DIRECCION,
      FECHA,
      texto("administrador", "Nombre del Administrador:", { prellenar: "administrador" }),
      { clave: "telefono_porteria", tipo: "telefono", etiqueta: "Número de portería o unidad", requerido: true, placeholder: "(000) 000-0000", ayuda: TELEFONO_AYUDA, prellenar: "telefono_porteria" },
      texto("contador", "Nombre Contador"),
      texto("revisoria_fiscal", "Nombre Revisoría Fiscal"),
      texto("otros_contactos", "Otros contactos del equipo administrativo:", { ayuda: "Otros nombres como Director, Supervisor y/o Asistente" }),
      LUGAR,
      seccion(
        "seccion_2",
        "2. Croquis de Asamblea",
        "En este espacio representa gráficamente la distribución de la asamblea; puedes usar íconos, formas, estilo, diagrama de flujo con palabras o dibujos. Elige la mejor forma para representarlo."
      ),
      { clave: "imagen_montaje", tipo: "imagen", etiqueta: "Sube imagen del montaje del bafle, videobeam y pantalla", requerido: true, ancho: "medio" },
      {
        clave: "imagen_servicio",
        tipo: "imagen",
        etiqueta: "Sube imagen completa del servicio (desde atrás hacia adelante o, en caso de ser sonido doble o proyección doble, segundo bafle o segunda pantalla con videobeam).",
        requerido: true,
        ancho: "medio",
      },
      seccion("seccion_3", `3. Características técnicas de la Asamblea: ${SELECCIONA}`),
      {
        clave: "caracteristicas",
        tipo: "matriz_si_no",
        etiqueta: "Responde",
        requerido: true,
        opciones: [
          "¿La pantalla fue utilizada?",
          "¿Hay dificultad con la conexión a Internet o redes móviles?",
          "¿Es un lugar con corrientes de viento fuertes? - Que pongan en riesgo los equipos. Ejm: que la pantalla se caiga",
          "¿Hay una ubicación específica y/o exclusiva de pantallas o bafles?",
          "¿La luminosidad del lugar permite visualizar correctamente el videobeam?",
        ],
      },
      RIESGOS,
      RIESGOS_DETALLE,
      PORTERIA,
      LOGISTICA,
      numero("personas_sonido", "¿Cuántas personas de sonido considera suficientes para atender este servicio?"),
      numero("usuarios_aproximados", "Menciona la cantidad aproximada de usuarios (propietarios y/o clientes)"),
      parrafo("observaciones", OBSERVACIONES, {
        ayuda:
          "Ejemplo: No pude pasar el micrófono, hubo descarga eléctrica, se tuvo que cambiar el lugar de la reunión durante el desarrollo, condiciones climáticas, de luz o sugerencias de ubicación de los bafles, cualquier alerta que identifiques.",
      }),
      parrafo("transporte", TRANSPORTE, { ayuda: TRANSPORTE_AYUDA }),
      nota("Nota: Adjuntar el documento descargable de éste formato en el grupo de Whatsapp con la fotografía del montaje de la asamblea"),
      DILIGENCIADO,
      GRACIAS,
    ],
  },
  {
    clave: "hoja_vida_registro",
    titulo: "Hoja de vida Registro 2026",
    descripcion: "Formato de registro. Copia del formulario de Jotform.",
    campos: [
      seccion("seccion_1", "1. Datos de la Asamblea"),
      UNIDAD,
      COT,
      DIRECCION,
      FECHA,
      texto("administrador", "Nombre del administrador:", { prellenar: "administrador" }),
      { clave: "telefono_porteria", tipo: "telefono", etiqueta: "Número de teléfono de portería", requerido: true, placeholder: "(000) 000-0000", ayuda: TELEFONO_AYUDA, prellenar: "telefono_porteria" },
      texto("contador", "Nombre del contador/a"),
      texto("revisoria_fiscal", "Nombre de Revisoría Fiscal"),
      texto("otros_contactos", "Otros contactos del equipo administrativo", { ayuda: "Otros nombres como Director, Supervisor y/o asistente" }),
      LUGAR,
      seccion("seccion_2", "2. Croquis de la asamblea", "En este espacio representa mediante imágenes la distribución de la asamblea."),
      { clave: "imagen_mesa", tipo: "imagen", etiqueta: "Sube imagen de la mesa de registro", requerido: true, ancho: "medio" },
      { clave: "imagen_servicio", tipo: "imagen", etiqueta: "Sube imagen completa del servicio (desde atrás hacia adelante)", requerido: true, ancho: "medio" },
      seccion("seccion_3", "3. Características técnicas de la asamblea:"),
      numero("usuarios_base", "Usuarios de la Base de datos", { ancho: "medio" }),
      numero("usuarios_asistentes", "Usuarios asistentes", { ancho: "medio" }),
      numero("poderes", "Cantidad de poderes", { ancho: "medio", ayuda: "Debe coincidir con el acta de entrega y en Sistevot" }),
      numero("ausentes", "Ausentes", { ancho: "medio", ayuda: PORCENTAJE }),
      numero("quorum_1", "Quórum 1 convocatoria", { ancho: "medio", ayuda: PORCENTAJE }),
      numero("quorum_2", "Quórum 2 convocatoria", { ancho: "medio", ayuda: PORCENTAJE }),
      numero("quorum_final", "Quórum final", { ayuda: PORCENTAJE }),
      seccion("seccion_4", SELECCIONA),
      {
        clave: "caracteristicas",
        tipo: "matriz_si_no",
        etiqueta: "Responde",
        requerido: true,
        opciones: [
          "¿Se registran ausentes?",
          "¿Obtener la conexión eléctrica fue fácil?",
          "¿Hay dificultad con la conexión a Internet o redes móviles?",
          "¿Hay multa por inasistencia?",
          "¿Utilizaron el cociente electoral?",
          "¿Hay una ubicación específica y/o exclusiva de la mesa de registro?",
          "¿La luminosidad del lugar permitía que las personas estuvieran cómodas al momento de firmar?",
          "¿La mesa de registro estaba organizada?",
          "¿El administrador renunció en la asamblea?",
        ],
      },
      parrafo("condiciones_registro", "¿Hay condiciones especiales para el registro? ¿Cuáles? Como límite de poderes, solicitud de cédulas, condiciones para votar"),
      RIESGOS,
      RIESGOS_DETALLE,
      PORTERIA,
      LOGISTICA,
      numero("personas_registro", "¿Cuántas personas de registro considera suficientes para atender este servicio?"),
      parrafo("observaciones", OBSERVACIONES, {
        ayuda: "Ejemplo: condiciones climáticas, de luz o sugerencias de ubicación de la mesa de registro, entre otros.",
      }),
      parrafo("transporte", TRANSPORTE, { requerido: false, ayuda: TRANSPORTE_AYUDA }),
      nota("Nota: Adjuntar el documento descargable de éste formato en el grupo de Whatsapp de la asamblea"),
      DILIGENCIADO,
      GRACIAS,
    ],
  },
  {
    clave: "hoja_vida_asamblea",
    titulo: "Hoja de Vida Asamblea",
    descripcion: "Formato de asambleas virtuales y soporte técnico (Zoom). Copia del formulario de Jotform.",
    campos: [
      seccion("seccion_1", "1. Datos de la Asamblea"),
      texto("nombre_unidad", "Nombre de la Unidad", { prellenar: "unidad", ayuda: "Unidad Residencial - Empresa - Otro" }),
      COT,
      { ...FECHA, etiqueta: "Fecha" },
      texto("administrador", "Nombre de Administrador", { prellenar: "administrador" }),
      { clave: "telefono_unidad", tipo: "telefono", etiqueta: "Número de la unidad", requerido: true, placeholder: "(000) 000-0000", ayuda: TELEFONO_AYUDA, prellenar: "telefono_porteria" },
      texto("contador", "Nombre Contador"),
      texto("revisoria_fiscal", "Nombre Revisoría Fiscal"),
      texto("otros_contactos", "Otros contactos del equipo administrativo", { ayuda: "Otros nombres como Director, Supervisor y/o Asistente" }),
      seccion("seccion_2", `2. Características técnicas de la asamblea: ${SELECCIONA}`),
      {
        clave: "caracteristicas",
        tipo: "matriz_si_no",
        etiqueta: "Responde",
        requerido: true,
        opciones: [
          "Calidad de Servicio: ¿Los participantes manifiestan dificultad con la conexión a Internet o redes móviles?",
          "¿Hay multa por inasistencia?",
          "¿El promedio de edad de los participantes obligaba a mayor soporte técnico?",
          "¿Se habilitó el chat de Zoom?",
          "¿Utilizaron el cociente electoral?",
          "¿El administrador renunció en la asamblea?",
          "¿Los coanfitriones sabían manejar Zoom (administradores, revisores fiscales)?",
          "¿Los propietarios sabían manejar Zoom?",
        ],
      },
      numero("usuarios_base", "Usuarios de la Base de datos", { ancho: "medio" }),
      numero("usuarios_asistentes", "Usuarios asistentes", { ancho: "medio" }),
      numero("quorum_1", "Quórum 1 convocatoria", { ancho: "medio", ayuda: PORCENTAJE }),
      numero("quorum_2", "Quórum 2 convocatoria", { ancho: "medio", ayuda: PORCENTAJE }),
      numero("quorum_final", "Quórum final", { ayuda: PORCENTAJE }),
      parrafo("condiciones_registro", "¿Hay condiciones especiales para el registro? ¿Cuáles? Como límite de poderes, confirmación de datos, condiciones para votar"),
      numero("cambios_correo", "¿Cuántos cambios de correo tuvo que realizar?", { ancho: "medio" }),
      numero("correos_enviados", "¿Cuántos correos en la plataforma están como ENVIADOS?", { ancho: "medio" }),
      numero("correos_error", "¿Cuántos correos en la plataforma están como ERROR (color rojo)?", { ancho: "medio" }),
      numero("correos_vacios", "¿Cuántos campos de correos en la plataforma están vacíos?", { ancho: "medio" }),
      numero("personas_atendidas", "¿Cuántas personas atendió desde el soporte técnico?", { ancho: "medio" }),
      numero("personas_soporte", "¿Cuántas personas de soporte considera suficientes para atender este servicio?", { ancho: "medio" }),
      parrafo("observaciones", OBSERVACIONES, {
        ayuda: "Ejemplo: Mala conexión a internet por parte de los propietarios, el zoom se cayó, entre otras",
      }),
      nota("Nota: Adjuntar el documento descargable de éste formato en el grupo de Whatsapp."),
      DILIGENCIADO,
      GRACIAS,
    ],
  },
];

async function sembrarFormularios(): Promise<void> {
  const pool = getDbPool();
  const [filas] = await pool.query(`SELECT COUNT(*) AS total FROM hv_formularios`);
  if (Number((filas as any[])[0]?.total ?? 0) > 0) return;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const [orden, f] of FORMULARIOS_HV_INICIALES.entries()) {
      const [res] = await conn.query(
        `INSERT INTO hv_formularios
           (clave, titulo, descripcion, logo_izquierdo, logo_derecho, activo, orden,
            created_at, updated_at, created_by)
         VALUES (?, ?, ?, ?, ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), 'sistema')`,
        [f.clave, f.titulo, f.descripcion, LOGO_CLASE_ALPHA, LOGO_SISTEVOT, orden]
      );
      const formularioId = (res as { insertId: number }).insertId;
      for (const [i, c] of f.campos.entries()) {
        await conn.query(
          `INSERT INTO hv_campos
             (formulario_id, clave, tipo, etiqueta, ayuda, placeholder, opciones, requerido, ancho,
              prellenar, bloqueado, estilo, activo, orden, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
          [
            formularioId,
            c.clave,
            c.tipo,
            c.etiqueta,
            c.ayuda ?? null,
            c.placeholder ?? null,
            c.opciones ? JSON.stringify(c.opciones) : null,
            c.requerido ? 1 : 0,
            c.ancho ?? "completo",
            c.prellenar ?? null,
            c.bloqueado ? 1 : 0,
            c.estilo ?? null,
            i,
          ]
        );
      }
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    if ((error as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
  } finally {
    conn.release();
  }
}
