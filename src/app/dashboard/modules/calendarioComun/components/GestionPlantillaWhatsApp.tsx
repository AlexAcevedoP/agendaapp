"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Braces, Check, Loader2, MessageCircle, RotateCcw, X } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import {
  MAX_PLANTILLA_WHATSAPP,
  PLANTILLA_AGENDA,
  aplicarPlantilla,
  normalizarPlantilla,
  variablesDesconocidas,
  type ConfigPlantilla,
  type DefinicionVariable,
} from "@/lib/plantilla-whatsapp";
import { PLANTILLA_ACTAS } from "@/lib/plantilla-whatsapp-actas";
import {
  almacenPlantillaActas,
  almacenPlantillaAgenda,
  type AlmacenPlantillaWhatsApp,
} from "../hooks/usePlantillaWhatsApp";

export type TipoPlantillaWhatsApp = "agenda" | "actas";

interface DatosTipo {
  config: ConfigPlantilla;
  almacen: AlmacenPlantillaWhatsApp;
  titulo: string;
  alcance: string;
  nota: string;
}

const TIPOS: Record<TipoPlantillaWhatsApp, DatosTipo> = {
  agenda: {
    config: PLANTILLA_AGENDA,
    almacen: almacenPlantillaAgenda,
    titulo: "Plantilla del mensaje de WhatsApp",
    alcance: "Es la misma para todas las cotizaciones y todas las agendas.",
    nota: "Personal, Comentario de Asesorías y Comercial traen su propio título. Si una cotización no los tiene, esa línea no sale en el mensaje.",
  },
  actas: {
    config: PLANTILLA_ACTAS,
    almacen: almacenPlantillaActas,
    titulo: "Plantilla del mensaje de WhatsApp de Relatorías de Actas",
    alcance: "Es la misma para todas las actas.",
    nota: "Si un acta todavía no tiene duración del audio o fecha de entrega estimada, en su lugar sale un aviso entre corchetes para completarlo a mano.",
  },
};

const PROPIEDADES_ESPEJO = [
  "box-sizing",
  "width",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "font-style",
  "font-variant",
  "font-weight",
  "font-stretch",
  "font-size",
  "line-height",
  "font-family",
  "text-align",
  "text-transform",
  "text-indent",
  "letter-spacing",
  "word-spacing",
  "tab-size",
];

function coordenadasCursor(ta: HTMLTextAreaElement, posicion: number) {
  const estilo = getComputedStyle(ta);
  const espejo = document.createElement("div");
  for (const p of PROPIEDADES_ESPEJO) espejo.style.setProperty(p, estilo.getPropertyValue(p));
  espejo.style.position = "absolute";
  espejo.style.visibility = "hidden";
  espejo.style.whiteSpace = "pre-wrap";
  espejo.style.overflowWrap = "break-word";
  espejo.style.top = "0";
  espejo.style.left = "-9999px";
  espejo.textContent = ta.value.slice(0, posicion);
  const marca = document.createElement("span");
  marca.textContent = ta.value.slice(posicion) || ".";
  espejo.appendChild(marca);
  document.body.appendChild(espejo);
  const alto = parseFloat(estilo.lineHeight) || parseFloat(estilo.fontSize) * 1.4;
  const top = marca.offsetTop - ta.scrollTop + alto;
  const left = marca.offsetLeft - ta.scrollLeft;
  document.body.removeChild(espejo);
  return { top, left };
}

function quitarTildes(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function TextoWhatsApp({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\*[^*\n]+\*)/g).map((parte, i) =>
        /^\*[^*\n]+\*$/.test(parte) ? <strong key={i}>{parte.slice(1, -1)}</strong> : <React.Fragment key={i}>{parte}</React.Fragment>
      )}
    </>
  );
}

export default function GestionPlantillaWhatsApp({ tipo = "agenda" }: { tipo?: TipoPlantillaWhatsApp }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => TIPOS[tipo].almacen.alAbrirGestion(() => setAbierto(true)), [tipo]);

  if (!abierto || typeof document === "undefined") return null;
  return createPortal(<PanelPlantilla datos={TIPOS[tipo]} onCerrar={() => setAbierto(false)} />, document.body);
}

interface Sugerencias {
  desde: number;
  hasta: number;
  opciones: DefinicionVariable[];
  indice: number;
  top: number;
  left: number;
}

function PanelPlantilla({ datos, onCerrar }: { datos: DatosTipo; onCerrar: () => void }) {
  const { config, almacen } = datos;
  const plantilla = almacen.usePlantilla();
  const [texto, setTexto] = useState(plantilla.texto);
  const [tocado, setTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preguntarCierre, setPreguntarCierre] = useState(false);
  const [sugerencias, setSugerencias] = useState<Sugerencias | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const esperaGuardada = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!tocado) setTexto(plantilla.texto);
  }, [plantilla.texto, tocado]);

  useEffect(
    () => () => {
      if (esperaGuardada.current) clearTimeout(esperaGuardada.current);
    },
    []
  );

  const limpio = normalizarPlantilla(texto).replace(/\s+$/, "");
  const cambiado = limpio !== plantilla.texto;
  const desconocidas = useMemo(() => variablesDesconocidas(texto, config.variables), [texto, config]);
  const vistaPrevia = useMemo(() => aplicarPlantilla(texto, config.ejemplo, config.variables), [texto, config]);
  const largo = texto.length > MAX_PLANTILLA_WHATSAPP;
  const vacio = !limpio.trim();
  const puedeGuardar = cambiado && !vacio && !largo && desconocidas.length === 0 && !guardando;

  const revisarSugerencias = (ta: HTMLTextAreaElement) => {
    const posicion = ta.selectionStart;
    if (posicion !== ta.selectionEnd) return setSugerencias(null);
    const m = /\{([a-z_]*)$/i.exec(ta.value.slice(0, posicion));
    if (!m) return setSugerencias(null);
    const buscado = quitarTildes(m[1]);
    const opciones = config.variables.filter(
      (v) => v.clave.startsWith(buscado) || quitarTildes(v.nombre).includes(buscado.replace(/_/g, " "))
    );
    if (opciones.length === 0) return setSugerencias(null);
    const { top, left } = coordenadasCursor(ta, posicion);
    setSugerencias((previas) => ({
      desde: posicion - m[0].length,
      hasta: posicion,
      opciones,
      indice: previas && previas.desde === posicion - m[0].length ? Math.min(previas.indice, opciones.length - 1) : 0,
      top,
      left: Math.max(0, Math.min(left, ta.clientWidth - 288)),
    }));
  };

  const insertar = (variable: DefinicionVariable, desde?: number, hasta?: number) => {
    const ta = areaRef.current;
    if (!ta) return;
    const inicio = desde ?? ta.selectionStart;
    let fin = hasta ?? ta.selectionEnd;
    const resto = /^[a-z_]*\}/i.exec(ta.value.slice(fin));
    if (desde !== undefined && resto) fin += resto[0].length;
    const insertado = `{${variable.clave}}`;
    const nuevo = ta.value.slice(0, inicio) + insertado + ta.value.slice(fin);
    setTexto(nuevo);
    setTocado(true);
    setGuardada(false);
    setSugerencias(null);
    requestAnimationFrame(() => {
      ta.focus();
      const cursor = inicio + insertado.length;
      ta.setSelectionRange(cursor, cursor);
    });
  };

  const alTeclearArea = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!sugerencias) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setSugerencias({
        ...sugerencias,
        indice: (sugerencias.indice + paso + sugerencias.opciones.length) % sugerencias.opciones.length,
      });
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      insertar(sugerencias.opciones[sugerencias.indice], sugerencias.desde, sugerencias.hasta);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setSugerencias(null);
    }
  };

  const guardar = async () => {
    if (!puedeGuardar) return;
    setGuardando(true);
    setError(null);
    try {
      const esPredeterminada = limpio === config.predeterminada;
      const res = await fetchPanel(almacen.url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(esPredeterminada ? { predeterminada: true } : { texto: limpio }),
      });
      const json = await jsonOError<{
        texto: string;
        predeterminada: boolean;
        actualizadoPor: string | null;
        actualizadoEn: string | null;
      }>(res, "No se pudo guardar la plantilla");
      almacen.publicar(json);
      setTexto(json.texto);
      setTocado(false);
      setGuardada(true);
      if (esperaGuardada.current) clearTimeout(esperaGuardada.current);
      esperaGuardada.current = setTimeout(() => setGuardada(false), 2500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const pedirCierre = () => {
    if (cambiado && tocado) setPreguntarCierre(true);
    else onCerrar();
  };

  const alTeclearPanel = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (preguntarCierre) setPreguntarCierre(false);
    else pedirCierre();
  };

  const ultimaEdicion = plantilla.actualizadoEn
    ? new Date(plantilla.actualizadoEn).toLocaleString("es-CO", {
        timeZone: "America/Bogota",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/50 p-2 sm:p-4 hoja:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) pedirCierre();
      }}
      onKeyDown={alTeclearPanel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plantilla-whatsapp-titulo"
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="plantilla-whatsapp-titulo" className="inline-flex items-center gap-2 text-base font-semibold">
              <MessageCircle className="h-4 w-4" />
              {datos.titulo}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {datos.alcance} Escribe <code className="rounded bg-muted px-1">{"{"}</code>{" "}
              para insertar un dato que se completa solo, o tócalo en la lista.
            </p>
          </div>
          <button
            type="button"
            onClick={pedirCierre}
            aria-label="Cerrar"
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground area-tactil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(error || (!plantilla.cargada && plantilla.error)) && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {error || plantilla.error}
          </div>
        )}

        <div className="grid flex-1 gap-5 overflow-y-auto px-5 py-4 md:grid-cols-2">
          <section className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium">Plantilla</h3>
              <span className={largo ? "text-xs text-red-600" : "text-xs text-muted-foreground"}>
                {texto.length}/{MAX_PLANTILLA_WHATSAPP}
              </span>
            </div>
            <div className="relative">
              <textarea
                ref={areaRef}
                value={texto}
                disabled={!plantilla.cargada && !plantilla.error}
                onChange={(e) => {
                  setTexto(e.target.value);
                  setTocado(true);
                  setGuardada(false);
                  revisarSugerencias(e.target);
                }}
                onKeyDown={alTeclearArea}
                onKeyUp={(e) => {
                  if (!["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key)) revisarSugerencias(e.currentTarget);
                }}
                onClick={(e) => revisarSugerencias(e.currentTarget)}
                onBlur={() => setTimeout(() => setSugerencias(null), 150)}
                onScroll={(e) => {
                  if (sugerencias) revisarSugerencias(e.currentTarget);
                }}
                spellCheck={false}
                aria-label="Plantilla del mensaje de WhatsApp"
                className="h-[26rem] w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-sm leading-6 focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-60"
              />
              {sugerencias && (
                <ul
                  role="listbox"
                  aria-label="Datos para insertar"
                  className="absolute z-10 w-72 overflow-hidden rounded-md border border-border bg-popover py-1 text-popover-foreground shadow-lg movil:max-w-[calc(100vw_-_2rem)]"
                  style={{ top: sugerencias.top + 4, left: sugerencias.left + 4 }}
                >
                  {sugerencias.opciones.map((v, i) => (
                    <li
                      key={v.clave}
                      role="option"
                      aria-selected={i === sugerencias.indice}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insertar(v, sugerencias.desde, sugerencias.hasta);
                      }}
                      onMouseEnter={() => setSugerencias({ ...sugerencias, indice: i })}
                      className={
                        i === sugerencias.indice
                          ? "cursor-pointer bg-muted px-3 py-1.5"
                          : "cursor-pointer px-3 py-1.5"
                      }
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium">{v.nombre}</span>
                        <code className="text-xs text-muted-foreground">{`{${v.clave}}`}</code>
                      </div>
                      <p className="text-xs text-muted-foreground">{v.descripcion}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {desconocidas.length > 0 && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                Estos datos no existen y no se pueden guardar: {desconocidas.map((v) => `{${v}}`).join(", ")}.
              </p>
            )}

            <div>
              <h3 className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium">
                <Braces className="h-4 w-4" />
                Datos que se completan solos
              </h3>
              <div className="flex flex-wrap gap-1.5 pointer-coarse:gap-y-5">
                {config.variables.map((v) => (
                  <button
                    key={v.clave}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertar(v)}
                    title={v.descripcion}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-muted area-tactil"
                  >
                    {v.nombre}
                    <code className="text-[11px] text-muted-foreground">{`{${v.clave}}`}</code>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{datos.nota}</p>
            </div>
          </section>

          <section className="flex min-w-0 flex-col gap-3">
            <h3 className="text-sm font-medium">Vista previa con datos de ejemplo</h3>
            <div className="min-h-[26rem] rounded-lg bg-[#e7ddd3] p-4 dark:bg-zinc-800 movil:min-h-0">
              <div className="ml-auto max-w-[95%] whitespace-pre-wrap break-words rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-sm leading-6 text-zinc-900 shadow-sm dark:bg-emerald-900 dark:text-zinc-50">
                <TextoWhatsApp texto={vistaPrevia} />
              </div>
            </div>
          </section>
        </div>

        {preguntarCierre && (
          <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span>Tienes cambios sin guardar en la plantilla.</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPreguntarCierre(false)}
                className="h-8 cursor-pointer rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted pointer-coarse:h-11"
              >
                Seguir editando
              </button>
              <button
                type="button"
                onClick={onCerrar}
                className="h-8 cursor-pointer rounded-md bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-700 pointer-coarse:h-11"
              >
                Salir sin guardar
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setTexto(config.predeterminada);
              setTocado(true);
              setGuardada(false);
            }}
            disabled={texto === config.predeterminada}
            title="Pone el texto original; se aplica al guardar"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
          >
            <RotateCcw className="h-4 w-4" />
            Volver a la original
          </button>
          <span className="text-xs text-muted-foreground">
            {plantilla.actualizadoPor && ultimaEdicion
              ? `Última edición: ${plantilla.actualizadoPor}, ${ultimaEdicion}`
              : "Se está usando la plantilla original"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {guardada && (
              <span className="inline-flex items-center gap-1 text-sm text-green-700 dark:text-green-400">
                <Check className="h-4 w-4" />
                Guardada
              </span>
            )}
            <button
              type="button"
              onClick={pedirCierre}
              className="h-9 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted pointer-coarse:h-11"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={!puedeGuardar}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
            >
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar para todas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
