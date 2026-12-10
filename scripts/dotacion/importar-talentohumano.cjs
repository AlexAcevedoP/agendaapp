/**
 * Trae a appAgenda los prestadores presenciales de Talento Humano
 * (Prestadores → Presencial) con su chaleco, camisa, valor total y descuentos.
 *
 * Uso, desde la raíz de appAgenda:
 *   node scripts/dotacion/importar-talentohumano.cjs <prestadores.json>            simula: no escribe nada
 *   node scripts/dotacion/importar-talentohumano.cjs <prestadores.json> --aplicar  escribe en la base
 *
 * <prestadores.json> lo genera exportar-talentohumano.mjs. Tiene datos
 * personales: guárdalo fuera del repositorio.
 *
 * Se puede repetir: no duplica, no toca los enlaces ya hechos ni los registros
 * que alguien editó en appAgenda. La regla está en `importarDeTalentoHumano`
 * (src/lib/dotacion-db.ts). Solo imprime conteos, nunca nombres.
 */
const fs = require("fs");
const { crearPool, sinSecretos } = require("./cargar-ts.cjs");
const { asegurarTablasDotacion, enTransaccion, importarDeTalentoHumano } = require("@/lib/dotacion-db");

const archivo = process.argv[2];
const aplicar = process.argv.includes("--aplicar");

async function simular(pool, datos) {
  const conn = await pool.getConnection();
  try {
    const [tablas] = await conn.query(
      "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'dotacion_prestadores'"
    );
    const existen = Number(tablas[0].n) > 0;
    if (!existen) console.log("Las tablas de dotación todavía no existen: se crean al aplicar.");
    await conn.query("SET SESSION TRANSACTION READ ONLY");
    await conn.query("START TRANSACTION READ ONLY");
    // Sin tablas todavía, la dotación está vacía: se responde eso sin tocar la base.
    const db = existen
      ? conn
      : { query: (sql, valores) => (/FROM dotacion_prestadores/.test(sql) ? Promise.resolve([[], []]) : conn.query(sql, valores)) };
    return await importarDeTalentoHumano(db, datos, { simular: true });
  } finally {
    try { await conn.query("ROLLBACK"); } catch {}
    conn.destroy();
  }
}

async function principal() {
  if (!archivo) throw new Error("Falta el archivo: node scripts/dotacion/importar-talentohumano.cjs <prestadores.json> [--aplicar]");
  const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
  if (!Array.isArray(datos)) throw new Error("El archivo debe ser la lista de prestadores de Talento Humano.");

  const pool = crearPool();
  try {
    let r;
    if (aplicar) {
      await asegurarTablasDotacion(pool);
      r = await enTransaccion(pool, (conn) => importarDeTalentoHumano(conn, datos));
    } else {
      r = await simular(pool, datos);
    }
    console.log(aplicar ? "IMPORTACIÓN APLICADA" : "SIMULACIÓN (no se escribió nada; agrega --aplicar para escribir)");
    console.log(`  En el archivo:            ${datos.length} prestadores`);
    console.log(`  Presenciales:             ${r.leidos}   (no presenciales, fuera: ${r.omitidos})`);
    console.log(`  Nuevos:                   ${r.nuevos}`);
    console.log(`  Actualizados:             ${r.actualizados}`);
    console.log(`  Conservados (editados):   ${r.conservados}`);
    console.log(`  Enlazados por nombre:     ${r.enlazadosPorNombre}`);
    console.log(`  Quedan por confirmar:     ${r.pendientes}`);
    console.log(`  Descuentos del origen:    ${r.descuentos}`);
  } finally {
    await pool.end();
  }
}

principal().catch((e) => {
  console.error("ERROR:", sinSecretos(e && e.message ? e.message : e));
  process.exit(1);
});
