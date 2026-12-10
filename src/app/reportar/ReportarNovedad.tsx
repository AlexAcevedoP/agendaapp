"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Moon,
  QrCode,
  RotateCcw,
  Sun,
  Wrench,
  X,
} from "lucide-react";
import {
  TIPO_ACTIVO_LABELS,
  UNIDAD_ESTADO_LABELS,
  type TipoActivo,
  type UnidadEstado,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import {
  CATEGORIAS_NOVEDAD,
  MAX_BYTES_FOTOS_TOTAL,
  MAX_DESCRIPCION_NOVEDAD,
  MAX_FOTOS_NOVEDAD,
  MIN_DESCRIPCION_NOVEDAD,
  type CategoriaNovedad,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/novedades";
import { TIPO_ACTIVO_ICONS } from "@/app/dashboard/modules/agendaLogistica/inventario/utils/iconosTipoActivo";

interface Equipo {
  id: string;
  nombre: string;
  tipoActivo: TipoActivo;
  grupo: string | null;
  rfid: string | null;
  estado: UnidadEstado;
}

interface Foto {
  id: string;
  blob: Blob;
  url: string;
}

type Estado =
  | { fase: "cargando" }
  | { fase: "sinCodigo" }
  | { fase: "noEncontrado" }
  | { fase: "errorCarga"; mensaje: string }
  | { fase: "formulario"; equipo: Equipo }
  | { fase: "enviado"; equipo: Equipo; radicado: string };

const CLAVE_DATOS = "reportar:datos";
const LADO_MAX_FOTO = 1600;

async function comprimirFoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("decodificar"));
      i.src = url;
    });
    const escala = Math.min(1, LADO_MAX_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new Error("comprimir");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ReportarNovedad() {
  const params = useSearchParams();
  const codigoEquipo = params.get("equipo");
  const codigoRfid = params.get("rfid");

  const [estado, setEstado] = useState<Estado>({ fase: "cargando" });
  const [categoria, setCategoria] = useState<CategoriaNovedad | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [nombre, setNombre] = useState("");
  const [contacto, setContacto] = useState("");
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [avisoFotos, setAvisoFotos] = useState<string | null>(null);
  const [procesandoFotos, setProcesandoFotos] = useState(false);
  const [intentoEnvio, setIntentoEnvio] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);
  const sitioRef = useRef<HTMLInputElement>(null);
  const t0 = useRef(Date.now());
  const inputFotos = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!codigoEquipo && !codigoRfid) {
      setEstado({ fase: "sinCodigo" });
      return;
    }
    let vigente = true;
    setEstado({ fase: "cargando" });
    const q = codigoEquipo ? `equipo=${encodeURIComponent(codigoEquipo)}` : `rfid=${encodeURIComponent(codigoRfid!)}`;
    fetch(`/api/reportar/equipo?${q}`)
      .then(async (res) => {
        if (!vigente) return;
        if (res.status === 404) return setEstado({ fase: "noEncontrado" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || "No se pudo cargar el equipo.");
        t0.current = Date.now();
        setEstado({ fase: "formulario", equipo: json.equipo });
      })
      .catch((err) => {
        if (vigente) setEstado({ fase: "errorCarga", mensaje: err?.message || "No se pudo cargar el equipo." });
      });
    return () => {
      vigente = false;
    };
  }, [codigoEquipo, codigoRfid, intentoCarga]);

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_DATOS) || "null");
      if (guardado?.nombre) setNombre(guardado.nombre);
      if (guardado?.contacto) setContacto(guardado.contacto);
    } catch {}
  }, []);

  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const agregarFotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!archivos.length) return;
    setAvisoFotos(null);
    setProcesandoFotos(true);
    const nuevas: Foto[] = [];
    const problemas: string[] = [];
    let total = fotos.reduce((acc, f) => acc + f.blob.size, 0);
    for (const file of archivos) {
      if (fotos.length + nuevas.length >= MAX_FOTOS_NOVEDAD) {
        problemas.push(`máximo ${MAX_FOTOS_NOVEDAD} fotos`);
        break;
      }
      if (!file.type.startsWith("image/")) {
        problemas.push(`"${file.name}" no es una imagen`);
        continue;
      }
      try {
        const blob = await comprimirFoto(file);
        if (total + blob.size > MAX_BYTES_FOTOS_TOTAL) {
          problemas.push("las fotos pesan demasiado juntas");
          break;
        }
        total += blob.size;
        nuevas.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, blob, url: URL.createObjectURL(blob) });
      } catch {
        problemas.push(`no se pudo leer "${file.name}"`);
      }
    }
    setFotos((prev) => [...prev, ...nuevas]);
    if (problemas.length) setAvisoFotos(`No se agregaron algunas: ${problemas.join("; ")}.`);
    setProcesandoFotos(false);
  };

  const quitarFoto = (id: string) =>
    setFotos((prev) => {
      const f = prev.find((x) => x.id === id);
      if (f) URL.revokeObjectURL(f.url);
      return prev.filter((x) => x.id !== id);
    });

  const nombreValido = nombre.trim().length > 0;
  const descripcionValida = descripcion.trim().length >= MIN_DESCRIPCION_NOVEDAD;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (estado.fase !== "formulario" || enviando) return;
    setIntentoEnvio(true);
    setErrorEnvio(null);
    if (!descripcionValida || !nombreValido) {
      document.getElementById(!descripcionValida ? "descripcion" : "nombre")?.focus();
      return;
    }
    setEnviando(true);
    try {
      const fd = new FormData();
      fd.set("unidadId", estado.equipo.id);
      fd.set("nombre", nombre.trim());
      fd.set("contacto", contacto.trim());
      if (categoria) fd.set("categoria", categoria);
      fd.set("descripcion", descripcion.trim());
      fd.set("sitio", sitioRef.current?.value ?? "");
      fd.set("t0", String(t0.current));
      fotos.forEach((f, i) => fd.append("fotos", f.blob, `foto-${i + 1}.jpg`));
      const res = await fetch("/api/reportar", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No pudimos enviar el reporte.");
      try {
        localStorage.setItem(CLAVE_DATOS, JSON.stringify({ nombre: nombre.trim(), contacto: contacto.trim() }));
      } catch {}
      setEstado({ fase: "enviado", equipo: estado.equipo, radicado: json.radicado });
      window.scrollTo({ top: 0 });
    } catch (err: any) {
      setErrorEnvio(
        err?.message === "Failed to fetch"
          ? "No hay conexión. Revisa tu internet e inténtalo de nuevo; no perdiste lo que escribiste."
          : err?.message || "No pudimos enviar el reporte. Inténtalo de nuevo."
      );
    } finally {
      setEnviando(false);
    }
  };

  const otraNovedad = useCallback(() => {
    if (estado.fase !== "enviado") return;
    fotos.forEach((f) => URL.revokeObjectURL(f.url));
    setFotos([]);
    setCategoria(null);
    setDescripcion("");
    setIntentoEnvio(false);
    setErrorEnvio(null);
    setAvisoFotos(null);
    setCopiado(false);
    t0.current = Date.now();
    setEstado({ fase: "formulario", equipo: estado.equipo });
    window.scrollTo({ top: 0 });
  }, [estado, fotos]);

  return (
    <div className="min-h-dvh bg-muted/40 text-foreground">
      <div className="mx-auto max-w-xl px-4 pt-4 pb-32">
        <Encabezado />

        {estado.fase === "cargando" && (
          <EstadoCentral icono={<Loader2 className="w-8 h-8 animate-spin" />} tono="neutro" titulo="Buscando el equipo…">
            Estamos cargando el equipo del código que escaneaste.
          </EstadoCentral>
        )}

        {estado.fase === "sinCodigo" && (
          <EstadoCentral icono={<QrCode className="w-8 h-8" />} tono="neutro" titulo="Escanea el código del equipo">
            Para reportar una novedad, escanea con la cámara del celular el código QR pegado en el equipo. Así el
            reporte queda a nombre del equipo correcto.
          </EstadoCentral>
        )}

        {estado.fase === "noEncontrado" && (
          <EstadoCentral icono={<AlertTriangle className="w-8 h-8" />} tono="malo" titulo="No encontramos el equipo">
            El código escaneado no corresponde a ningún equipo del inventario. Verifica la etiqueta o avísale a
            Logística.
          </EstadoCentral>
        )}

        {estado.fase === "errorCarga" && (
          <EstadoCentral icono={<AlertTriangle className="w-8 h-8" />} tono="malo" titulo="No se pudo cargar">
            {estado.mensaje}
            <button
              type="button"
              onClick={() => setIntentoCarga((n) => n + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 h-11 text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reintentar
            </button>
          </EstadoCentral>
        )}

        {estado.fase === "formulario" && (
          <form id="form-reporte" onSubmit={enviar} noValidate className="space-y-4">
            <TarjetaEquipo equipo={estado.equipo} />

            <Seccion numero={1} titulo="¿Qué pasó con el equipo?">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de novedad">
                {CATEGORIAS_NOVEDAD.map((c) => {
                  const activa = categoria === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={activa}
                      onClick={() => setCategoria(activa ? null : c.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 h-10 text-sm font-medium transition-colors cursor-pointer ${
                        activa
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {activa && <Check className="w-4 h-4" />}
                      {c.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3">
                <label htmlFor="descripcion" className="block text-sm font-medium mb-1.5">
                  Cuéntanos el detalle <span className="text-destructive">*</span>
                </label>
                <textarea
                  id="descripcion"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  maxLength={MAX_DESCRIPCION_NOVEDAD}
                  rows={4}
                  placeholder="Ej: el bafle no enciende aunque está conectado; la perilla de volumen está suelta."
                  aria-invalid={intentoEnvio && !descripcionValida}
                  className={`w-full rounded-xl border bg-background px-3.5 py-3 text-base outline-none transition-[box-shadow,border-color] placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                    intentoEnvio && !descripcionValida ? "border-destructive" : "border-input focus-visible:border-ring"
                  }`}
                />
                <div className="flex justify-between gap-2 mt-1 text-xs">
                  <span className="text-destructive">
                    {intentoEnvio && !descripcionValida ? "Escribe qué pasó (mínimo 5 caracteres)." : ""}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {descripcion.length} / {MAX_DESCRIPCION_NOVEDAD}
                  </span>
                </div>
              </div>
            </Seccion>

            <Seccion numero={2} titulo="Fotos" ayuda={`Opcional · hasta ${MAX_FOTOS_NOVEDAD}`}>
              <input
                ref={inputFotos}
                type="file"
                accept="image/*"
                multiple
                onChange={agregarFotos}
                className="sr-only"
                aria-label="Adjuntar fotos"
              />
              <div className="grid grid-cols-3 gap-2.5">
                {fotos.map((f, i) => (
                  <div key={f.id} className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                    <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => quitarFoto(f.id)}
                      aria-label={`Quitar foto ${i + 1}`}
                      className="absolute top-1.5 right-1.5 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {fotos.length < MAX_FOTOS_NOVEDAD && (
                  <button
                    type="button"
                    onClick={() => inputFotos.current?.click()}
                    disabled={procesandoFotos}
                    className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-background text-muted-foreground transition-colors hover:bg-muted cursor-pointer disabled:opacity-60"
                  >
                    {procesandoFotos ? <Loader2 className="w-6 h-6 animate-spin" /> : <Camera className="w-6 h-6 text-foreground" />}
                    <span className="text-xs font-medium px-1 text-center">
                      {fotos.length ? "Agregar otra" : "Tomar o elegir foto"}
                    </span>
                  </button>
                )}
              </div>
              {avisoFotos && <p className="mt-2 text-xs text-destructive">{avisoFotos}</p>}
            </Seccion>

            <Seccion numero={3} titulo="Tus datos">
              <div className="space-y-3">
                <div>
                  <label htmlFor="nombre" className="block text-sm font-medium mb-1.5">
                    Tu nombre <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    autoComplete="name"
                    maxLength={120}
                    placeholder="Ej: María Gómez"
                    aria-invalid={intentoEnvio && !nombreValido}
                    className={`w-full h-12 rounded-xl border bg-background px-3.5 text-base outline-none transition-[box-shadow,border-color] placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                      intentoEnvio && !nombreValido ? "border-destructive" : "border-input focus-visible:border-ring"
                    }`}
                  />
                  {intentoEnvio && !nombreValido && (
                    <p className="mt-1 text-xs text-destructive">Escribe tu nombre para saber quién reporta.</p>
                  )}
                </div>
                <div>
                  <label htmlFor="contacto" className="block text-sm font-medium mb-1.5">
                    Teléfono o correo <span className="font-normal text-muted-foreground">· opcional</span>
                  </label>
                  <input
                    id="contacto"
                    value={contacto}
                    onChange={(e) => setContacto(e.target.value)}
                    autoComplete="tel"
                    inputMode="email"
                    maxLength={120}
                    placeholder="Por si necesitamos más detalles"
                    className="w-full h-12 rounded-xl border border-input bg-background px-3.5 text-base outline-none transition-[box-shadow,border-color] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                </div>
              </div>
              <input
                ref={sitioRef}
                name="sitio"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute -left-[9999px] h-px w-px opacity-0"
              />
            </Seccion>

            <p className="px-1 text-xs text-muted-foreground">
              El reporte se registra con la fecha y hora de envío y le llega de inmediato al equipo de Logística.
            </p>

            {errorEnvio && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                {errorEnvio}
              </div>
            )}
          </form>
        )}

        {estado.fase === "enviado" && (
          <div className="pt-6 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">¡Gracias! Recibimos tu reporte</h2>
            <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">
              Logística ya puede verlo. Guarda este número por si necesitas consultar el reporte.
            </p>
            <div className="mx-auto mt-5 max-w-xs rounded-xl border border-dashed border-border bg-card px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Número de radicado</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums tracking-tight">{estado.radicado}</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(estado.radicado);
                    setCopiado(true);
                  } catch {}
                }}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiado ? "Copiado" : "Copiar número"}
              </button>
            </div>
            <div className="mx-auto mt-5 max-w-xs text-left">
              <TarjetaEquipo equipo={estado.equipo} compacta />
            </div>
            <button
              type="button"
              onClick={otraNovedad}
              className="mx-auto mt-5 flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-semibold cursor-pointer hover:bg-muted"
            >
              <Wrench className="w-4 h-4" /> Reportar otra novedad de este equipo
            </button>
          </div>
        )}
      </div>

      {estado.fase === "formulario" && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/85 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto max-w-xl">
            <button
              type="submit"
              form="form-reporte"
              disabled={enviando || procesandoFotos}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:bg-primary/90 disabled:opacity-60 cursor-pointer"
            >
              {enviando && <Loader2 className="w-5 h-5 animate-spin" />}
              {enviando ? "Enviando…" : "Enviar reporte"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Encabezado() {
  const { resolvedTheme, setTheme } = useTheme();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const oscuro = montado && resolvedTheme === "dark";
  return (
    <header className="flex items-center gap-3 pb-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Wrench className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <h1 className="text-[17px] font-semibold leading-tight tracking-tight">Reportar novedad</h1>
        <p className="text-xs text-muted-foreground">Inventario de equipos · Clase Alpha</p>
      </div>
      <button
        type="button"
        onClick={() => setTheme(oscuro ? "light" : "dark")}
        aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        className="ml-auto grid h-11 w-11 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
      >
        {oscuro ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>
    </header>
  );
}

function TarjetaEquipo({ equipo, compacta = false }: { equipo: Equipo; compacta?: boolean }) {
  const Icono = TIPO_ACTIVO_ICONS[equipo.tipoActivo] ?? Wrench;
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      {!compacta && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Lock className="w-3.5 h-3.5" /> Equipo identificado por el código QR
          </span>
        </div>
      )}
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-muted">
          <Icono className="w-6 h-6" />
        </span>
        <div className="min-w-0">
          <h2 className={`${compacta ? "text-base" : "text-xl"} font-semibold leading-tight tracking-tight break-words`}>
            {equipo.nombre}
          </h2>
          <p className="text-sm text-muted-foreground">{TIPO_ACTIVO_LABELS[equipo.tipoActivo] ?? equipo.tipoActivo}</p>
        </div>
      </div>
      {!compacta && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Dato k="Grupo" v={equipo.grupo || "Sin grupo"} />
            <Dato k="Código RFID" v={equipo.rfid || "—"} mono />
          </div>
          {equipo.estado !== "activo" && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Este equipo figura como &quot;{UNIDAD_ESTADO_LABELS[equipo.estado]}&quot; en el inventario. Puedes reportar la
              novedad de todos modos.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Dato({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-muted/60 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</p>
      <p className={`mt-0.5 text-sm font-semibold truncate ${mono ? "font-mono" : ""}`}>{v}</p>
    </div>
  );
}

function Seccion({ numero, titulo, ayuda, children }: { numero: number; titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2.5 text-[15px] font-semibold">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {numero}
        </span>
        {titulo}
        {ayuda && <span className="text-xs font-normal text-muted-foreground">{ayuda}</span>}
      </h3>
      {children}
    </section>
  );
}

function EstadoCentral({
  icono,
  tono,
  titulo,
  children,
}: {
  icono: React.ReactNode;
  tono: "neutro" | "malo";
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[65dvh] flex-col items-center justify-center gap-3 px-2 text-center" role="status">
      <div
        className={`grid h-16 w-16 place-items-center rounded-2xl ${
          tono === "malo" ? "bg-destructive/10 text-destructive" : "bg-card border border-border text-foreground"
        }`}
      >
        {icono}
      </div>
      <h2 className="text-xl font-semibold tracking-tight">{titulo}</h2>
      <div className="max-w-sm text-sm text-muted-foreground flex flex-col items-center">{children}</div>
    </div>
  );
}
