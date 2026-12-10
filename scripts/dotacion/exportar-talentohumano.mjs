/**
 * Saca de Talento Humano (Firestore, proyecto apps-internas-901) la colección
 * `prestadores` y la deja en un archivo JSON, para importarla a appAgenda con
 * importar-talentohumano.cjs. SOLO LEE: no cambia nada en Talento Humano.
 *
 * Usa la sesión del Firebase CLI de este equipo, igual que los scripts del
 * proyecto Talento Humano. Si la sesión venció, renuévala corriendo
 * `npx firebase projects:list` en la carpeta de Talento Humano.
 *
 * Uso:
 *   node scripts/dotacion/exportar-talentohumano.mjs <carpeta-o-archivo-de-salida>
 *
 * El archivo tiene datos personales: guárdalo FUERA del repositorio y bórralo
 * cuando termines. Solo imprime conteos, nunca nombres ni el token.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROYECTO = "apps-internas-901";
const COLECCIONES = ["prestadores", "planes_alineacion"];
const COLECCION = process.argv[3] || "prestadores";
if (!COLECCIONES.includes(COLECCION)) {
  console.error(`Esa colección no se exporta: ${COLECCION}. Usa ${COLECCIONES.join(" o ")}.`);
  process.exit(1);
}

const destino = process.argv[2];
if (!destino) {
  console.error("Falta dónde guardar: node scripts/dotacion/exportar-talentohumano.mjs <carpeta-o-archivo> [planes_alineacion]");
  process.exit(1);
}
const archivo = destino.toLowerCase().endsWith(".json") ? destino : path.join(destino, `${COLECCION}.json`);
const raizRepo = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..");
if (path.resolve(archivo).toLowerCase().startsWith(raizRepo.toLowerCase() + path.sep)) {
  console.error("Guarda el archivo fuera del repositorio: tiene datos personales.");
  process.exit(1);
}

const configuracion = path.join(os.homedir(), ".config", "configstore", "firebase-tools.json");
let token;
try {
  token = JSON.parse(fs.readFileSync(configuracion, "utf8"))?.tokens?.access_token;
} catch {}
if (!token) {
  console.error("El Firebase CLI no tiene sesión en este equipo. Inicia sesión con `npx firebase login`.");
  process.exit(1);
}

/** Pasa un valor de la API de Firestore a un valor normal de JavaScript. */
function plano(v) {
  if (v == null || "nullValue" in v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(plano);
  if ("mapValue" in v) return campos(v.mapValue.fields || {});
  return null;
}
function campos(f) {
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plano(v)]));
}

const base = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents/${COLECCION}`;
const documentos = [];
let pagina = "";
do {
  const respuesta = await fetch(`${base}?pageSize=300${pagina ? `&pageToken=${encodeURIComponent(pagina)}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!respuesta.ok) {
    const pista = respuesta.status === 401 ? " La sesión venció: corre `npx firebase projects:list` y vuelve a intentar." : "";
    console.error(`No se pudo leer ${COLECCION}: HTTP ${respuesta.status}.${pista}`);
    process.exit(1);
  }
  const datos = await respuesta.json();
  for (const d of datos.documents || []) {
    documentos.push({ id: d.name.split("/").pop(), updateTime: d.updateTime, ...campos(d.fields || {}) });
  }
  pagina = datos.nextPageToken || "";
} while (pagina);

fs.mkdirSync(path.dirname(path.resolve(archivo)), { recursive: true });
fs.writeFileSync(archivo, JSON.stringify(documentos));
if (COLECCION === "planes_alineacion") {
  console.log(`Exportados ${documentos.length} planes de alineación a ${archivo}`);
  console.log("Sigue: node scripts/dotacion/importar-planes-talentohumano.cjs <ese archivo>   (simula; con --aplicar escribe)");
} else {
  const presenciales = documentos.filter((d) => !Array.isArray(d.roles) || !d.roles.length || d.roles.includes("presencial"));
  console.log(`Exportados ${documentos.length} prestadores (${presenciales.length} presenciales) a ${archivo}`);
  console.log("Sigue: node scripts/dotacion/importar-talentohumano.cjs <ese archivo>   (simula; con --aplicar escribe)");
}
