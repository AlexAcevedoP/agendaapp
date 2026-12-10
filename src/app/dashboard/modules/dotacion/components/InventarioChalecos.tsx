"use client";

import React, { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import {
  GRUPOS_CHALECO, POOLS_CHALECO, coincideChaleco, normalizarNombre,
  type ChalecoAsignado, type GrupoChaleco, type InventarioChalecos as Inventario,
} from "@/lib/dotacion";
import { Aviso, TONO, chip } from "./comunes";

const RANGO: Record<GrupoChaleco, string> = {
  hombres: `${POOLS_CHALECO.hombres.desde}H a ${POOLS_CHALECO.hombres.hasta}H`,
  damas: `${POOLS_CHALECO.damas.desde}D a ${POOLS_CHALECO.damas.hasta}D`,
  general: `${POOLS_CHALECO.general.desde} a ${POOLS_CHALECO.general.hasta}`,
};

/**
 * Los chalecos que existen y quién tiene cada uno. Sale de la dotación de los
 * prestadores: un número está ocupado mientras lo tenga un activo, o un
 * inactivo que no lo ha devuelto.
 */
export default function InventarioChalecos({
  inventario, onEditar,
}: {
  inventario: Inventario;
  onEditar: (prestadorId: number) => void;
}) {
  const [grupo, setGrupo] = useState<GrupoChaleco>("hombres");
  const [busqueda, setBusqueda] = useState("");

  const actual = inventario.grupos[grupo];
  const fueraDeRango = useMemo(
    () => GRUPOS_CHALECO.flatMap((g) => inventario.grupos[g].asignados.filter((a) => a.fueraDeRango)),
    [inventario]
  );

  const asignados = useMemo(() => {
    const texto = busqueda.trim();
    if (!texto) return actual.asignados;
    const palabras = normalizarNombre(texto).split(" ").filter(Boolean);
    return actual.asignados.filter((a) => {
      const porNumero = coincideChaleco(texto, a.etiqueta);
      if (porNumero !== null) return porNumero;
      return palabras.length > 0 && palabras.every((p) => normalizarNombre(a.nombre).includes(p));
    });
  }, [actual, busqueda]);

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 gap-3">
        <Cifra etiqueta="Chalecos en total" valor={inventario.total} />
        <Cifra etiqueta="Asignados" valor={inventario.asignados} tono="text-sky-700 dark:text-sky-300" />
        <Cifra etiqueta="Libres" valor={inventario.libres} tono="text-emerald-700 dark:text-emerald-300" />
      </dl>

      {inventario.repetidos.length > 0 && (
        <Aviso tono="rojo">
          {inventario.repetidos.length === 1 ? "El chaleco " : "Los chalecos "}
          <strong className="font-semibold">{inventario.repetidos.join(", ")}</strong>
          {inventario.repetidos.length === 1 ? " lo tienen" : " los tienen"} dos prestadores a la vez. Corrige el número en
          uno de ellos.
        </Aviso>
      )}
      {fueraDeRango.length > 0 && (
        <Aviso>
          {fueraDeRango.length === 1 ? "Hay un chaleco" : `Hay ${fueraDeRango.length} chalecos`} con un número que no
          existe en el inventario: <strong className="font-semibold">{fueraDeRango.map((a) => a.etiqueta).join(", ")}</strong>.
        </Aviso>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-border bg-background p-0.5" role="group" aria-label="Grupo de chalecos">
          {GRUPOS_CHALECO.map((g) => {
            const info = inventario.grupos[g];
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGrupo(g)}
                aria-pressed={grupo === g}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  grupo === g ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {info.nombre}{" "}
                <span className="tabular-nums opacity-80">
                  {info.asignados.length}/{info.total}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-sm text-muted-foreground">Números {RANGO[grupo]}</span>
        <div className="relative ml-auto w-full sm:w-64">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            autoComplete="off"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar # o nombre…"
            aria-label="Buscar chaleco"
            className="w-full rounded-md border bg-background py-2 pl-9 pr-9 text-sm shadow-xs focus:outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/40"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <section aria-label={`Chalecos asignados de ${actual.nombre}`}>
        <h3 className="text-sm font-semibold text-foreground">
          Asignados <span className="font-normal tabular-nums text-muted-foreground">({asignados.length})</span>
        </h3>
        {asignados.length === 0 ? (
          <p className="mt-2 rounded-lg bg-muted/50 px-3 py-6 text-center text-sm text-muted-foreground">
            {busqueda.trim() ? "Ningún chaleco coincide con lo que buscas." : "Nadie tiene chalecos de este grupo."}
          </p>
        ) : (
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {asignados.map((a) => (
              <Tarjeta key={`${a.etiqueta}-${a.prestadorId}`} chaleco={a} onEditar={onEditar} />
            ))}
          </ul>
        )}
      </section>

      {!busqueda.trim() && (
        <section aria-label={`Chalecos libres de ${actual.nombre}`}>
          <h3 className="text-sm font-semibold text-foreground">
            Libres <span className="font-normal tabular-nums text-muted-foreground">({actual.libres.length})</span>
          </h3>
          {actual.libres.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No queda ninguno libre en este grupo.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {actual.libres.map((n) => (
                <li key={n} className={`${chip} ${TONO.verde} tabular-nums`}>
                  {n}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function Cifra({ etiqueta, valor, tono = "text-foreground" }: { etiqueta: string; valor: number; tono?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-4 py-3">
      <dt className="text-[12px] font-medium uppercase tracking-wider text-muted-foreground">{etiqueta}</dt>
      <dd className={`mt-0.5 text-2xl font-semibold tabular-nums ${tono}`}>{valor}</dd>
    </div>
  );
}

function Tarjeta({ chaleco: a, onEditar }: { chaleco: ChalecoAsignado; onEditar: (prestadorId: number) => void }) {
  const alerta = a.repetido || a.fueraDeRango;
  return (
    <li>
      <button
        type="button"
        onClick={() => onEditar(a.prestadorId)}
        title={`Editar la dotación de ${a.nombre}`}
        className={`flex h-full w-full cursor-pointer flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
          alerta ? "border-rose-300 dark:border-rose-900/70" : "border-border"
        } bg-background`}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span className="text-base font-semibold tabular-nums text-foreground">{a.etiqueta}</span>
          <span className={`${chip} ${TONO.gris}`}>{a.talla || "Sin talla"}</span>
        </span>
        <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{a.nombre}</span>
        {(alerta || !a.activo) && (
          <span className="mt-0.5 flex flex-wrap gap-1">
            {a.repetido && <span className={`${chip} ${TONO.rojo}`}>Repetido</span>}
            {a.fueraDeRango && <span className={`${chip} ${TONO.ambar}`}>No existe</span>}
            {!a.activo && <span className={`${chip} ${TONO.ambar}`}>Inactivo, sin devolver</span>}
          </span>
        )}
      </button>
    </li>
  );
}
