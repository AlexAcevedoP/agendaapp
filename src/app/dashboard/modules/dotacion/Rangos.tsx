"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Medal, Plus, RotateCcw, Search, Shirt, Trash2, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import {
  MAX_DESDE, MAX_NIVELES, colorSuave, MAX_NOMBRE_NIVEL, NIVELES_INICIALES, SERVICIOS_AUTOMATICOS_DESDE, indiceNivel,
  validarNiveles, type NivelRango,
} from "@/lib/rangos";
import type { NivelesGuardados, PrestadorConServicios } from "@/lib/rangos-db";
import { botonPrimario, botonSecundario } from "../agendaLogistica/rutas/components/ui";

const encabezado = "px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground";
const campo =
  "h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 pointer-coarse:h-11";

const sinTildes = (t: string) =>
  t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const fechaCorte = new Date(SERVICIOS_AUTOMATICOS_DESDE.replace(" ", "T") + "-05:00").toLocaleDateString("es-CO", {
  day: "numeric", month: "long", year: "numeric",
});

/**
 * Contactos Prestadores › Rangos: los niveles por servicios que cada prestador
 * ve en el header de Prestadores.
 */
export default function Rangos({ onAbrirContacto }: { onAbrirContacto: (contactId: string) => void }) {
  const { toast } = useToast();
  const [guardados, setGuardados] = useState<NivelesGuardados | null>(null);
  /** Todos los prestadores (con y sin dotación) con sus servicios. */
  const [prestadores, setPrestadores] = useState<PrestadorConServicios[] | null>(null);
  /** El nivel cuya lista se ve; `null` = todos. */
  const [nivelVisto, setNivelVisto] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [niveles, setNiveles] = useState<NivelRango[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const json = await jsonOError<NivelesGuardados & { prestadores?: PrestadorConServicios[] }>(
        await fetchPanel("/api/dotacion/rangos?prestadores=1"),
        "No se pudieron cargar los rangos"
      );
      setGuardados({ niveles: json.niveles, actualizado: json.actualizado });
      setPrestadores(Array.isArray(json.prestadores) ? json.prestadores : []);
      setNiveles(json.niveles);
    } catch (e: any) {
      setError(e?.message || "No se pudieron cargar los rangos");
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const revisado = useMemo(() => validarNiveles(niveles), [niveles]);
  const sinCambios = !!guardados && JSON.stringify(guardados.niveles) === JSON.stringify(niveles);

  // Cada prestador en su nivel según los niveles que se están editando (aunque no se hayan guardado).
  const conNivel = useMemo(
    () =>
      (prestadores ?? [])
        .map((p) => ({ ...p, total: p.base + p.automaticos, nivel: indiceNivel(niveles, p.base + p.automaticos) }))
        .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es")),
    [prestadores, niveles]
  );
  const porNivel = useMemo(() => {
    const cuenta = niveles.map(() => 0);
    if (!("error" in revisado)) for (const p of conNivel) cuenta[p.nivel]++;
    return cuenta;
  }, [conNivel, niveles, revisado]);
  const nivelActivo = nivelVisto !== null && nivelVisto < niveles.length ? nivelVisto : null;
  const lista = useMemo(() => {
    const palabras = sinTildes(busqueda).split(/\s+/).filter(Boolean);
    return conNivel.filter((p) => {
      if (nivelActivo !== null && p.nivel !== nivelActivo) return false;
      const donde = sinTildes(`${p.nombre} ${p.documento ?? ""}`);
      return palabras.every((x) => donde.includes(x));
    });
  }, [conNivel, nivelActivo, busqueda]);

  const cambiar = (i: number, cambio: Partial<NivelRango>) =>
    setNiveles((lista) => lista.map((n, j) => (j === i ? { ...n, ...cambio } : n)));

  const guardar = async () => {
    if ("error" in revisado) return;
    setGuardando(true);
    try {
      const res = await fetchPanel("/api/dotacion/rangos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ niveles: revisado.niveles }),
      });
      const json = await jsonOError<NivelesGuardados>(res, "No se pudieron guardar los rangos");
      setGuardados(json);
      setNiveles(json.niveles);
      toast({ variant: "success", title: "Rangos guardados", description: "Los prestadores ya los ven en Prestadores." });
    } catch (e: any) {
      toast({ title: "No se guardó", description: e?.message || "Intenta de nuevo.", variant: "destructive" });
    } finally {
      setGuardando(false);
    }
  };

  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
        <AlertTriangle className="h-4 w-4 flex-shrink-0" />
        <span className="flex-1">{error}</span>
        <button type="button" onClick={cargar} className="cursor-pointer font-medium underline pointer-coarse:min-h-11">
          Reintentar
        </button>
      </div>
    );
  }
  if (!guardados) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Cargando los rangos…</p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Medal className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-tight">Rangos por servicios</h2>
            <p className="text-xs text-muted-foreground">
              {guardados.actualizado
                ? `Última vez guardados por ${guardados.actualizado.por}, ${new Date(guardados.actualizado.at).toLocaleString("es-CO")}`
                : null }
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <button
            type="button"
            onClick={() => setNiveles(NIVELES_INICIALES)}
            className={`${botonSecundario} max-sm:flex-1`}
            title="Vuelve a los 5 niveles iniciales (no se guarda hasta que guardes)"
          >
            <RotateCcw className="h-4 w-4" />
            Niveles iniciales
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={guardando || sinCambios || "error" in revisado}
            className={`${botonPrimario} max-sm:flex-1`}
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar niveles
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-6 p-4 sm:p-6">
        <section className="flex min-w-0 flex-[999_1_640px] flex-col gap-4" aria-label="Niveles">
          <p className="text-sm text-muted-foreground">
            Cada prestador queda en el nivel más alto cuyo mínimo alcanza. El nivel se ve en el header de Prestadores y en la
            tabla de la dotación.
          </p>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th scope="col" className={encabezado}>#</th>
                  <th scope="col" className={encabezado}>Color</th>
                  <th scope="col" className={encabezado}>Nombre</th>
                  <th scope="col" className={encabezado}>Desde (servicios)</th>
                  <th scope="col" className={encabezado}>Rango</th>
                  <th scope="col" className={`${encabezado} text-right`}>Prestadores</th>
                  <th scope="col" className={encabezado}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {niveles.map((n, i) => {
                  const sig = niveles[i + 1];
                  const malDesde = i > 0 && !(n.desde > niveles[i - 1].desde);
                  return (
                    <tr key={i} className="border-t border-border">
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                      <td className="px-3 py-2">
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <span
                            className="grid h-8 w-8 place-items-center rounded-lg"
                            style={{ background: colorSuave(n.color), color: n.color }}
                          >
                            <Medal className="h-4 w-4" />
                          </span>
                          <input
                            type="color"
                            value={n.color}
                            onChange={(e) => cambiar(i, { color: e.target.value })}
                            aria-label={`Color del nivel ${i + 1}`}
                            className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                          />
                        </label>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={n.nombre}
                          maxLength={MAX_NOMBRE_NIVEL}
                          onChange={(e) => cambiar(i, { nombre: e.target.value })}
                          aria-label={`Nombre del nivel ${i + 1}`}
                          className={`${campo} w-full min-w-[120px]`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        {i === 0 ? (
                          <span
                            className="inline-flex h-9 items-center rounded-md bg-muted px-2.5 tabular-nums text-muted-foreground"
                            title="El primer nivel siempre empieza en 0"
                          >
                            0 · fijo
                          </span>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={MAX_DESDE}
                              value={n.desde}
                              onChange={(e) => cambiar(i, { desde: Math.min(MAX_DESDE, Math.max(0, Math.trunc(Number(e.target.value) || 0))) })}
                              aria-label={`Servicios mínimos del nivel ${i + 1}`}
                              aria-invalid={malDesde}
                              className={`${campo} w-28 tabular-nums ${malDesde ? "border-red-500" : ""}`}
                            />
                            {malDesde && (
                              <span className="text-xs text-red-600 dark:text-red-400">
                                Debe ser mayor que {niveles[i - 1].desde}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
                        {sig ? (sig.desde - 1 >= n.desde ? `${n.desde} – ${sig.desde - 1}` : "—") : `${n.desde} o más`}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {prestadores ? (
                          <button
                            type="button"
                            onClick={() => setNivelVisto(i)}
                            className="cursor-pointer rounded px-1.5 py-0.5 underline-offset-2 hover:bg-accent hover:underline area-tactil"
                            title={`Ver los prestadores de ${n.nombre}`}
                          >
                            {porNivel[i]}
                          </button>
                        ) : (
                          "…"
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setNiveles((lista) => lista.filter((_, j) => j !== i))}
                          disabled={i === 0}
                          aria-label={`Eliminar el nivel ${n.nombre}`}
                          title={i === 0 ? "El primer nivel no se puede eliminar" : "Eliminar nivel"}
                          className="inline-grid h-9 w-9 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={niveles.length >= MAX_NIVELES}
              onClick={() =>
                setNiveles((lista) => [
                  ...lista,
                  { nombre: `Nivel ${lista.length + 1}`, desde: (lista[lista.length - 1]?.desde ?? 0) + 100, color: "#475569" },
                ])
              }
              className={`${botonSecundario} border-dashed`}
            >
              <Plus className="h-4 w-4" />
              Agregar nivel
            </button>
            {"error" in revisado && <span className="text-sm text-red-600 dark:text-red-400">{revisado.error}</span>}
            {!sinCambios && !("error" in revisado) && (
              <span className="text-sm text-amber-700 dark:text-amber-300">Hay cambios sin guardar.</span>
            )}
          </div>

          {prestadores && prestadores.length > 0 && !("error" in revisado) && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Cómo quedan los {prestadores.length} prestadores (con y sin dotación)</h3>
              <div className="flex h-3.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                {niveles.map((n, i) => (
                  <span key={i} style={{ flex: `${porNivel[i]} 1 0px`, background: n.color }} />
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                {niveles.map((n, i) => (
                  <li key={i} className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: n.color }} />
                    {n.nombre} · <strong className="tabular-nums text-foreground">{porNivel[i]}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-xl border border-border p-4 text-sm">
            <h3 className="font-semibold">Cómo se cuentan los servicios</h3>
            <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-foreground/80">
              <li>
                Cada <strong>COT</strong> de una cuenta de cobro <strong>aprobada</strong> suma 1 servicio. Una COT repetida
                en la misma cuenta (extras, transporte) cuenta una vez.
              </li>
              <li>Si la cuenta se desaprueba, sus servicios dejan de contar.</li>
              <li>
                Cuentan las cuentas creadas desde el {fechaCorte}. Lo de antes es el número de «Servicios» de la dotación,
                que se puede corregir a mano en «Editar dotación».
              </li>
              <li>Total = servicios a mano + servicios contados solos.</li>
              <li>
                El conteo queda guardado y se actualiza al aprobar o desaprobar una cuenta y al agregarle o quitarle
                servicios. Cada cambio, y cada subida o bajada de nivel, queda en el historial.
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {prestadores && !("error" in revisado) && (
        <section className="border-t border-border" aria-labelledby="t-prestadores-nivel">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            <h3 id="t-prestadores-nivel" className="text-sm font-semibold">
              Prestadores por nivel
            </h3>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nivel">
              <button
                type="button"
                onClick={() => setNivelVisto(null)}
                aria-pressed={nivelActivo === null}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium area-tactil ${
                  nivelActivo === null
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Todos <span className="tabular-nums opacity-80">{prestadores.length}</span>
              </button>
              {niveles.map((n, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setNivelVisto(i)}
                  aria-pressed={nivelActivo === i}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium area-tactil"
                  style={
                    nivelActivo === i
                      ? { background: n.color, borderColor: n.color, color: "#fff" }
                      : { background: colorSuave(n.color), borderColor: "transparent", color: n.color }
                  }
                >
                  <Medal className="h-3 w-3" />
                  {n.nombre} <span className="tabular-nums opacity-80">{porNivel[i]}</span>
                </button>
              ))}
            </div>
            <div className="relative ml-auto w-full sm:w-64">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Nombre o documento…"
                aria-label="Buscar prestador"
                className="w-full rounded-md border bg-background py-2 pl-9 pr-9 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 pointer-coarse:h-11"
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

          <div className="max-h-[32rem] overflow-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border">
                  <th scope="col" className={`${encabezado} pl-4 sm:pl-6`}>Prestador</th>
                  <th scope="col" className={encabezado}>Nivel</th>
                  <th scope="col" className={`${encabezado} text-right`}>Servicios</th>
                  <th scope="col" className={`${encabezado} text-right`}>A mano</th>
                  <th scope="col" className={`${encabezado} pr-4 text-right sm:pr-6`}>De cuentas</th>
                </tr>
              </thead>
              <tbody>
                {lista.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-muted-foreground">
                      {busqueda ? "Ningún prestador coincide con lo que buscas." : "No hay prestadores en este nivel."}
                    </td>
                  </tr>
                ) : (
                  lista.map((p) => {
                    const n = niveles[p.nivel];
                    return (
                      <tr key={p.contactId} className="border-b border-border last:border-0 hover:bg-accent/50">
                        <td className="px-3 py-2 pl-4 sm:pl-6">
                          <button
                            type="button"
                            onClick={() => onAbrirContacto(p.contactId)}
                            className="cursor-pointer text-left font-medium text-foreground hover:underline pointer-coarse:min-h-11"
                            title="Ver el contacto"
                          >
                            {p.nombre}
                          </button>
                          <span className="ml-2 inline-flex items-center gap-1.5 align-middle text-xs text-muted-foreground">
                            {p.documento && <span className="tabular-nums">Doc. {p.documento}</span>}
                            {p.conDotacion && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5" title="Tiene dotación">
                                <Shirt className="h-3 w-3" />
                                Dotación
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
                            style={{ background: colorSuave(n.color), color: n.color }}
                          >
                            <Medal className="h-3 w-3" />
                            {n.nombre}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{p.total}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{p.base}</td>
                        <td className="px-3 py-2 pr-4 text-right tabular-nums text-muted-foreground sm:pr-6">{p.automaticos}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
