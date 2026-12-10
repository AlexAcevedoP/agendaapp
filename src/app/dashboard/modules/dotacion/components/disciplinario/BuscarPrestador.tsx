"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { coincideChaleco, normalizarNombre } from "@/lib/dotacion";
import { inputClass } from "../../../agendaLogistica/inventario/components/formStyles";
import { botonTexto } from "../../../agendaLogistica/rutas/components/ui";
import { TONO, chip } from "../comunes";

export interface OpcionPrestador {
  id: number;
  nombre: string;
  nombreContacto: string | null;
  documento: string | null;
  chaleco: string;
  activo: boolean;
}

function detalleDe(p: OpcionPrestador): string {
  const partes: string[] = [];
  if (p.nombreContacto && normalizarNombre(p.nombreContacto) !== normalizarNombre(p.nombre)) partes.push(p.nombreContacto);
  if (p.documento) partes.push(`Doc. ${p.documento}`);
  if (p.chaleco) partes.push(`Chaleco ${p.chaleco}`);
  return partes.join(" · ");
}

export function puntajeBusqueda(p: OpcionPrestador, consulta: string): number | null {
  const texto = consulta.trim();
  if (!texto) return 3;
  if (coincideChaleco(texto, p.chaleco)) return 0;
  const digitos = texto.replace(/[\s.-]/g, "");
  if (/^\d{3,}$/.test(digitos) && (p.documento ?? "").replace(/\D/g, "").includes(digitos)) return 0;
  const palabras = normalizarNombre(texto).split(" ").filter(Boolean);
  if (palabras.length === 0) return null;
  const nombres = [normalizarNombre(p.nombre), normalizarNombre(p.nombreContacto)].filter(Boolean);
  if (!palabras.every((palabra) => nombres.join(" ").includes(palabra))) return null;
  if (nombres.some((n) => n.startsWith(palabras.join(" ")))) return 1;
  if (nombres.some((n) => n.split(" ").some((parte) => parte.startsWith(palabras[0])))) return 2;
  return 3;
}

export function buscarPrestadores(opciones: OpcionPrestador[], consulta: string): OpcionPrestador[] {
  return opciones
    .map((p) => ({ p, puntaje: puntajeBusqueda(p, consulta) }))
    .filter((x): x is { p: OpcionPrestador; puntaje: number } => x.puntaje !== null)
    .sort(
      (a, b) =>
        a.puntaje - b.puntaje || Number(b.p.activo) - Number(a.p.activo) || a.p.nombre.localeCompare(b.p.nombre, "es")
    )
    .map((x) => x.p);
}

export default function BuscarPrestador({
  opciones, valor, onElegir, planesAbiertos, idEntrada, autoFocus = false,
}: {
  opciones: OpcionPrestador[];
  valor: number | null;
  onElegir: (id: number | null) => void;
  planesAbiertos: Map<number, number>;
  idEntrada?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const enfocar = useRef(false);
  const [consulta, setConsulta] = useState("");
  const [abierta, setAbierta] = useState(false);
  const [resaltado, setResaltado] = useState(0);

  const elegido = valor === null ? null : opciones.find((p) => p.id === valor) ?? null;
  const resultados = useMemo(() => buscarPrestadores(opciones, consulta), [opciones, consulta]);

  useEffect(() => {
    setResaltado(0);
  }, [consulta]);

  useEffect(() => {
    if (!abierta) return;
    lista.current?.querySelector<HTMLElement>(`[data-indice="${resaltado}"]`)?.scrollIntoView({ block: "nearest" });
  }, [resaltado, abierta]);

  useEffect(() => {
    if (elegido || !enfocar.current) return;
    enfocar.current = false;
    entrada.current?.focus();
  }, [elegido]);

  const elegir = (p: OpcionPrestador) => {
    onElegir(p.id);
    setConsulta("");
    setAbierta(false);
  };

  if (elegido) {
    const detalle = detalleDe(elegido);
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border border-input bg-background px-3 py-2">
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground">
            <span className="truncate">{elegido.nombre}</span>
            {!elegido.activo && <span className={`${chip} ${TONO.gris}`}>Inactivo</span>}
          </p>
          {detalle && <p className="truncate text-[12px] text-muted-foreground">{detalle}</p>}
        </div>
        <button
          type="button"
          onClick={() => {
            enfocar.current = true;
            onElegir(null);
          }}
          className={botonTexto}
        >
          <X className="h-4 w-4" />
          Cambiar
        </button>
      </div>
    );
  }

  const activo = abierta && resultados.length > 0 ? resultados[Math.min(resaltado, resultados.length - 1)] : null;

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={entrada}
        id={idEntrada}
        type="text"
        role="combobox"
        aria-expanded={abierta}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={activo ? `${id}-op-${activo.id}` : undefined}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={consulta}
        placeholder="Busca por nombre, documento o # de chaleco…"
        onChange={(e) => {
          setConsulta(e.target.value);
          setAbierta(true);
        }}
        onClick={() => setAbierta(true)}
        onBlur={() => setAbierta(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!abierta) setAbierta(true);
            else setResaltado((i) => Math.min(i + 1, resultados.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setResaltado((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (activo) elegir(activo);
          } else if (e.key === "Escape" && abierta) {
            e.preventDefault();
            e.stopPropagation();
            setAbierta(false);
          }
        }}
        className={`${inputClass} pl-9`}
      />
      {abierta && (
        <ul
          ref={lista}
          id={`${id}-lista`}
          role="listbox"
          aria-label="Prestadores"
          className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-popover py-1 text-popover-foreground shadow-lg"
        >
          {resultados.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted-foreground">
              Ningún prestador coincide con «{consulta.trim()}».
            </li>
          ) : (
            resultados.map((p, i) => {
              const detalle = detalleDe(p);
              const marcado = activo?.id === p.id;
              return (
                <li
                  key={p.id}
                  id={`${id}-op-${p.id}`}
                  data-indice={i}
                  role="option"
                  aria-selected={marcado}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    elegir(p);
                  }}
                  onMouseEnter={() => setResaltado(i)}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 ${marcado ? "bg-accent" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{p.nombre}</span>
                    {detalle && <span className="block truncate text-[12px] text-muted-foreground">{detalle}</span>}
                  </span>
                  <span className="flex flex-shrink-0 items-center gap-1">
                    {!p.activo && <span className={`${chip} ${TONO.gris}`}>Inactivo</span>}
                    {planesAbiertos.has(p.id) && <span className={`${chip} ${TONO.ambar}`}>Plan abierto</span>}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
