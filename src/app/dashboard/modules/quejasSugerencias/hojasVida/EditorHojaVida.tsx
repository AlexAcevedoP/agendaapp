"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, FileText, Heading, ImagePlus, Loader2, Lock, Plus, RotateCcw,
  Save, Smartphone, Trash2,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { LOGO_CLASE_ALPHA, LOGO_SISTEVOT } from "@/lib/hojas-vida/logos";
import {
  LIMITES_HV, PRELLENADO_HV_UI, PRELLENADOS_HV, TIPO_CAMPO_HV_UI, TIPOS_CAMPO_HV, TIPOS_CON_LISTA_HV,
  type CampoHv, type EstiloTextoFijo, type FormularioHv, type PrellenadoHv, type TipoCampoHv,
} from "@/lib/hojas-vida/tipos";
import { inputClass, selectClass, textareaClass } from "../../agendaLogistica/inventario/components/formStyles";
import {
  botonIcono, botonPrimario, botonSecundario, botonSecundarioCompacto, etiquetaClass,
} from "../../agendaLogistica/rutas/components/ui";
import Interruptor from "../components/Interruptor";
import { logoDesdeArchivo } from "./imagenes";
import type { FormularioHvPayload } from "./useHojasVida";
import VistaPreviaCelular from "./VistaPreviaCelular";
import VistaPreviaPdf from "./VistaPreviaPdf";

interface CampoBorrador extends Omit<CampoHv, "id" | "orden"> {
  uid: string;
  id: number | null;
  opcionesTexto: string;
}

interface Borrador {
  titulo: string;
  descripcion: string;
  logoIzquierdo: string | null;
  logoDerecho: string | null;
  activo: boolean;
  campos: CampoBorrador[];
}

const chipMini = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1";

let secuencia = 0;
const nuevoUid = () => `h${Date.now().toString(36)}_${secuencia++}`;
const lineas = (t: string) => [...new Set(t.split("\n").map((l) => l.trim()).filter(Boolean))];
const esPregunta = (t: TipoCampoHv) => t !== "seccion" && t !== "texto_fijo";
const admiteMedio = (t: TipoCampoHv) => esPregunta(t) && t !== "matriz_si_no" && t !== "parrafo";
const admitePlaceholder = (t: TipoCampoHv) => ["texto", "parrafo", "numero", "telefono", "correo", "seleccion"].includes(t);

function campoVacio(tipo: TipoCampoHv = "texto"): CampoBorrador {
  return {
    uid: nuevoUid(),
    id: null,
    clave: "",
    tipo,
    etiqueta: tipo === "seccion" ? "Nueva sección" : "",
    ayuda: null,
    placeholder: null,
    opciones: [],
    opcionesTexto: "",
    requerido: esPregunta(tipo),
    ancho: "completo",
    prellenar: null,
    bloqueado: false,
    estilo: tipo === "texto_fijo" ? "nota" : null,
    maxFotos: 1,
    activo: true,
  };
}

function aBorrador(f: FormularioHv | null): Borrador {
  if (!f) {
    return {
      titulo: "",
      descripcion: "",
      logoIzquierdo: LOGO_CLASE_ALPHA,
      logoDerecho: LOGO_SISTEVOT,
      activo: true,
      campos: [
        { ...campoVacio("seccion"), etiqueta: "1. Datos de la asamblea" },
        { ...campoVacio("texto"), etiqueta: "Nombre de la unidad", prellenar: "unidad" },
        { ...campoVacio("numero"), etiqueta: "COT:", prellenar: "cot", bloqueado: true },
        { ...campoVacio("texto"), etiqueta: "Diligenciado por:", prellenar: "prestador" },
      ],
    };
  }
  return {
    titulo: f.titulo,
    descripcion: f.descripcion ?? "",
    logoIzquierdo: f.logoIzquierdo,
    logoDerecho: f.logoDerecho,
    activo: f.activo,
    campos: f.campos.map(({ orden: _o, ...c }) => ({ ...c, uid: `id${c.id}`, opcionesTexto: c.opciones.join("\n") })),
  };
}

function aPayload(b: Borrador): FormularioHvPayload {
  return {
    titulo: b.titulo.trim(),
    descripcion: b.descripcion.trim() || null,
    logoIzquierdo: b.logoIzquierdo,
    logoDerecho: b.logoDerecho,
    activo: b.activo,
    campos: b.campos.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      etiqueta: c.etiqueta.trim(),
      ayuda: c.ayuda?.trim() || null,
      placeholder: admitePlaceholder(c.tipo) ? c.placeholder?.trim() || null : null,
      opciones: TIPOS_CON_LISTA_HV.includes(c.tipo) ? lineas(c.opcionesTexto) : [],
      requerido: esPregunta(c.tipo) && c.requerido,
      ancho: admiteMedio(c.tipo) ? c.ancho : "completo",
      prellenar: esPregunta(c.tipo) ? c.prellenar : null,
      bloqueado: esPregunta(c.tipo) && c.prellenar !== null && c.bloqueado,
      estilo: c.tipo === "texto_fijo" ? c.estilo ?? "nota" : null,
      maxFotos: c.tipo === "imagen" ? c.maxFotos : 1,
      activo: c.activo,
    })),
  };
}

function primerProblema(b: Borrador): { mensaje: string; uid?: string } | null {
  if (!b.titulo.trim()) return { mensaje: "Ponle un título a la hoja de vida." };
  if (b.activo && !b.campos.some((c) => c.activo && esPregunta(c.tipo))) {
    return { mensaje: "Una hoja de vida activa necesita al menos una pregunta visible." };
  }
  for (const c of b.campos) {
    if (!c.etiqueta.trim()) return { mensaje: "Hay un campo sin texto.", uid: c.uid };
    const n = lineas(c.opcionesTexto).length;
    if (c.tipo === "matriz_si_no" && n < 1) return { mensaje: `«${c.etiqueta}» necesita al menos una fila.`, uid: c.uid };
    if ((c.tipo === "opciones" || c.tipo === "seleccion") && n < 2) return { mensaje: `«${c.etiqueta}» necesita al menos dos opciones.`, uid: c.uid };
  }
  return null;
}

function aCamposPrevia(b: Borrador): CampoHv[] {
  return b.campos.map((c, i) => ({
    ...c,
    id: c.id ?? -(i + 1),
    clave: c.clave || c.uid,
    orden: i,
    opciones: lineas(c.opcionesTexto),
    ancho: admiteMedio(c.tipo) ? c.ancho : "completo",
  }));
}

export default function EditorHojaVida({
  formulario,
  onGuardar,
  onCerrar,
}: {
  formulario: FormularioHv | null;
  onGuardar: (payload: FormularioHvPayload, id: number | null) => Promise<FormularioHv>;
  onCerrar: () => void;
}) {
  const { toast } = useToast();
  const inicial = useRef(aBorrador(formulario));
  const id = formulario?.id ?? "nueva";
  const [b, setB] = useEstadoSesion<Borrador>(`hojasVida:borrador:${id}`, inicial.current);
  const [abiertos, setAbiertos] = useEstadoSesion<Set<string>>(`hojasVida:abiertos:${id}`, () => new Set());
  const [guardando, setGuardando] = useState(false);
  const [problemaUid, setProblemaUid] = useState<string | null>(null);
  const [vista, setVista] = useEstadoSesion<"pdf" | "celular">("hojasVida:vistaPrevia", "pdf");

  const sucio = useMemo(() => JSON.stringify(aPayload(b)) !== JSON.stringify(aPayload(inicial.current)), [b]);
  const camposPrevia = useMemo(() => aCamposPrevia(b), [b]);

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
    const copia = { ...original, uid: nuevoUid(), id: null, clave: "", etiqueta: `${original.etiqueta} (copia)`, prellenar: original.prellenar === "cot" ? null : original.prellenar };
    setB((p) => {
      const campos = [...p.campos];
      campos.splice(campos.findIndex((c) => c.uid === uid) + 1, 0, copia);
      return { ...p, campos };
    });
    setAbiertos((a) => new Set(a).add(copia.uid));
  };
  const agregar = (tipo: TipoCampoHv) => {
    const c = campoVacio(tipo);
    setB((p) => ({ ...p, campos: [...p.campos, c] }));
    setAbiertos((a) => new Set(a).add(c.uid));
    requestAnimationFrame(() => document.getElementById(`hv-etq-${c.uid}`)?.focus());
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
        requestAnimationFrame(() => document.getElementById(`hv-campo-${problema.uid}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
      }
      toast({ variant: "destructive", title: "Revisa la hoja de vida", description: problema.mensaje });
      return;
    }
    setProblemaUid(null);
    setGuardando(true);
    try {
      const g = await onGuardar(aPayload(b), formulario?.id ?? null);
      toast({
        variant: "success",
        title: formulario ? "Hoja de vida actualizada" : "Hoja de vida creada",
        description: g.activo ? "Los prestadores ya la ven con estos cambios." : "Quedó guardada pero inactiva: los prestadores no la ven.",
      });
      onCerrar();
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo guardar", description: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6 movil-md:pb-[calc(8rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={cerrar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Volver a hojas de vida" title="Volver">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-foreground">
              {formulario ? `Editar «${formulario.titulo}»` : "Nueva hoja de vida"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {formulario && formulario.totalEnvios > 0
                ? `Se ha diligenciado ${formulario.totalEnvios} ${formulario.totalEnvios === 1 ? "vez" : "veces"}. Esos PDF no cambian; lo nuevo aplica a las siguientes.`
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
        <div className="grid items-start gap-6 @min-[64rem]:grid-cols-[minmax(0,1fr)_30rem]">
          <div className="min-w-0 space-y-6">
            <section className="space-y-4 rounded-xl border border-border bg-card p-5">
              <h3 className="text-base font-semibold text-foreground">Encabezado</h3>
              <div>
                <label className={etiquetaClass} htmlFor="hv-titulo">Título <span className="font-normal text-muted-foreground">(va en el formulario y en el PDF)</span></label>
                <input id="hv-titulo" value={b.titulo} onChange={(e) => set("titulo", e.target.value)} maxLength={LIMITES_HV.titulo} className={inputClass} placeholder="Ej.: Hoja de vida Registro 2026" />
              </div>

              <div>
                <span className={etiquetaClass}>Logos del encabezado</span>
                <div className="grid gap-3 @min-[40rem]:grid-cols-2">
                  <EditorLogo
                    titulo="Izquierdo"
                    valor={b.logoIzquierdo}
                    original={LOGO_CLASE_ALPHA}
                    onCambio={(v) => set("logoIzquierdo", v)}
                    onError={(m) => toast({ variant: "destructive", title: "No se pudo usar la imagen", description: m })}
                  />
                  <EditorLogo
                    titulo="Derecho"
                    valor={b.logoDerecho}
                    original={LOGO_SISTEVOT}
                    onCambio={(v) => set("logoDerecho", v)}
                    onError={(m) => toast({ variant: "destructive", title: "No se pudo usar la imagen", description: m })}
                  />
                </div>
              </div>

              <div>
                <label className={etiquetaClass} htmlFor="hv-desc">Descripción <span className="font-normal text-muted-foreground">(opcional, solo para el equipo)</span></label>
                <input id="hv-desc" value={b.descripcion} onChange={(e) => set("descripcion", e.target.value)} maxLength={LIMITES_HV.descripcion} className={inputClass} />
              </div>

              <Interruptor checked={b.activo} onChange={(v) => set("activo", v)} titulo="Activa" detalle="Los prestadores la pueden diligenciar." />
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Contenido</h3>
                  <p className="text-sm text-muted-foreground">Secciones, textos y preguntas, en el orden del formulario y del PDF.</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => agregar("seccion")} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
                    <Heading className="h-4 w-4" />
                    Sección
                  </button>
                  <button type="button" onClick={() => agregar("texto")} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
                    <Plus className="h-4 w-4" />
                    Pregunta
                  </button>
                </div>
              </div>

              <ol className="space-y-2">
                {b.campos.map((c, i) => (
                  <EditorCampoHv
                    key={c.uid}
                    campo={c}
                    posicion={i}
                    total={b.campos.length}
                    abierto={abiertos.has(c.uid)}
                    conProblema={problemaUid === c.uid}
                    onAlternar={() => alternar(c.uid)}
                    onCambio={(cambios) => setCampo(c.uid, cambios)}
                    onMover={(d) => mover(c.uid, d)}
                    onDuplicar={() => duplicar(c.uid)}
                    onQuitar={() => quitar(c.uid)}
                  />
                ))}
              </ol>

              {b.campos.length < LIMITES_HV.camposPorFormulario && (
                <button
                  type="button"
                  onClick={() => agregar("texto")}
                  className="w-full rounded-xl border border-dashed border-border py-3 text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground cursor-pointer"
                >
                  <Plus className="mr-1 inline h-4 w-4" />
                  Agregar otra pregunta
                </button>
              )}
            </section>
          </div>

          <aside className="space-y-3 @min-[64rem]:sticky @min-[64rem]:top-6 cajon:top-22!">
            <div className="inline-flex w-full items-center gap-1 rounded-lg border border-border bg-muted p-1" role="tablist" aria-label="Vista previa">
              {[
                { k: "pdf" as const, t: "PDF en informes", i: FileText },
                { k: "celular" as const, t: "Así lo ve el prestador", i: Smartphone },
              ].map((o) => (
                <button
                  key={o.k}
                  type="button"
                  role="tab"
                  aria-selected={vista === o.k}
                  onClick={() => setVista(o.k)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer pointer-coarse:min-h-11 ${vista === o.k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <o.i className="h-4 w-4" />
                  {o.t}
                </button>
              ))}
            </div>
            {vista === "pdf" ? (
              <VistaPreviaPdf titulo={b.titulo} logoIzquierdo={b.logoIzquierdo} logoDerecho={b.logoDerecho} campos={camposPrevia} />
            ) : (
              <VistaPreviaCelular titulo={b.titulo} logoIzquierdo={b.logoIzquierdo} logoDerecho={b.logoDerecho} campos={camposPrevia} />
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

function EditorLogo({
  titulo, valor, original, onCambio, onError,
}: {
  titulo: string;
  valor: string | null;
  original: string;
  onCambio: (v: string | null) => void;
  onError: (mensaje: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);

  const elegir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setCargando(true);
    try {
      onCambio(await logoDesdeArchivo(archivo));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setCargando(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-2 text-[13px] font-medium text-muted-foreground">{titulo}</p>
      <div className="grid h-20 place-items-center rounded-md bg-[#eceefb] px-3">
        {valor ? <img src={valor} alt={`Logo ${titulo.toLowerCase()}`} className="max-h-16 max-w-full object-contain" /> : <span className="text-[13px] text-muted-foreground">Sin logo</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => elegir(e.target.files?.[0])} />
        <button type="button" onClick={() => input.current?.click()} disabled={cargando} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
          {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          Cambiar
        </button>
        {valor !== original && (
          <button type="button" onClick={() => onCambio(original)} className={`${botonSecundarioCompacto} pointer-coarse:h-11`} title="Volver al logo original">
            <RotateCcw className="h-4 w-4" />
            Original
          </button>
        )}
        {valor && (
          <button type="button" onClick={() => onCambio(null)} className={botonIcono + " hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11"} aria-label={`Quitar logo ${titulo.toLowerCase()}`} title="Quitar">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function EditorCampoHv({
  campo: c, posicion, total, abierto, conProblema, onAlternar, onCambio, onMover, onDuplicar, onQuitar,
}: {
  campo: CampoBorrador;
  posicion: number;
  total: number;
  abierto: boolean;
  conProblema: boolean;
  onAlternar: () => void;
  onCambio: (cambios: Partial<CampoBorrador>) => void;
  onMover: (delta: -1 | 1) => void;
  onDuplicar: () => void;
  onQuitar: () => void;
}) {
  const id = c.uid;
  const pregunta = esPregunta(c.tipo);
  const seccion = c.tipo === "seccion";

  const confirmarQuitar = () => {
    const nombre = c.etiqueta.trim().slice(0, 60) || "este campo";
    if (window.confirm(`¿Quitar «${nombre}»? Las hojas de vida ya enviadas conservan su PDF.`)) onQuitar();
  };

  return (
    <li
      id={`hv-campo-${c.uid}`}
      className={`rounded-xl border bg-card shadow-sm ${conProblema ? "border-red-400 ring-2 ring-red-400/30" : "border-border"} ${c.activo ? "" : "opacity-70"} ${seccion ? "border-l-4 border-l-primary/70" : ""}`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={abierto}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="w-6 flex-shrink-0 text-center text-[13px] font-medium tabular-nums text-muted-foreground">{posicion + 1}</span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-sm text-foreground ${seccion ? "font-semibold" : "font-medium"}`}>
              {c.etiqueta || <span className="italic text-muted-foreground">Sin texto</span>}
            </span>
            <span className="mt-0.5 flex flex-wrap gap-1">
              <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>{TIPO_CAMPO_HV_UI[c.tipo].label}</span>
              {pregunta && c.requerido && <span className={`${chipMini} bg-red-500/10 text-red-700 ring-red-400/30 dark:text-red-300`}>Obligatorio</span>}
              {c.tipo === "imagen" && c.maxFotos > 1 && <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>Hasta {c.maxFotos} fotos</span>}
              {c.ancho === "medio" && admiteMedio(c.tipo) && <span className={`${chipMini} bg-sky-500/10 text-sky-700 ring-sky-400/30 dark:text-sky-300`}>Media columna</span>}
              {c.prellenar && (
                <span className={`${chipMini} bg-violet-500/10 text-violet-700 ring-violet-400/30 dark:text-violet-300`}>
                  {c.bloqueado && <Lock className="h-3 w-3" />}
                  {PRELLENADO_HV_UI[c.prellenar]}
                </span>
              )}
              {c.tipo === "matriz_si_no" && <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>{lineas(c.opcionesTexto).length} filas</span>}
              {!c.activo && <span className={`${chipMini} bg-muted text-muted-foreground ring-border`}>Oculto</span>}
            </span>
          </span>
          <ChevronDown className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
        </button>
        <div className="flex flex-shrink-0 items-center">
          <button type="button" onClick={() => onMover(-1)} disabled={posicion === 0} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Subir" title="Subir"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" onClick={() => onMover(1)} disabled={posicion === total - 1} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Bajar" title="Bajar"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={onDuplicar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Duplicar" title="Duplicar"><Copy className="h-4 w-4" /></button>
          <button type="button" onClick={confirmarQuitar} className={botonIcono + " hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11"} aria-label="Quitar" title="Quitar"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      {abierto && (
        <div className="space-y-4 border-t border-border px-5 py-4">
          <div className="grid gap-4 @min-[40rem]:grid-cols-[14rem_minmax(0,1fr)]">
            <div>
              <label className={etiquetaClass} htmlFor={`hv-tipo-${id}`}>Tipo</label>
              <select
                id={`hv-tipo-${id}`}
                value={c.tipo}
                onChange={(e) => {
                  const tipo = e.target.value as TipoCampoHv;
                  onCambio({ tipo, estilo: tipo === "texto_fijo" ? c.estilo ?? "nota" : null, requerido: esPregunta(tipo) ? c.requerido : false });
                }}
                className={selectClass}
              >
                {TIPOS_CAMPO_HV.map((t) => <option key={t} value={t}>{TIPO_CAMPO_HV_UI[t].label}</option>)}
              </select>
              <p className="mt-1 text-[13px] text-muted-foreground">{TIPO_CAMPO_HV_UI[c.tipo].ayuda}</p>
            </div>
            <div>
              <label className={etiquetaClass} htmlFor={`hv-etq-${id}`}>
                {seccion ? "Título de la sección" : c.tipo === "texto_fijo" ? "Texto" : "Pregunta"}
              </label>
              <textarea
                id={`hv-etq-${id}`}
                value={c.etiqueta}
                onChange={(e) => onCambio({ etiqueta: e.target.value.replace(/\n/g, " ") })}
                maxLength={LIMITES_HV.etiqueta}
                rows={Math.min(4, Math.max(1, Math.ceil(c.etiqueta.length / 70)))}
                className={textareaClass + " min-h-9"}
              />
            </div>
          </div>

          {c.tipo !== "texto_fijo" && (
            <div>
              <label className={etiquetaClass} htmlFor={`hv-ay-${id}`}>
                {seccion ? "Descripción" : "Ayuda"} <span className="font-normal text-muted-foreground">(opcional{seccion ? "" : ", debajo de la pregunta"})</span>
              </label>
              <input id={`hv-ay-${id}`} value={c.ayuda ?? ""} onChange={(e) => onCambio({ ayuda: e.target.value || null })} maxLength={LIMITES_HV.ayuda} className={inputClass} />
            </div>
          )}

          {c.tipo === "texto_fijo" && (
            <div>
              <span className={etiquetaClass}>Estilo</span>
              <div className="flex gap-2" role="radiogroup" aria-label="Estilo">
                {(["nota", "destacado"] as EstiloTextoFijo[]).map((e) => (
                  <button key={e} type="button" role="radio" aria-checked={c.estilo === e} onClick={() => onCambio({ estilo: e })}
                    className={`rounded-full border px-3 py-1 text-sm cursor-pointer ${c.estilo === e ? "border-foreground/40 bg-muted font-medium" : "border-border hover:bg-muted"}`}>
                    {e === "nota" ? "Nota" : "Destacado y centrado"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {TIPOS_CON_LISTA_HV.includes(c.tipo) && (
            <div>
              <label className={etiquetaClass} htmlFor={`hv-op-${id}`}>
                {c.tipo === "matriz_si_no" ? "Filas de la tabla" : "Opciones"} <span className="font-normal text-muted-foreground">(una por línea)</span>
              </label>
              <textarea
                id={`hv-op-${id}`}
                value={c.opcionesTexto}
                onChange={(e) => onCambio({ opcionesTexto: e.target.value })}
                rows={Math.min(10, Math.max(3, c.opcionesTexto.split("\n").length + 1))}
                className={textareaClass}
              />
            </div>
          )}

          {pregunta && (
            <div className="grid gap-4 @min-[40rem]:grid-cols-2">
              {admitePlaceholder(c.tipo) && (
                <div>
                  <label className={etiquetaClass} htmlFor={`hv-ph-${id}`}>Texto de ejemplo</label>
                  <input id={`hv-ph-${id}`} value={c.placeholder ?? ""} onChange={(e) => onCambio({ placeholder: e.target.value || null })} maxLength={LIMITES_HV.placeholder} className={inputClass} placeholder="Ej.: Por ej., 23" />
                </div>
              )}
              {c.tipo === "imagen" && (
                <div>
                  <label className={etiquetaClass} htmlFor={`hv-mf-${id}`}>Fotos permitidas</label>
                  <select id={`hv-mf-${id}`} value={c.maxFotos} onChange={(e) => onCambio({ maxFotos: Number(e.target.value) })} className={selectClass}>
                    {Array.from({ length: LIMITES_HV.fotosPorCampo }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n === 1 ? "Solo una foto" : `Hasta ${n} fotos`}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {c.maxFotos > 1 ? "Sube las que necesite, hasta este límite. En el PDF van de a dos por fila." : "Sube una sola foto."}
                  </p>
                </div>
              )}
              <div>
                <label className={etiquetaClass} htmlFor={`hv-pr-${id}`}>Se llena solo con</label>
                <select
                  id={`hv-pr-${id}`}
                  value={c.prellenar ?? ""}
                  onChange={(e) => {
                    const v = (e.target.value || null) as PrellenadoHv | null;
                    onCambio({ prellenar: v, bloqueado: v === "cot" ? true : v ? c.bloqueado : false });
                  }}
                  className={selectClass}
                >
                  <option value="">Nada (lo escribe el prestador)</option>
                  {PRELLENADOS_HV.map((p) => <option key={p} value={p}>{PRELLENADO_HV_UI[p]}</option>)}
                </select>
                <p className="mt-1 text-[13px] text-muted-foreground">Toma el dato de la COT que escoge el prestador.</p>
              </div>
            </div>
          )}

          <div className="grid gap-3 @min-[40rem]:grid-cols-2">
            {pregunta && <Interruptor checked={c.requerido} onChange={(v) => onCambio({ requerido: v })} titulo="Obligatorio" detalle="No deja enviar sin responderlo." />}
            {admiteMedio(c.tipo) && (
              <Interruptor checked={c.ancho === "medio"} onChange={(v) => onCambio({ ancho: v ? "medio" : "completo" })} titulo="Media columna" detalle="Dos seguidos quedan lado a lado (cantidades, quórum)." />
            )}
            {pregunta && c.prellenar && (
              <Interruptor checked={c.bloqueado} onChange={(v) => onCambio({ bloqueado: v })} titulo="No editable" detalle="El prestador ve el dato pero no lo cambia." />
            )}
            <Interruptor checked={c.activo} onChange={(v) => onCambio({ activo: v })} titulo="Visible" detalle="Apágalo para esconderlo sin borrarlo." />
          </div>
        </div>
      )}
    </li>
  );
}
