"use client";

export type EstadoSonido = "listo" | "bloqueado" | "sin-soporte";

const CLAVE_PREFERENCIA = "appagenda:avisosConfirmacion:sonido";

let contexto: AudioContext | null = null;
let preparado = false;
const oyentes = new Set<() => void>();

function avisarCambio() {
  for (const oyente of oyentes) oyente();
}

function claseAudio(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const ventana = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext ?? ventana.webkitAudioContext ?? null;
}

function obtenerContexto(): AudioContext | null {
  if (contexto) return contexto;
  const Clase = claseAudio();
  if (!Clase) return null;
  try {
    contexto = new Clase();
    contexto.onstatechange = avisarCambio;
  } catch {
    contexto = null;
  }
  return contexto;
}

function reanudar(): Promise<boolean> {
  const ctx = obtenerContexto();
  if (!ctx) return Promise.resolve(false);
  if (ctx.state === "running") return Promise.resolve(true);
  return ctx
    .resume()
    .then(() => ctx.state === "running")
    .catch(() => false)
    .finally(avisarCambio);
}

export function prepararSonido(): void {
  if (preparado || typeof window === "undefined") return;
  preparado = true;
  const quitar = () => {
    window.removeEventListener("pointerdown", alInteractuar, true);
    window.removeEventListener("keydown", alInteractuar, true);
  };
  function alInteractuar() {
    reanudar().then((listo) => {
      if (listo) quitar();
    });
  }
  window.addEventListener("pointerdown", alInteractuar, true);
  window.addEventListener("keydown", alInteractuar, true);
}

export function estadoSonido(): EstadoSonido {
  if (!claseAudio()) return "sin-soporte";
  return contexto?.state === "running" ? "listo" : "bloqueado";
}

export function alCambiarSonido(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function sonidoActivado(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_PREFERENCIA) !== "0";
  } catch {
    return true;
  }
}

export function guardarSonidoActivado(activo: boolean): void {
  try {
    window.localStorage.setItem(CLAVE_PREFERENCIA, activo ? "1" : "0");
  } catch {}
  avisarCambio();
}

function tono(ctx: AudioContext, frecuencia: number, inicio: number, duracion: number, volumen: number) {
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();
  oscilador.type = "sine";
  oscilador.frequency.setValueAtTime(frecuencia, inicio);
  ganancia.gain.setValueAtTime(0.0001, inicio);
  ganancia.gain.exponentialRampToValueAtTime(volumen, inicio + 0.02);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
  oscilador.connect(ganancia);
  ganancia.connect(ctx.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracion + 0.05);
}

export function sonarAviso(): boolean {
  const ctx = contexto;
  if (!ctx || ctx.state !== "running") return false;
  const inicio = ctx.currentTime + 0.03;
  tono(ctx, 987.77, inicio, 0.6, 0.22);
  tono(ctx, 1975.53, inicio, 0.25, 0.035);
  tono(ctx, 783.99, inicio + 0.22, 0.9, 0.22);
  tono(ctx, 1567.98, inicio + 0.22, 0.3, 0.035);
  return true;
}

export function probarSonido(): void {
  reanudar().then((listo) => {
    if (listo) sonarAviso();
  });
}
