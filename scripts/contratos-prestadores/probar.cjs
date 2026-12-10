/**
 * Revisión rápida de los contratos de prestadores, sin base de datos:
 *   node scripts/contratos-prestadores/probar.cjs [carpeta-para-los-pdf]
 * Si se da la carpeta, deja ahí el PDF en blanco y el diligenciado para mirarlos.
 */
require("../dotacion/cargar-ts.cjs");
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const { partirMarcado, clavesUsadas, generarPdfContrato } = require("@/lib/contratos-prestadores/pdf");
const { validarPlantillaContrato } = require("@/lib/contratos-prestadores/validar");
const { MODELO_CONTRATO: SIN_ANIO } = require("@/lib/contratos-prestadores/modelo");
const MODELO_CONTRATO = { ...SIN_ANIO, anio: 2027 };

// Marcado
assert.deepEqual(partirMarcado("a **b ++c++** {{x_1}}."), [
  { texto: "a ", negrita: false, subrayado: false },
  { texto: "b ", negrita: true, subrayado: false },
  { texto: "c", negrita: true, subrayado: true },
  { texto: " ", negrita: false, subrayado: false },
  { texto: "", negrita: false, subrayado: false, campo: "x_1" },
  { texto: ".", negrita: false, subrayado: false },
]);
assert.deepEqual(partirMarcado("{{ No Vale }}"), [{ texto: "{{ No Vale }}", negrita: false, subrayado: false }]);
assert.deepEqual(clavesUsadas("N° {{cedula}} y {{ciudad}}"), ["cedula", "ciudad"]);

// Validación
const ok = validarPlantillaContrato(MODELO_CONTRATO);
assert.equal(ok.ok, true, ok.error);
const conBloque = (bloque) => ({ ...MODELO_CONTRATO, bloques: [...MODELO_CONTRATO.bloques, bloque] });
const parrafo = (texto) => ({ tipo: "parrafo", texto, etiqueta: null, ancho: "completo", firma: null });
assert.match(validarPlantillaContrato(conBloque(parrafo("{{correo}}"))).error, /no está entre los datos/);
assert.match(validarPlantillaContrato(conBloque(parrafo("{{firma}}"))).error, /es una firma/);
const sobra = { ...MODELO_CONTRATO, campos: [...MODELO_CONTRATO.campos, { clave: "eps", etiqueta: "EPS", tipo: "texto", requerido: true, ayuda: null }] };
assert.match(validarPlantillaContrato(sobra).error, /«EPS» no aparece/);
assert.equal(validarPlantillaContrato({ ...MODELO_CONTRATO, nombre: " " }).ok, false);
assert.equal(SIN_ANIO.activo, false, "el modelo llega sin habilitar");
for (const anio of [undefined, 2024, 2026, 2026.5, "2027"]) assert.match(validarPlantillaContrato({ ...MODELO_CONTRATO, anio }).error, /año/);
assert.equal(ok.valor.anio, 2027);

// PDF. De firma sirve cualquier PNG válido: el logo de las hojas de vida.
const { LOGO_SISTEVOT: FIRMA } = require("@/lib/hojas-vida/logos");
const valores = {
  nombre_completo: "María Fernanda Gómez Ríos",
  cedula: "1036000000",
  nacimiento: "Medellín, 15 de marzo de 1995, colombiana",
  direccion: "Calle 10 # 20-30, apto 401",
  ciudad: "Medellín",
  firma: FIRMA,
};

(async () => {
  const carpeta = process.argv[2];
  for (const [nombre, v] of [["en-blanco", {}], ["diligenciado", valores], ["correo-largo", { ...valores, ciudad: "x".repeat(400) }]]) {
    const pdf = Buffer.from(await generarPdfContrato({ bloques: ok.valor.bloques, campos: ok.valor.campos, valores: v }));
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    const paginas = (pdf.toString("latin1").match(/\/Type \/Page\b/g) || []).length;
    assert.ok(paginas >= 2 && paginas <= 5, `${nombre}: ${paginas} páginas`);
    assert.equal(/\/Subtype \/Image/.test(pdf.toString("latin1")), Boolean(v.firma), `${nombre}: la firma`);
    if (carpeta) fs.writeFileSync(path.join(carpeta, `contrato-${nombre}.pdf`), pdf);
    console.log(`${nombre}: ${paginas} páginas, ${pdf.length} bytes`);
  }
  console.log("Todo bien.");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
