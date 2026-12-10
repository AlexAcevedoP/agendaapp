"use client";

import React, { useState } from "react";
import { EyeOff, Pin, UserRound } from "lucide-react";
import { COLOR_FORMULARIO_UI, type ColorFormulario, type TipoCampo } from "@/lib/pqrs/tipos";
import IconoPqrs from "./IconoPqrs";

export interface CampoPrevia {
  uid: string;
  etiqueta: string;
  icono: string | null;
  tipo: TipoCampo;
  placeholder: string | null;
  ayuda: string | null;
  opciones: string[];
  requerido: boolean;
  ocultarAnonimo: boolean;
  activo: boolean;
}

export interface MotivoPrevia {
  key: string;
  nombre: string;
  icono: string | null;
  color: ColorFormulario;
}

export default function VistaPrevia({
  motivos,
  motivoActivo,
  permiteAnonimo,
  campos,
}: {
  motivos: MotivoPrevia[];
  motivoActivo: string;
  permiteAnonimo: boolean;
  campos: CampoPrevia[];
}) {
  const [anonimo, setAnonimo] = useState(false);
  const visibles = campos.filter((c) => c.activo && !(anonimo && permiteAnonimo && c.ocultarAnonimo));

  const caja =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 text-[13px] text-zinc-800 placeholder:text-zinc-400 outline-none focus:border-zinc-500 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100";

  return (
    <div className="mx-auto w-full max-w-[22rem] rounded-[2rem] border-[6px] border-zinc-800 bg-zinc-50 shadow-xl dark:border-zinc-700 dark:bg-zinc-950 overflow-hidden">
      <div className="max-h-[38rem] overflow-y-auto px-4 pb-6 pt-5 [font-family:'Merriweather_Sans',system-ui,sans-serif]">
        <p className="text-[11px] text-zinc-500">Quejas y sugerencias ›</p>
        <p className="text-base font-bold text-zinc-800 dark:text-zinc-100">Nuevo envío</p>

        <p className="mt-4 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
          <Pin className="mr-1 inline h-3.5 w-3.5 text-zinc-500" aria-hidden />
          Motivo <span className="text-red-600">*</span>
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {motivos.map((m) => {
            const activo = m.key === motivoActivo;
            return (
              <div
                key={m.key}
                className={`flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2.5 text-center ${
                  activo
                    ? "border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                <IconoPqrs nombre={m.icono} className={`h-6 w-6 ${COLOR_FORMULARIO_UI[m.color].icono}`} />
                <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 break-words">
                  {m.nombre || "Sin nombre"}
                </span>
              </div>
            );
          })}
        </div>

        {permiteAnonimo && (
          <>
            <p className="mt-4 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">¿Cómo quieres enviarlo?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                { v: false, t: "Con mi nombre", i: <UserRound className="h-3.5 w-3.5" /> },
                { v: true, t: "Anónimo", i: <EyeOff className="h-3.5 w-3.5" /> },
              ].map((o) => (
                <button
                  key={o.t}
                  type="button"
                  onClick={() => setAnonimo(o.v)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[12px] font-semibold cursor-pointer ${
                    anonimo === o.v
                      ? "border-2 border-emerald-500 bg-emerald-50 text-zinc-800 dark:bg-emerald-950/40 dark:text-zinc-100"
                      : "border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  {o.i}
                  {o.t}
                </button>
              ))}
            </div>
            {anonimo && (
              <p className="mt-2 rounded-lg bg-sky-50 px-2.5 py-2 text-[11px] leading-snug text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
                No guardamos tu nombre ni tu correo. No podrás ver la respuesta en tu historial.
              </p>
            )}
          </>
        )}

        <div className="mt-2 space-y-4">
          {visibles.length === 0 && (
            <p className="mt-4 rounded-lg border border-dashed border-zinc-300 p-4 text-center text-[12px] text-zinc-500">
              Este formulario no tiene campos visibles.
            </p>
          )}
          {visibles.map((c) => (
            <div key={c.uid} className="pt-2">
              <p className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100 break-words">
                {c.icono && <IconoPqrs nombre={c.icono} className="mr-1 inline h-3.5 w-3.5 -translate-y-px text-zinc-500" />}
                {c.etiqueta || "Pregunta sin título"}{" "}
                {c.requerido ? (
                  <span className="text-red-600">*</span>
                ) : (
                  <span className="font-normal text-zinc-500">(opcional)</span>
                )}
              </p>
              {c.ayuda && <p className="mt-0.5 text-[11px] text-zinc-500">{c.ayuda}</p>}
              <div className="mt-1.5">
                <ControlPrevia campo={c} caja={caja} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid h-11 place-items-center rounded-lg bg-emerald-500 text-sm font-bold text-white">
          Enviar
        </div>
      </div>
    </div>
  );
}

function ControlPrevia({ campo, caja }: { campo: CampoPrevia; caja: string }) {
  const ph = campo.placeholder || undefined;
  switch (campo.tipo) {
    case "parrafo":
      return <textarea rows={3} placeholder={ph} className={`${caja} py-2`} />;
    case "seleccion":
      return (
        <select className={`${caja} h-10`} defaultValue="">
          <option value="" disabled>{ph || "Selecciona una opción"}</option>
          {campo.opciones.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    case "opciones":
    case "si_no": {
      const opciones = campo.tipo === "si_no" ? ["Sí", "No"] : campo.opciones;
      return (
        <div className="flex flex-wrap gap-1.5">
          {opciones.map((o) => (
            <label
              key={o}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-[12px] text-zinc-700 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:has-[:checked]:bg-emerald-950/40 cursor-pointer"
            >
              <input type="radio" name={campo.uid} className="accent-emerald-600" />
              {o}
            </label>
          ))}
        </div>
      );
    }
    case "fecha":
      return <input type="date" className={`${caja} h-10`} />;
    case "numero":
      return <input type="text" inputMode="decimal" placeholder={ph} className={`${caja} h-10`} />;
    case "telefono":
      return <input type="tel" placeholder={ph} className={`${caja} h-10`} />;
    case "correo":
      return <input type="email" placeholder={ph} className={`${caja} h-10`} />;
    default:
      return <input type="text" placeholder={ph} className={`${caja} h-10`} />;
  }
}
