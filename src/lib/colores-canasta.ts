export interface ColorDeCanasta {
  nombre: string;
  hex: string;
}

const TABLA: Array<[string, string, string]> = [
  ["rojo", "Rojo", "#D32F2F"],
  ["roja", "Rojo", "#D32F2F"],
  ["amarillo", "Amarillo", "#FBC02D"],
  ["amarilla", "Amarillo", "#FBC02D"],
  ["azul rey", "Azul Rey", "#1F3FBF"],
  ["azul", "Azul", "#1E88E5"],
  ["rosado", "Rosado", "#F48FB1"],
  ["rosada", "Rosado", "#F48FB1"],
  ["rosa", "Rosa", "#F48FB1"],
  ["verde antioquia", "Verde Antioquia", "#0B8A3E"],
  ["verde limon", "Verde Limón", "#9BCF2E"],
  ["verde", "Verde", "#2E9E45"],
  ["naranjado", "Naranjado", "#F57C00"],
  ["naranjada", "Naranjado", "#F57C00"],
  ["naranja", "Naranja", "#F57C00"],
  ["mandarina", "Mandarina", "#FF9A3C"],
  ["cafe", "Café", "#6D4C41"],
  ["morado", "Morado", "#7B1FA2"],
  ["morada", "Morado", "#7B1FA2"],
  ["negro", "Negro", "#212121"],
  ["negra", "Negro", "#212121"],
  ["fucsia", "Fucsia", "#E0157A"],
  ["blanco", "Blanco", "#FFFFFF"],
  ["blanca", "Blanco", "#FFFFFF"],
  ["gris", "Gris", "#9E9E9E"],
  ["vinotinto", "Vinotinto", "#7A1F2B"],
  ["beige", "Beige", "#E6D5B0"],
  ["turquesa", "Turquesa", "#1ABFB4"],
  ["lila", "Lila", "#B79CDB"],
];

const CLAVES = [...TABLA].sort((a, b) => b[0].length - a[0].length);

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function coloresDeUnidad(nombreUnidad: string): ColorDeCanasta[] {
  // "20 Canasta Verde-Rojo", "22 Canasta-Azul-Naranja", "Verde , Rojo", "Azul y Blanco"
  const m = /canasta[\s-]+(.+)$/i.exec(nombreUnidad.trim());
  if (!m) return [];

  const colores: ColorDeCanasta[] = [];
  for (const parte of m[1].split(/\s*(?:,|\/|-|\sy\s)\s*/i)) {
    const texto = normalizar(parte);
    const fila = CLAVES.find(([clave]) => texto === clave || texto.startsWith(`${clave} `));
    if (fila && !colores.some((c) => c.nombre === fila[1])) colores.push({ nombre: fila[1], hex: fila[2] });
  }
  return colores;
}
