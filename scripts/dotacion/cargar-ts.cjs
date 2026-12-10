/**
 * Deja que un script de Node use el código TypeScript de `src/` (con el alias
 * `@/`) sin compilar el proyecto: lo traduce al vuelo con el `typescript` que
 * ya trae appAgenda. Solo para scripts de mantenimiento; la app no lo usa.
 */
const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const raiz = path.resolve(__dirname, "..", "..");
const resolver = Module._resolveFilename;
Module._resolveFilename = function (pedido, ...resto) {
  const destino = pedido.startsWith("@/") ? path.join(raiz, "src", pedido.slice(2)) : pedido;
  return resolver.call(this, destino, ...resto);
};

require.extensions[".ts"] = (modulo, archivo) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(archivo, "utf8"), {
    fileName: archivo,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  });
  modulo._compile(outputText, archivo);
};

/** Las variables DB_* de `.env.local`, sin espacios sobrantes. */
function variablesDeBase() {
  const texto = fs.readFileSync(path.join(raiz, ".env.local"), "utf8");
  const v = {};
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*(DB_[A-Z_]+)\s*=\s*(.*)$/);
    if (m) v[m[1]] = m[2].trim().replace(/^["']|["']$/g, "").trim();
  }
  return v;
}

/** Un pool de MySQL con la misma base que usa la app. No imprime credenciales. */
function crearPool() {
  const mysql = require("mysql2/promise");
  const v = variablesDeBase();
  if (!v.DB_HOST || !v.DB_NAME || !v.DB_USER) throw new Error("Faltan las variables DB_* en .env.local");
  return mysql.createPool({
    host: v.DB_HOST,
    port: Number(v.DB_PORT || 3306),
    user: v.DB_USER,
    password: v.DB_PASSWORD,
    database: v.DB_NAME,
    charset: "utf8mb4",
    connectionLimit: 2,
    connectTimeout: 30000,
  });
}

/** Quita de un mensaje de error cualquier dato de conexión. */
function sinSecretos(mensaje) {
  let limpio = String(mensaje);
  for (const valor of Object.values(variablesDeBase())) if (valor) limpio = limpio.split(valor).join("<oculto>");
  return limpio;
}

module.exports = { crearPool, sinSecretos, raiz };
