export type TipoCampoPdf =
  | "seccion"
  | "texto_fijo"
  | "texto"
  | "parrafo"
  | "numero"
  | "telefono"
  | "correo"
  | "fecha"
  | "fecha_hora"
  | "si_no"
  | "opciones"
  | "seleccion"
  | "matriz_si_no"
  | "imagen";

export interface CampoPdf {
  clave: string;
  tipo: TipoCampoPdf | string;
  etiqueta: string;
  ayuda?: string | null;
  opciones?: string[];
  ancho?: "completo" | "medio" | string;
  estilo?: "nota" | "destacado" | string | null;
}

export interface DatosPdf {
  titulo: string;
  logoIzquierdo?: string | null;
  logoDerecho?: string | null;
  campos: CampoPdf[];
  respuestas: Record<string, string | undefined>;
  imagenes?: Record<string, string[] | undefined>;
  fecha: Date;
  pie?: string;
  comprimir?: boolean;
}

const A4 = { ancho: 595.28, alto: 841.89 };
const M = 40;
const W = A4.ancho - M * 2;
const ARRIBA = 48;
const LIMITE = A4.alto - 56;

const NAVY: [number, number, number] = [10, 21, 81];
const GRIS: [number, number, number] = [80, 83, 107];
const BANDA: [number, number, number] = [236, 238, 251];
const LINEA: [number, number, number] = [222, 225, 240];
const CABECERA: [number, number, number] = [240, 241, 252];
const CHIP: [number, number, number] = [229, 232, 245];
const CHULO: [number, number, number] = [110, 114, 140];

const ETIQUETA_W = 196;
const VALOR_X = M + 210;
const VALOR_W = W - 210;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const REEMPLAZOS: Record<string, string> = {
  "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-",
  "…": "...", "•": "·", " ": " ", " ": " ", " ": " ", "​": "",
};

export function limpiar(texto: string): string {
  return (texto ?? "")
    .normalize("NFC")
    .replace(/[‘’“”–—…•   ​]/g, (m) => REEMPLAZOS[m] ?? "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, "")
    .replace(/\r\n?/g, "\n");
}

export function fechaLargaPdf(d: Date): string {
  const co = new Date(d.getTime() - 5 * 3_600_000);
  return `${DIAS[co.getUTCDay()]}, ${co.getUTCDate()} de ${MESES[co.getUTCMonth()]} de ${co.getUTCFullYear()}`;
}

export function valorLegibleHv(tipo: string, valor: string | undefined): string {
  const v = (valor ?? "").trim();
  if (!v) return "";
  if (tipo === "si_no") return v === "si" ? "Sí" : v === "no" ? "No" : v;
  if (tipo === "fecha" || tipo === "fecha_hora") {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return v;
    const [, y, mo, da, h, mi] = m;
    const dia = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(da)));
    const fecha = `${DIAS[dia.getUTCDay()]}, ${Number(da)} de ${MESES[Number(mo) - 1]} de ${y}`;
    if (tipo === "fecha" || h === undefined) return fecha;
    const hora = Number(h);
    const h12 = hora % 12 === 0 ? 12 : hora % 12;
    return `${fecha}, ${h12}:${mi} ${hora < 12 ? "a. m." : "p. m."}`;
  }
  return v;
}

export function leerMatriz(valor: string | undefined, filas: number): Array<"si" | "no" | ""> {
  let arr: unknown = [];
  try {
    arr = JSON.parse(valor || "[]");
  } catch {
    arr = [];
  }
  const lista = Array.isArray(arr) ? arr : [];
  return Array.from({ length: filas }, (_, i) => (lista[i] === "si" || lista[i] === "no" ? lista[i] : ""));
}

type Doc = import("jspdf").jsPDF;

export async function generarPdfHojaDeVida(datos: DatosPdf): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: datos.comprimir !== false });
  const pdf = new Dibujante(doc, datos);
  pdf.encabezado();
  pdf.cuerpo();
  pdf.pies();
  return doc.output("arraybuffer");
}

class Dibujante {
  private y = 0;

  constructor(private doc: Doc, private d: DatosPdf) {}

  private fuente(tamano: number, negrita = false, color: [number, number, number] = NAVY) {
    this.doc.setFont("helvetica", negrita ? "bold" : "normal");
    this.doc.setFontSize(tamano);
    this.doc.setTextColor(...color);
  }

  private lineas(texto: string, ancho: number): string[] {
    return this.doc.splitTextToSize(limpiar(texto), ancho) as string[];
  }

  private alto(n: number, tamano: number) {
    return n * tamano * 1.22;
  }

  private nuevaPagina() {
    this.doc.addPage();
    this.y = ARRIBA;
  }

  private asegurar(alto: number) {
    if (this.y + alto > LIMITE) this.nuevaPagina();
  }

  private parrafoLargo(texto: string, x: number, ancho: number, tamano: number, negrita: boolean, color: [number, number, number]) {
    this.fuente(tamano, negrita, color);
    const alto = tamano * 1.22;
    for (const linea of this.lineas(texto, ancho)) {
      this.asegurar(alto);
      this.doc.text(linea, x, this.y, { baseline: "top" });
      this.y += alto;
    }
  }

  private medida(dataUrl: string, maxW: number, maxH: number) {
    try {
      const props = this.doc.getImageProperties(dataUrl);
      const escala = Math.min(maxW / props.width, maxH / props.height);
      return { w: props.width * escala, h: props.height * escala };
    } catch {
      return { w: 0, h: 0 };
    }
  }

  private dibujar(dataUrl: string, x: number, y: number, w: number, h: number) {
    try {
      const formato = /^data:image\/png/i.test(dataUrl) ? "PNG" : "JPEG";
      this.doc.addImage(dataUrl, formato, x, y, w, h, undefined, "FAST");
      return true;
    } catch {
      return false;
    }
  }

  private imagen(dataUrl: string, x: number, y: number, maxW: number, maxH: number, alinear: "izq" | "der" = "izq") {
    const { w, h } = this.medida(dataUrl, maxW, maxH);
    if (!w || !this.dibujar(dataUrl, alinear === "der" ? x + maxW - w : x, y, w, h)) return { w: 0, h: 0 };
    return { w, h };
  }

  private valor(clave: string) {
    return (this.d.respuestas[clave] ?? "").trim();
  }

  private fotos(clave: string) {
    return (this.d.imagenes?.[clave] ?? []).filter(Boolean);
  }

  encabezado() {
    const { doc, d } = this;
    doc.setFillColor(...BANDA);
    doc.rect(0, 0, A4.ancho, 178, "F");
    if (d.logoIzquierdo) this.imagen(d.logoIzquierdo, M + 6, 34, 112, 76);
    if (d.logoDerecho) this.imagen(d.logoDerecho, A4.ancho - M - 150, 46, 150, 58, "der");

    this.fuente(11);
    doc.text(limpiar(fechaLargaPdf(d.fecha)), A4.ancho - M, 122, { align: "right", baseline: "top" });

    this.fuente(19, true);
    const titulo = this.lineas(d.titulo, W - 40);
    let y = 150;
    for (const l of titulo.slice(0, 2)) {
      doc.text(l, A4.ancho / 2, y, { align: "center", baseline: "top" });
      y += 23;
    }
    this.y = Math.max(200, y + 22);
  }

  cuerpo() {
    const campos = this.d.campos;
    for (let i = 0; i < campos.length; i++) {
      const c = campos[i];
      const siguiente = campos[i + 1];
      if (c.ancho === "medio" && siguiente?.ancho === "medio" && this.pareable(c) && this.pareable(siguiente)) {
        const a = this.tieneRespuesta(c);
        const b = this.tieneRespuesta(siguiente);
        if (a && b) this.par(c, siguiente);
        else if (a) this.campo(c);
        else if (b) this.campo(siguiente);
        i++;
        continue;
      }
      this.campo(c);
    }
  }

  pies() {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let p = 1; p <= total; p++) {
      doc.setPage(p);
      doc.setDrawColor(...LINEA);
      doc.setLineWidth(0.6);
      doc.line(M, A4.alto - 40, A4.ancho - M, A4.alto - 40);
      this.fuente(8.5, false, GRIS);
      if (this.d.pie) doc.text(limpiar(this.d.pie), M, A4.alto - 30, { baseline: "top", maxWidth: W - 60 });
      doc.text(`${p}`, A4.ancho - M, A4.alto - 30, { align: "right", baseline: "top" });
    }
  }

  private pareable(c: CampoPdf) {
    if (c.tipo === "imagen" && this.fotos(c.clave).length > 1) return false;
    return !["seccion", "texto_fijo", "matriz_si_no", "parrafo"].includes(c.tipo);
  }

  private tieneRespuesta(c: CampoPdf) {
    if (c.tipo === "imagen") return this.fotos(c.clave).length > 0;
    if (c.tipo === "matriz_si_no") return leerMatriz(this.valor(c.clave), c.opciones?.length ?? 0).some(Boolean);
    return this.valor(c.clave) !== "";
  }

  private campo(c: CampoPdf) {
    switch (c.tipo) {
      case "seccion":
        return this.seccion(c);
      case "texto_fijo":
        return this.textoFijo(c);
    }
    if (!this.tieneRespuesta(c)) return;
    switch (c.tipo) {
      case "matriz_si_no":
        return this.matriz(c);
      case "imagen":
        return this.fotos(c.clave).length > 1 ? this.galeria(c) : this.imagenCompleta(c);
      case "si_no":
        return this.siNo(c);
      case "parrafo":
        return this.bloque(c);
      default: {
        const valor = valorLegibleHv(c.tipo, this.valor(c.clave));
        this.fuente(11);
        if (this.lineas(valor, VALOR_W).length > 4) return this.bloque(c);
        return this.fila(c.etiqueta, valor);
      }
    }
  }

  private seccion(c: CampoPdf) {
    this.fuente(17, true);
    const titulo = this.lineas(c.etiqueta, W);
    this.fuente(10.5);
    const desc = c.ayuda ? this.lineas(c.ayuda, W) : [];
    this.asegurar(this.alto(titulo.length, 17) + this.alto(desc.length, 10.5) + 40);
    this.y += 8;
    this.fuente(17, true);
    this.doc.text(titulo, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.y += this.alto(titulo.length, 17) + 2;
    if (desc.length) {
      this.fuente(10.5, false, NAVY);
      this.doc.text(desc, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
      this.y += this.alto(desc.length, 10.5);
    }
    this.y += 12;
  }

  private textoFijo(c: CampoPdf) {
    if (c.estilo === "destacado") {
      this.fuente(14, true);
      const l = this.lineas(c.etiqueta, W - 60);
      this.asegurar(this.alto(l.length, 14) + 50);
      this.y += 26;
      for (const linea of l) {
        this.doc.text(linea, A4.ancho / 2, this.y, { align: "center", baseline: "top" });
        this.y += 14 * 1.22;
      }
      this.y += 18;
      return;
    }
    this.fuente(10.5, true);
    const l = this.lineas(c.etiqueta, W);
    this.asegurar(this.alto(l.length, 10.5) + 20);
    this.y += 10;
    this.doc.text(l, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.y += this.alto(l.length, 10.5) + 12;
  }

  private fila(etiqueta: string, valor: string) {
    this.fuente(11, true);
    const e = this.lineas(etiqueta, ETIQUETA_W);
    this.fuente(11, false, GRIS);
    const v = this.lineas(valor, VALOR_W);
    const alto = Math.max(this.alto(e.length, 11), this.alto(v.length, 11));
    this.asegurar(alto + 14);
    this.fuente(11, true);
    this.doc.text(e, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.fuente(11, false, GRIS);
    this.doc.text(v, VALOR_X, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.y += alto + 14;
  }

  private bloque(c: CampoPdf) {
    this.fuente(11, true);
    const e = this.lineas(c.etiqueta, W);
    this.asegurar(this.alto(e.length, 11) + 30);
    this.doc.text(e, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.y += this.alto(e.length, 11) + 3;
    this.parrafoLargo(valorLegibleHv(c.tipo, this.valor(c.clave)), M, W, 11, false, GRIS);
    this.y += 14;
  }

  private siNo(c: CampoPdf) {
    const valor = valorLegibleHv("si_no", this.valor(c.clave));
    this.fuente(11, true);
    const e = this.lineas(c.etiqueta, ETIQUETA_W);
    const alto = Math.max(this.alto(e.length, 11), 22);
    this.asegurar(alto + 14);
    this.doc.text(e, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.fuente(11, false, GRIS);
    const ancho = this.doc.getTextWidth(limpiar(valor)) + 18;
    this.doc.setFillColor(...CHIP);
    this.doc.roundedRect(VALOR_X, this.y - 3, ancho, 22, 4, 4, "F");
    this.doc.text(limpiar(valor), VALOR_X + 9, this.y + 2, { baseline: "top" });
    this.y += alto + 14;
  }

  private matriz(c: CampoPdf) {
    const filas = c.opciones ?? [];
    const resp = leerMatriz(this.valor(c.clave), filas.length);
    const colW = 44;
    const preguntaW = W - colW * 2;

    this.fuente(11, true);
    this.asegurar(70);
    this.doc.text(this.lineas(c.etiqueta, W), M, this.y, { baseline: "top" });
    this.y += 20;

    const cabecera = () => {
      this.doc.setFillColor(...CABECERA);
      this.doc.setDrawColor(...LINEA);
      this.doc.setLineWidth(0.6);
      this.doc.rect(M, this.y, W, 24, "FD");
      this.fuente(10, true);
      this.doc.text("Sí", M + preguntaW + colW / 2, this.y + 7, { align: "center", baseline: "top" });
      this.doc.text("No", M + preguntaW + colW * 1.5, this.y + 7, { align: "center", baseline: "top" });
      this.y += 24;
    };
    cabecera();

    filas.forEach((fila, i) => {
      this.fuente(9.5, true);
      const l = this.lineas(fila, preguntaW - 16);
      const alto = Math.max(24, this.alto(l.length, 9.5) + 12);
      if (this.y + alto > LIMITE) {
        this.nuevaPagina();
        cabecera();
      }
      this.doc.setDrawColor(...LINEA);
      this.doc.setFillColor(...(i % 2 === 0 ? ([250, 250, 254] as [number, number, number]) : ([255, 255, 255] as [number, number, number])));
      this.doc.rect(M, this.y, W, alto, "FD");
      this.doc.line(M + preguntaW, this.y, M + preguntaW, this.y + alto);
      this.doc.line(M + preguntaW + colW, this.y, M + preguntaW + colW, this.y + alto);
      this.fuente(9.5, true);
      this.doc.text(l, M + 8, this.y + 6, { baseline: "top", lineHeightFactor: 1.22 });
      if (resp[i]) this.chulo(M + preguntaW + (resp[i] === "si" ? colW / 2 : colW * 1.5), this.y + alto / 2);
      this.y += alto;
    });
    this.y += 16;
  }

  private chulo(cx: number, cy: number) {
    this.doc.setDrawColor(...CHULO);
    this.doc.setLineWidth(1.4);
    this.doc.line(cx - 4.5, cy, cx - 1.2, cy + 3.4);
    this.doc.line(cx - 1.2, cy + 3.4, cx + 5, cy - 3.6);
    this.doc.setLineWidth(0.6);
  }

  private imagenCompleta(c: CampoPdf) {
    const url = this.fotos(c.clave)[0];
    if (!url) return;
    this.fuente(11, true);
    const e = this.lineas(c.etiqueta, ETIQUETA_W);
    const maxH = 200;
    this.asegurar(Math.max(this.alto(e.length, 11), maxH) + 16);
    this.doc.text(e, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    const { h } = this.imagen(url, VALOR_X, this.y, Math.min(VALOR_W, 290), maxH);
    this.y += Math.max(this.alto(e.length, 11), h) + 16;
  }

  private galeria(c: CampoPdf) {
    const separacion = 12;
    const celdaW = (W - separacion) / 2;
    const celdaH = 190;
    const filas: Array<Array<{ url: string; w: number; h: number }>> = [];
    for (const url of this.fotos(c.clave)) {
      const m = this.medida(url, celdaW, celdaH);
      if (!m.w) continue;
      const ultima = filas[filas.length - 1];
      if (ultima && ultima.length < 2) ultima.push({ url, ...m });
      else filas.push([{ url, ...m }]);
    }
    if (filas.length === 0) return;

    this.fuente(11, true);
    const e = this.lineas(c.etiqueta, W);
    const altoEtiqueta = this.alto(e.length, 11) + 6;
    const altoFila = (fila: (typeof filas)[number]) => Math.max(...fila.map((f) => f.h));
    this.asegurar(altoEtiqueta + altoFila(filas[0]));
    this.doc.text(e, M, this.y, { baseline: "top", lineHeightFactor: 1.22 });
    this.y += altoEtiqueta;

    for (const fila of filas) {
      const alto = altoFila(fila);
      this.asegurar(alto);
      fila.forEach((f, i) => {
        const x = M + i * (celdaW + separacion) + (celdaW - f.w) / 2;
        this.dibujar(f.url, x, this.y + (alto - f.h) / 2, f.w, f.h);
      });
      this.y += alto + separacion;
    }
    this.y += 4;
  }

  private par(a: CampoPdf, b: CampoPdf) {
    const mitad = (W - 20) / 2;
    const imagenes = a.tipo === "imagen" || b.tipo === "imagen";
    const etiquetaW = imagenes ? 84 : 100;
    const valorW = mitad - etiquetaW - 8;
    const maxImgH = 140;

    const medir = (c: CampoPdf) => {
      this.fuente(11, true);
      const e = this.lineas(c.etiqueta, etiquetaW);
      if (c.tipo === "imagen") return { e, v: [] as string[], alto: Math.max(this.alto(e.length, 11), maxImgH) };
      this.fuente(11, false, GRIS);
      const v = this.lineas(valorLegibleHv(c.tipo, this.valor(c.clave)), valorW);
      return { e, v, alto: Math.max(this.alto(e.length, 11), this.alto(v.length, 11)) };
    };
    const ma = medir(a);
    const mb = medir(b);
    this.asegurar(Math.max(ma.alto, mb.alto) + 16);

    let altoReal = 0;
    [a, b].forEach((c, i) => {
      const x = M + i * (mitad + 20);
      const m = i === 0 ? ma : mb;
      this.fuente(11, true);
      this.doc.text(m.e, x, this.y, { baseline: "top", lineHeightFactor: 1.22 });
      if (c.tipo === "imagen") {
        const url = this.fotos(c.clave)[0];
        const { h } = url ? this.imagen(url, x + etiquetaW + 8, this.y, valorW, maxImgH) : { h: 0 };
        altoReal = Math.max(altoReal, this.alto(m.e.length, 11), h);
      } else {
        this.fuente(11, false, GRIS);
        this.doc.text(m.v, x + etiquetaW + 8, this.y, { baseline: "top", lineHeightFactor: 1.22 });
        altoReal = Math.max(altoReal, m.alto);
      }
    });
    this.y += altoReal + 16;
  }
}
