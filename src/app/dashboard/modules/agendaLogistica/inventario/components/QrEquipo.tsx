"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Loader2, Printer } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { UnidadEquipo } from "../types/unidades";
import { esUrlLocal, imprimirEtiquetas, qrDataUrl, urlReporte } from "../utils/qrReporte";

export default function QrEquipo({ unidad }: { unidad: UnidadEquipo }) {
  const { toast } = useToast();
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const url = urlReporte(unidad.id);

  useEffect(() => {
    let vigente = true;
    setQr(null);
    qrDataUrl(url).then((d) => vigente && setQr(d));
    return () => {
      vigente = false;
    };
  }, [url]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast({ variant: "destructive", title: "No se pudo copiar", description: url });
    }
  };

  const descargar = () => {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `QR ${unidad.nombre}.png`;
    a.click();
  };

  const imprimir = async () => {
    try {
      await imprimirEtiquetas([unidad], `Etiqueta QR · ${unidad.nombre}`);
    } catch (err: any) {
      toast({ variant: "destructive", title: "No se pudo abrir la impresión", description: err?.message });
    }
  };

  const boton =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11";

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 rounded-lg border border-border p-4">
      <div className="w-36 h-36 shrink-0 rounded-md border border-border bg-white grid place-items-center">
        {qr ? (
          <img src={qr} alt={`Código QR de ${unidad.nombre}`} className="w-32 h-32" />
        ) : (
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 space-y-2 text-center sm:text-left">
        <p className="text-sm font-medium text-foreground">Código QR para reportar novedades</p>
        <p className="text-xs text-muted-foreground">
          Pégalo en el equipo. Quien lo escanee abre el formulario con este equipo ya cargado, sin iniciar sesión.
        </p>
        <p className="text-[11px] text-muted-foreground break-all font-mono">{url}</p>
        {esUrlLocal(url) && (
          <p className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            Este QR apunta a este computador y no abrirá en otro celular. Imprímelo desde la app publicada.
          </p>
        )}
        <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 pt-1">
          <button type="button" onClick={copiar} className={boton}>
            {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiado ? "Copiado" : "Copiar enlace"}
          </button>
          <button type="button" onClick={descargar} disabled={!qr} className={boton + " disabled:opacity-50"}>
            <Download className="w-3.5 h-3.5" /> Descargar PNG
          </button>
          <button type="button" onClick={imprimir} className={boton}>
            <Printer className="w-3.5 h-3.5" /> Imprimir etiqueta
          </button>
          <a href={url} target="_blank" rel="noreferrer" className={boton}>
            <ExternalLink className="w-3.5 h-3.5" /> Abrir
          </a>
        </div>
      </div>
    </div>
  );
}
