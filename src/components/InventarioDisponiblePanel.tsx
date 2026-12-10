"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  CircleDot,
  HelpCircle,
  LayoutGrid,
  Loader2,
  PackageSearch,
  RefreshCw,
  Warehouse,
} from "lucide-react";
import {
  TIPO_ACTIVO_LABELS,
  TIPOS_ACTIVO,
  type TipoActivo,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import type { DisponibilidadTipo } from "@/app/dashboard/modules/agendaLogistica/inventario/types/reservas";
import {
  diaKeyHoy,
  formatearDiaKey,
} from "@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva";
import SemaforoEquipos, {
  LeyendaSemaforo,
  TiraDiasSemaforo,
  estadoSemaforo,
  fraseSemaforo,
  peorEstado,
  SEMAFORO_META,
  type EstadoSemaforo,
  type SemaforoEquipo,
} from "@/components/SemaforoEquipos";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";

const INTERVALO_REFRESCO_MS = 30_000;

const HORIZONTES = [7, 14, 30] as const;
const HORIZONTE_POR_DEFECTO = 14;

type Vista = "semaforo" | "rejilla";

const VISTAS: { valor: Vista; etiqueta: string; icono: typeof Warehouse; ayuda: string }[] = [
  {
    valor: "semaforo",
    etiqueta: "Semáforo",
    icono: CircleDot,
    ayuda: "¿Alcanza el equipo ese día? Verde, ámbar o rojo por tipo",
  },
  {
    valor: "rejilla",
    etiqueta: "Rejilla",
    icono: LayoutGrid,
    ayuda: "Cómo viene la bodega: equipo por día, con las cifras",
  },
];

const CELDA_COMPROMETIDA =
  "bg-[#2a78d6]/15 dark:bg-[#3987e5]/25 border-[#2a78d6]/40 dark:border-[#3987e5]/50";
const CELDA_TENTATIVA =
  "bg-[#eda100]/20 dark:bg-[#c98500]/30 border-[#eda100]/50 dark:border-[#c98500]/60";
const CELDA_SOBRECUPO = "bg-[#d03b3b]/20 border-[#d03b3b]/60";
const CELDA_LIBRE = "bg-transparent border-transparent";

const PUNTO_COMPROMETIDA = "bg-[#2a78d6] dark:bg-[#3987e5]";
const PUNTO_TENTATIVA = "bg-[#eda100] dark:bg-[#c98500]";
const PUNTO_SOBRECUPO = "bg-[#d03b3b]";

interface UnidadLibre {
  id: string;
  nombre: string;
  numero: number | null;
  rfid: string | null;
  grupo: string | null;
}

interface DiaDisponibilidad {
  dia: string;
  tipos: DisponibilidadTipo[];
}

interface InventarioDisponiblePanelProps {
  colapsable?: boolean;
  className?: string;
}

interface Celda {
  dia: string;
  activas: number;
  comprometidas: number;
  tentativas: number;
  libres: number;
  sinReserva: number;
}

interface FilaTipo {
  tipoActivo: TipoActivo;
  etiqueta: string;
  activas: number;
  celdas: Celda[];
  hoy: Celda | null;
  peor: Celda | null;
  primeraOcupacion: Celda | null;
}

const DIAS_SEMANA = ["do", "lu", "ma", "mi", "ju", "vi", "sá"];
const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

function diaCorto(diaKey: string): string {
  const [, mes, dia] = diaKey.split("-").map((p) => parseInt(p, 10));
  return `${dia} ${MESES_CORTOS[mes - 1] || ""}`.trim();
}

function partesColumna(diaKey: string) {
  const [anio, mes, dia] = diaKey.split("-").map((p) => parseInt(p, 10));
  const fecha = new Date(anio, mes - 1, dia);
  const indiceSemana = fecha.getDay();
  return {
    dia,
    mes: MESES_CORTOS[mes - 1] || "",
    semana: DIAS_SEMANA[indiceSemana] || "",
    finDeSemana: indiceSemana === 0 || indiceSemana === 6,
  };
}

export default function InventarioDisponiblePanel({
  colapsable = true,
  className = "",
}: InventarioDisponiblePanelProps) {
  const [desde, setDesde] = useEstadoSesion("inventarioPanel:desde", () => diaKeyHoy());
  const [horizonte, setHorizonte] = useEstadoSesion<number>("inventarioPanel:horizonte", HORIZONTE_POR_DEFECTO);
  const [plegado, setPlegado] = useState(false);
  const abierto = !colapsable || !plegado;
  const [explicacionAbierta, setExplicacionAbierta] = useState(false);

  const [vista, setVista] = useEstadoSesion<Vista>("inventarioPanel:vista", "semaforo");

  const [diaSemaforo, setDiaSemaforo] = useEstadoSesion("inventarioPanel:diaSemaforo", () => diaKeyHoy());

  const [dias, setDias] = useState<DiaDisponibilidad[] | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [seleccion, setSeleccion] = useState<{ tipo: TipoActivo; dia: string } | null>(null);
  const [unidades, setUnidades] = useState<UnidadLibre[] | null>(null);
  const [cargandoUnidades, setCargandoUnidades] = useState(false);

  const hoy = diaKeyHoy();
  const empiezaHoy = desde === hoy;

  const enVueloRef = useRef<AbortController | null>(null);

  const cargar = useCallback(
    async (silencioso = false) => {
      enVueloRef.current?.abort();
      const control = new AbortController();
      enVueloRef.current = control;

      if (!silencioso) setCargando(true);
      try {
        const params = new URLSearchParams({ desde, dias: String(horizonte) });
        const res = await fetch(`/api/inventario/disponibilidad/rango?${params}`, {
          signal: control.signal,
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "No se pudo consultar la bodega.");
        setDias(json.dias || []);
        setActualizadoEn(new Date());
        setError(null);
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
        console.error("[InventarioDisponiblePanel] Error al consultar disponibilidad:", e);
        setError((e as Error)?.message || "No se pudo consultar la bodega.");
      } finally {
        if (enVueloRef.current === control) setCargando(false);
      }
    },
    [desde, horizonte]
  );

  const unidadesRef = useRef<AbortController | null>(null);

  const cargarUnidades = useCallback(async (tipo: TipoActivo, dia: string) => {
    unidadesRef.current?.abort();
    const control = new AbortController();
    unidadesRef.current = control;

    setCargandoUnidades(true);
    try {
      const params = new URLSearchParams({ dia, tipo, conUnidades: "1" });
      const res = await fetch(`/api/inventario/disponibilidad?${params}`, {
        signal: control.signal,
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "");
      setUnidades(json.unidadesLibres || []);
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      console.error("[InventarioDisponiblePanel] Error al listar unidades libres:", e);
      setUnidades([]);
    } finally {
      if (unidadesRef.current === control) setCargandoUnidades(false);
    }
  }, []);

  useEffect(() => {
    setSeleccion(null);
    setUnidades(null);
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!abierto) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      cargar(true);
    }, INTERVALO_REFRESCO_MS);
    return () => clearInterval(id);
  }, [abierto, cargar]);

  useEffect(() => {
    const alVolver = () => {
      if (!document.hidden && abierto) cargar(true);
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [abierto, cargar]);

  const alternarCelda = (tipo: TipoActivo, dia: string) => {
    if (seleccion && seleccion.tipo === tipo && seleccion.dia === dia) {
      setSeleccion(null);
      setUnidades(null);
      return;
    }
    setSeleccion({ tipo, dia });
    setUnidades(null);
    cargarUnidades(tipo, dia);
  };

  const cambiarDiaSemaforo = (dia: string) => {
    setDiaSemaforo(dia);
    if (seleccion) {
      setSeleccion({ tipo: seleccion.tipo, dia });
      setUnidades(null);
      cargarUnidades(seleccion.tipo, dia);
    }
  };

  const diaKeys = useMemo(() => (dias || []).map((d) => d.dia), [dias]);

  const filas = useMemo<FilaTipo[]>(() => {
    if (!dias || dias.length === 0) return [];

    return TIPOS_ACTIVO.map((tipoActivo) => {
      const celdas: Celda[] = dias.map((d) => {
        const t = d.tipos.find((x) => x.tipoActivo === tipoActivo);
        const activas = Math.max(t?.activas ?? 0, 0);
        const comprometidas = Math.max(t?.comprometidas ?? 0, 0);
        const tentativas = Math.max(t?.tentativas ?? 0, 0);
        const libres = t?.disponibles ?? activas;
        return {
          dia: d.dia,
          activas,
          comprometidas,
          tentativas,
          libres,
          sinReserva: libres - tentativas,
        };
      });

      const conReserva = celdas.filter((c) => c.comprometidas > 0 || c.tentativas > 0);
      const peor = celdas.reduce<Celda | null>(
        (menor, c) => (!menor || c.sinReserva < menor.sinReserva ? c : menor),
        null
      );

      return {
        tipoActivo,
        etiqueta: TIPO_ACTIVO_LABELS[tipoActivo] || tipoActivo,
        activas: celdas[0]?.activas ?? 0,
        celdas,
        hoy: celdas[0] || null,
        peor,
        primeraOcupacion: conReserva[0] || null,
      };
    }).filter((f) => f.activas > 0 || f.celdas.some((c) => c.comprometidas > 0 || c.tentativas > 0));
  }, [dias]);

  const tiposOcultos = TIPOS_ACTIVO.length - filas.length;

  useEffect(() => {
    if (diaKeys.length > 0 && !diaKeys.includes(diaSemaforo)) setDiaSemaforo(diaKeys[0]);
  }, [diaKeys, diaSemaforo]);

  const diaResumen =
    vista === "semaforo" && diaKeys.includes(diaSemaforo) ? diaSemaforo : diaKeys[0] || desde;

  const celdasDelDia = useMemo(
    () =>
      filas
        .map((fila) => ({ fila, celda: fila.celdas.find((c) => c.dia === diaResumen) || null }))
        .filter((x): x is { fila: FilaTipo; celda: Celda } => x.celda !== null),
    [filas, diaResumen]
  );

  const totales = useMemo(
    () =>
      celdasDelDia.reduce(
        (acc, { celda }) => ({
          activas: acc.activas + celda.activas,
          comprometidas: acc.comprometidas + celda.comprometidas,
          tentativas: acc.tentativas + celda.tentativas,
          sinReserva: acc.sinReserva + Math.max(celda.sinReserva, 0),
        }),
        { activas: 0, comprometidas: 0, tentativas: 0, sinReserva: 0 }
      ),
    [celdasDelDia]
  );

  const equiposSemaforo = useMemo<SemaforoEquipo[]>(
    () =>
      celdasDelDia.map(({ fila, celda }) => ({
        tipoActivo: fila.tipoActivo,
        etiqueta: fila.etiqueta,
        activas: celda.activas,
        comprometidas: celda.comprometidas,
        tentativas: celda.tentativas,
        libres: celda.libres,
        sinReserva: celda.sinReserva,
      })),
    [celdasDelDia]
  );

  const diasSemaforo = useMemo(
    () =>
      diaKeys.map((dia) => {
        const estados: EstadoSemaforo[] = filas.flatMap((f) => {
          const celda = f.celdas.find((c) => c.dia === dia);
          if (!celda) return [];
          return [estadoSemaforo({ tipoActivo: f.tipoActivo, etiqueta: f.etiqueta, ...celda })];
        });
        const { dia: numero, semana } = partesColumna(dia);
        return { dia, estado: peorEstado(estados), etiquetaSemana: semana, numero };
      }),
    [diaKeys, filas]
  );

  const conteoPorEstado = useMemo(() => {
    const conteo: Partial<Record<EstadoSemaforo, number>> = {};
    for (const equipo of equiposSemaforo) {
      const estado = estadoSemaforo(equipo);
      conteo[estado] = (conteo[estado] || 0) + 1;
    }
    return conteo;
  }, [equiposSemaforo]);

  const conSobrecupo = useMemo(
    () =>
      filas
        .map((f) => ({ fila: f, celda: f.celdas.find((c) => c.libres < 0) || null }))
        .filter((x) => x.celda !== null),
    [filas]
  );

  const filaSeleccionada = seleccion
    ? filas.find((f) => f.tipoActivo === seleccion.tipo) || null
    : null;
  const celdaSeleccionada =
    filaSeleccionada && seleccion
      ? filaSeleccionada.celdas.find((c) => c.dia === seleccion.dia) || null
      : null;

  return (
    <section
      className={`rounded-[14px] border border-border bg-card text-card-foreground ${className}`}
      aria-label="Inventario de bodega disponible"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        {colapsable ? (
          <button
            type="button"
            onClick={() => setPlegado((v) => !v)}
            aria-expanded={abierto}
            className="flex items-center gap-2 min-w-0 text-left pointer-coarse:min-h-11"
          >
            <Warehouse className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="font-medium text-sm">Inventario disponible en bodega</span>
            <ChevronDown
              className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${
                abierto ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <h2 className="flex items-center gap-2 min-w-0">
            <Warehouse className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="font-medium text-sm">Inventario disponible en bodega</span>
          </h2>
        )}

        <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0 movil-md:min-w-0 movil-md:shrink">
          {abierto && (
            <>
              <div
                className="flex items-center rounded-md border border-border overflow-hidden"
                role="group"
                aria-label="Vista del inventario"
              >
                {VISTAS.map(({ valor, etiqueta, icono: Icono, ayuda }) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setVista(valor)}
                    aria-pressed={vista === valor}
                    title={ayuda}
                    className={`flex items-center gap-1.5 text-xs px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-3 ${
                      vista === valor
                        ? "bg-foreground text-background font-medium"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Icono className="w-3.5 h-3.5 shrink-0" />
                    {etiqueta}
                  </button>
                ))}
              </div>

              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="relative flex w-1.5 h-1.5" aria-hidden="true">
                  <span className="absolute inline-flex w-full h-full rounded-full bg-[#0ca30c] opacity-60 animate-ping motion-reduce:animate-none" />
                  <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-[#0ca30c]" />
                </span>
                En vivo
                {actualizadoEn &&
                  ` · ${actualizadoEn.toLocaleTimeString("es-CO", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  cargar();
                  if (seleccion) cargarUnidades(seleccion.tipo, seleccion.dia);
                }}
                disabled={cargando}
                title="Actualizar ahora"
                aria-label="Actualizar ahora"
                className="p-1.5 rounded-md border border-border text-muted-foreground hover:bg-muted disabled:opacity-50 area-tactil"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`} />
              </button>
            </>
          )}
        </div>
      </div>

      {abierto && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            {vista === "semaforo" ? (
              <>
                <span className="font-medium text-foreground">Verde</span> se puede prometer,{" "}
                <span className="font-medium text-foreground">ámbar</span> ya lo piden cotizaciones
                en espera y <span className="font-medium text-foreground">rojo</span> no queda
                equipo libre. El equipo no se descuenta de un stock, se aparta{" "}
                <span className="font-medium text-foreground">solo los días del evento</span>: por
                eso el semáforo es siempre de un día y cambia de color al moverse en la tira de
                abajo.{" "}
              </>
            ) : (
              <>
                Cada número es cuántas unidades quedan{" "}
                <span className="font-medium text-foreground">sin reserva</span> ese día: en bodega
                − las que bloquean cotizaciones aprobadas − las que piden las cotizaciones en
                espera. El equipo no se descuenta de un stock, se aparta{" "}
                <span className="font-medium text-foreground">solo los días del evento</span>: por
                eso una reserva de mañana ya se ve ocupada aquí aunque hoy la bodega esté llena.{" "}
              </>
            )}
            <button
              type="button"
              onClick={() => setExplicacionAbierta((v) => !v)}
              aria-expanded={explicacionAbierta}
              className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-dotted underline-offset-2 area-tactil"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              {explicacionAbierta ? "Ocultar el detalle" : "¿Cómo se calcula?"}
            </button>
          </p>

          {explicacionAbierta && (
            <dl className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-2">
              <div>
                <dt className="font-medium text-foreground">Las tres luces del semáforo</dt>
                <dd className="text-muted-foreground">
                  <strong className="font-medium text-foreground">Verde</strong> — queda equipo que
                  no pide ninguna reserva: se puede prometer sin pisarle el equipo a nadie.{" "}
                  <strong className="font-medium text-foreground">Ámbar</strong> — queda equipo
                  libre, pero las cotizaciones en espera ya lo piden entero: prometerlo es competir
                  con otra cotización de esta lista.{" "}
                  <strong className="font-medium text-foreground">Rojo</strong> — no queda ninguna
                  libre, o ya se prometió más equipo del que hay (sobrecupo). El color va siempre
                  con su rótulo y su cifra: nunca hay que adivinar por el tono.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Semáforo y rejilla</dt>
                <dd className="text-muted-foreground">
                  Salen de los mismos números y contestan preguntas distintas. El semáforo, parado
                  en un día: <em>¿alcanza?</em> La rejilla, a lo largo del rango: <em>¿cómo viene
                  la bodega?</em> — y ahí el color dice quién se lleva el equipo (azul aprobadas,
                  ámbar en espera), no si alcanza.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Cada columna es un día</dt>
                <dd className="text-muted-foreground">
                  Una reserva ocupa el equipo solo los días de su evento y al día siguiente vuelve a
                  estar libre. No existe una disponibilidad "en general": siempre es de un día. Toque
                  una celda para ver el desglose y las unidades físicas libres ese día.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">En bodega</dt>
                <dd className="text-muted-foreground">
                  Unidades físicas con estado <em>activo</em>. Las marcadas como fantasma o dadas de
                  baja no cuentan como capacidad.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Comprometidas (azul)</dt>
                <dd className="text-muted-foreground">
                  Reservas de cotizaciones aprobadas (confirmadas) o cuyo equipo ya salió
                  (entregadas). Son las únicas que restan disponibilidad para el sistema.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Tentativas (ámbar)</dt>
                <dd className="text-muted-foreground">
                  Lo que piden las cotizaciones en espera —las de esta misma lista—. No bloquean
                  equipo: si ninguna se aprueba, ese equipo nunca se usa. Se muestran porque son con
                  quienes compite la cotización que se esté evaluando.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Libres</dt>
                <dd className="text-muted-foreground">
                  En bodega − comprometidas. Es la cifra oficial que usa el sistema para decidir si
                  alcanza el equipo cuando se aprueba una cotización.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Sin reserva</dt>
                <dd className="text-muted-foreground">
                  Libres − tentativas. No lo pide ninguna reserva, de ningún tipo: es lo que se
                  puede prometer sin pisarle el equipo a otra cotización. Cuando las tentativas piden
                  más de lo libre se muestra 0.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Sobrecupo (rojo)</dt>
                <dd className="text-muted-foreground">
                  Las reservas que bloquean superan las unidades en bodega. Hay que resolverlo en
                  Agendas › Logística › Reservas; aprobar más cotizaciones lo empeora.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Con qué frecuencia se actualiza</dt>
                <dd className="text-muted-foreground">
                  Cada 30 segundos y cada vez que se vuelve a esta pestaña. El panel solo consulta:
                  no crea ni modifica reservas.
                </dd>
              </div>
            </dl>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span className="sr-only">Primer día del rango</span>
              <input
                type="date"
                value={desde}
                onChange={(e) => e.target.value && setDesde(e.target.value)}
                className="border border-border bg-background rounded-md px-2 py-1 text-xs text-foreground pointer-coarse:h-11"
              />
            </label>
            {!empiezaHoy && (
              <button
                type="button"
                onClick={() => setDesde(hoy)}
                className="text-xs px-2 py-1 rounded-md border border-border text-muted-foreground hover:bg-muted pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                Desde hoy
              </button>
            )}
            <div
              className="flex items-center rounded-md border border-border overflow-hidden"
              role="group"
              aria-label="Días a mostrar"
            >
              {HORIZONTES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setHorizonte(n)}
                  aria-pressed={horizonte === n}
                  className={`text-xs px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-3 ${
                    horizonte === n
                      ? "bg-foreground text-background font-medium"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {n} días
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {diaKeys.length > 0
                ? `${formatearDiaKey(diaKeys[0], false)} al ${formatearDiaKey(
                    diaKeys[diaKeys.length - 1],
                    false
                  )}`
                : formatearDiaKey(desde, false)}
            </span>
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p>{error}</p>
                <button type="button" onClick={() => cargar()} className="underline font-medium pointer-coarse:min-h-11">
                  Reintentar
                </button>
              </div>
            </div>
          ) : !dias && cargando ? (
            <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Consultando la bodega…
            </div>
          ) : filas.length === 0 ? (
            <p className="py-4 text-xs text-muted-foreground">
              No hay unidades activas registradas en bodega.
            </p>
          ) : (
            <>
              {conSobrecupo.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>
                    <span className="font-medium">Sobrecupo</span> en este rango:{" "}
                    {conSobrecupo
                      .map(
                        ({ fila, celda }) =>
                          `${fila.etiqueta} el ${formatearDiaKey(celda!.dia, false)} (faltan ${-celda!
                            .libres})`
                      )
                      .join(", ")}
                    . Ya está prometido más equipo del que hay en bodega; se resuelve en Agenda
                    Logística → Reservas.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="text-xs text-muted-foreground">
                  <span className="text-base font-semibold text-foreground">
                    {totales.sinReserva}
                  </span>{" "}
                  de {totales.activas} unidades sin reserva el{" "}
                  {diaResumen === hoy ? "día de hoy" : formatearDiaKey(diaResumen, false)}
                </p>
                {vista === "semaforo" ? (
                  <LeyendaSemaforo conteo={conteoPorEstado} />
                ) : (
                  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <li className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-border"
                        aria-hidden="true"
                      />
                      Sin reservas
                    </li>
                    <li className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${PUNTO_COMPROMETIDA}`}
                        aria-hidden="true"
                      />
                      Con equipo comprometido
                    </li>
                    <li className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${PUNTO_TENTATIVA}`}
                        aria-hidden="true"
                      />
                      Solo tentativas
                    </li>
                    <li className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${PUNTO_SOBRECUPO}`}
                        aria-hidden="true"
                      />
                      Sobrecupo
                    </li>
                  </ul>
                )}
              </div>

              {vista === "semaforo" ? (
                <div className="space-y-2.5">
                  <TiraDiasSemaforo
                    dias={diasSemaforo}
                    seleccionado={diaResumen}
                    hoy={hoy}
                    onSeleccionar={cambiarDiaSemaforo}
                  />
                  <SemaforoEquipos
                    equipos={equiposSemaforo}
                    diaLegible={formatearDiaKey(diaResumen, false)}
                    seleccionado={seleccion?.dia === diaResumen ? seleccion.tipo : null}
                    onSeleccionar={(tipo) => alternarCelda(tipo, diaResumen)}
                  />
                </div>
              ) : (
                <RejillaDias
                  filas={filas}
                  diaKeys={diaKeys}
                  hoy={hoy}
                  seleccion={seleccion}
                  onSeleccionar={alternarCelda}
                />
              )}

              {filaSeleccionada && celdaSeleccionada && (
                <DetalleCelda
                  fila={filaSeleccionada}
                  celda={celdaSeleccionada}
                  unidades={unidades}
                  cargando={cargandoUnidades}
                  onCerrar={() => alternarCelda(filaSeleccionada.tipoActivo, celdaSeleccionada.dia)}
                />
              )}

              <p className="text-[11px] text-muted-foreground">
                {tiposOcultos > 0 &&
                  `${tiposOcultos} ${
                    tiposOcultos === 1 ? "tipo de equipo" : "tipos de equipo"
                  } sin unidades en bodega ni reservas no se ${
                    tiposOcultos === 1 ? "muestra" : "muestran"
                  }. `}
                {vista === "semaforo"
                  ? "Toque una luz para ver el desglose del día y qué unidades físicas están libres; la tira de arriba mueve el semáforo de día."
                  : "Toque una celda para ver el desglose del día y qué unidades físicas están libres."}
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function RejillaDias({
  filas,
  diaKeys,
  hoy,
  seleccion,
  onSeleccionar,
}: {
  filas: FilaTipo[];
  diaKeys: string[];
  hoy: string;
  seleccion: { tipo: TipoActivo; dia: string } | null;
  onSeleccionar: (tipo: TipoActivo, dia: string) => void;
}) {
  return (
    <div className="border border-border rounded-lg overflow-x-auto">
      <table className="w-full text-xs border-separate border-spacing-0">
        <caption className="sr-only">
          Unidades sin reserva por tipo de equipo y por día. Cada celda es la cantidad que no pide
          ninguna reserva ese día.
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 bg-muted/50 backdrop-blur text-left font-medium text-muted-foreground px-3 py-2 border-b border-border min-w-[190px] movil:min-w-28 movil:px-2"
            >
              Equipo
            </th>
            {diaKeys.map((dia) => {
              const { dia: numero, mes, semana, finDeSemana } = partesColumna(dia);
              const esHoy = dia === hoy;
              return (
                <th
                  key={dia}
                  scope="col"
                  className={`px-1 py-1.5 border-b border-border font-normal min-w-[42px] pointer-coarse:min-w-11 ${
                    esHoy ? "bg-muted" : finDeSemana ? "bg-muted/30" : ""
                  }`}
                >
                  <span className="block text-[10px] text-muted-foreground leading-tight">
                    {semana}
                  </span>
                  <span
                    className={`block text-[11px] leading-tight tabular-nums ${
                      esHoy ? "font-semibold text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {numero}
                  </span>
                  <span className="block text-[9px] text-muted-foreground leading-tight">
                    {numero === 1 || dia === diaKeys[0] ? mes : " "}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.tipoActivo} className="group">
              <th
                scope="row"
                className="sticky left-0 z-10 bg-card group-hover:bg-muted/40 text-left font-normal px-3 py-1.5 border-b border-border align-middle movil:px-2"
              >
                <span className="block text-foreground leading-tight">{fila.etiqueta}</span>
                <span className="block text-[10px] text-muted-foreground leading-tight whitespace-nowrap movil:whitespace-normal">
                  {fila.activas} en bodega
                  {fila.primeraOcupacion
                    ? ` · ocupado desde el ${diaCorto(fila.primeraOcupacion.dia)}`
                    : " · libre todo el rango"}
                </span>
              </th>
              {fila.celdas.map((celda) => (
                <CeldaDia
                  key={celda.dia}
                  fila={fila}
                  celda={celda}
                  esHoy={celda.dia === hoy}
                  seleccionada={
                    !!seleccion && seleccion.tipo === fila.tipoActivo && seleccion.dia === celda.dia
                  }
                  onSeleccionar={onSeleccionar}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CeldaDia({
  fila,
  celda,
  esHoy,
  seleccionada,
  onSeleccionar,
}: {
  fila: FilaTipo;
  celda: Celda;
  esHoy: boolean;
  seleccionada: boolean;
  onSeleccionar: (tipo: TipoActivo, dia: string) => void;
}) {
  const sobrecupo = celda.libres < 0;
  const hayComprometidas = celda.comprometidas > 0;
  const hayTentativas = celda.tentativas > 0;
  const sinReserva = Math.max(celda.sinReserva, 0);

  const clases = sobrecupo
    ? CELDA_SOBRECUPO
    : hayComprometidas
      ? CELDA_COMPROMETIDA
      : hayTentativas
        ? CELDA_TENTATIVA
        : CELDA_LIBRE;

  const detalle =
    `${fila.etiqueta} · ${formatearDiaKey(celda.dia)} · ` +
    `${celda.activas} en bodega, ${celda.comprometidas} comprometidas, ` +
    `${celda.tentativas} tentativas, ${sinReserva} sin reserva` +
    (sobrecupo ? ` · SOBRECUPO: faltan ${-celda.libres}` : "");

  return (
    <td
      className={`border-b border-border p-0 text-center ${
        esHoy ? "bg-muted/40" : ""
      } ${seleccionada ? "ring-2 ring-inset ring-foreground/40" : ""}`}
    >
      <button
        type="button"
        onClick={() => onSeleccionar(fila.tipoActivo, celda.dia)}
        title={detalle}
        aria-label={detalle}
        className={`w-full h-8 border rounded-[3px] tabular-nums leading-none transition-colors hover:brightness-95 dark:hover:brightness-125 pointer-coarse:h-11 ${clases} ${
          sinReserva === 0 && (hayComprometidas || hayTentativas)
            ? "font-semibold text-foreground"
            : hayComprometidas || hayTentativas || sobrecupo
              ? "text-foreground"
              : "text-muted-foreground"
        }`}
      >
        {sobrecupo ? `−${-celda.libres}` : sinReserva}
      </button>
    </td>
  );
}

function DetalleCelda({
  fila,
  celda,
  unidades,
  cargando,
  onCerrar,
}: {
  fila: FilaTipo;
  celda: Celda;
  unidades: UnidadLibre[] | null;
  cargando: boolean;
  onCerrar: () => void;
}) {
  const sinReserva = Math.max(celda.sinReserva, 0);
  const sinAsignarPeroComprometidas = unidades ? Math.max(unidades.length - sinReserva, 0) : 0;

  const equipo: SemaforoEquipo = {
    tipoActivo: fila.tipoActivo,
    etiqueta: fila.etiqueta,
    activas: celda.activas,
    comprometidas: celda.comprometidas,
    tentativas: celda.tentativas,
    libres: celda.libres,
    sinReserva: celda.sinReserva,
  };
  const estado = estadoSemaforo(equipo);
  const metaEstado = SEMAFORO_META[estado];

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-foreground">
          <PackageSearch className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" />
          {fila.etiqueta}
          <span className="font-normal text-muted-foreground">
            {" · "}
            {formatearDiaKey(celda.dia)}
          </span>
        </p>
        <button
          type="button"
          onClick={onCerrar}
          className="text-[11px] text-muted-foreground hover:text-foreground underline shrink-0 area-tactil"
        >
          Cerrar
        </button>
      </div>

      <p className={`flex items-start gap-1.5 text-[11px] ${metaEstado.texto}`}>
        <span
          className={`w-2 h-2 rounded-full shrink-0 mt-1 ${metaEstado.punto}`}
          aria-hidden="true"
        />
        <span>
          <span className="font-medium">{metaEstado.label}.</span>{" "}
          <span className="text-muted-foreground">{fraseSemaforo(equipo, estado)}</span>
        </span>
      </p>

      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] tabular-nums">
        {[
          ["En bodega", celda.activas],
          ["Comprometidas", celda.comprometidas],
          ["Tentativas", celda.tentativas],
          ["Libres", celda.libres],
          ["Sin reserva", sinReserva],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta as string} className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className="font-medium text-foreground">{valor}</dd>
          </div>
        ))}
      </dl>

      {cargando ? (
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="w-3 h-3 animate-spin" />
          Buscando unidades libres…
        </p>
      ) : !unidades || unidades.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Ninguna unidad de este tipo está sin asignar ese día.
        </p>
      ) : (
        <>
          <p className="text-[11px] text-muted-foreground">
            {unidades.length} unidad{unidades.length === 1 ? "" : "es"} sin asignar a ninguna
            reserva:
          </p>
          <ul className="flex flex-wrap gap-1">
            {unidades.map((u) => (
              <li
                key={u.id}
                title={
                  [u.grupo && `Grupo ${u.grupo}`, u.rfid && `RFID ${u.rfid}`]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
                className="text-[11px] px-1.5 py-0.5 rounded border border-border bg-background text-muted-foreground"
              >
                {u.nombre}
                {u.grupo && <span className="hidden pointer-coarse:inline"> · {u.grupo}</span>}
              </li>
            ))}
          </ul>
          {sinAsignarPeroComprometidas > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Ojo: {sinAsignarPeroComprometidas} de estas ya{" "}
              {sinAsignarPeroComprometidas === 1 ? "está comprometida" : "están comprometidas"} por
              reservas a las que Logística todavía no les asigna unidad física. Sin reserva quedan{" "}
              {sinReserva}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
