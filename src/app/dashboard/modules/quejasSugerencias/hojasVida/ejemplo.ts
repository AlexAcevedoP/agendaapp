import type { CampoHv, PrellenadoHv } from "@/lib/hojas-vida/tipos";

export const SERVICIO_EJEMPLO: Record<PrellenadoHv, string> = {
  cot: "115237",
  unidad: "Conjunto Residencial Ejemplo PH",
  direccion: "Cra. 43A #1-50, Medellín",
  fecha_servicio: "2026-10-01T17:00",
  administrador: "Ana María Restrepo",
  telefono_administrador: "300 000 0000",
  telefono_porteria: "(604) 000-0000",
  prestador: "Nombre del prestador",
};

function respuestaEjemplo(c: CampoHv): string {
  if (c.prellenar) return SERVICIO_EJEMPLO[c.prellenar];
  switch (c.tipo) {
    case "texto":
      return "Respuesta de ejemplo";
    case "parrafo":
      return "Aquí va lo que escriba el prestador. Si el texto es largo, en el PDF ocupa todo el ancho y pasa a la página siguiente si hace falta.";
    case "numero":
      return "12";
    case "telefono":
      return "300 000 0000";
    case "correo":
      return "correo@ejemplo.com";
    case "fecha":
      return "2026-10-01";
    case "fecha_hora":
      return "2026-10-01T17:00";
    case "si_no":
      return "si";
    case "opciones":
    case "seleccion":
      return c.opciones[0] ?? "";
    case "matriz_si_no":
      return JSON.stringify(c.opciones.map((_, i) => (i % 3 === 2 ? "no" : "si")));
    default:
      return "";
  }
}

export function respuestasEjemplo(campos: CampoHv[]): Record<string, string> {
  return Object.fromEntries(campos.map((c) => [c.clave, respuestaEjemplo(c)]));
}

const fotosCache = new Map<number, string>();

export function fotosEjemplo(cantidad: number): string[] {
  if (cantidad <= 1) return [fotoEjemplo(0)];
  return Array.from({ length: cantidad }, (_, i) => fotoEjemplo(i + 1));
}

function fotoEjemplo(numero: number): string {
  const guardada = fotosCache.get(numero);
  if (guardada) return guardada;
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 480, 320);
  g.addColorStop(0, "#d9dcea");
  g.addColorStop(1, "#bfc4da");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 320);
  ctx.fillStyle = "#7a7f99";
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(numero ? `Foto ${numero}` : "Foto del prestador", 240, 170);
  const url = canvas.toDataURL("image/jpeg", 0.8);
  fotosCache.set(numero, url);
  return url;
}
