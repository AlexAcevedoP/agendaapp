"use client";

import React from "react";
import { Camera, Images, Lock } from "lucide-react";
import type { CampoHv } from "@/lib/hojas-vida/tipos";
import { SERVICIO_EJEMPLO } from "./ejemplo";

export default function VistaPreviaCelular({
  titulo,
  logoIzquierdo,
  logoDerecho,
  campos,
}: {
  titulo: string;
  logoIzquierdo: string | null;
  logoDerecho: string | null;
  campos: CampoHv[];
}) {
  const visibles = campos.filter((c) => c.activo);
  const caja =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 text-[13px] text-zinc-800 placeholder:text-zinc-400 outline-none dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100";

  const filas: CampoHv[][] = [];
  for (let i = 0; i < visibles.length; i++) {
    const c = visibles[i];
    const s = visibles[i + 1];
    if (c.ancho === "medio" && s?.ancho === "medio" && c.tipo !== "imagen" && s.tipo !== "imagen") {
      filas.push([c, s]);
      i++;
    } else filas.push([c]);
  }

  return (
    <div className="mx-auto w-full max-w-[22rem] overflow-hidden rounded-[2rem] border-[6px] border-zinc-800 bg-zinc-50 shadow-xl dark:border-zinc-700 dark:bg-zinc-950">
      <div className="max-h-[42rem] overflow-y-auto px-4 pb-6 pt-5 [font-family:'Merriweather_Sans',system-ui,sans-serif]">
        <p className="text-[11px] text-zinc-500">Hojas de vida › {titulo || "Hoja de vida"} › COT-{SERVICIO_EJEMPLO.cot}</p>
        <div className="mt-2 rounded-xl bg-[#eceefb] px-3 pb-3 pt-3 dark:bg-zinc-900">
          <div className="flex items-start justify-between gap-2">
            {logoIzquierdo ? <img src={logoIzquierdo} alt="" className="h-10 w-auto object-contain" /> : <span />}
            {logoDerecho ? <img src={logoDerecho} alt="" className="h-7 w-auto object-contain" /> : <span />}
          </div>
          <p className="mt-2 text-center text-[15px] font-bold text-[#0a1551] dark:text-zinc-100">{titulo || "Hoja de vida sin título"}</p>
        </div>

        <div className="mt-3 space-y-3">
          {filas.map((fila) => (
            <div key={fila.map((c) => c.clave).join("+")} className={fila.length === 2 ? "grid grid-cols-2 gap-2" : ""}>
              {fila.map((c) => (
                <CampoPrevia key={c.clave} campo={c} caja={caja} />
              ))}
            </div>
          ))}
        </div>

        <div className="mt-6 grid h-11 place-items-center rounded-lg bg-emerald-500 text-sm font-bold text-white">Enviar a mis informes</div>
      </div>
    </div>
  );
}

function CampoPrevia({ campo: c, caja }: { campo: CampoHv; caja: string }) {
  if (c.tipo === "seccion") {
    return (
      <div className="pt-2">
        <p className="text-[14px] font-bold leading-snug text-[#0a1551] dark:text-zinc-100">{c.etiqueta}</p>
        {c.ayuda && <p className="mt-0.5 text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">{c.ayuda}</p>}
      </div>
    );
  }
  if (c.tipo === "texto_fijo") {
    return (
      <p className={c.estilo === "destacado" ? "py-2 text-center text-[13px] font-bold text-[#0a1551] dark:text-zinc-100" : "rounded-lg bg-sky-50 px-2.5 py-2 text-[11px] font-semibold text-sky-900 dark:bg-sky-950/40 dark:text-sky-100"}>
        {c.etiqueta}
      </p>
    );
  }

  const prellenado = c.prellenar ? SERVICIO_EJEMPLO[c.prellenar] : "";
  const etiqueta = (
    <p className="text-[12px] font-semibold leading-snug text-zinc-800 dark:text-zinc-100">
      {c.etiqueta} {c.requerido && <span className="text-red-600">*</span>}
      {c.bloqueado && <Lock className="ml-1 inline h-3 w-3 -translate-y-px text-zinc-400" aria-label="No editable" />}
    </p>
  );

  let control: React.ReactNode;
  switch (c.tipo) {
    case "parrafo":
      control = <textarea rows={3} placeholder={c.placeholder ?? undefined} className={`${caja} py-2`} />;
      break;
    case "si_no":
      control = (
        <div className="flex gap-1.5">
          {["Sí", "No"].map((o) => (
            <span key={o} className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-[12px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              {o}
            </span>
          ))}
        </div>
      );
      break;
    case "opciones":
      control = (
        <div className="flex flex-wrap gap-1.5">
          {c.opciones.map((o) => (
            <span key={o} className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-[12px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              {o}
            </span>
          ))}
        </div>
      );
      break;
    case "seleccion":
      control = (
        <select className={`${caja} h-9`} defaultValue="">
          <option value="" disabled>{c.placeholder || "Selecciona una opción"}</option>
          {c.opciones.map((o) => <option key={o}>{o}</option>)}
        </select>
      );
      break;
    case "matriz_si_no":
      control = (
        <div className="space-y-1.5">
          {c.opciones.map((fila, i) => (
            <div key={i} className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-700 dark:bg-zinc-900">
              <p className="text-[11px] leading-snug text-zinc-700 dark:text-zinc-200">{fila}</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {["Sí", "No"].map((o) => (
                  <span key={o} className="grid h-7 place-items-center rounded-md border border-zinc-300 text-[11px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                    {o}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
      break;
    case "imagen":
      control =
        c.maxFotos > 1 ? (
          <div className="space-y-1">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { t: "Tomar foto", i: Camera },
                { t: "De la galería", i: Images },
              ].map((o) => (
                <div key={o.t} className="grid h-16 place-items-center rounded-lg border-2 border-dashed border-zinc-300 bg-white text-[11px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
                  <span className="flex flex-col items-center gap-1">
                    <o.i className="h-4 w-4" />
                    {o.t}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[10.5px] text-zinc-500">0 de {c.maxFotos} fotos</p>
          </div>
        ) : (
          <div className="grid h-20 place-items-center rounded-lg border-2 border-dashed border-zinc-300 bg-white text-[11px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
            <span className="inline-flex items-center gap-1.5">
              <Camera className="h-4 w-4" />
              Tomar o subir foto
            </span>
          </div>
        );
      break;
    default:
      control = (
        <input
          readOnly={c.bloqueado}
          defaultValue={prellenado || undefined}
          placeholder={c.placeholder ?? undefined}
          className={`${caja} h-9 ${c.bloqueado ? "bg-zinc-100 text-zinc-500 dark:bg-zinc-800" : ""}`}
          type={c.tipo === "fecha_hora" ? "datetime-local" : c.tipo === "fecha" ? "date" : "text"}
        />
      );
  }

  return (
    <div className="space-y-1">
      {etiqueta}
      {c.ayuda && <p className="text-[10.5px] leading-snug text-zinc-500">{c.ayuda}</p>}
      {control}
    </div>
  );
}
