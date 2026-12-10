"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, EyeOff, Loader2, Plus, Save, Trash2,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import {
  COLOR_FORMULARIO_UI, COLORES_FORMULARIO, LIMITES, TIPO_CAMPO_UI, TIPOS_CAMPO, TIPOS_CON_OPCIONES,
  type ColorFormulario, type Formulario, type TipoCampo,
} from "@/lib/pqrs/tipos";
import { esIconoPqrs, type IconoPqrs } from "@/lib/pqrs/iconos";
import { inputClass, selectClass, textareaClass } from "../../agendaLogistica/inventario/components/formStyles";
import {
  botonIcono, botonPrimario, botonSecundario, botonSecundarioCompacto, etiquetaClass,
} from "../../agendaLogistica/rutas/components/ui";
import type { FormularioPayload } from "../hooks/usePqrs";
import IconoPqrsSvg from "./IconoPqrs";
import SelectorIcono from "./SelectorIcono";
import Interruptor from "./Interruptor";
import VistaPrevia, { type CampoPrevia } from "./VistaPrevia";

interface CampoBorrador extends CampoPrevia {
  id: number | null;
  opcionesTexto: string;
  marcaUrgente: boolean;
}

interface Borrador {
  nombre: string;
  descripcion: string;
  icono: IconoPqrs | null;
  color: ColorFormulario;
  permiteAnonimo: boolean;
  activo: boolean;
  campos: CampoBorrador[];
}

const chipMini = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1";


let secuencia = 0;
const nuevoUid = () => `c${Date.now().toString(36)}_${secuencia++}`;

function lineas(texto: string): string[] {
  return [...new Set(texto.split("\n").map((l) => l.trim()).filter(Boolean))];
}

function aBorrador(f: Formulario | null): Borrador {
  if (!f) {
    return {
      nombre: "",
      descripcion: "",
      icono: "message-square",
      color: "azul",
      permiteAnonimo: true,
      activo: true,
      campos: [campoVacio("parrafo", "Cuéntanos", true)],
    };
  }
  return {
    nombre: f.nombre,
    descripcion: f.descripcion ?? "",
    icono: esIconoPqrs(f.icono) ? f.icono : null,
    color: f.color,
    permiteAnonimo: f.permiteAnonimo,
    activo: f.activo,
    campos: f.campos.map((c) => ({
      uid: `id${c.id}`,
      id: c.id,
      etiqueta: c.etiqueta,
      icono: esIconoPqrs(c.icono) ? c.icono : null,
      tipo: c.tipo,
      placeholder: c.placeholder,
      ayuda: c.ayuda,
      opciones: c.opciones,
      opcionesTexto: c.opciones.join("\n"),
      requerido: c.requerido,
      ocultarAnonimo: c.ocultarAnonimo,
      marcaUrgente: c.marcaUrgente,
      activo: c.activo,
    })),
  };
}

function campoVacio(tipo: TipoCampo = "texto", etiqueta = "", requerido = false): CampoBorrador {
  return {
    uid: nuevoUid(),
    id: null,
    etiqueta,
    icono: null,
    tipo,
    placeholder: null,
    ayuda: null,
    opciones: [],
    opcionesTexto: "",
    requerido,
    ocultarAnonimo: false,
    marcaUrgente: false,
    activo: true,
  };
}

function aPayload(b: Borrador): FormularioPayload {
  return {
    nombre: b.nombre.trim(),
    descripcion: b.descripcion.trim() || null,
    icono: b.icono,
    color: b.color,
    permiteAnonimo: b.permiteAnonimo,
    activo: b.activo,
    campos: b.campos.map((c) => ({
      id: c.id,
      etiqueta: c.etiqueta.trim(),
      icono: esIconoPqrs(c.icono) ? c.icono : null,
      tipo: c.tipo,
      placeholder: c.placeholder?.trim() || null,
      ayuda: c.ayuda?.trim() || null,
      opciones: TIPOS_CON_OPCIONES.includes(c.tipo) ? lineas(c.opcionesTexto) : [],
      requerido: c.requerido,
      ocultarAnonimo: c.ocultarAnonimo,
      marcaUrgente: c.tipo === "si_no" && c.marcaUrgente,
      activo: c.activo,
    })),
  };
}

function primerProblema(b: Borrador): { mensaje: string; uid?: string } | null {
  if (!b.nombre.trim()) return { mensaje: "Ponle un nombre al formulario." };
  if (b.campos.length === 0) return { mensaje: "Agrega al menos un campo." };
  if (b.activo && !b.campos.some((c) => c.activo)) {
    return { mensaje: "Un formulario activo necesita al menos un campo visible." };
  }
  for (const c of b.campos) {
    if (!c.etiqueta.trim()) return { mensaje: "Hay un campo sin pregunta o etiqueta.", uid: c.uid };
    if (TIPOS_CON_OPCIONES.includes(c.tipo) && lineas(c.opcionesTexto).length < 2) {
      return { mensaje: `«${c.etiqueta}» necesita al menos dos opciones.`, uid: c.uid };
    }
  }
  return null;
}

export default function EditorFormulario({
  formulario,
  todos,
  onGuardar,
  onCerrar,
}: {
  formulario: Formulario | null;
  todos: Formulario[];
  onGuardar: (payload: FormularioPayload, id: number | null) => Promise<Formulario>;
  onCerrar: () => void;
}) {
  const { toast } = useToast();
  const inicial = useRef(aBorrador(formulario));
  const id = formulario?.id ?? "nuevo";
  const [b, setB] = useEstadoSesion<Borrador>(`formularios:borrador:${id}`, inicial.current);
  const [abiertos, setAbiertos] = useEstadoSesion<Set<string>>(
    `formularios:abiertos:${id}`,
    () => new Set(formulario ? [] : inicial.current.campos.map((c) => c.uid))
  );
  const [guardando, setGuardando] = useState(false);
  const [problemaUid, setProblemaUid] = useState<string | null>(null);

  const sucio = useMemo(
    () => JSON.stringify(aPayload(b)) !== JSON.stringify(aPayload(inicial.current)),
    [b]
  );

  const set = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB((p) => ({ ...p, [k]: v }));

  const setCampo = (uid: string, cambios: Partial<CampoBorrador>) =>
    setB((p) => ({ ...p, campos: p.campos.map((c) => (c.uid === uid ? { ...c, ...cambios } : c)) }));

  const mover = (uid: string, delta: -1 | 1) =>
    setB((p) => {
      const i = p.campos.findIndex((c) => c.uid === uid);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= p.campos.length) return p;
      const campos = [...p.campos];
      [campos[i], campos[j]] = [campos[j], campos[i]];
      return { ...p, campos };
    });

  const quitar = (uid: string) => setB((p) => ({ ...p, campos: p.campos.filter((c) => c.uid !== uid) }));

  const duplicar = (uid: string) => {
    const original = b.campos.find((c) => c.uid === uid);
    if (!original) return;
    const copia = { ...original, uid: nuevoUid(), id: null, etiqueta: `${original.etiqueta} (copia)` };
    setB((p) => {
      const campos = [...p.campos];
      campos.splice(campos.findIndex((c) => c.uid === uid) + 1, 0, copia);
      return { ...p, campos };
    });
    setAbiertos((a) => new Set(a).add(copia.uid));
  };

  const agregar = () => {
    const c = campoVacio();
    setB((p) => ({ ...p, campos: [...p.campos, c] }));
    setAbiertos((a) => new Set(a).add(c.uid));
    requestAnimationFrame(() => document.getElementById(`etq-${c.uid}`)?.focus());
  };

  const alternar = (uid: string) =>
    setAbiertos((a) => {
      const n = new Set(a);
      if (n.has(uid)) n.delete(uid);
      else n.add(uid);
      return n;
    });

  const cerrar = () => {
    if (sucio && !window.confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) return;
    onCerrar();
  };

  const guardar = async () => {
    const problema = primerProblema(b);
    if (problema) {
      if (problema.uid) {
        setAbiertos((a) => new Set(a).add(problema.uid!));
        setProblemaUid(problema.uid);
        requestAnimationFrame(() =>
          document.getElementById(`campo-${problema.uid}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
        );
      }
      toast({ variant: "destructive", title: "Revisa el formulario", description: problema.mensaje });
      return;
    }
    setProblemaUid(null);
    setGuardando(true);
    try {
      const guardado = await onGuardar(aPayload(b), formulario?.id ?? null);
      toast({
        variant: "success",
        title: formulario ? "Formulario actualizado" : "Formulario creado",
        description: guardado.activo
          ? "Los prestadores ya lo ven con estos cambios."
          : "Quedó guardado pero inactivo: los prestadores no lo ven.",
      });
      onCerrar();
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo guardar", description: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const motivos = useMemo(() => {
    const lista = todos
      .filter((f) => f.activo && f.id !== formulario?.id)
      .map((f) => ({ key: String(f.id), nombre: f.nombre, icono: f.icono, color: f.color, orden: f.orden }));
    const propio = { key: "este", nombre: b.nombre, icono: b.icono, color: b.color, orden: formulario?.orden ?? Infinity };
    return [...lista, propio].sort((x, y) => x.orden - y.orden);
  }, [todos, formulario, b.nombre, b.icono, b.color]);

  const camposPrevia = useMemo(
    () => b.campos.map((c) => ({ ...c, opciones: lineas(c.opcionesTexto) })),
    [b.campos]
  );

  return (
    <div className="space-y-4 movil-md:pb-[calc(8rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={cerrar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Volver a formularios" title="Volver a formularios">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-foreground truncate">
              {formulario ? `Editar «${formulario.nombre}»` : "Nuevo formulario"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {formulario && formulario.totalEnvios > 0
                ? `Tiene ${formulario.totalEnvios} envío${formulario.totalEnvios === 1 ? "" : "s"}. Los envíos guardan su copia: cambiar o quitar campos no los altera.`
                : "Los cambios se aplican en Prestadores apenas guardas."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 movil-md:fixed movil-md:inset-x-0 movil-md:bottom-0 movil-md:z-30 movil-md:flex-wrap movil-md:justify-end movil-md:border-t movil-md:border-border movil-md:bg-card movil-md:px-4 movil-md:pt-3 movil-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] movil-md:shadow-lg">
          {sucio && <span className="text-[13px] text-amber-700 dark:text-amber-300 movil-md:mr-auto">Cambios sin guardar</span>}
          <button type="button" onClick={cerrar} className={`${botonSecundario} pointer-coarse:h-11`}>Cancelar</button>
          <button type="button" onClick={guardar} disabled={guardando || (!sucio && !!formulario)} className={`${botonPrimario} pointer-coarse:h-11`}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar cambios
          </button>
        </div>
      </div>

      <div className="@container">
        <div className="grid gap-6 @min-[60rem]:grid-cols-[minmax(0,1fr)_23rem] items-start">
          <div className="space-y-6 min-w-0">
            <section className="rounded-xl border border-border bg-card p-5 space-y-4">
              <h3 className="text-base font-semibold text-foreground">Motivo</h3>
              <div>
                <label className={etiquetaClass} htmlFor="f-nombre">Nombre</label>
                <input
                  id="f-nombre"
                  value={b.nombre}
                  onChange={(e) => set("nombre", e.target.value)}
                  maxLength={LIMITES.nombreFormulario}
                  className={inputClass}
                  placeholder="Ej.: Queja, Sugerencia, Reconocimiento"
                />
              </div>
              <SelectorIcono
                id="f-icono"
                valor={b.icono}
                onCambio={(icono) => set("icono", icono)}
                permitirNinguno={false}
              />
              <div>
                <label className={etiquetaClass} htmlFor="f-desc">Descripción <span className="font-normal text-muted-foreground">(opcional, solo para el equipo)</span></label>
                <input
                  id="f-desc"
                  value={b.descripcion}
                  onChange={(e) => set("descripcion", e.target.value)}
                  maxLength={LIMITES.descripcionFormulario}
                  className={inputClass}
                  placeholder="Para qué sirve este motivo"
                />
              </div>
              <div>
                <span className={etiquetaClass}>Color en la bandeja</span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color en la bandeja">
                  {COLORES_FORMULARIO.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={b.color === c}
                      onClick={() => set("color", c)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm cursor-pointer ${
                        b.color === c ? "border-foreground/40 bg-muted font-medium" : "border-border hover:bg-muted"
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${COLOR_FORMULARIO_UI[c].punto}`} />
                      {COLOR_FORMULARIO_UI[c].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 @min-[40rem]:grid-cols-2">
                <Interruptor
                  checked={b.activo}
                  onChange={(v) => set("activo", v)}
                  titulo="Activo"
                  detalle="Los prestadores lo ven como opción de motivo."
                />
                <Interruptor
                  checked={b.permiteAnonimo}
                  onChange={(v) => set("permiteAnonimo", v)}
                  titulo="Permite enviar anónimo"
                  detalle="La persona decide si va con su nombre o sin él."
                />
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Campos</h3>
                  <p className="text-sm text-muted-foreground">En el orden en que los verá la persona.</p>
                </div>
                <button type="button" onClick={agregar} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
                  <Plus className="h-4 w-4" />
                  Agregar campo
                </button>
              </div>

              {b.campos.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center text-sm text-muted-foreground">
                  Sin campos. Agrega al menos uno.
                </div>
              )}

              <ol className="space-y-2.5">
                {b.campos.map((c, i) => (
                  <EditorCampo
                    key={c.uid}
                    campo={c}
                    posicion={i}
                    total={b.campos.length}
                    abierto={abiertos.has(c.uid)}
                    conProblema={problemaUid === c.uid}
                    permiteAnonimo={b.permiteAnonimo}
                    onAlternar={() => alternar(c.uid)}
                    onCambio={(cambios) => setCampo(c.uid, cambios)}
                    onMover={(d) => mover(c.uid, d)}
                    onDuplicar={() => duplicar(c.uid)}
                    onQuitar={() => quitar(c.uid)}
                  />
                ))}
              </ol>

              {b.campos.length > 0 && b.campos.length < LIMITES.camposPorFormulario && (
                <button
                  type="button"
                  onClick={agregar}
                  className="w-full rounded-xl border border-dashed border-border py-3 text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground cursor-pointer"
                >
                  <Plus className="mr-1 inline h-4 w-4" />
                  Agregar otro campo
                </button>
              )}
            </section>
          </div>

          <aside className="@min-[60rem]:sticky @min-[60rem]:top-6 space-y-2 cajon:top-22!">
            <p className="text-center text-[13px] font-medium text-muted-foreground">
              Vista previa · así lo ve el prestador
            </p>
            <VistaPrevia
              motivos={motivos}
              motivoActivo="este"
              permiteAnonimo={b.permiteAnonimo}
              campos={camposPrevia}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}

function EditorCampo({
  campo: c, posicion, total, abierto, conProblema, permiteAnonimo,
  onAlternar, onCambio, onMover, onDuplicar, onQuitar,
}: {
  campo: CampoBorrador;
  posicion: number;
  total: number;
  abierto: boolean;
  conProblema: boolean;
  permiteAnonimo: boolean;
  onAlternar: () => void;
  onCambio: (cambios: Partial<CampoBorrador>) => void;
  onMover: (delta: -1 | 1) => void;
  onDuplicar: () => void;
  onQuitar: () => void;
}) {
  const conOpciones = TIPOS_CON_OPCIONES.includes(c.tipo);
  const idBase = c.uid;

  const confirmarQuitar = () => {
    const nombre = c.etiqueta.trim() || "este campo";
    const aviso = c.id ? " Los envíos que ya lo respondieron conservan su respuesta." : "";
    if (window.confirm(`¿Quitar «${nombre}»?${aviso}`)) onQuitar();
  };

  return (
    <li
      id={`campo-${c.uid}`}
      className={`rounded-xl border bg-card shadow-sm ${conProblema ? "border-red-400 ring-2 ring-red-400/30" : "border-border"} ${c.activo ? "" : "opacity-70"}`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={abierto}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="w-6 flex-shrink-0 text-center text-[13px] font-medium text-muted-foreground tabular-nums">{posicion + 1}</span>
          <span className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md bg-muted text-muted-foreground" aria-hidden>
            {c.icono ? <IconoPqrsSvg nombre={c.icono} className="h-4 w-4" /> : <span className="text-xs">·</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">
              {c.etiqueta || <span className="text-muted-foreground italic">Pregunta sin título</span>}
            </span>
            <span className="mt-0.5 flex flex-wrap gap-1">
              <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>{TIPO_CAMPO_UI[c.tipo].label}</span>
              {c.requerido && <span className={`${chipMini} bg-red-500/10 text-red-700 dark:text-red-300 ring-red-400/30`}>Obligatorio</span>}
              {c.ocultarAnonimo && permiteAnonimo && (
                <span className={`${chipMini} bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-400/30`}>
                  <EyeOff className="h-3 w-3" />
                  No se pide si es anónimo
                </span>
              )}
              {c.tipo === "si_no" && c.marcaUrgente && (
                <span className={`${chipMini} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/30`}>“Sí” = urgente</span>
              )}
              {!c.activo && <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>Oculto</span>}
            </span>
          </span>
          <ChevronDown className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
        </button>
        <div className="flex flex-shrink-0 items-center">
          <button type="button" onClick={() => onMover(-1)} disabled={posicion === 0} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Subir campo" title="Subir">
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => onMover(1)} disabled={posicion === total - 1} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Bajar campo" title="Bajar">
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={onDuplicar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Duplicar campo" title="Duplicar">
            <Copy className="h-4 w-4" />
          </button>
          <button type="button" onClick={confirmarQuitar} className={botonIcono + " hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11"} aria-label="Quitar campo" title="Quitar">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {abierto && (
        <div className="border-t border-border px-5 py-4 space-y-4">
          <div>
            <label className={etiquetaClass} htmlFor={`etq-${idBase}`}>Pregunta o etiqueta</label>
            <input
              id={`etq-${idBase}`}
              value={c.etiqueta}
              onChange={(e) => onCambio({ etiqueta: e.target.value })}
              maxLength={LIMITES.etiqueta}
              className={inputClass}
              placeholder="Ej.: ¿Dónde ocurrió?"
            />
          </div>
          <SelectorIcono
            id={`ico-${idBase}`}
            valor={esIconoPqrs(c.icono) ? c.icono : null}
            onCambio={(icono) => onCambio({ icono })}
          />

          <div className="grid gap-4 @min-[40rem]:grid-cols-2">
            <div>
              <label className={etiquetaClass} htmlFor={`tipo-${idBase}`}>Tipo de respuesta</label>
              <select
                id={`tipo-${idBase}`}
                value={c.tipo}
                onChange={(e) => onCambio({ tipo: e.target.value as TipoCampo })}
                className={selectClass}
              >
                {TIPOS_CAMPO.map((t) => (
                  <option key={t} value={t}>{TIPO_CAMPO_UI[t].label}</option>
                ))}
              </select>
              <p className="mt-1 text-[13px] text-muted-foreground">{TIPO_CAMPO_UI[c.tipo].ayuda}</p>
            </div>
            {c.tipo !== "si_no" && c.tipo !== "opciones" && c.tipo !== "fecha" && (
              <div>
                <label className={etiquetaClass} htmlFor={`ph-${idBase}`}>
                  {c.tipo === "seleccion" ? "Texto antes de elegir" : "Texto de ejemplo"}
                </label>
                <input
                  id={`ph-${idBase}`}
                  value={c.placeholder ?? ""}
                  onChange={(e) => onCambio({ placeholder: e.target.value || null })}
                  maxLength={LIMITES.placeholder}
                  className={inputClass}
                  placeholder={c.tipo === "seleccion" ? "Selecciona una opción" : "Ej.: Incluye los detalles relevantes."}
                />
              </div>
            )}
          </div>

          {conOpciones && (
            <div>
              <label className={etiquetaClass} htmlFor={`op-${idBase}`}>
                Opciones <span className="font-normal text-muted-foreground">(una por línea)</span>
              </label>
              <textarea
                id={`op-${idBase}`}
                value={c.opcionesTexto}
                onChange={(e) => onCambio({ opcionesTexto: e.target.value })}
                rows={Math.min(8, Math.max(3, c.opcionesTexto.split("\n").length + 1))}
                className={textareaClass}
                placeholder={"En asamblea\nEn la oficina\nOtro"}
              />
              <p className="mt-1 text-[13px] text-muted-foreground">
                {lineas(c.opcionesTexto).length} {lineas(c.opcionesTexto).length === 1 ? "opción" : "opciones"}. Las repetidas y las líneas vacías se ignoran.
              </p>
            </div>
          )}

          <div>
            <label className={etiquetaClass} htmlFor={`ay-${idBase}`}>
              Ayuda <span className="font-normal text-muted-foreground">(opcional, aparece debajo de la pregunta)</span>
            </label>
            <input
              id={`ay-${idBase}`}
              value={c.ayuda ?? ""}
              onChange={(e) => onCambio({ ayuda: e.target.value || null })}
              maxLength={LIMITES.ayuda}
              className={inputClass}
            />
          </div>

          <div className="grid gap-3 @min-[40rem]:grid-cols-2">
            <Interruptor
              checked={c.requerido}
              onChange={(v) => onCambio({ requerido: v })}
              titulo="Obligatorio"
              detalle="No deja enviar sin responderlo."
            />
            <Interruptor
              checked={c.activo}
              onChange={(v) => onCambio({ activo: v })}
              titulo="Visible"
              detalle="Apágalo para esconderlo sin borrarlo."
            />
            {permiteAnonimo && (
              <Interruptor
                checked={c.ocultarAnonimo}
                onChange={(v) => onCambio({ ocultarAnonimo: v })}
                titulo="No pedirlo si es anónimo"
                detalle="Para datos que delatan a la persona, como su correo."
              />
            )}
            {c.tipo === "si_no" && (
              <Interruptor
                checked={c.marcaUrgente}
                onChange={(v) => onCambio({ marcaUrgente: v })}
                titulo="“Sí” lo marca urgente"
                detalle="Aparece destacado y se puede filtrar en la bandeja."
              />
            )}
          </div>
        </div>
      )}
    </li>
  );
}
