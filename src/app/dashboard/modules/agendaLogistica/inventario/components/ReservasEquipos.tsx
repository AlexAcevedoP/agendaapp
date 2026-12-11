"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  History,
  Loader2,
  PackageCheck,
  Plug,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Ticket,
  Truck,
  Undo2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { useReservas } from "../hooks/useReservas";
import { useNovedades } from "../hooks/useNovedades";
import { claveCotizacion, useLlegadasOficina } from "../hooks/useLlegadasOficina";
import type { NovedadEquipo } from "../types/novedades";
import type { EquipoEnRuta, LlegadaOficina } from "@/lib/rutas";
import { formatearHora } from "../../rutas/types";
import {
  ADICIONAL_TULA_NOMBRES,
  ESTADOS_BLOQUEANTES,
  ESTADOS_CERRADOS,
  RESERVA_ESTADOS,
  RESERVA_ESTADO_CLASSES,
  RESERVA_ESTADO_LABELS,
  adicionalesEditables,
  llevaAdicionales,
  minimoPorItems,
  textoAdicional,
  textoAdicionales,
  type AdicionalTula,
  type ReservaEquipo,
} from "../types/reservas";
import { useFichos } from "../hooks/useFichos";
import AdicionalesTula from "./AdicionalesTula";
import EditorFichos from "./EditorFichos";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { diaKeyHoy, formatearDiaKey, formatearRangoDiaKeys } from "../utils/fechasReserva";
import { inputClass, labelClass } from "./formStyles";
import AsignarUnidadesModal from "./AsignarUnidadesModal";
import LeerEquiposModal from "./LeerEquiposModal";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

interface ReservasEquiposProps {
  unidades: UnidadEquipo[];
  dia: string;
  onDiaChange: (diaKey: string) => void;
  onVerHistorial?: (cotizacionId: string) => void;
}

interface GrupoCotizacion {
  cotizacionId: string;
  clienteNombre: string | null;
  reservas: ReservaEquipo[];
  totalEquipos: number;
  porSalir: ReservaEquipo[];
  faltaAsignar: ReservaEquipo[];
  equiposPorSalir: number;
  equiposFuera: number;
  equiposDevueltos: number;
  equiposTentativos: number;
  lineasSinAsignar: number;
  extensiones: number;
  cables: number;
}

interface GrupoFuera {
  cotizacionId: string;
  clienteNombre: string | null;
  reservas: ReservaEquipo[];
  totalEquipos: number;
  atrasadas: number;
  lineasSinAsignar: number;
  llegada: LlegadaOficina | null;
  enRuta: EquipoEnRuta | null;
  porConfirmar: ReservaEquipo[];
}

type FiltroReservas = "eventos" | "comprometidos" | "tentativos" | "sinAsignar";

const FILTRO_LABELS: Record<FiltroReservas, string> = {
  eventos: "Eventos con equipo",
  comprometidos: "Equipos comprometidos",
  tentativos: "Tentativos (sin aprobar)",
  sinAsignar: "Sin equipos asignados",
};

interface GrupoOtraFecha {
  cotizacionId: string;
  clienteNombre: string | null;
  diaKeys: string[];
  diaKeyPrincipal: string | null;
  totalEquipos: number;
  porEstado: Partial<Record<ReservaEquipo["estado"], number>>;
}

const RETARDO_BUSQUEDA_MS = 350;

function normalizarBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function coincideBusqueda(
  texto: string,
  cotizacionId: string,
  clienteNombre: string | null,
  reservas: ReservaEquipo[]
): boolean {
  if (!texto) return true;
  const campos = [
    cotizacionId,
    clienteNombre || "",
    ...reservas.flatMap((r) => [TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo] || "", ...r.unidadNombres]),
  ];
  return normalizarBusqueda(campos.join(" ")).includes(texto);
}

function conteoDeRecogida(llegada: LlegadaOficina | null, r: ReservaEquipo) {
  return llegada?.detalle?.find((d) => d.reservaId === r.id) ?? null;
}

function llegoCompleta(llegada: LlegadaOficina | null, r: ReservaEquipo): boolean {
  if (!llegada) return false;
  const conteo = conteoDeRecogida(llegada, r);
  if (conteo) return conteo.recogido >= conteo.esperado;
  return llegada.recogida_estado === "hecha";
}

function AvisoLlegada({ llegada, reserva }: { llegada: LlegadaOficina; reserva: ReservaEquipo }) {
  const ruta = llegada.codigo || `la ruta ${llegada.ruta_id}`;
  if (llegoCompleta(llegada, reserva)) {
    return (
      <p className="text-xs text-sky-700 dark:text-sky-300 mt-0.5 flex items-center gap-1">
        <Building2 className="w-3 h-3 shrink-0" />
        Llegó a la oficina con {ruta}: falta que bodega confirme la devolución
      </p>
    );
  }
  const conteo = conteoDeRecogida(llegada, reserva);
  return (
    <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5 flex items-center gap-1">
      <AlertTriangle className="w-3 h-3 shrink-0" />
      {conteo
        ? `Llegó con ${ruta}, pero en la recogida volvieron ${conteo.recogido} de ${conteo.esperado}: revisa antes de confirmar`
        : `Llegó con ${ruta}, pero la recogida quedó con novedad: revisa antes de confirmar`}
    </p>
  );
}

/** En qué va el equipo según la ruta que lo lleva: salió, va en camino, se entregó, viene de vuelta. */
function estadoEnRuta(e: EquipoEnRuta): { texto: string; detalle: string; clases: string } {
  const ruta = e.codigo || `ruta ${e.ruta_id}`;
  const quien = e.conductor_nombre ? ` · ${e.conductor_nombre}` : "";
  const violeta =
    "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-800";
  const verde =
    "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800";
  const ambar =
    "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800";

  if (e.estado === "planeada") {
    return {
      texto: `Salida registrada con ${ruta} · el conductor no ha iniciado${quien}`,
      detalle: "La salida se registró al crear la ruta. Todavía no arranca.",
      clases: violeta,
    };
  }

  const inicio = e.iniciada_at ? ` · ruta iniciada ${formatearHora(e.iniciada_at)}` : "";
  const llevaEntrega = e.tipo !== "recogida";
  const llevaRecogida = e.tipo !== "entrega";

  if (e.cancelada) {
    return {
      texto: `En ruta con ${ruta} · el servicio quedó en «no se pudo»${quien}`,
      detalle: `El conductor marcó que no se pudo hacer este servicio${inicio}.`,
      clases: ambar,
    };
  }
  if (llevaRecogida && e.recogida_estado !== "pendiente") {
    return {
      texto:
        `Recogido${e.recogida_estado === "novedad" ? " con novedad" : ""} · ${formatearHora(e.recogida_at)} · ` +
        `viene a la oficina con ${ruta}${quien}`,
      detalle: `El conductor ya recogió el equipo y falta que llegue a la oficina${inicio}.`,
      clases: e.recogida_estado === "novedad" ? ambar : verde,
    };
  }
  if (llevaEntrega && e.entrega_estado !== "pendiente") {
    return {
      texto:
        `Entregado en el evento${e.entrega_estado === "novedad" ? " con novedad" : ""} · ` +
        `${formatearHora(e.entrega_at)} · ${ruta}${quien}`,
      detalle: `El equipo está en el evento${llevaRecogida ? ": falta la recogida" : ""}${inicio}.`,
      clases: e.entrega_estado === "novedad" ? ambar : verde,
    };
  }
  return {
    texto: `${llevaEntrega ? "En camino a entregar" : "En camino a recoger"} · ${ruta}${inicio}${quien}`,
    detalle: "El conductor ya inició la ruta y todavía no registra este servicio.",
    clases: violeta,
  };
}

/** Líneas a las que "Leer equipos" puede asignar: confirmadas, o entregadas con la asignación incompleta. */
function lineasParaLeer(reservas: ReservaEquipo[]): ReservaEquipo[] {
  return reservas.filter(
    (r) => r.estado === "confirmada" || (r.estado === "entregada" && r.unidadIds.length < r.cantidad)
  );
}

function textoSalioSinAsignar(r: ReservaEquipo): string {
  const faltan = r.cantidad - r.unidadIds.length;
  return faltan === 1
    ? "Salió sin 1 equipo asignado: asígnalo para saber cuál está afuera"
    : `Salió sin ${faltan} equipos asignados: asígnalos para saber cuáles están afuera`;
}

function NombresUnidades({
  reserva,
  novedadesPorUnidad,
}: {
  reserva: ReservaEquipo;
  novedadesPorUnidad: Map<string, NovedadEquipo[]>;
}) {
  return (
    <>
      {reserva.unidadNombres.map((nombre, i) => {
        const pendientes = novedadesPorUnidad.get(reserva.unidadIds[i])?.length ?? 0;
        return (
          <React.Fragment key={`${reserva.unidadIds[i] ?? nombre}-${i}`}>
            {i > 0 && ", "}
            <MuestraColor nombreUnidad={nombre} className="mr-1" />
            {nombre}
            {pendientes > 0 && (
              <span
                title={`${pendientes === 1 ? "Tiene una novedad" : `Tiene ${pendientes} novedades`} por resolver en el inventario`}
                className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 text-xs font-semibold align-middle"
              >
                <Wrench className="w-3 h-3" />
                {pendientes}
                <span className="hidden pointer-coarse:inline ml-0.5 font-normal">por resolver</span>
              </span>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
}

function coincideFiltro(r: ReservaEquipo, filtro: FiltroReservas | null): boolean {
  switch (filtro) {
    case "eventos":
      return !ESTADOS_CERRADOS.includes(r.estado);
    case "comprometidos":
      return ESTADOS_BLOQUEANTES.includes(r.estado);
    case "tentativos":
      return r.estado === "tentativa";
    case "sinAsignar":
      return ESTADOS_BLOQUEANTES.includes(r.estado) && r.unidadIds.length < r.cantidad;
    default:
      return true;
  }
}

export default function ReservasEquipos({
  unidades,
  dia,
  onDiaChange,
  onVerHistorial,
}: ReservasEquiposProps) {
  const [user] = useAuthState(auth);
  const userEmail = user?.email || "desconocido";
  const { toast } = useToast();

  const { reservas, entregadas, vencidas, stats, loading, error, actualizadoEn, refrescar } =
    useReservas(dia);

  const { novedades: listaNovedades, error: errorNovedades } = useNovedades();
  const novedadesPorUnidad = useMemo(() => {
    const mapa = new Map<string, NovedadEquipo[]>();
    for (const n of listaNovedades) {
      if (n.estado !== "por_resolver") continue;
      const lista = mapa.get(n.unidadId) ?? [];
      lista.push(n);
      mapa.set(n.unidadId, lista);
    }
    return mapa;
  }, [listaNovedades]);

  const cotizacionesFuera = useMemo(() => entregadas.map((r) => r.cotizacionId), [entregadas]);
  const { llegadas, enRuta } = useLlegadasOficina(cotizacionesFuera, actualizadoEn);
  const llegadaDe = (cotizacionId: string): LlegadaOficina | null =>
    llegadas[claveCotizacion(cotizacionId)] ?? null;

  const [busqueda, setBusqueda] = useEstadoSesion("reservasDia:busqueda", "");
  const texto = useMemo(() => normalizarBusqueda(busqueda), [busqueda]);
  const [encontradas, setEncontradas] = useState<ReservaEquipo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);
  const [versionBusqueda, setVersionBusqueda] = useState(0);
  const [refrescando, setRefrescando] = useState(false);

  useEffect(() => {
    if (texto.length < 2) {
      setEncontradas([]);
      setBuscando(false);
      setErrorBusqueda(null);
      return;
    }
    const control = new AbortController();
    setBuscando(true);
    const temporizador = setTimeout(async () => {
      try {
        const response = await fetch(`/api/inventario/reservas?buscar=${encodeURIComponent(texto)}`, {
          signal: control.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo buscar.");
        setEncontradas(Array.isArray(data.reservas) ? data.reservas : []);
        setErrorBusqueda(null);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setErrorBusqueda(err?.message || "No se pudo buscar en otras fechas. Revisa tu conexión.");
      } finally {
        if (!control.signal.aborted) setBuscando(false);
      }
    }, RETARDO_BUSQUEDA_MS);
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [texto, versionBusqueda]);

  const cotizacionesDelDia = useMemo(
    () => reservas.filter((r) => r.estado !== "cancelada").map((r) => r.cotizacionId),
    [reservas]
  );
  const {
    fichos,
    error: errorFichos,
    cargado: fichosCargados,
    recargar: recargarFichos,
    guardar: guardarFichos,
  } = useFichos(cotizacionesDelDia);

  const refrescarTodo = async () => {
    setRefrescando(true);
    try {
      await Promise.all([refrescar(), recargarFichos()]);
      setVersionBusqueda((v) => v + 1);
    } finally {
      setRefrescando(false);
    }
  };

  const [guardando, setGuardando] = useState<string | null>(null);
  const [guardandoGrupo, setGuardandoGrupo] = useState<string | null>(null);
  const [reservaAAsignar, setReservaAAsignar] = useState<ReservaEquipo | null>(null);
  const [lineasALeer, setLineasALeer] = useState<ReservaEquipo[] | null>(null);
  const [abiertos, setAbiertos] = useEstadoSesion<Record<string, boolean>>("reservasDia:abiertos", {});
  const [filtro, setFiltro] = useEstadoSesion<FiltroReservas | null>("reservasDia:filtro", null);
  const [abiertosFuera, setAbiertosFuera] = useEstadoSesion<Record<string, boolean>>("reservasDia:abiertosFuera", {});

  const activasPorTipo = useMemo(() => {
    const conteo: Record<string, number> = {};
    for (const u of unidades) {
      if (u.estado !== "activo") continue;
      conteo[u.tipoActivo] = (conteo[u.tipoActivo] || 0) + 1;
    }
    return conteo;
  }, [unidades]);

  const sobrecupos = useMemo(() => {
    const comprometidas: Record<string, number> = {};
    for (const r of reservas) {
      if (!ESTADOS_BLOQUEANTES.includes(r.estado)) continue;
      comprometidas[r.tipoActivo] = (comprometidas[r.tipoActivo] || 0) + r.cantidad;
    }
    return Object.entries(comprometidas)
      .map(([tipo, total]) => ({
        tipo: tipo as TipoActivo,
        comprometidas: total,
        activas: activasPorTipo[tipo] || 0,
        exceso: total - (activasPorTipo[tipo] || 0),
      }))
      .filter((s) => s.exceso > 0);
  }, [reservas, activasPorTipo]);

  const gruposDelDia = useMemo<GrupoCotizacion[]>(() => {
    const mapa = new Map<string, GrupoCotizacion>();
    for (const r of reservas) {
      if (r.estado === "cancelada") continue;
      if (!coincideFiltro(r, filtro)) continue;
      const grupo: GrupoCotizacion =
        mapa.get(r.cotizacionId) || {
          cotizacionId: r.cotizacionId,
          clienteNombre: r.clienteNombre,
          reservas: [],
          totalEquipos: 0,
          porSalir: [],
          faltaAsignar: [],
          equiposPorSalir: 0,
          equiposFuera: 0,
          equiposDevueltos: 0,
          equiposTentativos: 0,
          lineasSinAsignar: 0,
          extensiones: 0,
          cables: 0,
        };
      grupo.reservas.push(r);
      grupo.totalEquipos += r.cantidad;
      if (llevaAdicionales(r)) {
        grupo.extensiones += r.extensiones;
        grupo.cables += r.cables;
      }
      const asignacionCompleta = r.unidadIds.length >= r.cantidad;
      if (r.estado === "confirmada") {
        if (asignacionCompleta) {
          grupo.porSalir.push(r);
          grupo.equiposPorSalir += r.cantidad;
        } else {
          grupo.faltaAsignar.push(r);
        }
      }
      if (r.estado === "entregada") grupo.equiposFuera += r.cantidad;
      if (r.estado === "devuelta") grupo.equiposDevueltos += r.cantidad;
      if (r.estado === "tentativa") grupo.equiposTentativos += r.cantidad;
      if (ESTADOS_BLOQUEANTES.includes(r.estado) && !asignacionCompleta) {
        grupo.lineasSinAsignar++;
      }
      if (!grupo.clienteNombre && r.clienteNombre) grupo.clienteNombre = r.clienteNombre;
      mapa.set(r.cotizacionId, grupo);
    }
    return Array.from(mapa.values()).sort((a, b) =>
      a.cotizacionId.localeCompare(b.cotizacionId, "es", { numeric: true })
    );
  }, [reservas, filtro]);

  const grupos = useMemo(
    () =>
      gruposDelDia.filter((g) => coincideBusqueda(texto, g.cotizacionId, g.clienteNombre, g.reservas)),
    [gruposDelDia, texto]
  );

  const gruposOtrasFechas = useMemo<GrupoOtraFecha[]>(() => {
    if (!texto) return [];
    const enElDia = new Set(reservas.map((r) => r.cotizacionId));
    const mapa = new Map<string, GrupoOtraFecha>();
    for (const r of encontradas) {
      if (enElDia.has(r.cotizacionId)) continue;
      const grupo: GrupoOtraFecha =
        mapa.get(r.cotizacionId) || {
          cotizacionId: r.cotizacionId,
          clienteNombre: r.clienteNombre,
          diaKeys: r.diaKeys,
          diaKeyPrincipal: r.diaKeyPrincipal,
          totalEquipos: 0,
          porEstado: {},
        };
      grupo.totalEquipos += r.cantidad;
      grupo.porEstado[r.estado] = (grupo.porEstado[r.estado] || 0) + r.cantidad;
      if (!grupo.clienteNombre && r.clienteNombre) grupo.clienteNombre = r.clienteNombre;
      mapa.set(r.cotizacionId, grupo);
    }
    return Array.from(mapa.values());
  }, [encontradas, reservas, texto]);

  const diaDestino = (g: GrupoOtraFecha) => {
    const hoy = diaKeyHoy();
    if (g.diaKeys.includes(hoy)) return hoy;
    return g.diaKeyPrincipal || g.diaKeys[0] || hoy;
  };

  const gruposFueraTodos = useMemo<GrupoFuera[]>(() => {
    const idsAtrasadas = new Set(vencidas.map((v) => v.id));
    const mapa = new Map<string, GrupoFuera>();
    for (const r of entregadas) {
      const grupo: GrupoFuera =
        mapa.get(r.cotizacionId) || {
          cotizacionId: r.cotizacionId,
          clienteNombre: r.clienteNombre,
          reservas: [],
          totalEquipos: 0,
          atrasadas: 0,
          lineasSinAsignar: 0,
          llegada: llegadas[claveCotizacion(r.cotizacionId)] ?? null,
          enRuta: enRuta[claveCotizacion(r.cotizacionId)] ?? null,
          porConfirmar: [],
        };
      grupo.reservas.push(r);
      grupo.totalEquipos += r.cantidad;
      if (idsAtrasadas.has(r.id)) grupo.atrasadas++;
      if (r.unidadIds.length < r.cantidad) grupo.lineasSinAsignar++;
      if (llegoCompleta(grupo.llegada, r)) grupo.porConfirmar.push(r);
      if (!grupo.clienteNombre && r.clienteNombre) grupo.clienteNombre = r.clienteNombre;
      mapa.set(r.cotizacionId, grupo);
    }
    return Array.from(mapa.values()).sort((a, b) => {
      if (!!b.llegada !== !!a.llegada) return a.llegada ? -1 : 1;
      if (!!b.atrasadas !== !!a.atrasadas) return a.atrasadas > 0 ? -1 : 1;
      return (a.reservas[0]?.diaKeyPrincipal || "").localeCompare(
        b.reservas[0]?.diaKeyPrincipal || ""
      );
    });
  }, [entregadas, vencidas, llegadas, enRuta]);

  const gruposFuera = useMemo(
    () =>
      gruposFueraTodos.filter((g) =>
        coincideBusqueda(texto, g.cotizacionId, g.clienteNombre, g.reservas)
      ),
    [gruposFueraTodos, texto]
  );

  const patchReserva = async (id: string, cambios: Record<string, any>) => {
    const response = await fetch(`/api/inventario/reservas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...cambios, usuario: userEmail }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "No se pudo actualizar la reserva.");
  };

  const parchear = async (reserva: ReservaEquipo, cambios: Record<string, any>, mensajeOk: string) => {
    setGuardando(reserva.id);
    try {
      await patchReserva(reserva.id, cambios);
      await refrescar();
      toast({ title: mensajeOk, variant: "success", duration: 2500 });
    } catch (err: any) {
      toast({
        title: "No se pudo actualizar",
        description: err?.message || "Revisa tu conexión.",
        variant: "destructive",
        duration: 6000,
      });
      throw err;
    } finally {
      setGuardando(null);
    }
  };

  const entregarGrupo = async (grupo: GrupoCotizacion) => {
    const pendientes = grupo.porSalir;
    if (pendientes.length === 0) return;

    setGuardandoGrupo(grupo.cotizacionId);
    const fallos: string[] = [];
    let exitos = 0;
    try {
      for (const r of pendientes) {
        try {
          await patchReserva(r.id, { estado: "entregada" });
          exitos++;
        } catch (err: any) {
          fallos.push(
            `${TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}: ${err?.message || "error"}`
          );
        }
      }
      await refrescar();
    } finally {
      setGuardandoGrupo(null);
    }

    const pendienteDeAsignar =
      grupo.faltaAsignar.length > 0
        ? `Quedan en bodega ${grupo.faltaAsignar.length} línea(s) sin equipos asignados: ` +
          grupo.faltaAsignar
            .map((r) => `${r.unidadIds.length}/${r.cantidad} × ${TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}`)
            .join(", ")
        : undefined;

    if (fallos.length === 0) {
      toast({
        title:
          exitos === 1
            ? "Salida registrada"
            : `Salida registrada · ${exitos} reservas de la cotización ${grupo.cotizacionId}`,
        description: pendienteDeAsignar,
        variant: pendienteDeAsignar ? "info" : "success",
        duration: pendienteDeAsignar ? 6000 : 2500,
      });
      return;
    }
    toast({
      title:
        exitos > 0
          ? `Salieron ${exitos} de ${pendientes.length}: revisa el resto`
          : "No se pudo registrar la salida",
      description: [fallos.join(" · "), pendienteDeAsignar].filter(Boolean).join(" — "),
      variant: "destructive",
      duration: 8000,
    });
  };

  const devolver = async (reserva: ReservaEquipo) => {
    await parchear(reserva, { estado: "devuelta" }, "Equipo devuelto a bodega").catch(() => {});
  };

  const confirmarDevolucion = async (grupo: GrupoFuera) => {
    const lineas = grupo.porConfirmar;
    if (lineas.length === 0) return;

    setGuardandoGrupo(grupo.cotizacionId);
    const fallos: string[] = [];
    let exitos = 0;
    try {
      for (const r of lineas) {
        try {
          await patchReserva(r.id, { estado: "devuelta" });
          exitos++;
        } catch (err: any) {
          fallos.push(`${TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}: ${err?.message || "error"}`);
        }
      }
      await refrescar();
    } finally {
      setGuardandoGrupo(null);
    }

    if (fallos.length === 0) {
      toast({
        title:
          exitos === 1
            ? "Devolución confirmada"
            : `Devolución confirmada · ${exitos} líneas de la cotización ${grupo.cotizacionId}`,
        variant: "success",
        duration: 2500,
      });
      return;
    }
    toast({
      title:
        exitos > 0
          ? `Se confirmaron ${exitos} de ${lineas.length}: revisa el resto`
          : "No se pudo confirmar la devolución",
      description: fallos.join(" · "),
      variant: "destructive",
      duration: 8000,
    });
  };

  const cancelar = async (reserva: ReservaEquipo) => {
    if (!confirm(`¿Cancelar la reserva de ${reserva.cantidad} × ${TIPO_ACTIVO_LABELS[reserva.tipoActivo]}?`))
      return;
    await parchear(reserva, { estado: "cancelada" }, "Reserva cancelada").catch(() => {});
  };

  const asignar = async (unidadIds: string[]) => {
    if (!reservaAAsignar) return;
    await parchear(reservaAAsignar, { unidadIds }, "Equipos asignados");
  };

  const guardarAdicional = (reserva: ReservaEquipo, clave: AdicionalTula, cantidad: number) =>
    parchear(
      reserva,
      { [clave]: cantidad },
      cantidad > 0
        ? `Con la tula ${cantidad === 1 ? "va" : "van"} ${textoAdicional(clave, cantidad)}`
        : `Ya no van ${ADICIONAL_TULA_NOMBRES[clave].plural} con la tula`
    );

  const guardarFichosDe = async (cotizacionId: string, cantidad: number) => {
    try {
      const guardados = await guardarFichos(cotizacionId, cantidad, userEmail);
      toast({
        title: guardados.cantidad > 0 ? `Se mandan ${guardados.cantidad} fichos` : "Ya no se mandan fichos",
        description: `Cotización ${cotizacionId}`,
        variant: "success",
        duration: 2500,
      });
    } catch (err: any) {
      toast({
        title: "No se pudieron guardar los fichos",
        description: err?.message || "Revisa tu conexión.",
        variant: "destructive",
        duration: 6000,
      });
      throw err;
    }
  };

  const estaAbierto = (cotizacionId: string) => abiertos[cotizacionId] ?? (!!filtro || !!texto);

  const aplicarFiltro = (key: FiltroReservas | null) => {
    setFiltro(key);
    setAbiertos({});
  };

  const alternarGrupo = (cotizacionId: string) =>
    setAbiertos((prev) => ({ ...prev, [cotizacionId]: !estaAbierto(cotizacionId) }));

  const todosAbiertos = grupos.length > 0 && grupos.every((g) => estaAbierto(g.cotizacionId));
  const alternarTodos = () =>
    setAbiertos(Object.fromEntries(grupos.map((g) => [g.cotizacionId, !todosAbiertos])));

  const equiposFuera = gruposFuera.reduce((total, g) => total + g.totalEquipos, 0);
  const cotizacionesAtrasadas = gruposFuera.filter((g) => g.atrasadas > 0 && !g.llegada).length;
  const cotizacionesPorConfirmar = gruposFuera.filter((g) => g.llegada).length;

  const estaAbiertoFuera = (g: GrupoFuera) =>
    abiertosFuera[g.cotizacionId] ?? (g.atrasadas > 0 || !!g.llegada || !!texto);

  const alternarGrupoFuera = (g: GrupoFuera) =>
    setAbiertosFuera((prev) => ({ ...prev, [g.cotizacionId]: !estaAbiertoFuera(g) }));

  const todosAbiertosFuera = gruposFuera.length > 0 && gruposFuera.every(estaAbiertoFuera);
  const alternarTodosFuera = () =>
    setAbiertosFuera(
      Object.fromEntries(gruposFuera.map((g) => [g.cotizacionId, !todosAbiertosFuera]))
    );

  const statCards: {
    key: FiltroReservas;
    label: string;
    value: number;
    icon: typeof CalendarDays;
    accent: string;
  }[] = [
    {
      key: "eventos",
      label: FILTRO_LABELS.eventos,
      value: stats.eventos,
      icon: CalendarDays,
      accent: "text-primary bg-primary/10",
    },
    {
      key: "comprometidos",
      label: FILTRO_LABELS.comprometidos,
      value: stats.comprometidos,
      icon: PackageCheck,
      accent: "text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30",
    },
    {
      key: "tentativos",
      label: FILTRO_LABELS.tentativos,
      value: stats.tentativos,
      icon: ClipboardList,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30",
    },
    {
      key: "sinAsignar",
      label: FILTRO_LABELS.sinAsignar,
      value: stats.sinAsignar,
      icon: AlertTriangle,
      accent:
        stats.sinAsignar > 0
          ? "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30"
          : "text-muted-foreground bg-muted",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className={labelClass}>Día</label>
            <input
              type="date"
              value={dia}
              onChange={(e) => onDiaChange(e.target.value || diaKeyHoy())}
              className={`${inputClass} w-auto`}
            />
          </div>
          <button
            type="button"
            onClick={() => onDiaChange(diaKeyHoy())}
            disabled={dia === diaKeyHoy()}
            className="h-9 px-3 rounded-md text-sm border border-input bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-default cursor-pointer pointer-coarse:h-11"
          >
            Hoy
          </button>
          <p className="text-sm text-muted-foreground pb-2 pl-1">{formatearDiaKey(dia)}</p>
        </div>

        <div className="flex items-end gap-2 w-full md:w-auto movil:flex-wrap">
          <div className="flex-1 md:w-80 movil:basis-full">
            <label htmlFor="reservas-buscar" className={labelClass}>
              Buscar en todas las fechas
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reservas-buscar"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setBusqueda("")}
                placeholder="Cotización, cliente o equipo"
                autoComplete="off"
                className={`${inputClass} pl-8 pr-8 [&::-webkit-search-cancel-button]:hidden pointer-coarse:pr-12`}
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  aria-label="Limpiar búsqueda"
                  title="Limpiar búsqueda (Esc)"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer area-tactil"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="shrink-0">
            <span className={`${labelClass} text-right whitespace-nowrap`}>
              {actualizadoEn
                ? `Actualizado ${actualizadoEn.toLocaleTimeString("es-CO", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}`
                : " "}
            </span>
            <button
              type="button"
              onClick={refrescarTodo}
              disabled={refrescando}
              title="Volver a cargar ahora. Además se actualiza solo cada 30 segundos."
              className="h-9 px-3 rounded-md text-sm border border-input bg-background hover:bg-muted disabled:opacity-60 disabled:cursor-wait cursor-pointer inline-flex items-center gap-1.5 pointer-coarse:h-11"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refrescando ? "animate-spin" : ""}`} />
              Refrescar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s) => {
          const activo = filtro === s.key;
          const vacio = !loading && s.value === 0;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => aplicarFiltro(activo ? null : s.key)}
              disabled={vacio}
              aria-pressed={activo}
              title={
                vacio
                  ? `No hay nada en "${s.label}" este día`
                  : activo
                    ? "Quitar el filtro"
                    : `Ver las reservas de "${s.label}"`
              }
              className={`border rounded-xl bg-card p-4 flex items-center gap-3 text-left transition-colors movil:gap-2 movil:p-3 ${
                activo
                  ? "border-primary ring-1 ring-primary cursor-pointer"
                  : vacio
                    ? "border-border opacity-60 cursor-default"
                    : "border-border hover:border-primary/40 hover:bg-muted/40 cursor-pointer"
              }`}
            >
              <div className={`p-2 rounded-lg shrink-0 ${s.accent}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold text-foreground leading-tight">
                  {loading ? "…" : s.value}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight">{s.label}</p>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {sobrecupos.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-4">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold text-red-700 dark:text-red-300">
              Sobrecupo este día: hay más equipo comprometido del que existe en bodega.
            </p>
            <ul className="mt-1 space-y-0.5 text-red-700 dark:text-red-300">
              {sobrecupos.map((s) => (
                <li key={s.tipo}>
                  {TIPO_ACTIVO_LABELS[s.tipo]}: {s.comprometidas} comprometido(s) y solo {s.activas} en
                  bodega — faltan {s.exceso}.
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando reservas…</p>
        </div>
      ) : grupos.length === 0 && texto ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border border-dashed border-border rounded-xl">
          <p className="text-sm text-muted-foreground">
            {gruposDelDia.length === 0
              ? "Este día no tiene equipo comprometido."
              : gruposDelDia.length === 1
                ? `La cotización de este día no coincide con «${busqueda.trim()}».`
                : `Ninguna de las ${gruposDelDia.length} cotizaciones de este día coincide con «${busqueda.trim()}».`}
          </p>
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="h-7 px-2 rounded-md text-xs border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11"
          >
            Limpiar búsqueda
          </button>
        </div>
      ) : grupos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <CalendarDays className="w-10 h-10 text-muted-foreground/50 mb-3" />
          {filtro ? (
            <>
              <p className="text-sm font-medium text-foreground">
                Ninguna reserva de este día está en «{FILTRO_LABELS[filtro]}»
              </p>
              <button
                type="button"
                onClick={() => aplicarFiltro(null)}
                className="mt-3 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11"
              >
                Ver todas las reservas del día
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-foreground">Sin equipo comprometido este día</p>
              <p className="text-xs text-muted-foreground mt-1 text-center max-w-md">
                Las reservas salen solas de los ítems de las cotizaciones en Agenda Asesorías, al
                guardarlos. Para encontrar una cotización de otro día, usa el buscador. Si es la
                primera vez, la pestaña &quot;Cómo funciona&quot; explica el recorrido completo.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {texto
                ? `${grupos.length} de ${gruposDelDia.length} ${
                    gruposDelDia.length === 1 ? "cotización" : "cotizaciones"
                  } de este día ${grupos.length === 1 ? "coincide" : "coinciden"} con «${busqueda.trim()}»`
                : `${grupos.length} ${grupos.length === 1 ? "cotización" : "cotizaciones"} con equipo este día`}
            </p>
            <div className="flex items-center gap-2">
              {filtro && (
                <button
                  type="button"
                  onClick={() => aplicarFiltro(null)}
                  title="Quitar el filtro y ver todas las reservas del día"
                  className="h-7 pl-2 pr-1.5 rounded-md text-xs border border-primary text-primary bg-primary/5 hover:bg-primary/10 cursor-pointer inline-flex items-center gap-1 pointer-coarse:h-11"
                >
                  Filtro: {FILTRO_LABELS[filtro]}
                  <XCircle className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={alternarTodos}
                className="h-7 px-2 rounded-md text-xs border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11"
              >
                {todosAbiertos ? "Colapsar todo" : "Expandir todo"}
              </button>
            </div>
          </div>

          {grupos.map((grupo) => {
            const abierto = estaAbierto(grupo.cotizacionId);
            const salidaEnCurso = guardandoGrupo === grupo.cotizacionId;
            const grupoOcupado =
              salidaEnCurso || (!!guardando && grupo.reservas.some((r) => r.id === guardando));

            return (
            <div key={grupo.cotizacionId} className="border border-border rounded-xl bg-card overflow-hidden">
              <div className="flex items-start gap-2 p-2 movil:flex-wrap">
                <button
                  type="button"
                  onClick={() => alternarGrupo(grupo.cotizacionId)}
                  aria-expanded={abierto}
                  className="flex-1 min-w-0 flex items-start gap-2 text-left px-2 py-1.5 rounded-lg hover:bg-muted/60 cursor-pointer movil:basis-full"
                >
                  <ChevronRight
                    className={`w-4 h-4 mt-0.5 shrink-0 text-muted-foreground transition-transform ${
                      abierto ? "rotate-90" : ""
                    }`}
                  />
                  <div className="min-w-0">
                    <h3 className="font-semibold text-foreground text-sm">
                      Cotización {grupo.cotizacionId}
                    </h3>
                    {grupo.clienteNombre && (
                      <p className="text-xs text-muted-foreground">{grupo.clienteNombre}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[11px] text-muted-foreground">
                        {grupo.totalEquipos} {grupo.totalEquipos === 1 ? "equipo" : "equipos"} ·{" "}
                        {grupo.reservas.length} {grupo.reservas.length === 1 ? "línea" : "líneas"}
                      </span>
                      {grupo.equiposTentativos > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES.tentativa}`}
                        >
                          {grupo.equiposTentativos} tentativo(s)
                        </span>
                      )}
                      {grupo.equiposPorSalir > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES.confirmada}`}
                        >
                          {grupo.equiposPorSalir} por salir
                        </span>
                      )}
                      {grupo.equiposFuera > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES.entregada}`}
                        >
                          {grupo.equiposFuera} fuera de bodega
                        </span>
                      )}
                      {grupo.equiposDevueltos > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES.devuelta}`}
                        >
                          {grupo.equiposDevueltos} devuelto(s)
                        </span>
                      )}
                      {grupo.lineasSinAsignar > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full border border-amber-300 dark:border-amber-800 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {grupo.lineasSinAsignar} sin equipos asignados
                        </span>
                      )}
                      {(fichos[grupo.cotizacionId]?.cantidad || 0) > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full border border-sky-300 dark:border-sky-800 bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                          <Ticket className="w-3 h-3" />
                          {fichos[grupo.cotizacionId].cantidad} fichos
                        </span>
                      )}
                      {textoAdicionales(grupo) && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full border border-teal-300 dark:border-teal-800 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 inline-flex items-center gap-1">
                          <Plug className="w-3 h-3" />
                          {textoAdicionales(grupo)}
                        </span>
                      )}
                    </div>
                    {(grupo.reservas[0]?.diaKeys?.length || 0) > 1 && (
                      <p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                        Comprometido del{" "}
                        {formatearRangoDiaKeys(
                          grupo.reservas[0].diaKeys,
                          grupo.reservas[0].diaKeyPrincipal
                        )}{" "}
                        · primera y segunda convocatoria
                      </p>
                    )}
                  </div>
                </button>

                {onVerHistorial && (
                  <button
                    type="button"
                    onClick={() => onVerHistorial(grupo.cotizacionId)}
                    title={`Ver todo lo que ha pasado con el equipo de la cotización ${grupo.cotizacionId}`}
                    aria-label={`Ver todo lo que ha pasado con el equipo de la cotización ${grupo.cotizacionId}`}
                    className="mt-0.5 inline-flex items-center justify-center h-8 w-8 rounded-md text-xs border border-input bg-background hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer shrink-0 area-tactil pointer-coarse:h-11 pointer-coarse:w-auto pointer-coarse:gap-1.5 pointer-coarse:px-3"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span className="hidden pointer-coarse:inline">Historial</span>
                  </button>
                )}

                {lineasParaLeer(grupo.reservas).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLineasALeer(lineasParaLeer(grupo.reservas))}
                    disabled={grupoOcupado}
                    title="Asignar las unidades leyendo sus tags RFID"
                    className="mt-0.5 inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 cursor-pointer shrink-0 pointer-coarse:h-11"
                  >
                    <ScanLine className="w-3.5 h-3.5" />
                    Leer equipos
                  </button>
                )}

                {grupo.porSalir.length + grupo.faltaAsignar.length > 0 && (
                  <button
                    type="button"
                    onClick={() => entregarGrupo(grupo)}
                    disabled={grupoOcupado || grupo.porSalir.length === 0}
                    title={
                      grupo.porSalir.length === 0
                        ? `Falta asignar equipos en ${grupo.faltaAsignar.length} línea(s). ` +
                          `La salida se registra cuando se sabe qué unidades salen.`
                        : grupo.faltaAsignar.length > 0
                          ? `Sale lo que ya tiene equipos asignados (${grupo.equiposPorSalir}). ` +
                            `${grupo.faltaAsignar.length} línea(s) se quedan hasta que se les asigne equipo.`
                          : `Marcar la salida de toda la cotización (${grupo.equiposPorSalir} equipos)`
                    }
                    className="mt-0.5 inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0 pointer-coarse:h-11"
                  >
                    {salidaEnCurso ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Truck className="w-3.5 h-3.5" />
                    )}
                    Registrar salida ({grupo.equiposPorSalir})
                  </button>
                )}
              </div>

              {abierto && (
                <div className="divide-y divide-border border-t border-border">
                  {grupo.reservas.map((r) => {
                    const bloqueante = ESTADOS_BLOQUEANTES.includes(r.estado);
                    const cerrada = ESTADOS_CERRADOS.includes(r.estado);
                    const asignacionCompleta = r.unidadIds.length >= r.cantidad;
                    const guardandoFila = guardando === r.id;
                    const ocupado = guardandoFila || salidaEnCurso;

                    return (
                      <div key={r.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
                        <div className="min-w-[180px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-sm text-foreground">
                              {r.cantidad} × {TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full border ${
                                RESERVA_ESTADO_CLASSES[r.estado]
                              }`}
                            >
                              {RESERVA_ESTADO_LABELS[r.estado]}
                            </span>
                            {r.cantidadLogistica != null && (
                              <span className="text-[11px] text-muted-foreground">
                                los ítems piden {minimoPorItems(r)}
                              </span>
                            )}
                            {llevaAdicionales(r) && (
                              <AdicionalesTula
                                extensiones={r.extensiones}
                                cables={r.cables}
                                editable={adicionalesEditables(r)}
                                disabled={ocupado}
                                onGuardar={(clave, n) => guardarAdicional(r, clave, n)}
                              />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {r.unidadNombres.length > 0 ? (
                              <NombresUnidades reserva={r} novedadesPorUnidad={novedadesPorUnidad} />
                            ) : bloqueante ? (
                              <span className="text-amber-600 dark:text-amber-400">Sin equipos asignados</span>
                            ) : (
                              "Se asigna cuando la cotización se apruebe"
                            )}
                          </p>
                          {r.estado === "confirmada" && !asignacionCompleta && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              Falta{r.cantidad - r.unidadIds.length === 1 ? "" : "n"}{" "}
                              {r.cantidad - r.unidadIds.length} por asignar · no sale hasta
                              completarla
                            </p>
                          )}
                          {r.estado === "entregada" && !asignacionCompleta && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {textoSalioSinAsignar(r)}
                            </p>
                          )}
                          {r.estado === "entregada" && llegadaDe(r.cotizacionId) && (
                            <AvisoLlegada llegada={llegadaDe(r.cotizacionId)!} reserva={r} />
                          )}
                        </div>

                        {r.estado === "devuelta" && (
                          <span className="text-xs text-green-700 dark:text-green-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            De vuelta en bodega
                          </span>
                        )}

                        {!cerrada && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setReservaAAsignar(r)}
                              disabled={ocupado || !bloqueante}
                              title={
                                bloqueante
                                  ? "Elegir las unidades físicas que salen"
                                  : "La cotización debe estar aprobada"
                              }
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer pointer-coarse:h-11"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              {asignacionCompleta ? "Cambiar equipos" : "Asignar equipos"}
                            </button>

                            {r.estado === "entregada" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => devolver(r)}
                                  disabled={ocupado}
                                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 cursor-pointer pointer-coarse:h-11"
                                >
                                  {guardandoFila ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Undo2 className="w-3.5 h-3.5" />
                                  )}
                                  {llegadaDe(r.cotizacionId) ? "Confirmar devolución" : "Registrar devolución"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    parchear(r, { estado: "confirmada" }, "Salida deshecha").catch(() => {})
                                  }
                                  disabled={ocupado}
                                  title="Deshacer la salida (se marcó por error)"
                                  aria-label="Deshacer la salida (se marcó por error)"
                                  className="inline-flex items-center justify-center h-8 w-8 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 cursor-pointer area-tactil pointer-coarse:h-11 pointer-coarse:w-auto pointer-coarse:gap-1.5 pointer-coarse:px-3"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span className="hidden pointer-coarse:inline">Deshacer salida</span>
                                </button>
                              </>
                            )}

                            {(r.estado === "tentativa" || r.estado === "confirmada") && (
                              <button
                                type="button"
                                onClick={() => cancelar(r)}
                                disabled={ocupado}
                                title="Cancelar la reserva y liberar el equipo"
                                aria-label="Cancelar la reserva y liberar el equipo"
                                className="inline-flex items-center justify-center h-8 w-8 rounded-md text-xs border border-input bg-background hover:bg-muted text-muted-foreground hover:text-red-600 disabled:opacity-50 cursor-pointer area-tactil pointer-coarse:h-11 pointer-coarse:w-auto pointer-coarse:gap-1.5 pointer-coarse:px-3"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span className="hidden pointer-coarse:inline">Cancelar reserva</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="px-4 py-3 flex flex-wrap items-center gap-3 bg-muted/20">
                    <div className="min-w-[180px] flex-1">
                      <span className="font-medium text-sm text-foreground inline-flex items-center gap-1.5">
                        <Ticket className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        Fichos
                      </span>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {errorFichos
                          ? errorFichos
                          : "No están inventariados: solo se registra cuántos se mandan."}
                      </p>
                    </div>
                    {fichosCargados && !errorFichos && (
                      <EditorFichos
                        cantidad={fichos[grupo.cotizacionId]?.cantidad || 0}
                        actualizadoPor={fichos[grupo.cotizacionId]?.updatedBy}
                        actualizadoEn={fichos[grupo.cotizacionId]?.updatedAt}
                        disabled={salidaEnCurso}
                        onGuardar={(n) => guardarFichosDe(grupo.cotizacionId, n)}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {texto.length >= 2 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <h3 className="font-semibold text-foreground text-sm inline-flex items-center gap-2">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              En otras fechas
            </h3>
            {buscando ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
            ) : (
              gruposOtrasFechas.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  {gruposOtrasFechas.length}{" "}
                  {gruposOtrasFechas.length === 1 ? "cotización" : "cotizaciones"}
                </span>
              )
            )}
          </div>

          {errorBusqueda ? (
            <p className="text-sm text-destructive">{errorBusqueda}</p>
          ) : gruposOtrasFechas.length === 0 ? (
            buscando ? (
              <p className="text-sm text-muted-foreground">Buscando…</p>
            ) : grupos.length > 0 ? (
              <p className="text-sm text-muted-foreground">No aparece en otras fechas.</p>
            ) : (
              <div className="px-4 py-3 border border-dashed border-border rounded-xl space-y-1">
                <p className="text-sm text-foreground">
                  No hay reservas de equipo que coincidan con «{busqueda.trim()}».
                </p>
                <p className="text-xs text-muted-foreground">
                  Si es una cotización, puede que sus ítems no pidan equipo, que no tenga fecha de
                  primera convocatoria o que esté No aprobada. Si sus ítems sí piden equipo, abrirla
                  en Agenda Asesorías → Detalles de Cotización la reserva al instante. Los números de
                  cotización se buscan en cualquier fecha; clientes y equipos, desde hace 4 meses.
                </p>
              </div>
            )
          ) : (
            <div className="border border-border rounded-xl bg-card divide-y divide-border overflow-hidden">
              {gruposOtrasFechas.map((g) => (
                <div key={g.cotizacionId} className="px-4 py-3 flex flex-wrap items-center gap-3">
                  <div className="min-w-[200px] flex-1">
                    <p className="font-semibold text-foreground text-sm">Cotización {g.cotizacionId}</p>
                    {g.clienteNombre && (
                      <p className="text-xs text-muted-foreground truncate">{g.clienteNombre}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                        {formatearRangoDiaKeys(g.diaKeys, g.diaKeyPrincipal)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        · {g.totalEquipos} {g.totalEquipos === 1 ? "equipo" : "equipos"}
                      </span>
                      {RESERVA_ESTADOS.filter((estado) => g.porEstado[estado]).map((estado) => (
                        <span
                          key={estado}
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES[estado]}`}
                        >
                          {RESERVA_ESTADO_LABELS[estado]} · {g.porEstado[estado]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDiaChange(diaDestino(g))}
                    title="Abrir el día del evento para asignar equipos o registrar la salida"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted cursor-pointer shrink-0 pointer-coarse:h-11"
                  >
                    Ver día
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {gruposFuera.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <h3 className="font-semibold text-foreground text-sm inline-flex flex-wrap items-center gap-2">
              <Truck className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
              Fuera de bodega · {equiposFuera} {equiposFuera === 1 ? "equipo" : "equipos"} en{" "}
              {gruposFuera.length} {gruposFuera.length === 1 ? "cotización" : "cotizaciones"}
              <span className="text-[11px] font-normal text-muted-foreground">
                {texto
                  ? `que coinciden con «${busqueda.trim()}»`
                  : "de cualquier fecha, hasta que se registre la devolución"}
              </span>
              {cotizacionesPorConfirmar > 0 && (
                <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800 inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3" />
                  {cotizacionesPorConfirmar === 1
                    ? "1 llegó a la oficina: por confirmar"
                    : `${cotizacionesPorConfirmar} llegaron a la oficina: por confirmar`}
                </span>
              )}
              {cotizacionesAtrasadas > 0 && (
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800">
                  {cotizacionesAtrasadas} con el evento ya pasado
                </span>
              )}
            </h3>
            {gruposFuera.length > 1 && (
              <button
                type="button"
                onClick={alternarTodosFuera}
                className="h-7 px-2 rounded-md text-xs border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11"
              >
                {todosAbiertosFuera ? "Colapsar todo" : "Expandir todo"}
              </button>
            )}
          </div>

          {gruposFuera.map((grupo) => {
            const abierto = estaAbiertoFuera(grupo);
            const rango = formatearRangoDiaKeys(
              grupo.reservas[0]?.diaKeys || [],
              grupo.reservas[0]?.diaKeyPrincipal || null
            );

            return (
              <div
                key={grupo.cotizacionId}
                className={`border rounded-xl overflow-hidden ${
                  grupo.llegada
                    ? "border-sky-300 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/10"
                    : grupo.atrasadas > 0
                      ? "border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/10"
                      : "border-violet-200 dark:border-violet-900 bg-violet-50/40 dark:bg-violet-950/10"
                }`}
              >
                <div className="flex items-start gap-2 p-2 movil:flex-wrap">
                <button
                  type="button"
                  onClick={() => alternarGrupoFuera(grupo)}
                  aria-expanded={abierto}
                  className="flex-1 min-w-0 flex items-start gap-2 text-left px-1 py-1 rounded-lg hover:bg-background/60 cursor-pointer movil:basis-full"
                >
                  <ChevronRight
                    className={`w-4 h-4 mt-0.5 shrink-0 text-muted-foreground transition-transform ${
                      abierto ? "rotate-90" : ""
                    }`}
                  />
                  <div className="min-w-0">
                    <h4 className="font-semibold text-foreground text-sm">
                      Cotización {grupo.cotizacionId}
                    </h4>
                    {grupo.clienteNombre && (
                      <p className="text-xs text-muted-foreground truncate">
                        {grupo.clienteNombre}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full border ${RESERVA_ESTADO_CLASSES.entregada}`}
                      >
                        {grupo.totalEquipos} {grupo.totalEquipos === 1 ? "equipo" : "equipos"}{" "}
                        fuera
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {grupo.reservas.length}{" "}
                        {grupo.reservas.length === 1 ? "línea" : "líneas"}
                      </span>
                      <span
                        className={`text-[11px] ${
                          grupo.atrasadas > 0 && !grupo.llegada
                            ? "text-red-600 dark:text-red-400 font-medium"
                            : "text-muted-foreground"
                        }`}
                      >
                        · {rango}
                      </span>
                      {grupo.llegada && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800 inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          Llegó a la oficina · {formatearHora(grupo.llegada.finalizada_at)} ·{" "}
                          {grupo.llegada.codigo || `ruta ${grupo.llegada.ruta_id}`}
                        </span>
                      )}
                      {grupo.enRuta &&
                        (() => {
                          const en = estadoEnRuta(grupo.enRuta);
                          return (
                            <>
                              <span
                                title={en.detalle}
                                className={`text-xs px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${en.clases}`}
                              >
                                <Truck className="w-3 h-3" />
                                {en.texto}
                              </span>
                              <span className="hidden pointer-coarse:inline text-[11px] text-muted-foreground">
                                {en.detalle}
                              </span>
                            </>
                          );
                        })()}
                      {grupo.atrasadas > 0 && !grupo.llegada && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          El evento ya pasó
                        </span>
                      )}
                      {grupo.lineasSinAsignar > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 inline-flex items-center gap-1">
                          <PackageCheck className="w-3 h-3" />
                          {grupo.lineasSinAsignar === 1
                            ? "1 línea sin equipos asignados"
                            : `${grupo.lineasSinAsignar} líneas sin equipos asignados`}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {lineasParaLeer(grupo.reservas).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLineasALeer(lineasParaLeer(grupo.reservas))}
                    disabled={guardandoGrupo === grupo.cotizacionId}
                    title="Asignar las unidades leyendo sus tags RFID"
                    className="mt-1 inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 cursor-pointer shrink-0 pointer-coarse:h-11"
                  >
                    <ScanLine className="w-3.5 h-3.5" />
                    Leer equipos
                  </button>
                )}

                {grupo.porConfirmar.length > 0 && (
                  <button
                    type="button"
                    onClick={() => confirmarDevolucion(grupo)}
                    disabled={guardandoGrupo === grupo.cotizacionId}
                    title="Marcar como devuelto todo lo que llegó completo con la ruta"
                    className="mt-1 inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 cursor-pointer shrink-0 pointer-coarse:h-11"
                  >
                    {guardandoGrupo === grupo.cotizacionId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Confirmar devolución ({grupo.porConfirmar.reduce((n, r) => n + r.cantidad, 0)})
                  </button>
                )}

                {onVerHistorial && (
                  <button
                    type="button"
                    onClick={() => onVerHistorial(grupo.cotizacionId)}
                    title={`Ver cuándo salió y quién lo sacó (cotización ${grupo.cotizacionId})`}
                    aria-label={`Ver cuándo salió y quién lo sacó (cotización ${grupo.cotizacionId})`}
                    className="mt-1 inline-flex items-center justify-center h-8 w-8 rounded-md text-xs border border-input bg-background hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer shrink-0 area-tactil pointer-coarse:h-11 pointer-coarse:w-auto pointer-coarse:gap-1.5 pointer-coarse:px-3"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span className="hidden pointer-coarse:inline">Historial</span>
                  </button>
                )}
                </div>

                {abierto && (
                  <div className="divide-y divide-border/70 border-t border-border/70 bg-card/60">
                    {grupo.reservas.map((r) => {
                      const asignacionCompleta = r.unidadIds.length >= r.cantidad;
                      return (
                        <div key={r.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
                          <div className="min-w-[180px] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-sm text-foreground">
                                {r.cantidad} × {TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}
                              </span>
                              {llevaAdicionales(r) && (
                                <AdicionalesTula extensiones={r.extensiones} cables={r.cables} editable={false} />
                              )}
                            </div>
                            {r.unidadNombres.length > 0 && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                <NombresUnidades reserva={r} novedadesPorUnidad={novedadesPorUnidad} />
                              </p>
                            )}
                            {!asignacionCompleta && (
                              <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                {textoSalioSinAsignar(r)}
                              </p>
                            )}
                            {grupo.llegada && <AvisoLlegada llegada={grupo.llegada} reserva={r} />}
                          </div>
                          <button
                            type="button"
                            onClick={() => setReservaAAsignar(r)}
                            disabled={guardando === r.id}
                            title="Elegir las unidades que se llevaron"
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0 pointer-coarse:h-11"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            {asignacionCompleta ? "Cambiar equipos" : "Asignar equipos"}
                          </button>
                          <button
                            type="button"
                            onClick={() => devolver(r)}
                            disabled={guardando === r.id}
                            title={
                              grupo.llegada
                                ? "Confirmar que este equipo quedó en bodega"
                                : "Marcar que este equipo volvió a bodega"
                            }
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 cursor-pointer shrink-0 pointer-coarse:h-11"
                          >
                            {guardando === r.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Undo2 className="w-3.5 h-3.5" />
                            )}
                            {grupo.llegada ? "Confirmar devolución" : "Registrar devolución"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              parchear(r, { estado: "confirmada" }, "Salida deshecha").catch(() => {})
                            }
                            disabled={guardando === r.id}
                            title="Deshacer la salida (se marcó por error)"
                            aria-label="Deshacer la salida (se marcó por error)"
                            className="inline-flex items-center justify-center h-8 w-8 rounded-md text-xs border border-input bg-background hover:bg-muted disabled:opacity-50 cursor-pointer shrink-0 area-tactil pointer-coarse:h-11 pointer-coarse:w-auto pointer-coarse:gap-1.5 pointer-coarse:px-3"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span className="hidden pointer-coarse:inline">Deshacer salida</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AsignarUnidadesModal
        isOpen={!!reservaAAsignar}
        onClose={() => setReservaAAsignar(null)}
        reserva={reservaAAsignar}
        onConfirm={asignar}
        novedadesPorUnidad={novedadesPorUnidad}
        errorNovedades={errorNovedades}
      />

      <LeerEquiposModal
        isOpen={!!lineasALeer}
        onClose={() => setLineasALeer(null)}
        reservas={lineasALeer ?? []}
        novedadesPorUnidad={novedadesPorUnidad}
        onGuardar={(r, cambios) => patchReserva(r.id, cambios)}
        onTerminar={async (guardadas) => {
          await refrescar();
          if (guardadas > 0)
            toast({ title: "Equipos asignados", variant: "success", duration: 2500 });
        }}
      />
    </div>
  );
}
