// Confirmación sonora de cada lectura de tag. Web Audio: sin archivos ni dependencias.
type Nivel = "ok" | "aviso" | "error";

// [frecuencia Hz, inicio s, duración s] de cada beep.
const BEEPS: Record<Nivel, [number, number, number][]> = {
  ok: [[1400, 0, 0.09]],
  aviso: [[880, 0, 0.09], [880, 0.15, 0.09]],
  error: [[220, 0, 0.35]],
};

let ctx: AudioContext | null = null;

export function pitar(nivel: Nivel) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [frecuencia, inicio, duracion] of BEEPS[nivel]) {
      const t = ctx.currentTime + inicio;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = nivel === "error" ? "square" : "sine";
      osc.frequency.value = frecuencia;
      vol.gain.setValueAtTime(0.25, t);
      vol.gain.exponentialRampToValueAtTime(0.001, t + duracion); // sin "clic" al cortar
      osc.connect(vol).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duracion);
    }
    if (nivel === "error") navigator.vibrate?.(200); // solo Android; iOS no tiene vibrate
  } catch {
    // Sin audio (navegador viejo o bloqueado): la lectura sigue igual, solo sin sonido.
  }
}
