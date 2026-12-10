import { CLAVE_CAMPO, clavesUsadas } from "./pdf";
import {
  esTipoBloque,
  esTipoCampo,
  LIMITES_CONTRATO as L,
  type BloqueContrato,
  type CampoContrato,
  type PlantillaContratoEntrada,
} from "./tipos";

export type ResultadoContrato =
  | { ok: true; valor: PlantillaContratoEntrada }
  | { ok: false; error: string; bloque?: number };

const texto = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : "");
const renglon = (v: unknown) => texto(v).replace(/\s+/g, " ");

/** La misma revisión corre en el editor (antes de guardar) y en la API. */
export function validarPlantillaContrato(body: unknown): ResultadoContrato {
  const b = (body ?? {}) as Record<string, unknown>;

  const nombre = renglon(b.nombre);
  if (!nombre) return { ok: false, error: "Ponle un nombre al contrato." };
  if (nombre.length > L.nombre) return { ok: false, error: `El nombre admite hasta ${L.nombre} caracteres.` };
  if (typeof b.anio !== "number" || !Number.isInteger(b.anio) || b.anio < L.anioMinimo || b.anio > L.anioMaximo) {
    return { ok: false, error: `Escribe el año del contrato (de ${L.anioMinimo} a ${L.anioMaximo}).` };
  }
  const anio = b.anio;
  const descripcion = renglon(b.descripcion) || null;
  if (descripcion && descripcion.length > L.descripcion) {
    return { ok: false, error: `La descripción admite hasta ${L.descripcion} caracteres.` };
  }

  const crudos = Array.isArray(b.campos) ? b.campos : [];
  if (crudos.length > L.campos) return { ok: false, error: `Se admiten hasta ${L.campos} datos del prestador.` };
  const campos: CampoContrato[] = [];
  for (const [i, raw] of crudos.entries()) {
    const c = (raw ?? {}) as Record<string, unknown>;
    const etiqueta = renglon(c.etiqueta);
    const donde = etiqueta ? `El dato «${etiqueta}»` : `El dato ${i + 1}`;
    if (!etiqueta) return { ok: false, error: `${donde} necesita un nombre.` };
    if (etiqueta.length > L.etiquetaCampo) return { ok: false, error: `${donde}: el nombre admite hasta ${L.etiquetaCampo} caracteres.` };
    const clave = typeof c.clave === "string" ? c.clave : "";
    if (!CLAVE_CAMPO.test(clave)) return { ok: false, error: `${donde}: la clave no es válida.` };
    if (campos.some((x) => x.clave === clave)) return { ok: false, error: `${donde} está repetido.` };
    if (!esTipoCampo(c.tipo)) return { ok: false, error: `${donde}: el tipo no es válido.` };
    const ayuda = renglon(c.ayuda) || null;
    if (ayuda && ayuda.length > L.ayuda) return { ok: false, error: `${donde}: la ayuda admite hasta ${L.ayuda} caracteres.` };
    campos.push({ clave, etiqueta, tipo: c.tipo, requerido: typeof c.requerido === "boolean" ? c.requerido : true, ayuda });
  }
  const porClave = new Map(campos.map((c) => [c.clave, c]));

  if (!Array.isArray(b.bloques) || b.bloques.length === 0) return { ok: false, error: "El contrato no tiene contenido." };
  if (b.bloques.length > L.bloques) return { ok: false, error: `Un contrato admite hasta ${L.bloques} bloques.` };
  const bloques: BloqueContrato[] = [];
  const usados = new Set<string>();
  for (const [i, raw] of b.bloques.entries()) {
    const x = (raw ?? {}) as Record<string, unknown>;
    const falla = (error: string): ResultadoContrato => ({ ok: false, error: `Bloque ${i + 1}: ${error}`, bloque: i });
    if (!esTipoBloque(x.tipo)) return falla("el tipo no es válido.");
    const tipo = x.tipo;
    const t = texto(x.texto);
    if (t.length > L.texto) return falla(`admite hasta ${L.texto} caracteres.`);
    if ((tipo === "titulo" || tipo === "parrafo") && !t) return falla("está vacío.");
    const etiqueta = tipo === "dato" ? renglon(x.etiqueta) : "";
    if (tipo === "dato" && !etiqueta) return falla("la casilla necesita un rótulo.");
    if (etiqueta.length > L.etiqueta) return falla(`el rótulo admite hasta ${L.etiqueta} caracteres.`);

    for (const clave of clavesUsadas(t)) {
      const campo = porClave.get(clave);
      if (!campo) return falla(`usa {{${clave}}}, que no está entre los datos del prestador.`);
      if (campo.tipo === "firma") return falla(`«${campo.etiqueta}» es una firma: va sobre la línea de un bloque Firma, no dentro del texto.`);
      usados.add(clave);
    }

    let firma: string | null = null;
    if (tipo === "firma" && x.firma) {
      const campo = typeof x.firma === "string" ? porClave.get(x.firma) : undefined;
      if (campo?.tipo !== "firma") return falla("la firma escogida no es un dato de tipo Firma.");
      firma = campo.clave;
      usados.add(firma);
    }

    bloques.push({
      tipo,
      texto: t,
      etiqueta: tipo === "dato" ? etiqueta : null,
      ancho: (tipo === "dato" || tipo === "firma") && x.ancho === "medio" ? "medio" : "completo",
      firma,
    });
  }

  // Lo que se le pide al prestador tiene que quedar en el PDF.
  const sinUsar = campos.find((c) => !usados.has(c.clave));
  if (sinUsar) {
    return { ok: false, error: `«${sinUsar.etiqueta}» no aparece en el contrato: ponlo en el texto o quítalo de los datos del prestador.` };
  }

  const activo = typeof b.activo === "boolean" ? b.activo : true;
  return { ok: true, valor: { nombre, anio, descripcion, activo, bloques, campos } };
}
