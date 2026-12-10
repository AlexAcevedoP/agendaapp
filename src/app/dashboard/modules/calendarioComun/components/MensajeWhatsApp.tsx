"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Pencil, RotateCcw } from "lucide-react";
import type { CandelarioEvent } from "../types";
import { useItemsComercial } from "../hooks/useChecklist";
import { useCoeficientesCotizacion } from "../hooks/useCoeficientesCotizacion";
import { usePlantillaWhatsApp } from "../hooks/usePlantillaWhatsApp";
import { construirMensajeWhatsApp, textoCoeficiente, type OperarioMensaje } from "../utils/mensajeWhatsApp";

type Marcas = Record<string, boolean | undefined>;

interface Borrador {
  clave: string;
  texto: string;
  base: string;
}

export default function MensajeWhatsApp({
  abierto,
  onCerrar,
  event,
  cotizacion,
  administrador,
  operarios,
  comentario,
  claveChecks,
  checks,
  onEditarPlantilla,
}: {
  abierto: boolean;
  onCerrar: () => void;
  event: CandelarioEvent;
  cotizacion: string;
  administrador: string;
  operarios: OperarioMensaje[];
  comentario?: string | null;
  claveChecks: string;
  checks: Marcas | null;
  onEditarPlantilla?: () => void;
}) {
  const itemsComercial = useItemsComercial();
  const { texto: plantilla } = usePlantillaWhatsApp();
  const coeficientes = useCoeficientesCotizacion(abierto && plantilla.includes("{coeficiente}") ? cotizacion : "");
  const coeficiente = textoCoeficiente(coeficientes.datos, coeficientes.loading, coeficientes.error);
  const [marcasFrescas, setMarcasFrescas] = useState<{ clave: string; marcas: Marcas } | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [copiado, setCopiado] = useState(false);
  const esperaCopiado = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!abierto) {
      setMarcasFrescas(null);
      return;
    }
    setCopiado(false);
    if (!claveChecks) return;
    let vigente = true;
    fetch(`/api/candelario/checks?keys=${encodeURIComponent(claveChecks)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (vigente && json) setMarcasFrescas({ clave: claveChecks, marcas: json?.data?.[claveChecks] ?? {} });
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [abierto, claveChecks]);

  useEffect(
    () => () => {
      if (esperaCopiado.current) clearTimeout(esperaCopiado.current);
    },
    []
  );

  const marcas = marcasFrescas && marcasFrescas.clave === claveChecks ? marcasFrescas.marcas : checks;

  const comercial = useMemo(
    () => itemsComercial.filter((item) => marcas?.[item.clave]).map((item) => item.nombre),
    [itemsComercial, marcas]
  );

  const generado = useMemo(
    () =>
      construirMensajeWhatsApp({ event, cotizacion, administrador, operarios, comentario, comercial, coeficiente }, plantilla),
    [event, cotizacion, administrador, operarios, comentario, comercial, coeficiente, plantilla]
  );

  const editado = borrador && borrador.clave === claveChecks ? borrador : null;
  const texto = editado ? editado.texto : generado;
  const desactualizado = editado !== null && editado.base !== generado;

  const cambiar = (valor: string) => {
    if (valor === generado) {
      setBorrador(null);
      return;
    }
    setBorrador({ clave: claveChecks, texto: valor, base: editado ? editado.base : generado });
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      if (esperaCopiado.current) clearTimeout(esperaCopiado.current);
      esperaCopiado.current = setTimeout(() => setCopiado(false), 2000);
    } catch {}
  };

  const enlace = useMemo(() => {
    const u = new URL("https://api.whatsapp.com/send");
    u.searchParams.set("text", texto.replace(/\n/g, "\r\n"));
    return u.toString();
  }, [texto]);

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70" onClick={onCerrar} />
      <div className="relative w-full max-w-2xl bg-card text-foreground border rounded-xl shadow-2xl p-5 hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto movil-md:px-4">
        <div className="flex items-center justify-between mb-3 movil-md:flex-wrap movil-md:gap-2">
          <h4 className="text-lg font-semibold inline-flex items-center gap-2">
            <MessageCircle className="w-5 h-5" /> Mensaje de WhatsApp
          </h4>
          <div className="flex items-center gap-2">
            {onEditarPlantilla && (
              <button
                type="button"
                onClick={onEditarPlantilla}
                title="Cambiar la plantilla para todas las cotizaciones"
                className="inline-flex items-center gap-1.5 text-sm px-2 py-1 rounded border border-border bg-background hover:bg-muted pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar plantilla
              </button>
            )}
            <button className="text-sm px-2 py-1 rounded bg-muted hover:bg-muted/70 pointer-coarse:min-h-11 pointer-coarse:px-4" onClick={onCerrar}>
              Cerrar
            </button>
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Sale de la plantilla que maneja Agenda RH. Puedes editarlo antes de copiarlo; lo que cambies aquí no se guarda.
          </p>
          <textarea
            value={texto}
            onChange={(e) => cambiar(e.target.value)}
            aria-label="Mensaje de WhatsApp"
            className="w-full min-h-[320px] p-3 border border-border rounded-lg bg-background text-sm resize-y"
          />
          {desactualizado && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              La cotización cambió después de que editaste el mensaje (personal, comentario de Asesorías, Comercial o coeficientes).
              «Restablecer» lo arma de nuevo con los datos actuales y quita lo que editaste.
            </p>
          )}
          <div className="flex items-center justify-between gap-3 movil:flex-wrap">
            <div className="flex items-center gap-2">
              <button
                onClick={copiar}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded bg-emerald-600 text-white hover:bg-emerald-700 pointer-coarse:min-h-11"
              >
                {copiado ? "Copiado" : "Copiar mensaje"}
              </button>
              {editado && (
                <button
                  type="button"
                  onClick={() => setBorrador(null)}
                  title="Volver a armar el mensaje con los datos de la cotización"
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded border border-border bg-background hover:bg-muted pointer-coarse:min-h-11"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restablecer
                </button>
              )}
            </div>
            <a
              href={enlace}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded bg-primary text-primary-foreground hover:opacity-90 pointer-coarse:min-h-11"
            >
              Abrir en WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
