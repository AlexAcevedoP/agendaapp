"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Bold, Loader2, Plus, Save, Trash2, Underline } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { anioColombia } from "@/lib/hora-colombia";
import { MODELO_CONTRATO } from "@/lib/contratos-prestadores/modelo";
import { clavesUsadas } from "@/lib/contratos-prestadores/pdf";
import {
  LIMITES_CONTRATO as L, PRIMER_ANIO_CONTRATO, TIPO_BLOQUE_UI, TIPO_CAMPO_UI, TIPOS_BLOQUE, TIPOS_CAMPO,
  type BloqueContrato, type CampoContrato, type PlantillaContrato, type PlantillaContratoEntrada, type TipoBloque, type TipoCampo,
} from "@/lib/contratos-prestadores/tipos";
import { validarPlantillaContrato } from "@/lib/contratos-prestadores/validar";
import { claveNueva } from "@/lib/pqrs/validar";
import { inputClass, selectClass, textareaClass } from "../agendaLogistica/inventario/components/formStyles";
import { botonIcono, botonPrimario, botonSecundario, botonSecundarioCompacto, etiquetaClass } from "../agendaLogistica/rutas/components/ui";
import Interruptor from "../quejasSugerencias/components/Interruptor";
import VistaPreviaContrato from "./VistaPreviaContrato";

type BloqueBorrador = BloqueContrato & { uid: string };
type CampoBorrador = CampoContrato & { uid: string };

interface Borrador {
  nombre: string;
  anio: number;
  descripcion: string;
  activo: boolean;
  bloques: BloqueBorrador[];
  campos: CampoBorrador[];
}

let secuencia = 0;
const nuevoUid = () => `c${Date.now().toString(36)}_${secuencia++}`;

const aBorrador = (p: PlantillaContratoEntrada): Borrador => ({
  nombre: p.nombre,
  anio: p.anio,
  descripcion: p.descripcion ?? "",
  activo: p.activo,
  bloques: p.bloques.map((b) => ({ ...b, uid: nuevoUid() })),
  campos: p.campos.map((c) => ({ ...c, uid: nuevoUid() })),
});

const aEntrada = (b: Borrador): PlantillaContratoEntrada => ({
  nombre: b.nombre,
  anio: b.anio,
  descripcion: b.descripcion || null,
  activo: b.activo,
  bloques: b.bloques.map(({ uid: _u, ...x }) => x),
  campos: b.campos.map(({ uid: _u, ...x }) => x),
});

const bloqueVacio = (tipo: TipoBloque): BloqueBorrador => ({
  uid: nuevoUid(),
  tipo,
  texto: "",
  etiqueta: tipo === "dato" ? "" : null,
  ancho: tipo === "dato" || tipo === "firma" ? "medio" : "completo",
  firma: null,
});

/** Del año pasado (nunca antes de 2027) a dos más adelante; el que ya tenga el contrato siempre aparece. */
const aniosPosibles = (actual: number) => {
  const hoy = anioColombia();
  const desde = Math.min(Math.max(PRIMER_ANIO_CONTRATO, hoy - 1), actual);
  return Array.from({ length: Math.max(hoy + 2, actual) - desde + 1 }, (_, i) => desde + i);
};

const chipMini = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1";
/** Crece con el texto (donde el navegador lo permite) y respeta los saltos de línea. */
const areaTexto = `${textareaClass} [field-sizing:content] leading-relaxed`;

export default function EditorContrato({
  plantilla,
  anioNuevo,
  onGuardar,
  onCerrar,
}: {
  plantilla: PlantillaContrato | null;
  /** El año con que arranca un contrato nuevo. */
  anioNuevo: number;
  onGuardar: (p: PlantillaContratoEntrada, id: number | null) => Promise<PlantillaContrato>;
  onCerrar: () => void;
}) {
  const { toast } = useToast();
  const inicial = useRef(aBorrador(plantilla ?? { ...MODELO_CONTRATO, nombre: "", descripcion: null, anio: anioNuevo }));
  const id = plantilla?.id ?? "nuevo";
  const [b, setB] = useEstadoSesion<Borrador>(`contratos:borrador:${id}`, inicial.current);
  const [guardando, setGuardando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [nuevoDato, setNuevoDato] = useState("");
  /** El último texto del documento donde estuvo el cursor: ahí actúan Negrita, Subrayado e Insertar dato. */
  const enfocado = useRef<string | null>(null);

  const entrada = useMemo(() => aEntrada(b), [b]);
  const sucio = useMemo(() => JSON.stringify(entrada) !== JSON.stringify(aEntrada(inicial.current)), [entrada]);
  const etiquetas = useMemo(() => new Map(b.campos.map((c) => [c.clave, c])), [b.campos]);
  const usos = useMemo(() => {
    const m = new Map<string, number>();
    const sumar = (clave: string) => m.set(clave, (m.get(clave) ?? 0) + 1);
    for (const bl of b.bloques) {
      clavesUsadas(bl.texto).forEach(sumar);
      if (bl.tipo === "firma" && bl.firma) sumar(bl.firma);
    }
    return m;
  }, [b.bloques]);

  const set = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB((p) => ({ ...p, [k]: v }));
  const setBloque = (uid: string, cambios: Partial<BloqueBorrador>) =>
    setB((p) => ({ ...p, bloques: p.bloques.map((x) => (x.uid === uid ? { ...x, ...cambios } : x)) }));
  const setCampo = (uid: string, cambios: Partial<CampoBorrador>) =>
    setB((p) => ({ ...p, campos: p.campos.map((x) => (x.uid === uid ? { ...x, ...cambios } : x)) }));

  const moverBloque = (uid: string, delta: -1 | 1) =>
    setB((p) => {
      const i = p.bloques.findIndex((x) => x.uid === uid);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= p.bloques.length) return p;
      const bloques = [...p.bloques];
      [bloques[i], bloques[j]] = [bloques[j], bloques[i]];
      return { ...p, bloques };
    });
  const agregarDebajo = (uid: string | null) => {
    const nuevo = bloqueVacio("parrafo");
    setB((p) => {
      const bloques = [...p.bloques];
      bloques.splice(uid ? bloques.findIndex((x) => x.uid === uid) + 1 : bloques.length, 0, nuevo);
      return { ...p, bloques };
    });
    requestAnimationFrame(() => document.getElementById(`ct-${nuevo.uid}`)?.focus());
  };
  const quitarBloque = (bl: BloqueBorrador) => {
    if (bl.texto.trim() && !window.confirm("¿Quitar este bloque del contrato?")) return;
    setB((p) => ({ ...p, bloques: p.bloques.filter((x) => x.uid !== bl.uid) }));
  };

  const agregarCampo = () => {
    const etiqueta = nuevoDato.trim().replace(/\s+/g, " ");
    if (!etiqueta) return;
    const clave = claveNueva(etiqueta, new Set(b.campos.map((c) => c.clave)));
    setB((p) => ({ ...p, campos: [...p.campos, { uid: nuevoUid(), clave, etiqueta, tipo: "texto", requerido: true, ayuda: null }] }));
    setNuevoDato("");
  };

  const editarSeleccion = (cambio: (v: string, a: number, z: number) => { v: string; a: number; z: number }) => {
    const uid = enfocado.current;
    const el = uid ? (document.getElementById(`ct-${uid}`) as HTMLTextAreaElement | null) : null;
    if (!uid || !el) {
      toast({ title: "Primero pon el cursor en un texto del contrato", description: "Negrita, subrayado e insertar dato actúan donde está el cursor." });
      return;
    }
    const r = cambio(el.value, el.selectionStart, el.selectionEnd);
    setBloque(uid, { texto: r.v });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.a, r.z);
    });
  };
  const alternarMarca = (marca: "**" | "++") =>
    editarSeleccion((v, a, z) =>
      v.slice(a - 2, a) === marca && v.slice(z, z + 2) === marca
        ? { v: v.slice(0, a - 2) + v.slice(a, z) + v.slice(z + 2), a: a - 2, z: z - 2 }
        : { v: v.slice(0, a) + marca + v.slice(a, z) + marca + v.slice(z), a: a + 2, z: z + 2 }
    );
  const insertarDato = (clave: string) =>
    editarSeleccion((v, a, z) => {
      const t = `{{${clave}}}`;
      return { v: v.slice(0, a) + t + v.slice(z), a: a + t.length, z: a + t.length };
    });

  const cerrar = () => {
    if (sucio && !window.confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) return;
    onCerrar();
  };

  const guardar = async () => {
    const r = validarPlantillaContrato(entrada);
    if (!r.ok) {
      const uid = r.bloque === undefined ? null : b.bloques[r.bloque]?.uid ?? null;
      setProblema(uid);
      if (uid) requestAnimationFrame(() => document.getElementById(`ct-bloque-${uid}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
      toast({ variant: "destructive", title: "Revisa el contrato", description: r.error });
      return;
    }
    setProblema(null);
    setGuardando(true);
    try {
      await onGuardar(r.valor, plantilla?.id ?? null);
      toast({ variant: "success", title: plantilla ? "Contrato actualizado" : "Contrato creado", description: `«${r.valor.nombre}» quedó guardado.` });
      onCerrar();
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo guardar", description: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const datosDeTexto = b.campos.filter((c) => c.tipo !== "firma");
  const firmas = b.campos.filter((c) => c.tipo === "firma");
  const prevenirFoco = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="space-y-6 movil-md:pb-[calc(8rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={cerrar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Volver a contratos" title="Volver">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-foreground">{plantilla ? `Editar «${plantilla.nombre}»` : "Nuevo contrato"}</h2>
            <p className="text-sm text-muted-foreground">Escribe el contrato como quieras y marca qué datos llena el prestador.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 movil-md:fixed movil-md:inset-x-0 movil-md:bottom-0 movil-md:z-30 movil-md:flex-wrap movil-md:justify-end movil-md:border-t movil-md:border-border movil-md:bg-card movil-md:px-4 movil-md:pt-3 movil-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] movil-md:shadow-lg">
          {sucio && <span className="text-[13px] text-amber-700 dark:text-amber-300 movil-md:mr-auto">Cambios sin guardar</span>}
          <button type="button" onClick={cerrar} className={`${botonSecundario} pointer-coarse:h-11`}>Cancelar</button>
          <button type="button" onClick={guardar} disabled={guardando || (!sucio && !!plantilla)} className={`${botonPrimario} pointer-coarse:h-11`}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar cambios
          </button>
        </div>
      </div>

      <div className="@container">
        <div className="grid items-start gap-6 @min-[64rem]:grid-cols-[minmax(0,1fr)_32rem]">
          <div className="min-w-0 space-y-6">
            <section className="space-y-4 rounded-xl border border-border bg-card p-5">
              <h3 className="text-base font-semibold text-foreground">Contrato</h3>
              <div className="grid gap-4 @min-[40rem]:grid-cols-[minmax(0,1fr)_9rem_minmax(0,1fr)]">
                <div>
                  <label className={etiquetaClass} htmlFor="ct-nombre">Nombre <span className="font-normal text-muted-foreground">(para la lista; no sale en el PDF)</span></label>
                  <input id="ct-nombre" value={b.nombre} onChange={(e) => set("nombre", e.target.value)} maxLength={L.nombre} className={inputClass} placeholder="Ej.: Prestación de servicios 2026" />
                </div>
                <div>
                  <label className={etiquetaClass} htmlFor="ct-anio">Año</label>
                  <select id="ct-anio" value={b.anio} onChange={(e) => set("anio", Number(e.target.value))} className={selectClass}>
                    {aniosPosibles(b.anio).map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className={etiquetaClass} htmlFor="ct-desc">Descripción <span className="font-normal text-muted-foreground">(opcional)</span></label>
                  <input id="ct-desc" value={b.descripcion} onChange={(e) => set("descripcion", e.target.value)} maxLength={L.descripcion} className={inputClass} />
                </div>
              </div>
              <Interruptor checked={b.activo} onChange={(v) => set("activo", v)} titulo="Habilitado para los prestadores" detalle={`Lo llenan y firman en Prestadores durante ${b.anio}. Solo puede haber uno habilitado por año.`} />
            </section>

            <section className="space-y-3 rounded-xl border border-border bg-card p-5">
              <div>
                <h3 className="text-base font-semibold text-foreground">Datos que llena el prestador</h3>
                <p className="text-sm text-muted-foreground">
                  Cada dato se escribe una sola vez y aparece en todos los lugares del contrato donde lo pongas con «Insertar dato».
                </p>
              </div>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {b.campos.map((c) => {
                  const n = usos.get(c.clave) ?? 0;
                  return (
                    <li key={c.uid} className="grid gap-2 p-3 @min-[52rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_auto_auto] @min-[52rem]:items-center">
                      <input
                        value={c.etiqueta}
                        onChange={(e) => setCampo(c.uid, { etiqueta: e.target.value })}
                        maxLength={L.etiquetaCampo}
                        className={inputClass}
                        aria-label="Nombre del dato"
                        placeholder="Nombre del dato"
                      />
                      <input
                        value={c.ayuda ?? ""}
                        onChange={(e) => setCampo(c.uid, { ayuda: e.target.value || null })}
                        maxLength={L.ayuda}
                        className={`${inputClass} text-[13px]`}
                        aria-label={`Ayuda para «${c.etiqueta}»`}
                        placeholder="Ayuda para el prestador (opcional)"
                      />
                      <p className="order-last flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground @min-[52rem]:col-span-5">
                        <code className="rounded bg-muted px-1.5 py-0.5">{`{{${c.clave}}}`}</code>
                        {n > 0 ? (
                          <span>en {n} {n === 1 ? "lugar" : "lugares"}</span>
                        ) : (
                          <span className={`${chipMini} bg-amber-500/10 text-amber-800 ring-amber-400/40 dark:text-amber-300`}>
                            {c.tipo === "firma" ? "Escógelo en un bloque Firma" : "Sin usar: insértalo en el texto"}
                          </span>
                        )}
                      </p>
                      <select value={c.tipo} onChange={(e) => setCampo(c.uid, { tipo: e.target.value as TipoCampo })} className={selectClass} aria-label={`Tipo de «${c.etiqueta}»`}>
                        {TIPOS_CAMPO.map((t) => <option key={t} value={t}>{TIPO_CAMPO_UI[t]}</option>)}
                      </select>
                      <label className="inline-flex h-9 items-center gap-2 text-sm text-foreground cursor-pointer pointer-coarse:h-11">
                        <input type="checkbox" checked={c.requerido} onChange={(e) => setCampo(c.uid, { requerido: e.target.checked })} className="h-4 w-4 accent-primary" />
                        Obligatorio
                      </label>
                      <button
                        type="button"
                        onClick={() => setB((p) => ({ ...p, campos: p.campos.filter((x) => x.uid !== c.uid) }))}
                        disabled={n > 0}
                        className={`${botonIcono} hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11`}
                        aria-label={`Quitar «${c.etiqueta}»`}
                        title={n > 0 ? "Está en el contrato: quítalo primero del texto" : "Quitar"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
                {b.campos.length === 0 && <li className="p-3 text-sm text-muted-foreground">El prestador no llena nada: el contrato sale tal cual.</li>}
              </ul>
              {b.campos.length < L.campos && (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    agregarCampo();
                  }}
                >
                  <input value={nuevoDato} onChange={(e) => setNuevoDato(e.target.value)} maxLength={L.etiquetaCampo} className={inputClass} placeholder="Otro dato, por ej.: Correo electrónico" aria-label="Nombre del dato nuevo" />
                  <button type="submit" disabled={!nuevoDato.trim()} className={`${botonSecundarioCompacto} shrink-0`}>
                    <Plus className="h-4 w-4" />
                    Agregar dato
                  </button>
                </form>
              )}
            </section>

            <section className="space-y-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">Documento</h3>
                <p className="text-sm text-muted-foreground">
                  En el orden del PDF. Selecciona un texto y pulsa Negrita o Subrayado; «Insertar dato» lo pone donde está el cursor. En el texto se ven como <code>**negrita**</code>, <code>++subrayado++</code> y <code>{"{{dato}}"}</code>.
                </p>
              </div>

              <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 p-2 shadow-sm backdrop-blur cajon:top-22">
                <button type="button" onMouseDown={prevenirFoco} onClick={() => alternarMarca("**")} className={`${botonSecundarioCompacto} pointer-coarse:h-11`} title="Negrita: **texto**">
                  <Bold className="h-4 w-4" />
                  Negrita
                </button>
                <button type="button" onMouseDown={prevenirFoco} onClick={() => alternarMarca("++")} className={`${botonSecundarioCompacto} pointer-coarse:h-11`} title="Subrayado: ++texto++">
                  <Underline className="h-4 w-4" />
                  Subrayado
                </button>
                <div className="w-64 max-w-full">
                  <select
                    value=""
                    onChange={(e) => e.target.value && insertarDato(e.target.value)}
                    disabled={datosDeTexto.length === 0}
                    className={selectClass}
                    aria-label="Insertar dato del prestador"
                  >
                    <option value="">Insertar dato del prestador…</option>
                    {datosDeTexto.map((c) => <option key={c.uid} value={c.clave}>{c.etiqueta}</option>)}
                  </select>
                </div>
              </div>

              <ol className="space-y-2">
                {b.bloques.map((bl, i) => (
                  <EditorBloque
                    key={bl.uid}
                    bloque={bl}
                    posicion={i}
                    total={b.bloques.length}
                    conProblema={problema === bl.uid}
                    etiquetas={etiquetas}
                    firmas={firmas}
                    onFoco={() => (enfocado.current = bl.uid)}
                    onCambio={(cambios) => setBloque(bl.uid, cambios)}
                    onMover={(d) => moverBloque(bl.uid, d)}
                    onAgregarDebajo={() => agregarDebajo(bl.uid)}
                    onQuitar={() => quitarBloque(bl)}
                  />
                ))}
              </ol>
              {b.bloques.length < L.bloques && (
                <button
                  type="button"
                  onClick={() => agregarDebajo(null)}
                  className="w-full rounded-xl border border-dashed border-border py-3 text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground cursor-pointer pointer-coarse:min-h-11"
                >
                  <Plus className="mr-1 inline h-4 w-4" />
                  Agregar párrafo al final
                </button>
              )}
            </section>
          </div>

          <aside className="space-y-3 @min-[64rem]:sticky @min-[64rem]:top-6 cajon:top-22!">
            <VistaPreviaContrato bloques={entrada.bloques} campos={entrada.campos} />
          </aside>
        </div>
      </div>
    </div>
  );
}

function EditorBloque({
  bloque: bl, posicion, total, conProblema, etiquetas, firmas, onFoco, onCambio, onMover, onAgregarDebajo, onQuitar,
}: {
  bloque: BloqueBorrador;
  posicion: number;
  total: number;
  conProblema: boolean;
  etiquetas: Map<string, CampoBorrador>;
  firmas: CampoBorrador[];
  onFoco: () => void;
  onCambio: (cambios: Partial<BloqueBorrador>) => void;
  onMover: (delta: -1 | 1) => void;
  onAgregarDebajo: () => void;
  onQuitar: () => void;
}) {
  const claves = [...new Set(clavesUsadas(bl.texto))];
  const texto = (props: { etiqueta: string; placeholder?: string; className?: string }) => (
    <div>
      <label className="sr-only" htmlFor={`ct-${bl.uid}`}>{props.etiqueta}</label>
      <textarea
        id={`ct-${bl.uid}`}
        value={bl.texto}
        onFocus={onFoco}
        onChange={(e) => onCambio({ texto: e.target.value })}
        maxLength={L.texto}
        rows={Math.min(14, Math.max(2, Math.ceil(bl.texto.length / 95) + (bl.texto.match(/\n/g)?.length ?? 0)))}
        placeholder={props.placeholder}
        className={`${areaTexto} ${props.className ?? ""}`}
      />
      {claves.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-1 text-[12px]">
          {claves.map((k) =>
            etiquetas.has(k) ? (
              <span key={k} className={`${chipMini} bg-violet-500/10 text-violet-700 ring-violet-400/30 dark:text-violet-300`}>{`{{${k}}}`} = {etiquetas.get(k)!.etiqueta}</span>
            ) : (
              <span key={k} className={`${chipMini} bg-red-500/10 text-red-700 ring-red-400/30 dark:text-red-300`}>{`{{${k}}}`} no existe</span>
            )
          )}
        </p>
      )}
    </div>
  );

  return (
    <li
      id={`ct-bloque-${bl.uid}`}
      className={`rounded-xl border bg-card shadow-sm ${conProblema ? "border-red-400 ring-2 ring-red-400/30" : "border-border"} ${bl.tipo === "titulo" ? "border-l-4 border-l-primary/70" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="w-6 text-center text-[13px] font-medium tabular-nums text-muted-foreground">{posicion + 1}</span>
        <div className="w-48">
        <select
          value={bl.tipo}
          onChange={(e) => {
            const tipo = e.target.value as TipoBloque;
            onCambio({ tipo, etiqueta: tipo === "dato" ? bl.etiqueta ?? "" : null, firma: tipo === "firma" ? bl.firma : null });
          }}
          className={selectClass}
          aria-label={`Tipo del bloque ${posicion + 1}`}
          title={TIPO_BLOQUE_UI[bl.tipo].ayuda}
        >
          {TIPOS_BLOQUE.map((t) => <option key={t} value={t}>{TIPO_BLOQUE_UI[t].label}</option>)}
        </select>
        </div>
        {(bl.tipo === "dato" || bl.tipo === "firma") && (
          <label className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground cursor-pointer pointer-coarse:min-h-11" title="Dos seguidos de media columna quedan lado a lado">
            <input type="checkbox" checked={bl.ancho === "medio"} onChange={(e) => onCambio({ ancho: e.target.checked ? "medio" : "completo" })} className="h-4 w-4 accent-primary" />
            Media columna
          </label>
        )}
        <div className="ml-auto flex items-center">
          <button type="button" onClick={() => onMover(-1)} disabled={posicion === 0} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Subir bloque ${posicion + 1}`} title="Subir"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" onClick={() => onMover(1)} disabled={posicion === total - 1} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Bajar bloque ${posicion + 1}`} title="Bajar"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={onAgregarDebajo} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Agregar un párrafo debajo del bloque ${posicion + 1}`} title="Agregar debajo"><Plus className="h-4 w-4" /></button>
          <button type="button" onClick={onQuitar} className={`${botonIcono} hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Quitar bloque ${posicion + 1}`} title="Quitar"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="space-y-3 p-3">
        {bl.tipo === "titulo" && texto({ etiqueta: "Título", className: "text-center font-semibold" })}
        {bl.tipo === "parrafo" && texto({ etiqueta: "Párrafo", placeholder: "Escribe el párrafo o la cláusula…" })}
        {bl.tipo === "dato" && (
          <div className="grid gap-2 @min-[40rem]:grid-cols-[16rem_minmax(0,1fr)]">
            <div>
              <label className={`${etiquetaClass} text-[13px]`} htmlFor={`ct-etq-${bl.uid}`}>Rótulo</label>
              <input id={`ct-etq-${bl.uid}`} value={bl.etiqueta ?? ""} onChange={(e) => onCambio({ etiqueta: e.target.value })} maxLength={L.etiqueta} className={`${inputClass} uppercase`} placeholder="Ej.: Nombre del trabajador" />
            </div>
            <div>
              <span className={`${etiquetaClass} text-[13px]`}>Dato</span>
              {texto({ etiqueta: "Dato de la casilla", placeholder: "Texto fijo o un dato del prestador" })}
            </div>
          </div>
        )}
        {bl.tipo === "firma" && (
          <div className="grid gap-2 @min-[40rem]:grid-cols-[16rem_minmax(0,1fr)]">
            <div>
              <label className={`${etiquetaClass} text-[13px]`} htmlFor={`ct-fir-${bl.uid}`}>Sobre la línea</label>
              <select id={`ct-fir-${bl.uid}`} value={bl.firma ?? ""} onChange={(e) => onCambio({ firma: e.target.value || null })} className={selectClass}>
                <option value="">Nada: se firma a mano</option>
                {firmas.map((c) => <option key={c.uid} value={c.clave}>{c.etiqueta}</option>)}
              </select>
            </div>
            <div>
              <span className={`${etiquetaClass} text-[13px]`}>Debajo de la línea</span>
              {texto({ etiqueta: "Renglones debajo de la línea", placeholder: "Nombre, C.C., cargo…" })}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}
