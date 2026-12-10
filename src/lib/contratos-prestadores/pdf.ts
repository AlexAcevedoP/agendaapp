// PDF de un contrato de prestador, con el formato del contrato en papel: título
// centrado, la tabla de datos con bordes, los párrafos justificados y las dos
// firmas al final.
//
// El texto de cada bloque admite **negrita**, ++subrayado++ y {{clave}}: el dato
// que escribe el prestador. Un dato sin llenar sale como una raya para escribir
// a mano (en la tabla, la casilla queda vacía).
//
// COPIA IDÉNTICA en los dos proyectos (solo depende de jspdf):
//   appAgenda   → src/lib/contratos-prestadores/pdf.ts (vista previa del editor)
//   Prestadores → frontend/src/utils/pdfContrato.ts     (el PDF que firma el prestador)
// Si se cambia uno, hay que copiarlo al otro.

export interface CampoPdfContrato {
  clave: string;
  tipo: string;
}

export interface BloquePdfContrato {
  tipo: string;
  texto: string;
  etiqueta?: string | null;
  ancho?: string | null;
  firma?: string | null;
}

export interface DatosPdfContrato {
  bloques: BloquePdfContrato[];
  campos: CampoPdfContrato[];
  /** Lo que escribió el prestador, por clave. Una firma va como data URL PNG o JPEG. */
  valores: Record<string, string | undefined>;
}

export interface Trozo {
  texto: string;
  negrita: boolean;
  subrayado: boolean;
  campo?: string;
}

export const CLAVE_CAMPO = /^[a-z0-9_]{1,50}$/;

/** `**` prende y apaga la negrita, `++` el subrayado y `{{clave}}` es un dato del prestador. */
export function partirMarcado(texto: string): Trozo[] {
  const trozos: Trozo[] = [];
  let negrita = false;
  let subrayado = false;
  let buf = "";
  const soltar = () => {
    if (buf) trozos.push({ texto: buf, negrita, subrayado });
    buf = "";
  };
  for (let i = 0; i < texto.length; ) {
    if (texto.startsWith("**", i) || texto.startsWith("++", i)) {
      soltar();
      if (texto[i] === "*") negrita = !negrita;
      else subrayado = !subrayado;
      i += 2;
      continue;
    }
    if (texto.startsWith("{{", i)) {
      const fin = texto.indexOf("}}", i + 2);
      const clave = fin > 0 ? texto.slice(i + 2, fin).trim() : "";
      if (CLAVE_CAMPO.test(clave)) {
        soltar();
        trozos.push({ texto: "", negrita, subrayado, campo: clave });
        i = fin + 2;
        continue;
      }
    }
    buf += texto[i++];
  }
  soltar();
  return trozos;
}

export function clavesUsadas(texto: string): string[] {
  return partirMarcado(texto).flatMap((t) => (t.campo === undefined ? [] : [t.campo]));
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function valorLegibleContrato(tipo: string, valor: string | undefined): string {
  const v = (valor ?? "").replace(/\s+/g, " ").trim();
  const m = tipo === "fecha" ? v.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
  return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : v;
}

const REEMPLAZOS: Record<string, string> = {
  "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-",
  "…": "...", "•": "·", " ": " ", " ": " ", " ": " ", "​": "",
};

/** Las fuentes estándar de PDF solo traen Latin-1: lo demás se cambia o se quita. */
function limpiar(texto: string): string {
  return (texto ?? "")
    .normalize("NFC")
    .replace(/[‘’“”–—…•   ​]/g, (m) => REEMPLAZOS[m] ?? "")
    .replace(/\t/g, " ")
    .replace(/[^\x0A\x20-\x7E\xA1-\xFF]/g, "");
}

/** Dos bloques seguidos de media columna van lado a lado. */
export function emparejar<T extends { ancho?: string | null }>(lista: T[]): T[][] {
  const filas: T[][] = [];
  for (let i = 0; i < lista.length; i++) {
    if (lista[i].ancho === "medio" && lista[i + 1]?.ancho === "medio") {
      filas.push([lista[i], lista[i + 1]]);
      i++;
    } else filas.push([lista[i]]);
  }
  return filas;
}

const PAGINA = { ancho: 612, alto: 792 }; // carta, como el contrato original
const M = 42;
const W = PAGINA.ancho - M * 2;
const ARRIBA = 48;
const LIMITE = PAGINA.alto - 52;
const TEXTO = 9.5;
const INTERLINEA = 1.28;
const TABLA_W = 446;
/** Ancho de la raya de un dato sin llenar dentro de un párrafo o una firma. */
const RAYA = 130;
const ALTO_FIRMA = 54;

type Doc = import("jspdf").jsPDF;
type Alineacion = "justificar" | "izquierda" | "centro";

interface Pieza {
  texto: string;
  negrita: boolean;
  subrayado: boolean;
  ancho: number;
  raya: boolean;
}

interface Palabra {
  piezas: Pieza[];
  ancho: number;
  /** El espacio que la sigue va subrayado (dentro de un ++texto++). */
  espacioSubrayado: boolean;
}

interface Linea {
  palabras: Palabra[];
  ancho: number;
  /** Última de su párrafo o cortada con Enter: no se justifica. */
  final: boolean;
}

export async function generarPdfContrato(datos: DatosPdfContrato): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const pdf = new Dibujante(doc, datos);
  pdf.cuerpo();
  pdf.numeros();
  return doc.output("arraybuffer");
}

class Dibujante {
  private y = ARRIBA;
  private tipos: Map<string, string>;

  constructor(private doc: Doc, private d: DatosPdfContrato) {
    this.tipos = new Map(d.campos.map((c) => [c.clave, c.tipo]));
  }

  cuerpo() {
    const bloques = this.d.bloques;
    for (let i = 0; i < bloques.length; ) {
      const tipo = bloques[i].tipo;
      if (tipo === "dato" || tipo === "firma") {
        let j = i;
        while (j < bloques.length && bloques[j].tipo === tipo) j++;
        if (tipo === "dato") this.tabla(bloques.slice(i, j));
        else this.firmas(bloques.slice(i, j));
        i = j;
        continue;
      }
      if (tipo === "titulo") this.titulo(bloques[i]);
      else this.parrafo(bloques[i]);
      i++;
    }
  }

  numeros() {
    const total = this.doc.getNumberOfPages();
    for (let p = 1; p <= total; p++) {
      this.doc.setPage(p);
      this.fuente(9, false);
      this.doc.text(String(p), PAGINA.ancho - M, PAGINA.alto - 32, { align: "right", baseline: "top" });
    }
  }

  private fuente(tamano: number, negrita: boolean) {
    this.doc.setFont("helvetica", negrita ? "bold" : "normal");
    this.doc.setFontSize(tamano);
    this.doc.setTextColor(0, 0, 0);
  }

  private medir(texto: string, tamano: number, negrita: boolean) {
    this.fuente(tamano, negrita);
    // Sin kerning: getTextWidth lo resta, pero text() no lo aplica, y cada palabra se ubica a mano.
    return (this.doc.getStringUnitWidth(texto, { doKerning: false }) * tamano) / this.doc.internal.scaleFactor;
  }

  private asegurar(alto: number) {
    if (this.y + alto > LIMITE) {
      this.doc.addPage();
      this.y = ARRIBA;
    }
  }

  /** El texto marcado, ya con los datos del prestador, partido en palabras con su estilo. */
  private palabras(marcado: string, tamano: number, negritaBase: boolean, raya: number): Array<Palabra | "salto"> {
    const salida: Array<Palabra | "salto"> = [];
    let actual: Palabra | null = null;
    const cerrar = (espacioSubrayado: boolean) => {
      if (!actual) return;
      actual.espacioSubrayado = espacioSubrayado;
      salida.push(actual);
      actual = null;
    };
    const agregar = (p: Pieza) => {
      actual ??= { piezas: [], ancho: 0, espacioSubrayado: false };
      actual.piezas.push(p);
      actual.ancho += p.ancho;
    };

    for (const t of partirMarcado(marcado)) {
      const negrita = negritaBase || t.negrita;
      let texto = t.texto;
      if (t.campo !== undefined) {
        const tipo = this.tipos.get(t.campo) ?? "texto";
        texto = tipo === "firma" ? "" : valorLegibleContrato(tipo, this.d.valores[t.campo]);
        if (!texto) {
          if (raya > 0) agregar({ texto: "", negrita, subrayado: true, ancho: raya, raya: true });
          continue;
        }
      }
      for (const parte of limpiar(texto).split(/(\n| +)/)) {
        if (!parte) continue;
        if (parte === "\n") {
          cerrar(false);
          salida.push("salto");
        } else if (parte.trim() === "") {
          cerrar(t.subrayado);
        } else {
          agregar({ texto: parte, negrita, subrayado: t.subrayado, ancho: this.medir(parte, tamano, negrita), raya: false });
        }
      }
    }
    cerrar(false);
    return salida;
  }

  /** Una palabra más ancha que la línea (un correo largo, por ejemplo) se corta por letras. */
  private partirLarga(p: Palabra, ancho: number, tamano: number): Palabra[] {
    if (p.ancho <= ancho) return [p];
    const salida: Palabra[] = [];
    let cur: Palabra = { piezas: [], ancho: 0, espacioSubrayado: false };
    const cortar = () => {
      if (cur.piezas.length) salida.push(cur);
      cur = { piezas: [], ancho: 0, espacioSubrayado: false };
    };
    for (const pieza of p.piezas) {
      if (pieza.raya) {
        if (cur.ancho + pieza.ancho > ancho) cortar();
        const w = Math.min(pieza.ancho, ancho);
        cur.piezas.push({ ...pieza, ancho: w });
        cur.ancho += w;
        continue;
      }
      let buf = "";
      for (const letra of pieza.texto) {
        if (buf && cur.ancho + this.medir(buf + letra, tamano, pieza.negrita) > ancho) {
          const w = this.medir(buf, tamano, pieza.negrita);
          cur.piezas.push({ ...pieza, texto: buf, ancho: w });
          cur.ancho += w;
          cortar();
          buf = "";
        } else if (!buf && cur.piezas.length && cur.ancho + this.medir(letra, tamano, pieza.negrita) > ancho) {
          cortar();
        }
        buf += letra;
      }
      if (buf) {
        const w = this.medir(buf, tamano, pieza.negrita);
        cur.piezas.push({ ...pieza, texto: buf, ancho: w });
        cur.ancho += w;
      }
    }
    cortar();
    salida[salida.length - 1].espacioSubrayado = p.espacioSubrayado;
    return salida;
  }

  private lineas(marcado: string, tamano: number, ancho: number, negritaBase: boolean, raya: number): Linea[] {
    const espacio = this.medir(" ", tamano, false);
    const lineas: Linea[] = [];
    let cur: Linea = { palabras: [], ancho: 0, final: false };
    const empujar = (final: boolean) => {
      cur.final = final;
      lineas.push(cur);
      cur = { palabras: [], ancho: 0, final: false };
    };
    for (const p of this.palabras(marcado, tamano, negritaBase, raya)) {
      if (p === "salto") {
        empujar(true);
        continue;
      }
      for (const trozo of this.partirLarga(p, ancho, tamano)) {
        if (cur.palabras.length && cur.ancho + espacio + trozo.ancho > ancho) empujar(false);
        cur.ancho += (cur.palabras.length ? espacio : 0) + trozo.ancho;
        cur.palabras.push(trozo);
      }
    }
    if (cur.palabras.length || lineas.length === 0) empujar(true);
    return lineas;
  }

  /** `y` es la parte de arriba de la línea. */
  private dibujarLinea(l: Linea, x0: number, y: number, ancho: number, tamano: number, alinear: Alineacion) {
    const espacio = this.medir(" ", tamano, false);
    const huecos = l.palabras.length - 1;
    const extra = alinear === "justificar" && !l.final && huecos > 0 ? (ancho - l.ancho) / huecos : 0;
    const ySub = y + tamano * 0.98;
    let x = alinear === "centro" ? x0 + (ancho - l.ancho) / 2 : x0;
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setLineWidth(0.5);
    l.palabras.forEach((p, i) => {
      for (const pieza of p.piezas) {
        if (!pieza.raya) {
          this.fuente(tamano, pieza.negrita);
          this.doc.text(pieza.texto, x, y, { baseline: "top" });
        }
        if (pieza.subrayado) this.doc.line(x, ySub, x + pieza.ancho, ySub);
        x += pieza.ancho;
      }
      if (i < huecos) {
        const hueco = espacio + extra;
        if (p.espacioSubrayado && l.palabras[i + 1].piezas[0]?.subrayado) this.doc.line(x, ySub, x + hueco, ySub);
        x += hueco;
      }
    });
  }

  private titulo(b: BloquePdfContrato) {
    const tamano = 11.5;
    const alto = tamano * 1.25;
    const lineas = this.lineas(b.texto, tamano, W - 60, true, RAYA);
    this.asegurar(alto * lineas.length);
    for (const l of lineas) {
      this.dibujarLinea(l, M + 30, this.y, W - 60, tamano, "centro");
      this.y += alto;
    }
    this.y += 14;
  }

  private parrafo(b: BloquePdfContrato) {
    const alto = TEXTO * INTERLINEA;
    for (const l of this.lineas(b.texto, TEXTO, W, false, RAYA)) {
      this.asegurar(alto);
      this.dibujarLinea(l, M, this.y, W, TEXTO, "justificar");
      this.y += alto;
    }
    this.y += 3;
  }

  private tabla(bloques: BloquePdfContrato[]) {
    const x0 = (PAGINA.ancho - TABLA_W) / 2;
    const pad = 4.5;
    const tamE = 6.8;
    const tamV = 9.5;
    const altoE = tamE * 1.2;
    const altoV = tamV * 1.25;
    for (const fila of emparejar(bloques)) {
      const celdaW = TABLA_W / fila.length;
      const celdas = fila.map((b) => {
        this.fuente(tamE, true);
        const etiqueta = (this.doc.splitTextToSize(limpiar(b.etiqueta ?? "").toUpperCase(), celdaW - pad * 2) as string[]).filter(Boolean);
        return { etiqueta, valor: this.lineas(b.texto, tamV, celdaW - pad * 2, false, 0) };
      });
      const alto = Math.max(...celdas.map((c) => pad * 2 + c.etiqueta.length * altoE + 2 + c.valor.length * altoV));
      this.asegurar(alto);
      celdas.forEach((c, i) => {
        const x = x0 + i * celdaW;
        this.doc.setDrawColor(0, 0, 0);
        this.doc.setLineWidth(0.6);
        this.doc.rect(x, this.y, celdaW, alto);
        let y = this.y + pad;
        if (c.etiqueta.length) {
          this.fuente(tamE, true);
          this.doc.text(c.etiqueta, x + pad, y, { baseline: "top", lineHeightFactor: 1.2 });
          y += c.etiqueta.length * altoE + 2;
        }
        for (const l of c.valor) {
          this.dibujarLinea(l, x + pad, y, celdaW - pad * 2, tamV, "izquierda");
          y += altoV;
        }
      });
      this.y += alto;
    }
    this.y += 14;
  }

  private firmas(bloques: BloquePdfContrato[]) {
    const tamano = 9;
    const altoL = tamano * 1.3;
    for (const fila of emparejar(bloques)) {
      const colW = W / fila.length;
      const lineaW = Math.min(colW - 30, 200);
      const cols = fila.map((b) => ({ b, lineas: this.lineas(b.texto, tamano, colW - 20, false, RAYA) }));
      const alto = 20 + ALTO_FIRMA + 8 + Math.max(...cols.map((c) => c.lineas.length)) * altoL;
      this.asegurar(alto);
      const yLinea = this.y + 20 + ALTO_FIRMA;
      cols.forEach((c, i) => {
        const x = M + i * colW;
        const firma = c.b.firma ? (this.d.valores[c.b.firma] ?? "").trim() : "";
        if (firma.startsWith("data:image/")) this.imagen(firma, x, yLinea - ALTO_FIRMA, lineaW, ALTO_FIRMA - 2);
        this.doc.setDrawColor(0, 0, 0);
        this.doc.setLineWidth(0.7);
        this.doc.line(x, yLinea, x + lineaW, yLinea);
        let y = yLinea + 8;
        for (const l of c.lineas) {
          this.dibujarLinea(l, x, y, colW - 20, tamano, "izquierda");
          y += altoL;
        }
      });
      this.y += alto + 6;
    }
  }

  /** Centrada en la caja y apoyada abajo, sobre la línea de la firma. */
  private imagen(dataUrl: string, x: number, y: number, maxW: number, maxH: number) {
    try {
      const props = this.doc.getImageProperties(dataUrl);
      const escala = Math.min(maxW / props.width, maxH / props.height);
      const w = props.width * escala;
      const h = props.height * escala;
      const formato = /^data:image\/png/i.test(dataUrl) ? "PNG" : "JPEG";
      this.doc.addImage(dataUrl, formato, x + (maxW - w) / 2, y + maxH - h, w, h, undefined, "FAST");
    } catch {
      // Una imagen dañada no debe impedir el contrato: queda la línea para firmar.
    }
  }
}
