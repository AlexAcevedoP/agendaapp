"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Info, Loader2, MessageCircle, UserPlus, X } from "lucide-react";
import { getMensajeConductor } from "@/utils/enviarWhatsApp";
import {
  DEPARTAMENTOS, ciudadesDe, normalizarCelular, validarNuevoConductor,
  type CampoConductor, type DatosNuevoConductor, type ErroresConductor, type ResultadoAltaConductor,
} from "@/lib/nuevo-conductor";
import type { Conductor } from "../types";
import { ErrorNuevoConductor, registrarConductor } from "../hooks/useRutas";
import { inputClass, selectClass } from "../../inventario/components/formStyles";
import { botonPrimario, botonTexto, campoTactil, etiquetaClass } from "./ui";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreado: (conductor: Conductor) => void;
  notaFinal?: string;
}

type Formulario = Record<CampoConductor, string>;

const VACIO: Formulario = {
  nombre: "", apellidos: "", documento: "", correo: "", celular: "", direccion: "", departamento: "", ciudad: "",
};

const CAMPOS: CampoConductor[] = [
  "nombre", "apellidos", "documento", "celular", "correo", "direccion", "departamento", "ciudad",
];

const AYUDAS: Partial<Record<CampoConductor, string>> = {
  documento: "Solo números. Es su contraseña para entrar a Prestadores.",
  celular: "Para llamarlo y enviarle el acceso por WhatsApp.",
  correo: "Es su usuario en Prestadores: debe ser solo suyo.",
};

const campoClass = `${inputClass} ${campoTactil} aria-invalid:border-destructive aria-invalid:ring-destructive/20`;

function Campo({
  id, etiqueta, error, ayuda, className, children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={etiquetaClass}>
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={`${id}-nota`} className="mt-1 text-[13px] font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-nota`} className="mt-1 text-[13px] text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

export default function NuevoConductorModal({ isOpen, onClose, onCreado, notaFinal }: Props) {
  const [form, setForm] = useState<Formulario>(VACIO);
  const [errores, setErrores] = useState<ErroresConductor>({});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState<{ datos: DatosNuevoConductor; resultado: ResultadoAltaConductor } | null>(null);
  const enviando = useRef(false);
  const id = useId();

  useEffect(() => {
    if (!isOpen) return;
    setForm(VACIO);
    setErrores({});
    setError(null);
    setGuardando(false);
    setListo(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const idCampo = (campo: CampoConductor) => `${id}-${campo}`;
  const marcado = (campo: CampoConductor) => ({
    id: idCampo(campo),
    "aria-invalid": errores[campo] ? true : undefined,
    "aria-describedby": errores[campo] || AYUDAS[campo] ? `${idCampo(campo)}-nota` : undefined,
  });
  const nota = (campo: CampoConductor) => ({ id: idCampo(campo), error: errores[campo], ayuda: AYUDAS[campo] });

  const cambiar = (campo: CampoConductor, valor: string) => {
    setForm((prev) => ({ ...prev, [campo]: valor, ...(campo === "departamento" ? { ciudad: "" } : {}) }));
    setErrores((prev) => {
      if (!prev[campo] && !(campo === "departamento" && prev.ciudad)) return prev;
      const next = { ...prev };
      delete next[campo];
      if (campo === "departamento") delete next.ciudad;
      return next;
    });
  };

  const enfocarPrimerError = (errs: ErroresConductor) => {
    const primero = CAMPOS.find((c) => errs[c]);
    if (primero) document.getElementById(idCampo(primero))?.focus();
  };

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando.current) return;
    setError(null);

    const validado = validarNuevoConductor(form);
    if ("errores" in validado) {
      setErrores(validado.errores);
      enfocarPrimerError(validado.errores);
      return;
    }

    enviando.current = true;
    setGuardando(true);
    try {
      const resultado = await registrarConductor(validado.data);
      onCreado(resultado.conductor);
      setListo({ datos: validado.data, resultado });
    } catch (err: any) {
      if (err instanceof ErrorNuevoConductor && Object.keys(err.errores).length > 0) {
        setErrores(err.errores);
        enfocarPrimerError(err.errores);
      }
      setError(err?.message || "No fue posible crear el conductor. Intenta de nuevo.");
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  const ciudades = ciudadesDe(form.departamento);
  const titulo = listo ? (listo.resultado.yaEraConductor ? "Conductor completado" : "Conductor creado") : "Nuevo conductor";

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={guardando ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className="relative flex flex-col bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl m-4 max-h-[92vh] overflow-y-auto max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border sticky top-0 bg-card z-10 max-sm:px-4 max-sm:py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10 flex-shrink-0 max-sm:hidden">
              <UserPlus className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 id={`${id}-titulo`} className="text-xl font-semibold text-foreground">
                {titulo}
              </h2>
              <p className="text-sm text-muted-foreground max-sm:hidden">
                Queda con el rol Conductores, la habilidad Conductor y usuario para entrar a Prestadores
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer flex-shrink-0 disabled:opacity-50 max-sm:h-11"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
            Cerrar
          </button>
        </div>

        {listo ? (
          <Resultado listo={listo} notaFinal={notaFinal} onClose={onClose} />
        ) : (
          <form onSubmit={crear} noValidate className="flex flex-1 flex-col">
            <div className="flex-1 px-6 py-5 space-y-5 max-sm:px-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-sm:gap-3">
                <Campo {...nota("nombre")} etiqueta="Nombre">
                  <input
                    {...marcado("nombre")}
                    type="text"
                    value={form.nombre}
                    onChange={(e) => cambiar("nombre", e.target.value)}
                    disabled={guardando}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="words"
                    maxLength={80}
                    placeholder="Ej.: Carlos"
                    className={campoClass}
                  />
                </Campo>
                <Campo {...nota("apellidos")} etiqueta="Apellidos">
                  <input
                    {...marcado("apellidos")}
                    type="text"
                    value={form.apellidos}
                    onChange={(e) => cambiar("apellidos", e.target.value)}
                    disabled={guardando}
                    autoComplete="off"
                    autoCapitalize="words"
                    maxLength={80}
                    placeholder="Ej.: Ramírez Gómez"
                    className={campoClass}
                  />
                </Campo>
                <Campo {...nota("documento")} etiqueta="Documento">
                  <input
                    {...marcado("documento")}
                    type="text"
                    inputMode="numeric"
                    value={form.documento}
                    onChange={(e) => cambiar("documento", e.target.value)}
                    disabled={guardando}
                    autoComplete="off"
                    maxLength={20}
                    placeholder="Ej.: 1020304050"
                    className={`${campoClass} font-mono tabular-nums placeholder:font-sans`}
                  />
                </Campo>
                <Campo {...nota("celular")} etiqueta="Celular">
                  <input
                    {...marcado("celular")}
                    type="tel"
                    inputMode="tel"
                    value={form.celular}
                    onChange={(e) => cambiar("celular", e.target.value)}
                    disabled={guardando}
                    autoComplete="off"
                    maxLength={20}
                    placeholder="Ej.: 300 123 4567"
                    className={`${campoClass} tabular-nums`}
                  />
                </Campo>
                <Campo {...nota("correo")} etiqueta="Correo" className="sm:col-span-2">
                  <input
                    {...marcado("correo")}
                    type="email"
                    inputMode="email"
                    value={form.correo}
                    onChange={(e) => cambiar("correo", e.target.value)}
                    disabled={guardando}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={120}
                    placeholder="correo@ejemplo.com"
                    className={campoClass}
                  />
                </Campo>
                <Campo {...nota("direccion")} etiqueta="Dirección" className="sm:col-span-2">
                  <input
                    {...marcado("direccion")}
                    type="text"
                    value={form.direccion}
                    onChange={(e) => cambiar("direccion", e.target.value)}
                    disabled={guardando}
                    autoComplete="off"
                    maxLength={200}
                    placeholder="Ej.: Cra 52a #44-37"
                    className={campoClass}
                  />
                </Campo>
                <Campo {...nota("departamento")} etiqueta="Departamento">
                  <select
                    {...marcado("departamento")}
                    value={form.departamento}
                    onChange={(e) => cambiar("departamento", e.target.value)}
                    disabled={guardando}
                    className={`${selectClass} ${campoTactil} aria-invalid:border-destructive aria-invalid:ring-destructive/20`}
                  >
                    <option value="">Selecciona el departamento</option>
                    {DEPARTAMENTOS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </Campo>
                <Campo {...nota("ciudad")} etiqueta="Ciudad o municipio">
                  <select
                    {...marcado("ciudad")}
                    value={form.ciudad}
                    onChange={(e) => cambiar("ciudad", e.target.value)}
                    disabled={guardando || !form.departamento}
                    className={`${selectClass} ${campoTactil} aria-invalid:border-destructive aria-invalid:ring-destructive/20`}
                  >
                    <option value="">
                      {form.departamento ? "Selecciona la ciudad" : "Elige primero el departamento"}
                    </option>
                    {ciudades.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </Campo>
              </div>

              <div className="rounded-lg border border-sky-200 dark:border-sky-900/60 bg-sky-50 dark:bg-sky-950/30 px-4 py-3 flex items-start gap-3">
                <Info className="h-5 w-5 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground/90">
                  Se crea en Alegra como proveedor (o se usa el contacto que ya tenga ese documento). En
                  Prestadores verá Rutas, Nómina conductores, Mi cuenta y Quejas: no ve Calendario, Informes ni
                  Cuentas de cobro.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-200 flex items-start gap-2"
                >
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 sticky bottom-0 bg-card max-sm:px-4 max-sm:py-3">
              <button type="button" onClick={onClose} disabled={guardando} className={`${botonTexto} max-sm:h-11`}>
                Cancelar
              </button>
              <button type="submit" disabled={guardando} className={`${botonPrimario} max-sm:h-11 max-sm:flex-1`}>
                {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                {guardando ? "Creando…" : "Crear conductor"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Resultado({
  listo, notaFinal, onClose,
}: {
  listo: { datos: DatosNuevoConductor; resultado: ResultadoAltaConductor };
  notaFinal?: string;
  onClose: () => void;
}) {
  const { datos, resultado } = listo;
  const { conductor, yaEraConductor, alegra, acceso, avisos } = resultado;
  const usuario = conductor.email || datos.correo;
  const contrasena = acceso.existia ? null : datos.documento;
  const celular = normalizarCelular(conductor.telefono || datos.celular);
  const urlWhatsApp = /^3\d{9}$/.test(celular)
    ? `https://api.whatsapp.com/send?phone=57${celular}&text=${encodeURIComponent(
        getMensajeConductor({ nombre: datos.nombre, usuario, contrasena })
      )}`
    : null;

  return (
    <>
      <div className="flex-1 px-6 py-5 space-y-4 max-sm:px-4">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-900 dark:text-emerald-100">
            <p className="text-[15px] font-semibold">
              {yaEraConductor ? `${conductor.nombre} ya era conductor` : `${conductor.nombre} ya es conductor`}
            </p>
            <p className="mt-0.5">
              {yaEraConductor
                ? "Se completó lo que le faltaba para entrar a Prestadores."
                : "Ya puede entrar a Prestadores y ver las rutas que le asignes."}
              {notaFinal ? ` ${notaFinal}` : ""}
            </p>
          </div>
        </div>

        <ul className="space-y-1.5 text-sm text-foreground">
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              Contacto en Alegra <span className="font-mono tabular-nums">{alegra.id}</span>
              <span className="text-muted-foreground"> · {alegra.existia ? "ya existía" : "nuevo"}</span>
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>Rol Conductores y habilidad Conductor</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              Usuario en Prestadores
              <span className="text-muted-foreground"> · {acceso.existia ? "ya existía" : "nuevo"}</span>
            </span>
          </li>
        </ul>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 min-w-0">
            <dt className="text-[13px] font-medium text-muted-foreground">Usuario (correo)</dt>
            <dd className="text-sm text-foreground mt-0.5 break-all">{usuario}</dd>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 min-w-0">
            <dt className="text-[13px] font-medium text-muted-foreground">Contraseña</dt>
            <dd className="text-sm text-foreground mt-0.5 break-all">
              {contrasena ? <span className="font-mono tabular-nums">{contrasena}</span> : "La que ya tenía"}
            </dd>
          </div>
        </dl>

        {avisos.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              Para revisar
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {avisos.map((aviso) => (
                <li key={aviso}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="px-6 py-4 border-t border-border flex flex-wrap items-center justify-end gap-2 sticky bottom-0 bg-card max-sm:px-4 max-sm:py-3">
        {urlWhatsApp && (
          <a
            href={urlWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-11 max-sm:flex-1"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar acceso por WhatsApp
          </a>
        )}
        <button type="button" onClick={onClose} className={`${botonPrimario} max-sm:h-11 max-sm:flex-1`}>
          Listo
        </button>
      </div>
    </>
  );
}
