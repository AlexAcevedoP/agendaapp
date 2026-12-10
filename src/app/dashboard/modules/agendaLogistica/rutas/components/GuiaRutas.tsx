"use client";

import React, { useState } from "react";
import {
  ArrowRight, Banknote, CheckCircle2, CornerUpLeft, LayoutList, MapPin, Package, Receipt, Route as RouteIcon,
  ShieldCheck, Smartphone, Truck, Undo2,
} from "lucide-react";
import { botonSecundarioCompacto, chipClass } from "./ui";

export type PestanaGuia = "planeacion" | "rutas" | "cobros" | "tarifas";

interface Paso {
  titulo: string;
  quien: "Logística" | "Conductor" | "Cuentas de cobro";
  donde: string;
  icon: typeof RouteIcon;
  resumen: string;
  puntos: string[];
  pestana?: PestanaGuia;
}

const PASOS: Paso[] = [
  {
    titulo: "Planear",
    quien: "Logística",
    donde: "appAgenda → Rutas → Planeación",
    icon: LayoutList,
    resumen: "Se ve qué servicios de la agenda necesitan entrega o recogida y cuáles no tienen conductor.",
    puntos: [
      "Marca los servicios que van juntos y arma la ruta desde ahí: el formulario abre ya lleno.",
      "Cada servicio puede ir a entregar, a recoger, o a las dos con «Agregar recogida».",
    ],
    pestana: "planeacion",
  },
  {
    titulo: "Armar la ruta",
    quien: "Logística",
    donde: "appAgenda → Rutas → Rutas",
    icon: RouteIcon,
    resumen: "Una ruta lleva un conductor, unas fechas y sus paradas, en el orden en que se recorren.",
    puntos: [
      "Paradas de servicios de la agenda, diligencias de mensajería (llevar o traer algo que no es un servicio) o las dos mezcladas.",
      "Las instrucciones de cada parada le salen al conductor resaltadas en amarillo.",
      "El teléfono de quien recibe o entrega es opcional y queda a un toque para llamar.",
    ],
    pestana: "rutas",
  },
  {
    titulo: "Recorrerla",
    quien: "Conductor",
    donde: "App de prestadores → Mis rutas",
    icon: Truck,
    resumen: "El conductor inicia la ruta y registra cada parada. Logística lo sigue en vivo desde Rutas.",
    puntos: [
      "Entrega: el nombre de quien recibe y una foto o su firma.",
      "Recogida: nombre, foto, firma y teléfono son opcionales.",
      "Si algo no se puede, queda como novedad con el motivo. Al terminar, la ruta queda completada.",
    ],
    pestana: "rutas",
  },
  {
    titulo: "Cobrarla",
    quien: "Conductor",
    donde: "App de prestadores → Nómina Conductores",
    icon: Smartphone,
    resumen: "Arma su cuenta de cobro con las rutas completadas que no ha cobrado. Cada una trae su valor sugerido.",
    puntos: [
      "Sugerido = toda la ruta (de «Iniciar ruta» a «Llegué a la oficina», minuto a minuto) × su valor hora ÷ 60. También ve el recorrido (hasta el último servicio) con su valor.",
      "Lo acepta o cobra otro valor: en ese caso tiene que contar por qué.",
      "Se cobran todas las rutas completadas: de servicios, solo de diligencias o mixtas.",
      "Una ruta entra en una sola cuenta: no se puede cobrar dos veces.",
      "Mientras logística no la apruebe, el conductor la puede corregir.",
    ],
  },
  {
    titulo: "Revisarla",
    quien: "Logística",
    donde: "appAgenda → Rutas → Cuentas de cobro",
    icon: ShieldCheck,
    resumen: "Ninguna cuenta llega a Cuentas de cobro sin pasar por aquí. Se aprueba o se le devuelve al conductor.",
    puntos: [
      "Cada ruta muestra el recorrido y toda la ruta con su valor, el valor hora, lo que cobra y la diferencia, con su explicación.",
      "Aprobar: sus rutas quedan liquidadas y la cuenta pasa a Cuentas de cobro. Si cobra distinto al sugerido, se confirma.",
      "Cambiar el valor de una ruta (por ejemplo, ponerle el sugerido) sin devolver la cuenta: al conductor le aparece la novedad en su app.",
      "O devolverla pidiendo el sugerido en las rutas que no aceptas: en su app le salen marcadas, con un botón para tomarlo.",
      "Devolver: con el motivo. El conductor lo ve en su app, la corrige y vuelve a «Por aprobar».",
      "Una ruta reabierta frena la aprobación: hay que devolver la cuenta.",
      "La aprobación se puede quitar mientras no tenga la aprobación final.",
    ],
    pestana: "cobros",
  },
  {
    titulo: "Aprobación final y pago",
    quien: "Cuentas de cobro",
    donde: "appAgenda → Cuentas de cobro",
    icon: Banknote,
    resumen: "La cuenta aprobada por logística espera ahí la aprobación final, como cualquier otra, y después se paga.",
    puntos: [
      "El conductor ve en su app en qué va: en revisión, devuelta, en Cuentas de cobro, aprobada o pagada.",
    ],
  },
];

const TONO_QUIEN: Record<Paso["quien"], string> = {
  "Logística": "bg-primary/10 text-primary ring-primary/30",
  "Conductor": "bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40",
  "Cuentas de cobro": "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40",
};

const ESTADOS_CUENTA = [
  {
    chip: "Por aprobar",
    clase: "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40",
    conductor: "En revisión de logística",
    texto: "La envió el conductor (o la corrigió). Espera que logística la revise.",
  },
  {
    chip: "Devuelta al conductor",
    clase: "bg-rose-500/10 text-rose-800 dark:text-rose-300 ring-rose-400/40",
    conductor: "Devuelta: corrígela",
    texto: "Logística le pidió una corrección. No avanza hasta que el conductor la guarde corregida.",
  },
  {
    chip: "Aprobada por logística",
    clase: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40",
    conductor: "En Cuentas de cobro",
    texto: "Rutas liquidadas. Está en Cuentas de cobro esperando la aprobación final.",
  },
  {
    chip: "Pagada",
    clase: "bg-emerald-600 text-white ring-emerald-600",
    conductor: "Pagada",
    texto: "Tuvo la aprobación final y se pagó. Ya no se toca.",
  },
];

const PREGUNTAS = [
  {
    p: "¿De dónde sale el valor sugerido?",
    r: "De toda la ruta, desde que el conductor toca «Iniciar ruta» hasta «Llegué a la oficina», contando cada minuto, por su valor hora (pestaña «Valor hora») y dividido entre 60. Ej.: 9 h 10 min × $ 12.000 = $ 110.000. Al lado se ve también el recorrido (del inicio al último servicio) con lo que vale, como referencia.",
  },
  {
    p: "¿Qué pasa si le cambio el valor hora a un conductor?",
    r: "El nuevo aplica a las rutas que empiezan desde la fecha que escojas; las anteriores siguen con el que tenían. El primero que le pongas también cubre las rutas que ya tenía. Si ya había enviado una cuenta, en la revisión verás que el sugerido cambió.",
  },
  {
    p: "¿Y si olvidó marcar la llegada a la oficina?",
    r: "En el detalle de la ruta, «Corregir horas» cambia el inicio o la llegada mientras la ruta no esté liquidada. La explicación es opcional; el conductor ve en su app que se corrigió, con las horas de antes y de ahora. Queda en la bitácora.",
  },
  {
    p: "¿Una ruta solo de diligencias se puede cobrar?",
    r: "Sí. Toda ruta completada se cobra, sin importar si sus paradas son servicios de la agenda, diligencias de mensajería o las dos. En la revisión, cada ruta dice cuántas hubo de cada una.",
  },
  {
    p: "¿Qué pasa si devuelvo una cuenta?",
    r: "Queda en «Devueltas» y el conductor la ve de primera en su app, con tu motivo. Cuando la guarda corregida, vuelve sola a «Por aprobar». Si no quieres esperar, la puedes aprobar igual desde «Devueltas».",
  },
  {
    p: "¿Y si me equivoqué al aprobar?",
    r: "En «Aprobadas», «Quitar aprobación» la saca de Cuentas de cobro y sus rutas vuelven a quedar abiertas. Solo se puede mientras no tenga la aprobación final ni esté pagada.",
  },
  {
    p: "¿Por qué no me deja aprobar una cuenta?",
    r: "Porque alguna de sus rutas ya no está completada: el conductor la reabrió después de cobrarla. Devuélvele la cuenta para que la revise.",
  },
  {
    p: "¿El conductor puede cobrar dos veces la misma ruta?",
    r: "No. Una ruta entra en una sola cuenta de cobro; en las siguientes ya no le aparece.",
  },
];

export default function GuiaRutas({ onIr }: { onIr: (pestana: PestanaGuia) => void }) {
  const [activo, setActivo] = useState(4);
  const paso = PASOS[activo];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="max-w-3xl">
        <h2 className="text-xl font-semibold text-foreground">Cómo funciona: de la ruta al pago</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Seis pasos entre logística, el conductor y Cuentas de cobro. Toca cada uno para ver qué pasa, quién lo hace
          y dónde.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <ol className="grid grid-cols-6 border-b border-border max-lg:grid-cols-3 max-sm:grid-cols-1" aria-label="Pasos">
          {PASOS.map((p, i) => {
            const sel = i === activo;
            return (
              <li key={p.titulo} className="contents">
                <button
                  type="button"
                  onClick={() => setActivo(i)}
                  aria-pressed={sel}
                  className={`relative flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 max-sm:min-h-12 ${
                    sel ? "bg-primary/10" : "hover:bg-muted/60"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-full text-sm font-semibold ${
                      sel ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${sel ? "text-foreground" : "text-foreground/80"}`}>
                      {p.titulo}
                    </span>
                    <span className="block text-[13px] text-muted-foreground">{p.quien}</span>
                  </span>
                  {sel && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary max-sm:hidden" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`${chipClass} ${TONO_QUIEN[paso.quien]}`}>{paso.quien}</span>
              <span className="text-[13px] text-muted-foreground">{paso.donde}</span>
            </div>
            <h3 className="mt-3 flex items-center gap-2 text-lg font-semibold text-foreground">
              <paso.icon className="h-5 w-5 text-primary" />
              {activo + 1}. {paso.titulo}
            </h3>
            <p className="mt-1 text-[15px] text-foreground/90">{paso.resumen}</p>
            <ul className="mt-3 space-y-2">
              {paso.puntos.map((punto) => (
                <li key={punto} className="flex items-start gap-2 text-sm text-foreground/90">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {punto}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {paso.pestana && (
                <button
                  type="button"
                  onClick={() => onIr(paso.pestana!)}
                  className={`${botonSecundarioCompacto} max-sm:h-11 max-sm:w-full`}
                >
                  Ir a{" "}
                  {paso.pestana === "planeacion"
                    ? "Planeación"
                    : paso.pestana === "rutas"
                      ? "Rutas"
                      : paso.pestana === "tarifas"
                        ? "Valor hora"
                        : "Cuentas de cobro"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              {activo < PASOS.length - 1 && (
                <button
                  type="button"
                  onClick={() => setActivo(activo + 1)}
                  className="inline-flex items-center gap-1.5 h-9 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary/10 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-11 max-sm:w-full max-sm:justify-center"
                >
                  Siguiente: {PASOS[activo + 1].titulo}
                </button>
              )}
            </div>
          </div>

          <MiniEscena paso={activo} />
        </div>
      </section>

      <section>
        <h3 className="text-base font-semibold text-foreground">Qué puede llevar una ruta</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">Las tres se recorren igual y se cobran igual.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <TarjetaTipo
            icon={Package}
            titulo="Solo servicios"
            texto="Entregas y recogidas de servicios de la agenda (COT)."
            ejemplo="2 servicios"
          />
          <TarjetaTipo
            icon={MapPin}
            titulo="Solo diligencias"
            texto="Mensajería: llevar o traer algo que no es un servicio. Con descripción y contacto."
            ejemplo="3 diligencias"
          />
          <TarjetaTipo
            icon={RouteIcon}
            titulo="Mixta"
            texto="Servicios y diligencias en el mismo recorrido, en el orden que convenga."
            ejemplo="2 servicios · 1 diligencia"
          />
        </div>
      </section>

      <section>
        <h3 className="text-base font-semibold text-foreground">En qué va una cuenta de cobro</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Lo que ves en la revisión y lo que ve el conductor en su app son el mismo estado.
        </p>
        <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm max-sm:hidden">
            <thead>
              <tr className="border-b border-border text-left text-[13px] text-muted-foreground">
                <th className="px-4 py-2 font-medium">Aquí (logística)</th>
                <th className="px-4 py-2 font-medium">En la app del conductor</th>
                <th className="px-4 py-2 font-medium">Qué significa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ESTADOS_CUENTA.map((e) => (
                <tr key={e.chip} className="align-top">
                  <td className="px-4 py-2.5">
                    <span className={`${chipClass} ${e.clase}`}>{e.chip}</span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-foreground">{e.conductor}</td>
                  <td className="px-4 py-2.5 text-foreground/90">{e.texto}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-border sm:hidden">
            {ESTADOS_CUENTA.map((e) => (
              <li key={e.chip} className="px-4 py-3">
                <span className={`${chipClass} ${e.clase}`}>{e.chip}</span>
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  El conductor ve: <span className="font-medium text-foreground">{e.conductor}</span>
                </p>
                <p className="mt-0.5 text-sm text-foreground/90">{e.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h3 className="text-base font-semibold text-foreground">Preguntas frecuentes</h3>
        <div className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
          {PREGUNTAS.map((q) => (
            <details key={q.p} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-foreground max-sm:min-h-11 [&::-webkit-details-marker]:hidden">
                {q.p}
                <span className="text-muted-foreground transition-transform group-open:rotate-90" aria-hidden>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </summary>
              <p className="mt-2 text-sm text-foreground/90">{q.r}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function TarjetaTipo({
  icon: Icono, titulo, texto, ejemplo,
}: {
  icon: typeof RouteIcon;
  titulo: string;
  texto: string;
  ejemplo: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icono className="h-4.5 w-4.5" />
        </span>
        <span className="font-semibold text-foreground">{titulo}</span>
      </div>
      <p className="mt-2 text-sm text-foreground/90">{texto}</p>
      <p className="mt-2 text-[13px] text-muted-foreground">
        En la cuenta: <span className="font-medium text-foreground">{ejemplo}</span>
      </p>
    </div>
  );
}

function MiniEscena({ paso }: { paso: number }) {
  const marco = "rounded-xl border border-border bg-muted/30 p-4 text-sm";
  if (paso === 4) {
    return (
      <div className={marco} aria-hidden>
        <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[13px] font-semibold">CC-0000</span>
            <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>Por aprobar</span>
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">RUT-0001 · 2 servicios · 1 diligencia</p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-md bg-muted/60 px-2 py-1.5 text-[12px] tabular-nums">
            <span className="text-muted-foreground">Sugerido</span>
            <span className="text-right font-medium">$ 110.000</span>
            <span className="text-muted-foreground">Cobra</span>
            <span className="text-right font-semibold">$ 130.000</span>
            <span className="col-span-2 text-right font-medium text-amber-700 dark:text-amber-300">+ $ 20.000 · «peaje»</span>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-rose-700 dark:text-rose-300">
              <CornerUpLeft className="h-3.5 w-3.5" /> Devolver al conductor
            </span>
            <span className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground">
              <ShieldCheck className="h-3.5 w-3.5" /> Aprobar y pasar a Cuentas de cobro
            </span>
          </div>
        </div>
      </div>
    );
  }
  if (paso === 3) {
    return (
      <div className={marco} aria-hidden>
        <div className="mx-auto w-48 rounded-2xl border-4 border-foreground/15 bg-card p-3">
          <p className="text-[13px] font-semibold">Nómina Conductores</p>
          {["RUT-0001", "RUT-0002"].map((r, i) => (
            <div key={r} className="mt-2 rounded-lg border border-primary/40 bg-primary/5 p-2">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> {r}
              </p>
              <p className="text-[12px] text-muted-foreground">
                {i ? "3 diligencias · 5 h" : "2 servicios · 7 h 30 min"}
              </p>
              <p className="mt-1 flex items-center justify-between rounded border border-border bg-background px-1.5 text-[13px] tabular-nums">
                <span className="text-[11px] text-muted-foreground">Sugerido</span>
                <span className="font-semibold">$ {i ? "60.000" : "90.000"}</span>
              </p>
            </div>
          ))}
          <p className="mt-2 rounded-lg bg-primary py-1 text-center text-[12px] font-semibold text-primary-foreground">
            Enviar cuenta de cobro
          </p>
        </div>
      </div>
    );
  }
  if (paso === 5) {
    return (
      <div className={`${marco} space-y-2`} aria-hidden>
        {[
          { t: "Aprobada por logística", c: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40" },
          { t: "Aprobada en Cuentas de cobro", c: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40" },
          { t: "Pagada", c: "bg-emerald-600 text-white ring-emerald-600" },
        ].map((e, i) => (
          <div key={e.t} className="flex items-center gap-2">
            <span className={`${chipClass} ${e.c}`}>{e.t}</span>
            {i < 2 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />}
          </div>
        ))}
        <p className="pt-1 text-[13px] text-muted-foreground">
          <Receipt className="mr-1 inline h-3.5 w-3.5" />
          Si hace falta, «Quitar aprobación» la devuelve a revisión antes de la aprobación final.
          <Undo2 className="ml-1 inline h-3.5 w-3.5" />
        </p>
      </div>
    );
  }
  const paradas = [
    { n: "Entrega · COT-0001", c: "bg-emerald-500" },
    { n: "Diligencia · Documentos", c: "bg-violet-500" },
    { n: "Recogida · COT-0002", c: paso === 2 ? "bg-sky-500" : "bg-slate-400" },
  ];
  return (
    <div className={marco} aria-hidden>
      <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[13px] font-semibold">RUT-0001</span>
          <span
            className={`${chipClass} ${
              paso === 2
                ? "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-400/30"
                : "bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-400/30"
            }`}
          >
            {paso === 2 ? "En curso" : "Planeada"}
          </span>
        </div>
        <ol className="mt-3 space-y-2">
          {paradas.map((p, i) => (
            <li key={p.n} className="flex items-center gap-2 text-[13px]">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold text-white ${p.c}`}>
                {i + 1}
              </span>
              {p.n}
            </li>
          ))}
        </ol>
        {paso === 1 && (
          <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[12px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            Instrucción: preguntar por recepción.
          </p>
        )}
      </div>
    </div>
  );
}
