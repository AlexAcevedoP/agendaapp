const fs = require("fs");
const { crearPool, sinSecretos } = require("./cargar-ts.cjs");
const { asegurarTablasDotacion, enTransaccion } = require("@/lib/dotacion-db");
const { importarPlanesDeTalentoHumano } = require("@/lib/dotacion-disciplinario-db");

const archivo = process.argv[2];
const aplicar = process.argv.includes("--aplicar");

async function simular(pool, datos) {
  const conn = await pool.getConnection();
  try {
    const [tablas] = await conn.query(
      `SELECT TABLE_NAME AS tabla FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('dotacion_prestadores', 'dotacion_disciplinario_planes')`
    );
    const existen = new Set(tablas.map((f) => f.tabla));
    if (!existen.has("dotacion_prestadores")) {
      throw new Error("La dotación todavía no existe en esta base: primero importa los prestadores.");
    }
    if (!existen.has("dotacion_disciplinario_planes")) {
      console.log("Las tablas del control disciplinario todavía no existen: se crean al aplicar.");
    }
    await conn.query("SET SESSION TRANSACTION READ ONLY");
    await conn.query("START TRANSACTION READ ONLY");
    const db = existen.has("dotacion_disciplinario_planes")
      ? conn
      : {
          query: (sql, valores) =>
            /FROM dotacion_disciplinario_planes/.test(sql) ? Promise.resolve([[], []]) : conn.query(sql, valores),
        };
    return await importarPlanesDeTalentoHumano(db, datos, { simular: true });
  } finally {
    try {
      await conn.query("ROLLBACK");
    } catch {}
    conn.destroy();
  }
}

async function principal() {
  if (!archivo) {
    throw new Error("Falta el archivo: node scripts/dotacion/importar-planes-talentohumano.cjs <planes_alineacion.json> [--aplicar]");
  }
  const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
  if (!Array.isArray(datos)) throw new Error("El archivo debe ser la lista de planes de alineación de Talento Humano.");

  const pool = crearPool();
  try {
    let r;
    if (aplicar) {
      await asegurarTablasDotacion(pool);
      r = await enTransaccion(pool, (conn) => importarPlanesDeTalentoHumano(conn, datos));
    } else {
      r = await simular(pool, datos);
    }
    console.log(aplicar ? "IMPORTACIÓN APLICADA" : "SIMULACIÓN (no se escribió nada; agrega --aplicar para escribir)");
    console.log(`  En el archivo:                 ${r.leidos} planes`);
    console.log(`  Sin dotación en appAgenda:     ${r.sinDotacion}`);
    console.log(`  Nuevos:                        ${r.nuevos}`);
    console.log(`  Actualizados:                  ${r.actualizados}`);
    console.log(`  Conservados (tocados aquí):    ${r.conservados}`);
    console.log(`  Evaluaciones:                  ${r.evaluaciones}`);
  } finally {
    await pool.end();
  }
}

principal().catch((e) => {
  console.error("ERROR:", sinSecretos(e && e.message ? e.message : e));
  process.exit(1);
});
