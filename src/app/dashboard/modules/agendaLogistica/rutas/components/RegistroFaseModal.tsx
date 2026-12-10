"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Loader2, Minus, Plus, Save, X } from "lucide-react";
import { prepararFoto } from "@/lib/imagen-evidencia";
import { MAX_TELEFONO, normalizarTelefono } from "@/lib/rutas";
import type { EquipoDeParada } from "@/lib/rutas-equipos";
import type { Fase, ParadaRuta, Ruta } from "../types";
import { FASE_UI, nombreDeParada } from "../types";
import { ErrorRegistro, registrarFaseLogistica } from "../hooks/useSeguimiento";
import FirmaCanvas, { type FirmaCanvasHandle } from "./FirmaCanvas";
import { inputClass, textareaClass } from "../../inventario/components/formStyles";
import { botonPrimario, botonTexto, campoTactil, etiquetaClass } from "./ui";

const MAX_FOTOS = 6;
const MAX_BYTES_TOTAL = 4 * 1024 * 1024;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  ruta: Ruta;
  parada: ParadaRuta;
  fase: Fase;
  equipos: EquipoDeParada[] | null;
  onGuardado: (ruta: Ruta) => void;
  onDesactualizada: (mensaje: string) => void;
}

interface Linea {
  reservaId: string;
  nombre: string;
  esperado: number;
  recogido: number;
}

export default function RegistroFaseModal({
  isOpen, onClose, ruta, parada, fase, equipos, onGuardado, onDesactualizada,
}: Props) {
  const [resultado, setResultado] = useState<"hecha" | "novedad">("hecha");
  const [persona, setPersona] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [fotos, setFotos] = useState<Array<{ id: number; blob: Blob; url: string }>>([]);
  const [procesando, setProcesando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firmaRef = useRef<FirmaCanvasHandle | null>(null);
  const siguienteId = useRef(1);
  const enviando = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setResultado("hecha");
    setPersona("");
    setTelefono("");
    setNotas("");
    setError(null);
    setFotos((prev) => {
      prev.forEach((f) => URL.revokeObjectURL(f.url));
      return [];
    });
    setLineas(
      fase === "recogida"
        ? (equipos ?? [])
            .filter((e) => e.estado === "entregada" || e.estado === "confirmada")
            .map((e) => ({ reservaId: e.reservaId, nombre: e.nombre, esperado: e.cantidad, recogido: e.cantidad }))
        : []
    );
  }, [isOpen, parada.cot_id, fase]);

  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  useEffect(() => {
    if (!isOpen) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [isOpen, onClose]);

  const hayFaltantes = useMemo(() => lineas.some((l) => l.recogido < l.esperado), [lineas]);
  const esNovedad = resultado === "novedad" || hayFaltantes;
  const diligencia = parada.clase === "diligencia";

  if (!isOpen) return null;

  const agregarFotos = async (archivos: FileList | null) => {
    if (!archivos?.length) return;
    setProcesando(true);
    setError(null);
    try {
      const nuevas: typeof fotos = [];
      for (const archivo of Array.from(archivos)) {
        if (fotos.length + nuevas.length >= MAX_FOTOS) {
          setError(`Máximo ${MAX_FOTOS} fotos`);
          break;
        }
        try {
          const blob = await prepararFoto(archivo);
          nuevas.push({ id: siguienteId.current++, blob, url: URL.createObjectURL(blob) });
        } catch {
          setError("Una de las imágenes no se pudo leer");
        }
      }
      setFotos((prev) => [...prev, ...nuevas]);
    } finally {
      setProcesando(false);
    }
  };

  const quitarFoto = (id: number) =>
    setFotos((prev) => {
      const f = prev.find((x) => x.id === id);
      if (f) URL.revokeObjectURL(f.url);
      return prev.filter((x) => x.id !== id);
    });

  const cambiarConteo = (reservaId: string, delta: number) =>
    setLineas((prev) =>
      prev.map((l) =>
        l.reservaId === reservaId ? { ...l, recogido: Math.min(l.esperado, Math.max(0, l.recogido + delta)) } : l
      )
    );

  const guardar = async () => {
    if (enviando.current) return;
    enviando.current = true;
    setGuardando(true);
    setError(null);

    try {
      const firma = (await firmaRef.current?.obtener()) ?? null;
      const firmaAt = firma ? (firmaRef.current?.horaDeFirma() ?? new Date()) : null;

      const sinConteo = fase === "recogida" && equipos === null && !diligencia;

      const tel = normalizarTelefono(telefono);
      if (tel === false) throw new Error("Revisa el teléfono: escribe solo el número, de 7 a 15 dígitos");
      if ((esNovedad || sinConteo) && !notas.trim()) {
        throw new Error(sinConteo ? "No se pudo ver el equipo: cuenta en la nota qué se recogió" : "Cuenta en la nota qué pasó");
      }
      if (fase === "entrega" && !esNovedad && fotos.length === 0 && !firma && !notas.trim()) {
        throw new Error("Sin foto ni firma, deja una nota que explique cómo se confirmó");
      }
      const total = fotos.reduce((n, f) => n + f.blob.size, 0) + (firma?.size ?? 0);
      if (total > MAX_BYTES_TOTAL) throw new Error("Las fotos pesan demasiado juntas. Quita alguna e intenta de nuevo.");

      const actualizada = await registrarFaseLogistica(ruta.id, parada.cot_id, fase, {
        resultado: esNovedad || sinConteo ? "novedad" : "hecha",
        persona: persona.trim() || null,
        telefono: tel,
        notas: notas.trim() || null,
        conteo:
          fase === "recogida" && !diligencia && lineas.length
            ? lineas.map(({ reservaId, recogido }) => ({ reservaId, recogido }))
            : null,
        fotos: fotos.map((f) => f.blob),
        firma,
        firmaAt,
      });
      onGuardado(actualizada);
      onClose();
    } catch (e: any) {
      if (e instanceof ErrorRegistro && (e.status === 404 || e.status === 409)) {
        onDesactualizada(e.message);
        onClose();
        return;
      }
      setError(e?.message || `No se pudo registrar la ${fase}`);
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  const titulo = `Registrar ${FASE_UI[fase].label.toLowerCase()}`;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={guardando ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-xl m-4 max-h-[92vh] overflow-y-auto max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border sticky top-0 bg-card z-10 max-sm:px-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-foreground">{titulo}</h2>
            <p className="mt-0.5 text-sm text-foreground">
              {nombreDeParada(parada)}{" "}
              {diligencia ? (
                <span className="text-[13px] text-muted-foreground">· Diligencia</span>
              ) : (
                <span className="font-mono text-[13px] text-muted-foreground">{parada.cot_id}</span>
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              Ruta {ruta.codigo ?? `#${ruta.id}`}, a nombre de{" "}
              <strong className="font-semibold text-foreground">{ruta.conductor_nombre || "el conductor"}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer flex-shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
            Cerrar
          </button>
        </div>

        <div className="px-6 py-5 space-y-6 max-sm:px-4">
          <div>
            <p className={etiquetaClass}>¿Cómo salió?</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setResultado("hecha")}
                disabled={guardando || hayFaltantes}
                aria-pressed={!esNovedad}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-[15px] font-semibold cursor-pointer disabled:opacity-40 ${
                  !esNovedad ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-border"
                }`}
              >
                <CheckCircle2 className="h-5 w-5" /> Todo bien
              </button>
              <button
                type="button"
                onClick={() => setResultado("novedad")}
                disabled={guardando}
                aria-pressed={esNovedad}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-[15px] font-semibold cursor-pointer ${
                  esNovedad ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300" : "border-border"
                }`}
              >
                <AlertTriangle className="h-5 w-5" /> Hubo una novedad
              </button>
            </div>
          </div>

          {fase === "recogida" && !diligencia && (
            <section>
              <p className={etiquetaClass}>Equipo que volvió</p>
              {equipos === null ? (
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  No se pudo consultar el inventario: cuenta en la nota qué se recogió.
                </p>
              ) : lineas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Este servicio no tiene equipo por recoger.</p>
              ) : (
                <ul className="space-y-2">
                  {lineas.map((l) => (
                    <li
                      key={l.reservaId}
                      className={`flex items-center gap-3 rounded-lg border-2 px-4 py-2.5 ${
                        l.recogido < l.esperado ? "border-amber-400 bg-amber-500/5" : "border-border"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-medium">{l.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          Salieron {l.esperado}
                          {l.recogido < l.esperado && (
                            <span className="block text-amber-800 dark:text-amber-300 font-semibold">Faltan {l.esperado - l.recogido}</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => cambiarConteo(l.reservaId, -1)}
                        disabled={guardando || l.recogido <= 0}
                        className="h-9 w-9 grid place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-30 cursor-pointer max-sm:h-11 max-sm:w-11"
                        aria-label={`Uno menos de ${l.nombre}`}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center text-lg font-semibold tabular-nums">{l.recogido}</span>
                      <button
                        type="button"
                        onClick={() => cambiarConteo(l.reservaId, 1)}
                        disabled={guardando || l.recogido >= l.esperado}
                        className="h-9 w-9 grid place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-30 cursor-pointer max-sm:h-11 max-sm:w-11"
                        aria-label={`Uno más de ${l.nombre}`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {hayFaltantes && (
                <p className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                  Falta equipo: la recogida queda con novedad.
                </p>
              )}
            </section>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4">
            <div>
              <label className={etiquetaClass} htmlFor="reg-persona">
                {fase === "entrega" ? "¿Quién recibió?" : diligencia ? "¿Quién lo entregó?" : "¿Quién entregó el equipo?"}
                {fase === "recogida" && <span className="font-normal text-muted-foreground"> (opcional)</span>}
              </label>
              <input
                id="reg-persona"
                type="text"
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                maxLength={255}
                disabled={guardando}
                className={`${inputClass} ${campoTactil}`}
                placeholder="Nombre y cargo. Ej.: Carlos, portero"
              />
            </div>
            <div>
              <label className={etiquetaClass} htmlFor="reg-telefono">
                Teléfono <span className="font-normal text-muted-foreground">(opcional)</span>
              </label>
              <input
                id="reg-telefono"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                maxLength={MAX_TELEFONO}
                disabled={guardando}
                className={`${inputClass} ${campoTactil}`}
                placeholder="Ej.: 300 123 4567"
              />
            </div>
          </div>

          <section>
            <div className="flex items-center justify-between">
              <p className={etiquetaClass}>
                Fotos <span className="font-normal text-muted-foreground">({fotos.length} de {MAX_FOTOS})</span>
              </p>
              {procesando && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
            {fotos.length > 0 && (
              <ul className="grid grid-cols-4 gap-2 mb-2">
                {fotos.map((f, i) => (
                  <li key={f.id} className="relative aspect-square rounded-md overflow-hidden bg-muted">
                    <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => quitarFoto(f.id)}
                      disabled={guardando}
                      className="absolute top-1 right-1 h-7 w-7 grid place-items-center rounded-full bg-black/70 text-white cursor-pointer"
                      aria-label={`Quitar la foto ${i + 1}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {fotos.length < MAX_FOTOS && (
              <label
                className={`inline-flex items-center gap-2 h-10 rounded-lg border-2 border-dashed border-border px-4 text-sm font-medium cursor-pointer hover:bg-muted ${
                  guardando || procesando ? "opacity-50 pointer-events-none" : ""
                }`}
              >
                <Camera className="h-4 w-4" /> Agregar fotos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    void agregarFotos(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </section>

          <section>
            <p className={etiquetaClass}>
              {fase === "entrega" ? "Firma de quien recibió" : "Firma de quien entregó"}{" "}
              <span className="font-normal text-muted-foreground">(opcional)</span>
            </p>
            <FirmaCanvas ref={firmaRef} disabled={guardando} />
          </section>

          <div>
            <label className={etiquetaClass} htmlFor="reg-notas">
              {esNovedad ? "¿Qué pasó?" : "Nota"}{" "}
              <span className="font-normal text-muted-foreground">
                {esNovedad ? "(obligatoria)" : fase === "entrega" ? "(obligatoria si no hay foto ni firma)" : "(opcional)"}
              </span>
            </label>
            <textarea
              id="reg-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              maxLength={2000}
              rows={3}
              disabled={guardando}
              className={`${textareaClass} max-sm:text-base`}
              placeholder={esNovedad ? "Qué faltó o qué salió mal" : "Ej.: el conductor confirmó por teléfono a las 3:10 p. m."}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-200 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 sticky bottom-0 bg-card max-sm:px-4 max-sm:py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className={`${botonTexto} max-sm:h-11`}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={guardando || procesando}
            className={`${botonPrimario} max-sm:h-11 max-sm:flex-1`}
          >
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {guardando ? "Guardando…" : `Guardar ${FASE_UI[fase].label.toLowerCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
}
