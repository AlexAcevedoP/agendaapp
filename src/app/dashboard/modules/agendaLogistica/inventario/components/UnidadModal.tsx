"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, Barcode, Loader2, AlertTriangle, ChevronRight, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TipoActivo, UnidadEquipo, UnidadEquipoInput, UnidadEstado } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS, UNIDAD_ESTADO_LABELS } from "../types/unidades";
import {
  CAMPOS_FICHA_OBLIGATORIOS,
  CAMPOS_NO_COPIABLES,
  CAMPOS_SIN_ATAJOS,
  MAX_LARGO_CAMPO_FICHA,
  camposDeTipo,
  claveTexto,
  etiquetaCampo,
  etiquetaModelo,
  seccionesDeTipo,
  type CampoFicha,
  type ModeloFrecuente,
  type SugerenciasFicha,
} from "../types/ficha";
import { MAX_LARGO_NOMBRE_GRUPO, normalizarNombreGrupo } from "../types/grupos";
import { obtenerFicha, obtenerSugerenciasFicha } from "../services/fichasService";
import { labelClass, inputClass, selectClass, textareaClass } from "./formStyles";
import CampoSugerido, { EtiquetaMarca, type Atajo, type MarcaCampo } from "./CampoSugerido";
import AyudaCopiarFicha, { type ResultadoCopia } from "./AyudaCopiarFicha";

interface UnidadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: UnidadEquipoInput, campos: Record<string, string>) => Promise<void>;
  unidad?: UnidadEquipo | null;
  gruposExistentes: string[];
  unidades: UnidadEquipo[];
}

interface EstadoFicha {
  campos: Record<string, string>;
  marcas: Record<string, MarcaCampo>;
}

interface Copia extends ResultadoCopia {
  previo: { ficha: EstadoFicha; plegadas: Record<string, boolean> };
}

const FICHA_VACIA: EstadoFicha = { campos: {}, marcas: {} };

const NUEVO_GRUPO = "__nuevo__";

const OBLIGATORIOS = new Set<string>(CAMPOS_FICHA_OBLIGATORIOS);

function extraerNumero(nombre: string): number | null {
  const lead = nombre.trim().match(/^(\d{1,3})\b/);
  if (lead) return parseInt(lead[1], 10);
  const trail = nombre.trim().match(/(\d{1,3})$/);
  if (trail) return parseInt(trail[1], 10);
  return null;
}

function hoyTexto(): string {
  return new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
}

function plegadasIniciales(tipo: TipoActivo, campos: Record<string, string>): Record<string, boolean> {
  const plegadas: Record<string, boolean> = {};
  for (const s of seccionesDeTipo(tipo)) {
    if (!s.tipos) continue;
    const llenos = s.campos.filter((c) => campos[c.key]?.trim()).length;
    if (llenos > 0 && llenos >= Math.ceil(s.campos.length / 2)) plegadas[s.id] = true;
  }
  return plegadas;
}

export default function UnidadModal({ isOpen, onClose, onSave, unidad, gruposExistentes, unidades }: UnidadModalProps) {
  const isEdit = !!unidad;

  const [tipoActivo, setTipoActivo] = useState<TipoActivo>("bafle_tripode");
  const [nombre, setNombre] = useState("");
  const [estado, setEstado] = useState<UnidadEstado>("activo");
  const [grupo, setGrupo] = useState("");
  const [grupoNuevo, setGrupoNuevo] = useState(false);
  const [rfid, setRfid] = useState("");
  const [idExterno, setIdExterno] = useState("");
  const [requiereRevision, setRequiereRevision] = useState(false);
  const [notaRevision, setNotaRevision] = useState("");
  const [ficha, setFicha] = useState<EstadoFicha>(FICHA_VACIA);
  const [plegadas, setPlegadas] = useState<Record<string, boolean>>({});
  const [copia, setCopia] = useState<Copia | null>(null);
  const [sugerencias, setSugerencias] = useState<SugerenciasFicha | null>(null);
  const [clavePropia, setClavePropia] = useState<string | null>(null);
  const cacheSugerencias = useRef(new Map<TipoActivo, SugerenciasFicha>());
  const { campos, marcas } = ficha;
  const [cargandoFicha, setCargandoFicha] = useState(false);
  const [errorFicha, setErrorFicha] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaving(false);
    setErrorFicha(null);
    setGrupoNuevo(false);
    setFicha(FICHA_VACIA);
    setPlegadas({});
    setClavePropia(null);
    setCopia(null);
    cacheSugerencias.current.clear();
    if (unidad) {
      setTipoActivo(unidad.tipoActivo);
      setNombre(unidad.nombre);
      setEstado(unidad.estado);
      setGrupo(unidad.grupo || "");
      setRfid(unidad.rfid || "");
      setIdExterno(unidad.idExterno || "");
      setRequiereRevision(unidad.requiereRevision);
      setNotaRevision(unidad.notaRevision || "");
    } else {
      setTipoActivo("bafle_tripode");
      setNombre("");
      setEstado("activo");
      setGrupo("");
      setRfid("");
      setIdExterno("");
      setRequiereRevision(false);
      setNotaRevision("");
    }
  }, [isOpen, unidad]);

  const unidadId = unidad?.id;
  useEffect(() => {
    if (!isOpen || !unidadId) return;
    let vigente = true;
    setCargandoFicha(true);
    obtenerFicha(unidadId)
      .then(({ ficha }) => {
        if (!vigente) return;
        const cargados = ficha?.campos ?? {};
        setFicha({ campos: cargados, marcas: {} });
        setPlegadas(plegadasIniciales(unidad?.tipoActivo ?? "bafle_tripode", cargados));
        setClavePropia(claveTexto(etiquetaModelo(cargados)) || null);
      })
      .catch((err) => {
        if (vigente) setErrorFicha(err?.message || "No se pudo cargar la ficha técnica.");
      })
      .finally(() => {
        if (vigente) setCargandoFicha(false);
      });
    return () => {
      vigente = false;
    };
  }, [isOpen, unidadId]);

  useEffect(() => {
    if (!isOpen) return;
    const guardadas = cacheSugerencias.current.get(tipoActivo);
    if (guardadas) {
      setSugerencias(guardadas);
      return;
    }
    let vigente = true;
    setSugerencias(null);
    obtenerSugerenciasFicha(tipoActivo)
      .then((s) => {
        cacheSugerencias.current.set(tipoActivo, s);
        if (vigente) setSugerencias(s);
      })
      .catch((err) => console.warn("No se pudieron cargar las sugerencias de la ficha:", err?.message));
    return () => {
      vigente = false;
    };
  }, [isOpen, tipoActivo]);

  useEffect(() => {
    if (!sugerencias || isEdit) return;
    const habituales = Object.entries(sugerencias.habituales);
    if (!habituales.length) return;
    setFicha((prev) => {
      const campos = { ...prev.campos };
      const marcas = { ...prev.marcas };
      for (const [key, valor] of habituales) {
        if (campos[key]?.trim()) continue;
        campos[key] = valor;
        marcas[key] = "habitual";
      }
      return { campos, marcas };
    });
  }, [sugerencias, isEdit]);

  if (!isOpen) return null;

  const sugerenciasTipo = sugerencias?.tipoActivo === tipoActivo ? sugerencias : null;
  const otrasUnidades = unidades.filter((u) => u.tipoActivo === tipoActivo && u.id !== unidad?.id);
  const modelosVisibles = (sugerenciasTipo?.modelos ?? [])
    .filter((m) => m.fuentes.some((f) => f.id !== unidad?.id))
    .sort((a, b) => Number(b.clave === clavePropia) - Number(a.clave === clavePropia))
    .slice(0, 4);

  const aplicarCopia = (fuente: Record<string, string>, clave: string, fuenteNombre: string) => {
    const previo = copia?.previo ?? { ficha, plegadas };
    const nuevos = { ...campos };
    const nuevasMarcas = { ...marcas };
    for (const [key, marca] of Object.entries(marcas)) {
      if (marca !== "copiado") continue;
      nuevos[key] = previo.ficha.campos[key] ?? "";
      if (previo.ficha.marcas[key]) nuevasMarcas[key] = previo.ficha.marcas[key];
      else delete nuevasMarcas[key];
    }
    const tocados = new Set<string>();
    for (const c of camposDeTipo(tipoActivo)) {
      if (CAMPOS_NO_COPIABLES.has(c.key)) continue;
      const valor = fuente[c.key]?.trim();
      if (!valor) continue;
      if (nuevos[c.key]?.trim() && !nuevasMarcas[c.key]) continue;
      nuevos[c.key] = valor;
      nuevasMarcas[c.key] = "copiado";
      tocados.add(c.key);
    }
    const nuevasPlegadas = { ...previo.plegadas };
    for (const s of seccionesDeTipo(tipoActivo)) {
      if (s.tipos && s.campos.some((c) => tocados.has(c.key))) nuevasPlegadas[s.id] = true;
    }
    setFicha({ campos: nuevos, marcas: nuevasMarcas });
    setPlegadas(nuevasPlegadas);
    setCopia({ clave, fuenteNombre, cantidad: tocados.size, previo });
  };

  const deshacerCopia = () => {
    if (!copia) return;
    setFicha(copia.previo.ficha);
    setPlegadas(copia.previo.plegadas);
    setCopia(null);
  };

  const copiarModelo = (m: ModeloFrecuente) => {
    const fuente = m.fuentes.find((f) => f.id !== unidad?.id);
    if (fuente) aplicarCopia(fuente.campos, `modelo:${m.clave}`, fuente.nombre);
  };

  const copiarUnidad = async (u: UnidadEquipo) => {
    const { ficha: origen } = await obtenerFicha(u.id);
    if (!origen || !Object.keys(origen.campos).length) throw new Error(`«${u.nombre}» no tiene ficha técnica para copiar.`);
    aplicarCopia(origen.campos, `unidad:${u.id}`, u.nombre);
  };

  const cambiarTipo = (nuevo: TipoActivo) => {
    if (copia) {
      setFicha(copia.previo.ficha);
      setPlegadas(copia.previo.plegadas);
      setCopia(null);
    }
    setTipoActivo(nuevo);
  };

  const atajosDe = (c: CampoFicha): Atajo[] => {
    if (c.multilinea || CAMPOS_SIN_ATAJOS.has(c.key)) return [];
    const frecuentes = (sugerenciasTipo?.valores[c.key] ?? [])
      .filter((v) => v.unidades >= 2)
      .map((v) => ({ texto: v.valor, valor: v.valor, detalle: String(v.unidades) }));
    if (c.key === "fecha_entrega") {
      const hoy = hoyTexto();
      return [{ texto: "Hoy", valor: hoy, detalle: hoy }, ...frecuentes.slice(0, 2)];
    }
    return frecuentes.slice(0, 3);
  };

  const secciones = seccionesDeTipo(tipoActivo);
  const exigir = !isEdit;
  const basicosFaltantes = [
    !grupo.trim() && "Grupo",
    !rfid.trim() && "RFID",
    ...CAMPOS_FICHA_OBLIGATORIOS.filter((k) => !campos[k]?.trim()).map(etiquetaCampo),
  ].filter(Boolean) as string[];

  const setCampo = (key: string, valor: string) =>
    setFicha((prev) => {
      const marcas = { ...prev.marcas };
      delete marcas[key];
      return { campos: { ...prev.campos, [key]: valor }, marcas };
    });

  const renderCampo = (c: CampoFicha) => (
    <div key={c.key} className={c.multilinea ? "sm:col-span-2" : ""}>
      <label className={labelClass}>
        {c.label}
        {marca(OBLIGATORIOS.has(c.key))}
      </label>
      <CampoSugerido
        value={campos[c.key] ?? ""}
        onChange={(v) => setCampo(c.key, v)}
        opciones={c.multilinea ? [] : sugerenciasTipo?.valores[c.key]}
        atajos={atajosDe(c)}
        marca={marcas[c.key]}
        multilinea={c.multilinea}
        placeholder={c.placeholder}
        maxLength={MAX_LARGO_CAMPO_FICHA}
        encabezado="Ya usados en este tipo de activo"
        ariaLabel={c.label}
      />
      {c.key === "fecha_adquisicion" && copia && copia.cantidad > 0 && !campos[c.key]?.trim() && (
        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
          <PencilLine className="w-3 h-3" />
          Cambia en cada unidad: no se copia.
        </p>
      )}
    </div>
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || cargandoFicha) return;
    if (errorFicha) {
      setFormError("No se cargó la ficha técnica: guardar ahora la dejaría vacía. Cierra y vuelve a abrir la unidad.");
      return;
    }
    if (!nombre.trim()) {
      setFormError("El nombre de la unidad es obligatorio.");
      return;
    }
    if (exigir && basicosFaltantes.length) {
      setFormError(`Faltan datos obligatorios: ${basicosFaltantes.join(", ")}.`);
      return;
    }
    const nombreGrupo = normalizarNombreGrupo(grupo);
    if (nombreGrupo.length > MAX_LARGO_NOMBRE_GRUPO) {
      setFormError(`El nombre del grupo no puede pasar de ${MAX_LARGO_NOMBRE_GRUPO} caracteres.`);
      return;
    }
    const camposTipo: Record<string, string> = {};
    for (const c of camposDeTipo(tipoActivo)) {
      const v = campos[c.key]?.trim();
      if (v) camposTipo[c.key] = v;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSave(
        {
          tipoActivo,
          nombre: nombre.trim(),
          numero: extraerNumero(nombre),
          estado,
          grupo: nombreGrupo || null,
          rfid: rfid.trim() || null,
          idExterno: idExterno.trim() || null,
          requiereRevision,
          notaRevision: requiereRevision ? notaRevision.trim() || null : null,
        },
        camposTipo
      );
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo guardar la unidad.");
    } finally {
      setSaving(false);
    }
  };

  const marca = (obligatorio: boolean) => (exigir && obligatorio ? " *" : "");

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl m-4 max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 hoja:m-0 hoja:flex hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card rounded-t-xl z-10 movil:px-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <Barcode className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                {isEdit ? "Editar unidad" : "Nueva unidad"}
              </h2>
              {exigir && (
                <p className="text-[11px] text-muted-foreground">Los campos con * son obligatorios.</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="hoja:flex hoja:flex-1 hoja:flex-col">
          <div className="px-6 py-5 space-y-6 hoja:flex-1 movil:px-4">
            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-wide text-foreground mb-2">
                Identificación
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Tipo de activo{marca(true)}</label>
                  <select
                    className={selectClass}
                    value={tipoActivo}
                    onChange={(e) => cambiarTipo(e.target.value as TipoActivo)}
                  >
                    {TIPOS_ACTIVO.map((t) => (
                      <option key={t} value={t}>{TIPO_ACTIVO_LABELS[t]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Estado</label>
                  <select
                    className={selectClass}
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as UnidadEstado)}
                  >
                    {(Object.keys(UNIDAD_ESTADO_LABELS) as UnidadEstado[]).map((s) => (
                      <option key={s} value={s}>{UNIDAD_ESTADO_LABELS[s]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>Nombre / Referencia *</label>
                <input
                  className={inputClass}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: 12 Maxlin 15 PMXK"
                  autoFocus
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  El número consecutivo se extrae automáticamente del nombre.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Grupo{marca(true)}</label>
                  {grupoNuevo ? (
                    <div className="flex gap-1.5">
                      <input
                        className={inputClass}
                        value={grupo}
                        onChange={(e) => setGrupo(e.target.value)}
                        placeholder="Ej: 46 Grupo"
                        maxLength={MAX_LARGO_NOMBRE_GRUPO}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setGrupoNuevo(false);
                          setGrupo(unidad?.grupo || "");
                        }}
                        title="Elegir un grupo existente"
                        aria-label="Elegir un grupo existente"
                        className="px-2 rounded-md border border-input text-muted-foreground hover:bg-muted cursor-pointer pointer-coarse:px-3.5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <select
                      className={selectClass}
                      value={grupo}
                      onChange={(e) => {
                        if (e.target.value === NUEVO_GRUPO) {
                          setGrupoNuevo(true);
                          setGrupo("");
                        } else {
                          setGrupo(e.target.value);
                        }
                      }}
                    >
                      <option value="">Sin grupo</option>
                      {grupo && !gruposExistentes.includes(grupo) && <option value={grupo}>{grupo}</option>}
                      {gruposExistentes.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                      <option value={NUEVO_GRUPO}>+ Crear grupo nuevo…</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className={labelClass}>RFID{marca(true)}</label>
                  <input
                    className={inputClass}
                    value={rfid}
                    onChange={(e) => setRfid(e.target.value)}
                    placeholder="Ej: 53d8232d"
                  />
                </div>
                <div>
                  <label className={labelClass}>ID externo (trazabilidad)</label>
                  <input
                    className={inputClass}
                    value={idExterno}
                    onChange={(e) => setIdExterno(e.target.value)}
                    placeholder="ID del sistema de origen"
                  />
                </div>
              </div>
            </fieldset>

            {cargandoFicha ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                Cargando ficha técnica…
              </div>
            ) : errorFicha ? (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive">{errorFicha}</p>
              </div>
            ) : (
              <>
                {sugerenciasTipo && (modelosVisibles.length > 0 || otrasUnidades.length > 0) && (
                  <AyudaCopiarFicha
                    esEdicion={isEdit}
                    modelos={modelosVisibles}
                    clavePropia={clavePropia}
                    otrasUnidades={otrasUnidades}
                    copia={copia}
                    onCopiarModelo={copiarModelo}
                    onCopiarUnidad={copiarUnidad}
                    onDeshacer={deshacerCopia}
                  />
                )}
                {secciones.map((s) => {
                  if (!s.tipos) {
                    return (
                      <fieldset key={s.id} className="space-y-3">
                        <legend className="text-xs font-semibold uppercase tracking-wide text-foreground mb-2">
                          {s.titulo}
                        </legend>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{s.campos.map(renderCampo)}</div>
                      </fieldset>
                    );
                  }
                  const plegada = !!plegadas[s.id];
                  const llenos = s.campos.filter((c) => campos[c.key]?.trim()).length;
                  const conCopia = s.campos.some((c) => marcas[c.key] === "copiado");
                  return (
                    <section key={s.id} className="rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => setPlegadas((p) => ({ ...p, [s.id]: !plegada }))}
                        aria-expanded={!plegada}
                        className="w-full flex items-center gap-2 px-3.5 py-3 text-left cursor-pointer hover:bg-muted/50 rounded-lg pointer-coarse:min-h-11"
                      >
                        <ChevronRight
                          className={cn("w-4 h-4 shrink-0 text-muted-foreground transition-transform", !plegada && "rotate-90")}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold uppercase tracking-wide text-foreground">
                            {s.titulo}
                          </span>
                          <span className="block text-xs text-muted-foreground mt-0.5">
                            {llenos} de {s.campos.length} {s.campos.length === 1 ? "campo lleno" : "campos llenos"}
                            {conCopia && copia ? ` · copiados de «${copia.fuenteNombre}»` : ""}
                          </span>
                        </span>
                        {conCopia && (
                          <EtiquetaMarca
                            marca="copiado"
                            className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] dark:bg-sky-900/60 movil:hidden"
                          />
                        )}
                        <span className="shrink-0 text-xs font-medium text-foreground">
                          {plegada ? "Ver / editar" : "Ocultar"}
                        </span>
                      </button>
                      {!plegada && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-3.5 pb-3.5">{s.campos.map(renderCampo)}</div>
                      )}
                    </section>
                  );
                })}
              </>
            )}

            <div className="rounded-lg border border-border p-3 space-y-2">
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer pointer-coarse:min-h-11">
                <input
                  type="checkbox"
                  checked={requiereRevision}
                  onChange={(e) => setRequiereRevision(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                Requiere revisión
              </label>
              {requiereRevision && (
                <textarea
                  className={textareaClass}
                  value={notaRevision}
                  onChange={(e) => setNotaRevision(e.target.value)}
                  placeholder="¿Qué hay que revisar de esta unidad?"
                />
              )}
            </div>

            {isEdit && !cargandoFicha && !errorFicha && basicosFaltantes.length > 0 && (
              <div className="flex items-start gap-2 p-3 rounded-lg border border-amber-300/60 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700/50">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  A esta unidad le faltan datos básicos: {basicosFaltantes.join(", ")}. Puedes guardar igual.
                </p>
              </div>
            )}

            {formError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive">{formError}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border sticky bottom-0 bg-card rounded-b-xl movil:px-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || cargandoFicha}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? "Guardar cambios" : "Crear unidad"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
