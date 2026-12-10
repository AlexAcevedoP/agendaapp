"use client";

import QRCode from "qrcode";
import type { UnidadEquipo } from "../types/unidades";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";

function origenPublico(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(/\/+$/, "");
}

export function urlReporte(unidadId: string, origen: string = origenPublico()): string {
  return `${origen}/reportar?equipo=${encodeURIComponent(unidadId)}`;
}

export function esUrlLocal(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "localhost" || hostname === "127.0.0.1" || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(hostname);
  } catch {
    return false;
  }
}

export function qrDataUrl(texto: string, ancho = 512): Promise<string> {
  return QRCode.toDataURL(texto, { width: ancho, margin: 1, errorCorrectionLevel: "M" });
}

const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function imprimirEtiquetas(unidades: UnidadEquipo[], titulo: string): Promise<void> {
  const ventana = window.open("", "_blank");
  if (!ventana) throw new Error("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes de este sitio.");
  ventana.document.write("<p style='font-family:sans-serif;padding:24px'>Generando etiquetas…</p>");

  const etiquetas = await Promise.all(
    unidades.map(async (u) => ({ u, qr: await qrDataUrl(urlReporte(u.id), 360) }))
  );
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${escapar(titulo)}</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; }
  .barra { padding: 12px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #ddd; }
  .barra button { font: inherit; padding: 8px 14px; border-radius: 8px; border: 1px solid #111; background: #111; color: #fff; cursor: pointer; }
  .hoja { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; padding: 6mm; }
  .etiqueta { border: 1px dashed #999; border-radius: 3mm; padding: 4mm; text-align: center; break-inside: avoid; }
  .etiqueta img { width: 42mm; height: 42mm; display: block; margin: 0 auto 2mm; }
  .nombre { font-weight: 700; font-size: 12pt; line-height: 1.2; }
  .meta { font-size: 8.5pt; color: #444; margin-top: 1mm; }
  .cta { font-size: 8pt; margin-top: 2mm; padding-top: 2mm; border-top: 1px solid #ddd; }
  @media print { .barra { display: none; } .hoja { padding: 0; } }
</style></head><body>
<div class="barra"><strong>${escapar(titulo)}</strong> · ${etiquetas.length} etiqueta(s)
  <button onclick="window.print()">Imprimir</button></div>
<div class="hoja">
${etiquetas
  .map(
    ({ u, qr }) => `<div class="etiqueta">
  <img src="${qr}" alt="QR ${escapar(u.nombre)}">
  <div class="nombre">${escapar(u.nombre)}</div>
  <div class="meta">${escapar(TIPO_ACTIVO_LABELS[u.tipoActivo] ?? "")}${u.grupo ? " · " + escapar(u.grupo) : ""}</div>
  <div class="cta">¿Algún daño o falla? Escanea y repórtalo</div>
</div>`
  )
  .join("\n")}
</div></body></html>`;
  ventana.document.open();
  ventana.document.write(html);
  ventana.document.close();
}
