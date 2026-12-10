"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { reemplazarParametroUrl } from "@/lib/parametro-url";
import {
  AlertTriangle, ArrowRight, CheckCircle2, Clock, CornerUpLeft, Loader2, MessageSquareWarning, Pencil, Receipt, RefreshCw,
  ShieldCheck, Undo2,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { MAX_MOTIVO_DEVOLUCION, type LineaCuentaConductor } from "@/lib/rutas-cobros";
import {
  TEXTO_SIN_SUGERENCIA, formatearMinutos, formatearPesos, motivoPidiendoSugerido, resumenCobroLinea,
  type ResumenCobroLinea,
} from "@/lib/rutas-tarifas";
import { textareaClass } from "../../inventario/components/formStyles";
import { ESTADO_RUTA_UI, formatearHora, formatearRango, resumenParadas } from "../types";
import {
  useCuentasConductores, type ConteosCuentas, type CuentaConductor, type EstadoCuentas,
} from "../hooks/useCuentasConductores";
import { botonPrimario, botonSecundario, botonTexto, chipClass, etiquetaClass } from "./ui";
import CambiarValorModal, { type LineaACambiar } from "./CambiarValorModal";

const dinero = formatearPesos;

function codigoDe(l: LineaCuentaConductor): string {
  return l.ruta?.codigo ?? (l.ruta_id ? `Ruta ${l.ruta_id}` : "—");
}

/** "+ $ 20.000" / "− $ 5.000". */
function conSigno(n: number): string {
  return `${n > 0 ? "+" : "−"} ${dinero(Math.abs(n))}`;
}

const FILTROS: { key: EstadoCuentas; label: string; vacio: string; vacioDetalle: string }[] = [
  {
    key: "por_aprobar",
    label: "Por aprobar",
    vacio: "No hay cuentas por aprobar",
    vacioDetalle: "Aparecen aquí cuando un conductor arma su cuenta de cobro en su app, o la corrige tras una devolución.",
  },
  {
    key: "devueltas",
    label: "Devueltas",
    vacio: "No hay cuentas devueltas",
    vacioDetalle: "Las que le devuelvas a un conductor esperan aquí hasta que las corrija.",
  },
  {
    key: "aprobadas",
    label: "Aprobadas",
    vacio: "Todavía no hay cuentas aprobadas",
    vacioDetalle: "Las que apruebes pasan aquí y a Cuentas de cobro, para la aprobación final.",
  },
];

const PASOS = [
  { titulo: "El conductor la arma", detalle: "Con el sugerido o su valor" },
  { titulo: "Logística la revisa", detalle: "Aquí: aprobar o devolver" },
  { titulo: "Cuentas de cobro", detalle: "Aprobación final" },
  { titulo: "Pago", detalle: "Tesorería" },
];

interface LineaRevisada {
  linea: LineaCuentaConductor;
  resumen: ResumenCobroLinea;
  /** El sugerido de hoy, el que se le puede pedir al devolver. `null` si no hay o ya lo cobra. */
  pedible: number | null;
}

function revisar(cuenta: CuentaConductor): LineaRevisada[] {
  return cuenta.lineas.map((linea) => {
    const resumen = resumenCobroLinea(linea.valor, linea.cobro);
    const hoy = linea.cobro?.actual?.valor ?? null;
    return { linea, resumen, pedible: hoy !== null && hoy !== linea.valor ? hoy : null };
  });
}

export default function CuentasConductores({
  activa,
  onIrAValorHora,
}: {
  activa: boolean;
  onIrAValorHora?: () => void;
}) {
  const { toast } = useToast();
  const { estado, setEstado, cuentas, conteos, loading, error, recargar, cambiarAprobacion, devolver, cambiarValor } =
    useCuentasConductores(activa);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState<LineaACambiar | null>(null);
  const filtro = FILTROS.find((f) => f.key === estado) ?? FILTROS[0];
  // Viene de la campana (?cuenta=CC-n): se lleva a la vista y se resalta un momento, una sola vez.
  const cuentaPedida = useRef(typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("cuenta"));
  useEffect(() => {
    const id = cuentaPedida.current;
    if (!id || loading) return;
    const tarjeta = document.getElementById(`cuenta-${id}`);
    if (!tarjeta) return;
    cuentaPedida.current = null;
    reemplazarParametroUrl("cuenta", null);
    tarjeta.scrollIntoView({ behavior: "smooth", block: "start" });
    tarjeta.animate?.([{ boxShadow: "0 0 0 4px rgb(37 99 235 / 0.5)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 2400 });
  }, [loading, cuentas]);

  const guardarValor = async (valor: number, explicacion: string | null) => {
    if (!cambiando) return;
    const linea = cambiando;
    const r = await cambiarValor(linea.cuentaId, linea.rutaId, { valor, valor_actual: linea.valor, explicacion });
    setCambiando(null);
    toast({
      variant: "success",
      title: "Valor cambiado",
      description: `${linea.codigo} quedó en ${dinero(r.despues)} (antes ${dinero(r.antes)}). La cuenta suma ${dinero(
        r.total
      )} y sigue por aprobar. ${linea.conductor || "El conductor"} ve la novedad en su app.`,
    });
  };

  const aprobar = async (cuenta: CuentaConductor, si: boolean) => {
    if (!si && !window.confirm(`¿Quitar la aprobación de ${cuenta.id}? Sale de Cuentas de cobro y sus rutas vuelven a quedar abiertas.`)) {
      return false;
    }
    setGuardando(cuenta.id);
    try {
      await cambiarAprobacion(cuenta.id, si);
      toast({
        variant: "success",
        title: si ? "Cuenta aprobada" : "Aprobación quitada",
        description: si
          ? `${cuenta.id} pasó a Cuentas de cobro por ${dinero(cuenta.total)}, pendiente de la aprobación final. Sus rutas quedaron liquidadas.`
          : `${cuenta.id} volvió a quedar por aprobar.`,
      });
      return true;
    } catch (e: any) {
      toast({ variant: "destructive", title: si ? "No se aprobó" : "No se quitó la aprobación", description: e?.message || "Intenta de nuevo." });
      return false;
    } finally {
      setGuardando(null);
    }
  };

  const devolverCuenta = async (cuenta: CuentaConductor, motivo: string, pedirSugerido: number[]): Promise<boolean> => {
    setGuardando(cuenta.id);
    try {
      await devolver(cuenta.id, motivo, pedirSugerido);
      toast({
        variant: "success",
        title: "Cuenta devuelta",
        description: `${cuenta.conductor || "El conductor"} la verá devuelta en su app con el motivo${
          pedirSugerido.length ? " y un botón para tomar el sugerido" : ""
        }. Cuando la corrija, vuelve a "Por aprobar".`,
      });
      return true;
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se devolvió", description: e?.message || "Intenta de nuevo." });
      return false;
    } finally {
      setGuardando(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center flex-shrink-0">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">Revisión de cuentas de cobro de conductores</h2>
            <p className="mt-0.5 text-sm text-muted-foreground max-w-2xl">
              Cada ruta trae el recorrido y toda la ruta con lo que vale cada uno; el sugerido es toda la ruta, minuto a minuto, por el valor hora del conductor. Al lado, lo que el
              conductor cobra. Ninguna cuenta llega a Cuentas de cobro sin pasar por aquí: apruébala o devuélvesela con lo
              que debe corregir.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={recargar}
          disabled={loading}
          className={`${botonSecundario} max-sm:h-11 max-sm:w-full`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      <CaminoDeLaCuenta />

      <div
        className="inline-flex rounded-lg border border-border bg-muted p-1 gap-1 max-sm:flex"
        role="tablist"
        aria-label="Estado de las cuentas"
      >
        {FILTROS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={estado === f.key}
            onClick={() => setEstado(f.key)}
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap px-4 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:flex-1 max-sm:gap-1.5 max-sm:px-1.5 max-sm:py-2.5 max-sm:text-[13px] ${
              estado === f.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f.label}
            <ConteoPestana estado={f.key} conteos={conteos} />
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={recargar} className="font-medium underline cursor-pointer">Reintentar</button>
        </div>
      ) : loading && cuentas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Buscando cuentas de cobro…</p>
        </div>
      ) : cuentas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-base font-medium text-foreground">{filtro.vacio}</p>
          <p className="mt-1 text-sm text-muted-foreground">{filtro.vacioDetalle}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {cuentas.map((cuenta) => (
            <TarjetaCuenta
              key={cuenta.id}
              cuenta={cuenta}
              guardando={guardando === cuenta.id}
              onAprobar={() => aprobar(cuenta, true)}
              onQuitar={() => aprobar(cuenta, false)}
              onDevolver={(motivo, pedir) => devolverCuenta(cuenta, motivo, pedir)}
              onIrAValorHora={onIrAValorHora}
              onCambiarValor={setCambiando}
            />
          ))}
        </ul>
      )}

      <CambiarValorModal linea={cambiando} onClose={() => setCambiando(null)} onGuardar={guardarValor} />
    </div>
  );
}

function ConteoPestana({ estado, conteos }: { estado: EstadoCuentas; conteos: ConteosCuentas }) {
  const n = conteos[estado];
  if (!n) return null;
  const tono =
    estado === "por_aprobar"
      ? "bg-amber-500 text-white"
      : estado === "devueltas"
        ? "bg-rose-500/15 text-rose-800 dark:text-rose-300"
        : "bg-foreground/10 text-foreground";
  return (
    <span className={`min-w-[1.375rem] rounded-full px-1.5 py-px text-xs font-semibold tabular-nums ${tono}`}>{n}</span>
  );
}

function CaminoDeLaCuenta() {
  return (
    <ol className="grid grid-cols-4 gap-2 rounded-xl border border-border bg-card p-3 max-sm:grid-cols-2" aria-label="Camino de la cuenta">
      {PASOS.map((p, i) => {
        const aqui = i === 1;
        return (
          <li
            key={p.titulo}
            aria-current={aqui ? "step" : undefined}
            className={`flex items-start gap-2.5 rounded-lg px-2.5 py-2 ${aqui ? "bg-primary/10 ring-1 ring-primary/30" : ""}`}
          >
            <span
              className={`grid h-6 w-6 flex-shrink-0 place-items-center rounded-full text-xs font-semibold ${
                aqui ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm font-medium ${aqui ? "text-foreground" : "text-foreground/80"}`}>{p.titulo}</span>
              <span className="block text-[13px] text-muted-foreground max-sm:hidden">{p.detalle}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ChipDiferencia({ diferencia, cambio = false }: { diferencia: number | null; cambio?: boolean }) {
  if (diferencia === null) return null;
  if (diferencia === 0 && cambio) {
    // Cobra lo que se le sugirió al enviarla, pero las horas o el valor hora cambiaron después
    return (
      <span
        className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40 whitespace-nowrap`}
        title="Era el sugerido cuando la envió; hoy el sugerido es otro"
      >
        <AlertTriangle className="h-3.5 w-3.5" /> Era el sugerido
      </span>
    );
  }
  if (diferencia === 0) {
    return (
      <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40 whitespace-nowrap`}>
        <CheckCircle2 className="h-3.5 w-3.5" /> El sugerido
      </span>
    );
  }
  return (
    <span
      className={`${chipClass} whitespace-nowrap tabular-nums ${
        diferencia > 0
          ? "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40"
          : "bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40"
      }`}
      title={diferencia > 0 ? "Cobra más que el sugerido" : "Cobra menos que el sugerido"}
    >
      {conSigno(diferencia)}
    </span>
  );
}

/** Lo que logística tiene que mirar en una ruta, en frases cortas. */
function avisosDeLinea(r: LineaRevisada, devuelta: boolean): { tono: "ambar" | "cielo" | "neutro"; texto: React.ReactNode }[] {
  const { resumen, linea } = r;
  const avisos: { tono: "ambar" | "cielo" | "neutro"; texto: React.ReactNode }[] = [];
  if (resumen.cruza_dia || resumen.jornada_larga) {
    avisos.push({
      tono: "ambar",
      texto: resumen.cruza_dia
        ? `Toda la ruta dura ${formatearMinutos(resumen.minutos)}: la llegada a la oficina quedó en otro día. Si la marcó tarde, corrige las horas en la ruta.`
        : `Toda la ruta dura ${formatearMinutos(resumen.minutos)}: revisa que la llegada a la oficina se haya marcado a tiempo.`,
    });
  }
  // Sin sugerido al enviarla, lo de hoy va en el aviso de "sin sugerido" (abajo)
  if (resumen.cambio_despues && resumen.sugerido !== null) {
    avisos.push({
      tono: "ambar",
      texto: (
        <>
          Cambiaron las horas o el valor hora después de que la envió: hoy el sugerido es{" "}
          <strong className="font-semibold">{dinero(resumen.cambio_despues.sugerido)}</strong>
          {resumen.cambio_despues.minutos !== null && ` (${formatearMinutos(resumen.cambio_despues.minutos)})`}.
        </>
      ),
    });
  }
  const ajuste = linea.cobro?.ajuste;
  if (ajuste) {
    avisos.push({
      tono: "cielo",
      texto: (
        <>
          {ajuste.por ?? "Logística"} cambió el valor de <strong className="font-semibold">{dinero(ajuste.antes)}</strong> a{" "}
          <strong className="font-semibold">{dinero(ajuste.despues)}</strong> · {formatearHora(ajuste.at)}
          {ajuste.explicacion ? ` · «${ajuste.explicacion}»` : ""}. El conductor ve la novedad en su app.
        </>
      ),
    });
  }
  const correccion = linea.cobro?.correccion_horas;
  if (correccion) {
    avisos.push({
      tono: "cielo",
      texto: (
        <>
          Horas corregidas por {correccion.por ?? "logística"} · {formatearHora(correccion.at)}
          {correccion.explicacion ? ` · «${correccion.explicacion}»` : ""}. El conductor lo ve en su app.
        </>
      ),
    });
  }
  if (resumen.sugerido === null && resumen.sin_sugerencia) {
    const hoy = linea.cobro?.actual?.valor ?? null;
    avisos.push({
      tono: hoy !== null ? "ambar" : "neutro",
      texto: (
        <>
          {linea.cobro?.enviado ? "Cuando la envió no tenía sugerido" : "Sin sugerido"}:{" "}
          {TEXTO_SIN_SUGERENCIA[resumen.sin_sugerencia].toLowerCase()}.
          {hoy !== null && (
            <>
              {" "}Hoy el sugerido sería <strong className="font-semibold">{dinero(hoy)}</strong>.
            </>
          )}
        </>
      ),
    });
  }
  if (devuelta && linea.cobro?.pedir_sugerido_at) {
    avisos.push({ tono: "cielo", texto: "Le pediste el sugerido en esta ruta." });
  }
  return avisos;
}

const TONO_AVISO = {
  ambar: "text-amber-800 dark:text-amber-300",
  cielo: "text-sky-800 dark:text-sky-300",
  neutro: "text-muted-foreground",
} as const;

/** `pedible` ya dice que hoy hay sugerido y que no es lo que cobra (aunque coincida con el que vio al enviarla). */
function ofrecePedir(r: LineaRevisada, puedePedir: boolean): boolean {
  return puedePedir && r.pedible !== null;
}

function hayDetalle(r: LineaRevisada, devuelta: boolean, puedePedir: boolean): boolean {
  return !!r.resumen.motivo || avisosDeLinea(r, devuelta).length > 0 || ofrecePedir(r, puedePedir);
}

function DetalleLinea({
  r, devuelta, puedePedir, onPedir,
}: {
  r: LineaRevisada;
  devuelta: boolean;
  puedePedir: boolean;
  onPedir: () => void;
}) {
  const avisos = avisosDeLinea(r, devuelta);
  const motivo = r.resumen.motivo;
  if (!hayDetalle(r, devuelta, puedePedir)) return null;
  return (
    <div className="space-y-1.5 text-[13px]">
      {motivo && (
        <p className="rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-foreground dark:border-amber-900/60 dark:bg-amber-950/20">
          <span className="font-medium text-amber-900 dark:text-amber-200">
            {r.linea.cobro?.ajuste
              ? `El conductor cobraba ${dinero(r.linea.cobro.ajuste.antes)} porque: `
              : "Por qué cobra otro valor: "}
          </span>
          <span className="break-words">«{motivo}»</span>
        </p>
      )}
      {avisos.map((a, i) => (
        <p key={i} className={`flex items-start gap-1.5 ${TONO_AVISO[a.tono]}`}>
          {a.tono === "cielo" ? (
            <Clock className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          )}
          <span className="min-w-0 break-words">{a.texto}</span>
        </p>
      ))}
      {ofrecePedir(r, puedePedir) && (
        <button
          type="button"
          onClick={onPedir}
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium text-rose-700 hover:bg-rose-500/10 dark:text-rose-300 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:min-h-11"
        >
          <CornerUpLeft className="h-3.5 w-3.5" />
          Devolver pidiendo el sugerido ({dinero(r.pedible)})
        </button>
      )}
    </div>
  );
}

function TarjetaCuenta({
  cuenta, guardando, onAprobar, onQuitar, onDevolver, onIrAValorHora, onCambiarValor,
}: {
  cuenta: CuentaConductor;
  guardando: boolean;
  onAprobar: () => Promise<boolean>;
  onQuitar: () => Promise<boolean>;
  onDevolver: (motivo: string, pedirSugerido: number[]) => Promise<boolean>;
  onIrAValorHora?: () => void;
  onCambiarValor: (linea: LineaACambiar) => void;
}) {
  const [devolviendo, setDevolviendo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [pedidas, setPedidas] = useState<Set<number>>(() => new Set());
  const revisadas = useMemo(() => revisar(cuenta), [cuenta]);
  const abiertas = cuenta.lineas.filter((l) => l.ruta && l.ruta.estado !== "completada");
  const sumaLineas = cuenta.lineas.reduce((s, l) => s + l.valor, 0);
  const puedeQuitar = cuenta.aprobada_logistica && !cuenta.aprobada && !cuenta.pagada;
  const dev = cuenta.devolucion;
  const devuelta = !cuenta.aprobada_logistica && !!dev && !dev.atendida_at;
  const corregida = !cuenta.aprobada_logistica && !!dev?.atendida_at;
  const enRevision = !cuenta.aprobada_logistica;

  const conSugerido = revisadas.filter((r) => r.resumen.sugerido !== null);
  const totalSugerido = conSugerido.reduce((s, r) => s + (r.resumen.sugerido ?? 0), 0);
  const sumaConSugerido = conSugerido.reduce((s, r) => s + r.linea.valor, 0);
  const diferenciaTotal = conSugerido.length ? sumaConSugerido - totalSugerido : null;
  const distintas = revisadas.filter((r) => r.resumen.diferencia !== null && r.resumen.diferencia !== 0);
  const sinSugerido = revisadas.filter((r) => r.linea.ruta_id !== null && r.resumen.sugerido === null);
  // Que todavía no tenga valor hora (no solo que no lo tuviera al enviarla)
  const sinTarifa = revisadas.some((r) => r.linea.cobro?.actual?.sin_sugerencia === "sin_tarifa");
  const cambiaron = revisadas.filter((r) => r.resumen.cambio_despues !== null);
  const sugeridoHoy = cambiaron.length
    ? revisadas.reduce((s, r) => s + (r.linea.cobro?.actual?.valor ?? r.resumen.sugerido ?? r.linea.valor), 0)
    : null;
  const conAlertas = revisadas.filter((r) => r.resumen.jornada_larga || r.resumen.cruza_dia || r.resumen.cambio_despues);
  const pedibles = revisadas.filter((r) => r.pedible !== null);
  const necesitaConfirmar = distintas.length > 0 || conAlertas.length > 0 || sinSugerido.length > 0;

  const mensajePedido = motivoPidiendoSugerido(
    pedibles
      .filter((r) => r.linea.ruta_id !== null && pedidas.has(r.linea.ruta_id))
      .map((r) => ({ codigo: r.linea.ruta?.codigo ?? `la ruta ${r.linea.ruta_id}`, sugerido: r.pedible! }))
  );
  const mensajeFinal = [motivo.trim(), mensajePedido].filter(Boolean).join("\n\n");

  const cambiar = (r: LineaRevisada) => {
    if (r.linea.ruta_id === null) return;
    onCambiarValor({
      cuentaId: cuenta.id,
      rutaId: r.linea.ruta_id,
      codigo: codigoDe(r.linea),
      conductor: cuenta.conductor,
      valor: r.linea.valor,
      resumen: r.resumen,
      sugeridoHoy: r.linea.cobro?.actual?.valor ?? r.resumen.sugerido,
    });
  };

  const abrirDevolucion = (rutaId?: number) => {
    setConfirmando(false);
    setDevolviendo(true);
    if (rutaId !== undefined) setPedidas((prev) => new Set(prev).add(rutaId));
  };

  const cerrarDevolucion = () => {
    setDevolviendo(false);
    setMotivo("");
    setPedidas(new Set());
  };

  const enviarDevolucion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mensajeFinal) return;
    if (await onDevolver(motivo.trim(), [...pedidas])) cerrarDevolucion();
  };

  const alAprobar = async () => {
    if (necesitaConfirmar && !confirmando) {
      setConfirmando(true);
      return;
    }
    if (await onAprobar()) setConfirmando(false);
  };

  return (
    <li
      id={`cuenta-${cuenta.id}`}
      className={`rounded-xl border bg-card shadow-sm overflow-hidden scroll-mt-24 ${
        devuelta ? "border-rose-300 dark:border-rose-900/70" : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4 border-b border-border max-sm:px-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[15px] font-semibold text-foreground">{cuenta.id}</span>
            {cuenta.aprobada_logistica ? (
              <>
                <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40`}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Aprobada por logística
                </span>
                {cuenta.pagada ? (
                  <span className={`${chipClass} bg-emerald-600 text-white ring-emerald-600`}>Pagada</span>
                ) : cuenta.aprobada ? (
                  <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40`}>
                    Aprobada en Cuentas de cobro
                  </span>
                ) : (
                  <span className={`${chipClass} bg-muted text-muted-foreground ring-border`}>Pendiente en Cuentas de cobro</span>
                )}
              </>
            ) : devuelta ? (
              <span className={`${chipClass} bg-rose-500/10 text-rose-800 dark:text-rose-300 ring-rose-400/40`}>
                <CornerUpLeft className="h-3.5 w-3.5" /> Devuelta al conductor
              </span>
            ) : (
              <>
                <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
                  Por aprobar
                </span>
                {corregida && (
                  <span className={`${chipClass} bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40`}>
                    Corregida por el conductor
                  </span>
                )}
              </>
            )}
          </div>
          <p className="mt-1 text-[15px] font-medium text-foreground">
            {cuenta.conductor || "Conductor"}
            {cuenta.documento && <span className="ml-2 text-sm font-normal text-muted-foreground">{cuenta.documento}</span>}
          </p>
          <p className="text-[13px] text-muted-foreground">
            Enviada {cuenta.fecha ? formatearHora(cuenta.fecha) : "—"}
            {" "}· {cuenta.lineas.length} ruta{cuenta.lineas.length === 1 ? "" : "s"}
            {cuenta.aprobada_logistica_at && (
              <>
                {" "}· aprobada {formatearHora(cuenta.aprobada_logistica_at)}
                {cuenta.aprobada_logistica_por ? ` por ${cuenta.aprobada_logistica_por}` : ""}
              </>
            )}
          </p>
        </div>
        <dl className="grid grid-cols-[auto_auto] items-baseline justify-end gap-x-4 gap-y-0.5 text-right max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-border max-sm:pt-2 max-sm:text-left">
          <dt className="text-[13px] text-muted-foreground">Cobra</dt>
          <dd className="text-2xl font-semibold text-foreground tabular-nums max-sm:text-right">{dinero(cuenta.total)}</dd>
          {conSugerido.length > 0 && (
            <>
              <dt className="text-[13px] text-muted-foreground">
                Sugerido{conSugerido.length < revisadas.length ? ` (${conSugerido.length} de ${revisadas.length})` : ""}
              </dt>
              <dd className="text-[15px] font-medium text-foreground tabular-nums max-sm:text-right">{dinero(totalSugerido)}</dd>
            </>
          )}
          {diferenciaTotal !== null && (
            <dd className="col-span-2 justify-self-end">
              <ChipDiferencia diferencia={diferenciaTotal} cambio={diferenciaTotal === 0 && cambiaron.length > 0} />
            </dd>
          )}
          {sugeridoHoy !== null && enRevision && (
            <dd
              className="col-span-2 text-[13px] text-amber-800 dark:text-amber-300 tabular-nums"
              title="Con las horas y el valor hora de hoy"
            >
              Hoy el sugerido sería {dinero(sugeridoHoy)}
            </dd>
          )}
          {sumaLineas !== cuenta.total && (
            <dd className="col-span-2 text-[13px] text-muted-foreground tabular-nums">Rutas: {dinero(sumaLineas)}</dd>
          )}
        </dl>
      </div>

      {dev && !cuenta.aprobada_logistica && (
        <div
          className={`flex items-start gap-3 border-b px-5 py-3 text-sm max-sm:px-4 ${
            devuelta
              ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100"
              : "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100"
          }`}
        >
          <MessageSquareWarning className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-medium">
              {devuelta
                ? `Esperando que el conductor la corrija · devuelta ${formatearHora(dev.at)}${dev.por ? ` por ${dev.por}` : ""}`
                : `Corregida por el conductor · ${formatearHora(dev.atendida_at)}`}
            </p>
            <p className="mt-0.5 whitespace-pre-line break-words">
              {!devuelta && <span className="opacity-80">Se le había devuelto por: </span>}
              {dev.motivo}
            </p>
          </div>
        </div>
      )}

      <div className="px-5 py-3 overflow-x-auto max-sm:px-4">
        <ul className="divide-y divide-border sm:hidden">
          {revisadas.map((r) => {
            const l = r.linea;
            const ui = l.ruta ? ESTADO_RUTA_UI[l.ruta.estado] : null;
            return (
              <li key={l.id} className="space-y-1.5 py-3 first:pt-0.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-mono font-semibold text-foreground">{codigoDe(l)}</span>
                  <span className="text-[17px] font-semibold text-foreground tabular-nums">{dinero(l.valor)}</span>
                </div>
                {l.ruta ? (
                  <p className="text-[13px] text-muted-foreground">
                    {formatearRango(l.ruta.fecha_inicio, l.ruta.fecha_fin)} · {resumenParadas(l.ruta.paradas)}
                  </p>
                ) : (
                  <p className="text-[13px] text-muted-foreground">{l.descripcion || "Sin ruta"}</p>
                )}
                {l.ruta_id !== null && (
                  <div className="rounded-lg bg-muted/50 px-2.5 py-2 text-[13px] tabular-nums">
                    <dl className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 gap-y-1">
                      <dt className="text-muted-foreground">Recorrido</dt>
                      <dd className="text-right text-foreground">{formatearMinutos(r.resumen.recorrido.minutos)}</dd>
                      <dd className="text-right text-muted-foreground">
                        {r.resumen.recorrido.valor !== null ? dinero(r.resumen.recorrido.valor) : ""}
                      </dd>
                      <dt className="text-muted-foreground">Toda la ruta · sugerido</dt>
                      <dd className="text-right font-semibold text-foreground">{formatearMinutos(r.resumen.minutos)}</dd>
                      <dd className="text-right font-semibold text-foreground">{dinero(r.resumen.sugerido)}</dd>
                    </dl>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {r.resumen.valor_hora !== null ? `${dinero(r.resumen.valor_hora)} la hora` : "Sin valor hora"}
                      </span>
                      <ChipDiferencia diferencia={r.resumen.diferencia} cambio={r.resumen.cambio_despues !== null} />
                    </div>
                    {enRevision && (
                      <button
                        type="button"
                        onClick={() => cambiar(r)}
                        disabled={guardando}
                        className={`${botonSecundario} mt-2 h-11 w-full text-[13px]`}
                      >
                        <Pencil className="h-4 w-4" />
                        Cambiar el valor
                      </button>
                    )}
                  </div>
                )}
                {ui && <span className={`${chipClass} ${ui.clase}`}>{ui.label}</span>}
                <DetalleLinea
                  r={r}
                  devuelta={devuelta}
                  puedePedir={enRevision && !devuelta && !devolviendo}
                  onPedir={() => l.ruta_id !== null && abrirDevolucion(l.ruta_id)}
                />
              </li>
            );
          })}
        </ul>

        <table className="w-full text-sm max-sm:hidden">
          <thead>
            <tr className="text-left text-[13px] text-muted-foreground">
              <th className="py-1.5 pr-4 font-medium">Ruta</th>
              <th className="py-1.5 pr-4 font-medium">Fechas y paradas</th>
              <th className="py-1.5 pr-4 text-right font-medium">Valor hora</th>
              <th className="py-1.5 pr-4 text-right font-medium" title="Del inicio al último servicio, con lo que vale al valor hora">
                Recorrido
              </th>
              <th
                className="py-1.5 pr-4 text-right font-medium"
                title="Del inicio a la llegada a la oficina, minuto a minuto. Es el sugerido: tiempo × valor hora ÷ 60"
              >
                Toda la ruta · sugerido
              </th>
              <th className="py-1.5 text-right font-medium">Cobra</th>
            </tr>
          </thead>
          {revisadas.map((r) => {
            const l = r.linea;
            const ui = l.ruta ? ESTADO_RUTA_UI[l.ruta.estado] : null;
            return (
              <tbody key={l.id} className="border-t border-border">
                <tr className="align-top">
                  <td className="py-2.5 pr-4">
                    <span className="block font-mono font-semibold text-foreground">{codigoDe(l)}</span>
                    {ui && (
                      <span className="mt-1 block">
                        <span className={`${chipClass} ${ui.clase}`}>{ui.label}</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-foreground">
                    {l.ruta ? (
                      <>
                        {formatearRango(l.ruta.fecha_inicio, l.ruta.fecha_fin)}
                        <span className="block text-[13px] text-muted-foreground">{resumenParadas(l.ruta.paradas)}</span>
                      </>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">{l.descripcion || "Sin ruta"}</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-foreground tabular-nums whitespace-nowrap">
                    {r.resumen.valor_hora !== null ? dinero(r.resumen.valor_hora) : "—"}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-foreground tabular-nums whitespace-nowrap">
                    <span className="block">{formatearMinutos(r.resumen.recorrido.minutos)}</span>
                    {r.resumen.recorrido.valor !== null && (
                      <span className="block text-[13px] text-muted-foreground">{dinero(r.resumen.recorrido.valor)}</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-foreground tabular-nums whitespace-nowrap">
                    <span className="block">{formatearMinutos(r.resumen.minutos)}</span>
                    <span className="block font-semibold">{dinero(r.resumen.sugerido)}</span>
                    {r.resumen.calculado_ahora && (
                      <span className="block text-[12px] text-muted-foreground" title="La cuenta es de antes del valor hora: se calculó ahora">
                        calculado hoy
                      </span>
                    )}
                    {(r.resumen.jornada_larga || r.resumen.cruza_dia) && (
                      <span className="mt-1 flex justify-end">
                        <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
                          <AlertTriangle className="h-3.5 w-3.5" /> Revisar
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <span className="font-semibold text-foreground tabular-nums">{dinero(l.valor)}</span>
                    <span className="mt-1 flex justify-end">
                      <ChipDiferencia diferencia={r.resumen.diferencia} cambio={r.resumen.cambio_despues !== null} />
                    </span>
                    {enRevision && l.ruta_id !== null && (
                      <span className="mt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => cambiar(r)}
                          disabled={guardando}
                          className={`${botonTexto} h-8 px-2 text-[13px]`}
                          title="Cambiar el valor sin devolver la cuenta: el conductor ve la novedad en su app"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Cambiar
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
                <FilaDetalle
                  r={r}
                  devuelta={devuelta}
                  puedePedir={enRevision && !devuelta && !devolviendo}
                  onPedir={() => l.ruta_id !== null && abrirDevolucion(l.ruta_id)}
                />
              </tbody>
            );
          })}
        </table>

        {cuenta.observaciones && (
          <p className="mt-3 text-sm text-foreground/90">
            <span className="text-muted-foreground">Observaciones del conductor: </span>
            {cuenta.observaciones}
          </p>
        )}

        {enRevision && sinTarifa && onIrAValorHora && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Sin valor hora no hay sugerido con qué comparar.
            <button type="button" onClick={onIrAValorHora} className="inline-flex items-center gap-1 font-medium text-primary hover:underline cursor-pointer">
              Ponerle valor hora <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </p>
        )}
      </div>

      {devolviendo && (
        <form onSubmit={enviarDevolucion} className="border-t border-border bg-rose-50/60 px-5 py-4 dark:bg-rose-950/20 max-sm:px-4">
          {pedibles.length > 0 && (
            <fieldset className="mb-4">
              <legend className={etiquetaClass}>¿En qué rutas no aceptas lo que cobra?</legend>
              <p className="-mt-1 mb-2 text-[13px] text-muted-foreground">
                Le pides el sugerido: en su app le aparece marcado, con un botón para tomarlo.
              </p>
              <ul className="space-y-1.5">
                {pedibles.map((r) => {
                  const rutaId = r.linea.ruta_id!;
                  const marcada = pedidas.has(rutaId);
                  return (
                    <li key={r.linea.id}>
                      <label
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                          marcada ? "border-rose-300 bg-card dark:border-rose-800" : "border-border bg-card/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={marcada}
                          onChange={(e) =>
                            setPedidas((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(rutaId);
                              else next.delete(rutaId);
                              return next;
                            })
                          }
                          className="mt-0.5 h-5 w-5 flex-shrink-0 accent-rose-600"
                        />
                        <span className="min-w-0 tabular-nums">
                          <span className="font-mono font-semibold text-foreground">{codigoDe(r.linea)}</span>: pedir el
                          sugerido de <strong className="font-semibold">{dinero(r.pedible)}</strong>{" "}
                          <span className="text-muted-foreground">(cobra {dinero(r.linea.valor)})</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
          <label htmlFor={`motivo-${cuenta.id}`} className={etiquetaClass}>
            {pedidas.size ? "¿Algo más que deba corregir?" : "¿Qué tiene que corregir el conductor?"}
            {pedidas.size > 0 && <span className="font-normal text-muted-foreground"> (opcional)</span>}
          </label>
          <textarea
            id={`motivo-${cuenta.id}`}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={MAX_MOTIVO_DEVOLUCION}
            rows={3}
            autoFocus={pedibles.length === 0}
            placeholder={
              pedidas.size
                ? "Ej.: El parqueadero no se paga aparte."
                : "Ej.: El valor de RUT-0123 no cuadra con lo acordado ($ 80.000), corrígelo."
            }
            className={`${textareaClass} max-sm:text-base`}
          />
          {mensajeFinal && (
            <div className="mt-2 rounded-md border border-border bg-card px-3 py-2 text-[13px]">
              <p className="font-medium text-muted-foreground">El conductor va a leer:</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-foreground">{mensajeFinal}</p>
            </div>
          )}
          <p className="mt-1 text-[13px] text-muted-foreground">
            La cuenta no pasa a Cuentas de cobro hasta que la corrija y la apruebes.
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={cerrarDevolucion}
              disabled={guardando}
              className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || !mensajeFinal}
              className={`${botonPrimario} bg-rose-600 hover:bg-rose-700 text-white max-sm:order-first max-sm:h-11 max-sm:w-full`}
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CornerUpLeft className="h-4 w-4" />}
              Devolver al conductor
            </button>
          </div>
        </form>
      )}

      {confirmando && !devolviendo && (
        <div className="border-t border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-50 max-sm:px-4">
          <p className="font-semibold">
            Vas a aprobar lo que cobra el conductor: {dinero(cuenta.total)}
            {diferenciaTotal !== null && diferenciaTotal !== 0 && (
              <>
                , {dinero(Math.abs(diferenciaTotal))} {diferenciaTotal > 0 ? "más" : "menos"} que el sugerido ({dinero(totalSugerido)})
              </>
            )}
            .
          </p>
          <ul className="mt-2 space-y-1">
            {distintas.map((r) => (
              <li key={r.linea.id} className="tabular-nums">
                <span className="font-mono font-semibold">{codigoDe(r.linea)}</span>: cobra {dinero(r.linea.valor)}, sugerido{" "}
                {dinero(r.resumen.sugerido)} ({conSigno(r.resumen.diferencia!)})
                {r.resumen.motivo ? <span className="opacity-80"> · «{r.resumen.motivo}»</span> : " · sin explicación"}
              </li>
            ))}
            {sinSugerido.map((r) => (
              <li key={r.linea.id}>
                <span className="font-mono font-semibold">{codigoDe(r.linea)}</span>: sin sugerido con qué comparar
              </li>
            ))}
            {conAlertas
              .filter((r) => !distintas.includes(r))
              .map((r) => (
                <li key={r.linea.id} className="tabular-nums">
                  <span className="font-mono font-semibold">{codigoDe(r.linea)}</span>:{" "}
                  {r.resumen.cambio_despues
                    ? `cobra ${dinero(r.linea.valor)}, pero las horas o el valor hora cambiaron después de enviada: hoy el sugerido es ${dinero(r.resumen.cambio_despues.sugerido)}`
                    : `toda la ruta dura ${formatearMinutos(r.resumen.minutos)}: para revisar`}
                </li>
              ))}
          </ul>
          <div className="mt-3 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              disabled={guardando}
              className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}
            >
              Cancelar
            </button>
            {pedibles.length > 0 && (
              <button
                type="button"
                onClick={() => abrirDevolucion()}
                disabled={guardando}
                className={`${botonSecundario} text-rose-700 dark:text-rose-300 max-sm:h-11 max-sm:w-full`}
              >
                <CornerUpLeft className="h-4 w-4" />
                Mejor devolverla
              </button>
            )}
            <button
              type="button"
              onClick={alAprobar}
              disabled={guardando}
              className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Sí, aprobar {dinero(cuenta.total)}
            </button>
          </div>
        </div>
      )}

      {!devolviendo && !confirmando && (!cuenta.aprobada_logistica || puedeQuitar) && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-muted/30 px-5 py-3 max-sm:px-4">
          {!cuenta.aprobada_logistica && abiertas.length > 0 && (
            <p className="mr-auto flex items-center gap-1.5 text-[13px] font-medium text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              {abiertas.map((l) => l.ruta?.codigo).join(", ")} ya no {abiertas.length === 1 ? "está completada" : "están completadas"}:
              {devuelta ? " el conductor tiene que revisar la cuenta." : " devuélvesela al conductor para que la revise."}
            </p>
          )}
          {cuenta.aprobada_logistica ? (
            <button type="button" onClick={onQuitar} disabled={guardando} className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}>
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
              Quitar aprobación
            </button>
          ) : (
            <>
              {!devuelta && (
                <button
                  type="button"
                  onClick={() => abrirDevolucion()}
                  disabled={guardando}
                  className={`${botonSecundario} text-rose-700 dark:text-rose-300 max-sm:h-11 max-sm:w-full`}
                >
                  <CornerUpLeft className="h-4 w-4" />
                  Devolver al conductor
                </button>
              )}
              <button
                type="button"
                onClick={alAprobar}
                disabled={guardando || abiertas.length > 0}
                title={devuelta ? "Aprobarla sin esperar la corrección del conductor" : undefined}
                className={`${devuelta ? botonSecundario : botonPrimario} max-sm:h-11 max-sm:w-full`}
              >
                {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {devuelta ? "Aprobar sin esperar corrección" : "Aprobar y pasar a Cuentas de cobro"}
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function FilaDetalle(props: { r: LineaRevisada; devuelta: boolean; puedePedir: boolean; onPedir: () => void }) {
  if (!hayDetalle(props.r, props.devuelta, props.puedePedir)) return null;
  return (
    <tr>
      <td colSpan={6} className="pb-3 pr-1">
        <DetalleLinea {...props} />
      </td>
    </tr>
  );
}
