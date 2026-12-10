"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Receipt, X } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fetchPanel } from "@/lib/fetch-panel";
import { haceCuanto } from "@/lib/avisos-confirmacion/formato";
import { prepararSonido, probarSonido, sonarAviso, sonidoActivado } from "@/lib/avisos-confirmacion/sonido";
import { formatearPesos } from "@/lib/rutas-tarifas";
import type { AvisoCuentaConductor } from "@/lib/rutas-cobros";

const RUTA = "/api/rutas/cuentas-cobro/avisos";
const INTERVALO_MS = 60000;

// Revisión de cuentas lo emite al recargar (aprobó, devolvió...), para que el número baje enseguida.
export const EVENTO_CUENTAS_CONDUCTORES = "rutas:cuentas-conductores";

export function avisarCambioCuentasConductores() {
  window.dispatchEvent(new Event(EVENTO_CUENTAS_CONDUCTORES));
}

const llave = (c: AvisoCuentaConductor) => `${c.id}|${c.llego_at ?? ""}`;

/** Suena ya, o en el primer toque si el navegador todavía no deja (al abrir la página). */
function sonar() {
  if (!sonidoActivado() || sonarAviso()) return;
  const alInteractuar = () => {
    window.removeEventListener("pointerdown", alInteractuar, true);
    window.removeEventListener("keydown", alInteractuar, true);
    probarSonido();
  };
  window.addEventListener("pointerdown", alInteractuar, true);
  window.addEventListener("keydown", alInteractuar, true);
}

function Linea({ cuenta, ahora, onAbrir }: { cuenta: AvisoCuentaConductor; ahora: number; onAbrir: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        className="relative block w-full px-4 py-3 pl-6 text-left transition-colors hover:bg-muted/50 cursor-pointer"
      >
        <span
          className={`absolute left-2.5 top-[18px] h-2 w-2 rounded-full ${cuenta.devuelta ? "bg-amber-500" : "bg-blue-600"}`}
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 truncate text-sm font-semibold">
            {cuenta.id} · {cuenta.conductor || "Conductor"}
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatearPesos(cuenta.total)}</span>
        </div>
        <div className="mt-0.5 text-xs text-muted-foreground">
          {cuenta.rutas} {cuenta.rutas === 1 ? "ruta" : "rutas"}
          {cuenta.llego_at ? ` · ${haceCuanto(cuenta.llego_at, ahora)}` : ""}
          {cuenta.devuelta ? " · esperando que el conductor la corrija" : ""}
        </div>
      </button>
    </li>
  );
}

/**
 * Campana de Agenda Logística: cuentas de cobro que montan los conductores.
 * El número no baja hasta que logística aprueba la cuenta (las devueltas siguen
 * contando). Suena y saca un aviso cuando llega una, y al abrir la página.
 */
export default function CampanaCuentasConductores({ onAbrir }: { onAbrir: (cuenta: AvisoCuentaConductor) => void }) {
  const { loading, hasModuleAccess } = usePermissions();
  const habilitado = !loading && hasModuleAccess("agenda-logistica");
  const [cuentas, setCuentas] = useState<AvisoCuentaConductor[]>([]);
  const [emergente, setEmergente] = useState<AvisoCuentaConductor[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [pestana, setPestana] = useState<"por_aprobar" | "devueltas">("por_aprobar");
  const [ahora, setAhora] = useState(() => Date.now());
  const vistas = useRef<Set<string> | null>(null);
  const pedido = useRef(0);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);

  const cargar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const res = await fetchPanel(RUTA);
      if (!res.ok) return;
      const data: { cuentas?: AvisoCuentaConductor[] } = await res.json();
      if (n !== pedido.current) return;
      const lista = Array.isArray(data.cuentas) ? data.cuentas : [];
      setCuentas(lista);
      setAhora(Date.now());
      const porAprobar = lista.filter((c) => !c.devuelta);
      // La primera carga avisa de todas las que esperan; después, solo de las que acaban de llegar.
      const nuevas = vistas.current ? porAprobar.filter((c) => !vistas.current!.has(llave(c))) : porAprobar;
      vistas.current = new Set(porAprobar.map(llave));
      if (nuevas.length === 0) return;
      setEmergente((previas) => [...nuevas, ...previas.filter((p) => !nuevas.some((c) => c.id === p.id))]);
      sonar();
      boton.current?.animate?.(
        [0, 16, -13, 9, -6, 3, 0].map((g) => ({ transform: `rotate(${g}deg)` })),
        { duration: 900, iterations: 2, easing: "ease-in-out" }
      );
    } catch {}
  }, []);

  useEffect(() => {
    if (!habilitado) return;
    prepararSonido();
    cargar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") cargar();
    }, INTERVALO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") cargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener(EVENTO_CUENTAS_CONDUCTORES, cargar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener(EVENTO_CUENTAS_CONDUCTORES, cargar);
    };
  }, [habilitado, cargar]);

  // Lo que ya se aprobó o se devolvió sale del aviso emergente.
  useEffect(() => {
    setEmergente((previas) => previas.filter((p) => cuentas.some((c) => c.id === p.id && !c.devuelta)));
  }, [cuentas]);

  useEffect(() => {
    if (!abierto) return;
    setAhora(Date.now());
    const alPresionar = (e: MouseEvent) => {
      if (contenedor.current && e.target instanceof Node && !contenedor.current.contains(e.target)) setAbierto(false);
    };
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("mousedown", alPresionar);
    document.addEventListener("keydown", alTecla);
    return () => {
      document.removeEventListener("mousedown", alPresionar);
      document.removeEventListener("keydown", alTecla);
    };
  }, [abierto]);

  if (!habilitado) return null;

  const porAprobar = cuentas.filter((c) => !c.devuelta);
  const devueltas = cuentas.filter((c) => c.devuelta);
  const lista = pestana === "por_aprobar" ? porAprobar : devueltas;
  const cantidad = cuentas.length;
  const abrir = (cuenta: AvisoCuentaConductor) => {
    setAbierto(false);
    setEmergente((previas) => previas.filter((p) => p.id !== cuenta.id));
    onAbrir(cuenta);
  };

  return (
    <div className="relative" ref={contenedor}>
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-label={`Cuentas de cobro de conductores: ${cantidad} sin aprobar`}
        aria-expanded={abierto}
        title="Cuentas de cobro de conductores"
        className={`relative rounded-full border p-2 shadow transition-colors cursor-pointer area-tactil ${
          cantidad > 0
            ? "border-blue-300 bg-blue-50 text-blue-700 ring-4 ring-blue-400/20 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50"
            : "border-border bg-background hover:bg-accent"
        }`}
      >
        <Receipt className="h-5 w-5" />
        {cantidad > 0 && (
          <span className="pointer-events-none absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold leading-none text-white">
            {cantidad > 99 ? "99+" : cantidad}
          </span>
        )}
      </button>

      {abierto && (
        <div className="absolute right-0 top-12 z-50 flex max-h-[calc(100vh-5.5rem)] w-[420px] max-w-[calc(100vw-2rem)] flex-col rounded-xl border border-border bg-card text-card-foreground shadow-2xl cajon:fixed cajon:right-2 cajon:top-[4.5rem] cajon:max-h-[calc(100dvh-5rem)] movil:left-2 movil:w-auto movil:max-w-none">
          <div className="border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Receipt className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              Cuentas de cobro de conductores
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Siguen aquí hasta que logística las apruebe</p>
          </div>
          <div className="flex gap-1 border-b border-border px-2" role="tablist">
            {(
              [
                ["por_aprobar", "Por aprobar", porAprobar.length],
                ["devueltas", "Devueltas", devueltas.length],
              ] as const
            ).map(([clave, texto, n]) => (
              <button
                key={clave}
                type="button"
                role="tab"
                aria-selected={pestana === clave}
                onClick={() => setPestana(clave)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium cursor-pointer pointer-coarse:min-h-11 ${
                  pestana === clave ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {texto}
                {n > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold text-white ${
                      clave === "por_aprobar" ? "bg-blue-600" : "bg-amber-500"
                    }`}
                  >
                    {n}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {lista.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                {pestana === "por_aprobar" ? "No hay cuentas por aprobar." : "No hay cuentas devueltas."}
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {lista.map((c) => (
                  <Linea key={c.id} cuenta={c} ahora={ahora} onAbrir={() => abrir(c)} />
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            Un clic abre la cuenta en Rutas → Cuentas de cobro
          </div>
        </div>
      )}

      {emergente.length > 0 && (
        <div
          role="alert"
          className="fixed right-4 top-20 z-[90] w-[380px] max-w-[calc(100vw-2rem)] rounded-xl border border-blue-200 bg-card text-card-foreground shadow-2xl ring-4 ring-blue-400/20 dark:border-blue-800 movil:left-4 movil:w-auto"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Receipt className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              {emergente.length === 1
                ? "Llegó una cuenta de cobro de conductor"
                : `${emergente.length} cuentas de cobro de conductores por aprobar`}
            </div>
            <button
              type="button"
              onClick={() => setEmergente([])}
              aria-label="Cerrar aviso"
              className="-m-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer area-tactil"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="max-h-72 divide-y divide-border overflow-y-auto">
            {emergente.map((c) => (
              <Linea key={c.id} cuenta={c} ahora={ahora} onAbrir={() => abrir(c)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
