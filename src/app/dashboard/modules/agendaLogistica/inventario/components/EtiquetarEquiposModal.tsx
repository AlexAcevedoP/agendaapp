"use client";

import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { X, ScanLine, Check, SkipForward, Search } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { normalizarRfid } from "@/lib/rfid";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS } from "../types/unidades";
import { inputClass, selectClass } from "./formStyles";

interface EtiquetarEquiposModalProps {
  isOpen: boolean;
  onClose: () => void;
  unidades: UnidadEquipo[];
}

interface Evento {
  id: number;
  nivel: "ok" | "aviso" | "error";
  texto: string;
  veces: number;
}

const TAG_NUEVO = /^[0-9A-F]{24}$/;
const VENTANA_REPETIDA_MS = 4000;
const MAX_EVENTOS = 8;

const abreviar = (c: string) => (c.length > 12 ? `${c.slice(0, 8)}…${c.slice(-4)}` : c);
const esNuevo = (rfid?: string | null) => TAG_NUEVO.test(normalizarRfid(rfid));

const NIVEL_CLASE: Record<Evento["nivel"], string> = {
  ok: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/40",
  aviso: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/40",
  error: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function EtiquetarEquiposModal({ isOpen, onClose, unidades }: EtiquetarEquiposModalProps) {
  const [tipo, setTipo] = useState<TipoActivo | "">("");
  const [grupo, setGrupo] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [enfocado, setEnfocado] = useState(true);
  const [, redibujar] = useReducer((x: number) => x + 1, 0);
  const lector = useRef<HTMLInputElement>(null);

  // Estado mutable: la cola de lecturas necesita ver el avance sin esperar al siguiente render.
  const est = useRef({
    actualId: null as string | null,
    guardadas: {} as Record<string, string>,
    saltadas: new Set<string>(),
    cola: [] as string[],
    procesando: false,
    ultimo: { codigo: "", t: 0, eventoId: 0 },
    eventoSeq: 0,
  });

  // shortcut: solo 'activo' (los fantasmas no existen físicamente); orden por número y nombre.
  const pool = useMemo(
    () =>
      unidades
        .filter((u) => u.estado === "activo" && u.tipoActivo === tipo && (!grupo || u.grupo === grupo))
        .sort(
          (a, b) =>
            (a.numero ?? Infinity) - (b.numero ?? Infinity) ||
            a.nombre.localeCompare(b.nombre, "es", { numeric: true })
        ),
    [unidades, tipo, grupo]
  );
  const vivo = useRef({ pool, unidades });
  vivo.current = { pool, unidades };

  const tiposConUnidades = useMemo(
    () => TIPOS_ACTIVO.filter((t) => unidades.some((u) => u.estado === "activo" && u.tipoActivo === t)),
    [unidades]
  );
  const grupos = useMemo(
    () =>
      Array.from(
        new Set(unidades.filter((u) => u.estado === "activo" && u.tipoActivo === tipo && u.grupo).map((u) => u.grupo as string))
      ).sort((a, b) => a.localeCompare(b, "es", { numeric: true })),
    [unidades, tipo]
  );

  useEffect(() => {
    if (!isOpen) return;
    const e = est.current;
    e.actualId = null;
    e.guardadas = {};
    e.saltadas = new Set();
    e.cola = [];
    e.ultimo = { codigo: "", t: 0, eventoId: 0 };
    setEventos([]);
    setGrupo("");
    setBusqueda("");
    setTipo(
      tiposConUnidades.find((t) =>
        unidades.some((u) => u.estado === "activo" && u.tipoActivo === t && !esNuevo(u.rfid))
      ) ??
        tiposConUnidades[0] ??
        ""
    );
    setTimeout(() => lector.current?.focus(), 50);
    // Solo al abrir: los cambios en tiempo real de `unidades` no deben reiniciar la sesión.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const rfidDe = (u: UnidadEquipo) => est.current.guardadas[u.id] ?? u.rfid ?? null;
  const pendiente = (u: UnidadEquipo) => !esNuevo(rfidDe(u)) && !est.current.saltadas.has(u.id);
  const actualDe = (lista: UnidadEquipo[]) =>
    lista.find((u) => u.id === est.current.actualId) ?? lista.find(pendiente) ?? null;

  const enfocar = () => lector.current?.focus();
  const cambiarActual = (id: string | null) => {
    est.current.actualId = id;
    redibujar();
    enfocar();
  };

  const registrar = (nivel: Evento["nivel"], texto: string, codigo: string) => {
    const id = ++est.current.eventoSeq;
    est.current.ultimo = { codigo, t: Date.now(), eventoId: id };
    setEventos((prev) => [{ id, nivel, texto, veces: 1 }, ...prev].slice(0, MAX_EVENTOS));
  };

  const procesar = async (codigo: string) => {
    const e = est.current;
    if (codigo === e.ultimo.codigo && Date.now() - e.ultimo.t < VENTANA_REPETIDA_MS) {
      e.ultimo.t = Date.now();
      setEventos((prev) => prev.map((ev) => (ev.id === e.ultimo.eventoId ? { ...ev, veces: ev.veces + 1 } : ev)));
      return;
    }
    const actual = actualDe(vivo.current.pool);
    if (!actual) return registrar("aviso", `${abreviar(codigo)} · no hay una unidad actual para asignarle el tag`, codigo);
    const dueno = vivo.current.unidades.find((u) => u.id !== actual.id && normalizarRfid(rfidDe(u)) === codigo);
    if (dueno) return registrar("error", `Este tag ya es de ${dueno.nombre}`, codigo);
    try {
      const res = await fetchPanel(`/api/inventario/unidades/${actual.id}/rfid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfid: codigo }),
      });
      const data = await jsonOError<{ rfidAnterior: string | null }>(res, "No se pudo guardar el tag.");
      e.guardadas[actual.id] = codigo;
      e.actualId = null;
      registrar(
        "ok",
        `${abreviar(codigo)} → ${actual.nombre}${data.rfidAnterior ? ` · reemplazó ${data.rfidAnterior}` : ""}`,
        codigo
      );
      redibujar();
    } catch (err: any) {
      registrar("error", `${abreviar(codigo)} · ${err?.message || "No se pudo guardar el tag."}`, codigo);
    }
  };

  // Las lecturas que llegan mientras se guarda otra esperan en cola: no se pierde ninguna.
  const drenar = async () => {
    const e = est.current;
    if (e.procesando) return;
    e.procesando = true;
    while (e.cola.length) await procesar(e.cola.shift() as string);
    e.procesando = false;
  };

  const alLeer = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== "Enter") return;
    ev.preventDefault();
    const codigo = normalizarRfid(ev.currentTarget.value);
    ev.currentTarget.value = "";
    if (!codigo) return;
    est.current.cola.push(codigo);
    void drenar();
  };

  if (!isOpen) return null;

  const e = est.current;
  const actual = actualDe(pool);
  const conTag = pool.filter((u) => esNuevo(rfidDe(u))).length;
  const q = busqueda.trim().toLowerCase();
  const lista = q ? pool.filter((u) => u.nombre.toLowerCase().includes(q)) : pool;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl m-4 max-h-[calc(100dvh-2rem)] flex flex-col animate-in zoom-in-95 duration-200 hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0">
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border movil:px-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <ScanLine className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Etiquetar equipos</h2>
              <p className="text-xs text-muted-foreground">Pega el tag y léelo: se guarda solo.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4 movil:px-4 movil:overscroll-contain">
          <div className="flex flex-wrap gap-1.5">
            {tiposConUnidades.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  e.actualId = null;
                  setTipo(t);
                  setGrupo("");
                  setBusqueda("");
                  enfocar();
                }}
                className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer pointer-coarse:min-h-11 ${
                  t === tipo
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-input hover:bg-muted"
                }`}
              >
                {TIPO_ACTIVO_LABELS[t]}
              </button>
            ))}
          </div>
          {grupos.length > 0 && (
            <select
              className={selectClass}
              value={grupo}
              onChange={(ev) => {
                e.actualId = null;
                setGrupo(ev.target.value);
                enfocar();
              }}
            >
              <option value="">Todos los grupos</option>
              {grupos.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}

          {tipo && (
            <div>
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>{conTag} de {pool.length} {TIPO_ACTIVO_LABELS[tipo].toLowerCase()} con tag nuevo</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-green-500 transition-all"
                  style={{ width: `${pool.length ? (conTag / pool.length) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}

          <div className="rounded-lg border border-border bg-muted/30 p-4 text-center">
            {actual ? (
              <>
                <p className="text-sm text-muted-foreground">Pega el tag en</p>
                <p className="text-2xl font-semibold text-foreground">{actual.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {actual.grupo || "Sin grupo"}
                  {actual.rfid && !esNuevo(rfidDe(actual)) && ` · código anterior ${actual.rfid}`}
                </p>
              </>
            ) : (
              <p className="text-sm text-foreground py-2">
                {pool.length ? "No quedan unidades pendientes en este tipo." : "No hay unidades activas con este filtro."}
              </p>
            )}
            <div className="mt-3 flex justify-center gap-2">
              <button
                type="button"
                disabled={!actual}
                onClick={() => {
                  if (!actual) return;
                  e.saltadas.add(actual.id);
                  cambiarActual(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer disabled:opacity-50 pointer-coarse:min-h-11"
              >
                <SkipForward className="w-4 h-4" />
                Saltar
              </button>
            </div>
          </div>

          <div
            onClick={enfocar}
            className={`rounded-lg border-2 px-4 py-3 text-center cursor-text ${
              enfocado
                ? "border-green-500/60 bg-green-50 dark:bg-green-900/10"
                : "border-amber-400 bg-amber-50 dark:bg-amber-900/20"
            }`}
          >
            <input
              ref={lector}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              inputMode="none"
              aria-label="Lector de tags"
              onKeyDown={alLeer}
              onFocus={() => setEnfocado(true)}
              onBlur={() => setEnfocado(false)}
              className="sr-only"
            />
            <p className={`text-sm font-medium ${enfocado ? "text-green-700 dark:text-green-400" : "text-amber-700 dark:text-amber-400"}`}>
              {enfocado ? "Listo para leer: acerca el lector al tag" : "Toca aquí para seguir leyendo"}
            </p>
          </div>

          {eventos.length > 0 && (
            <ul className="space-y-1.5">
              {eventos.map((ev) => (
                <li key={ev.id} className={`rounded-md border px-3 py-1.5 text-xs break-words ${NIVEL_CLASE[ev.nivel]}`}>
                  {ev.texto}
                  {ev.veces > 1 && <span className="font-semibold"> ×{ev.veces}</span>}
                </li>
              ))}
            </ul>
          )}

          {pool.length > 0 && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  className={inputClass + " pl-9"}
                  placeholder="Buscar otra unidad por nombre…"
                  value={busqueda}
                  onChange={(ev) => setBusqueda(ev.target.value)}
                />
              </div>
              <ul className="rounded-lg border border-border divide-y divide-border">
                {lista.map((u) => {
                  const nuevo = esNuevo(rfidDe(u));
                  const saltada = e.saltadas.has(u.id);
                  return (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => {
                          e.saltadas.delete(u.id);
                          cambiarActual(u.id);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted cursor-pointer pointer-coarse:min-h-11 ${
                          u.id === actual?.id ? "bg-primary/10" : ""
                        }`}
                      >
                        <span className="min-w-0 truncate">
                          {u.nombre}
                          {u.grupo && <span className="text-muted-foreground"> · {u.grupo}</span>}
                        </span>
                        {nuevo ? (
                          <span className="inline-flex items-center gap-1 shrink-0 text-xs text-green-600 dark:text-green-400 font-mono">
                            <Check className="w-3.5 h-3.5" />
                            {abreviar(normalizarRfid(rfidDe(u)))}
                          </span>
                        ) : saltada ? (
                          <span className="shrink-0 text-xs text-amber-600 dark:text-amber-400">Saltada</span>
                        ) : (
                          <span className="shrink-0 text-xs text-muted-foreground font-mono">
                            {u.rfid ? `Pendiente · ${u.rfid}` : "Pendiente"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                {lista.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">Sin resultados.</li>}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
