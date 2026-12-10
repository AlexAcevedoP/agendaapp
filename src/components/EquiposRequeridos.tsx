"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Info,
  Loader2,
  PackageCheck,
  PackageX,
  Truck,
  Warehouse,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useUserName } from "@/hooks/useUserName";
import {
  RESERVA_ESTADO_CLASSES,
  RESERVA_ESTADO_LABELS,
  textoAdicionales,
  type AvisoReserva,
  type CoberturaTipo,
  type DisponibilidadTipo,
  type ReservaEquipo,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/reservas";
import {
  TIPO_ACTIVO_LABELS,
  type TipoActivo,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import type { EquipoRequerido, LineaEquipoItem } from "@/lib/equipos-por-item";
import {
  construirDiaKeys,
  diaKeyDeFecha,
  formatearDiaKey,
  formatearRangoDiaKeys,
  parseFechaEvento,
} from "@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva";

interface RespuestaDesdeItems {
  equipos: EquipoRequerido[];
  lineas: LineaEquipoItem[];
  reservas: ReservaEquipo[];
  disponibilidad: DisponibilidadTipo[];
  cobertura: CoberturaTipo[];
  sincronizado: boolean;
  motivo: "sin-fecha" | "no-aprobada" | "evento-pasado" | null;
  avisos: AvisoReserva[];
}

interface EquiposRequeridosProps {
  cotizacionId: string;
  fechaPrimeraConvocatoria?: string | null;
  fechaSegundaConvocatoria?: string | null;
  estadoCotizacion?: string | null;
  itemsFirma?: string;
  itemsListos?: boolean;
}

interface FilaEquipo {
  tipoActivo: TipoActivo;
  cantidadItems: number;
  reserva: ReservaEquipo | null;
  disponibilidad: DisponibilidadTipo | null;
  cobertura: CoberturaTipo | null;
}

const RETARDO_SINCRONIZACION_MS = 800;

const MENSAJE_MOTIVO: Record<string, string> = {
  "sin-fecha":
    "Esta cotización todavía no tiene una fecha de primera convocatoria válida, así que el equipo no se puede reservar: la disponibilidad siempre es de un día. Registra la fecha arriba y se reserva solo.",
  "no-aprobada":
    "La cotización no está aprobada, así que no hay equipo apartado en bodega. Abajo se ve lo que pedirían los ítems; al aprobarla se reserva automáticamente.",
  "evento-pasado":
    "El evento ya pasó: se muestra lo que pidieron los ítems, sin crear ni mover reservas.",
};

export default function EquiposRequeridos({
  cotizacionId,
  fechaPrimeraConvocatoria,
  fechaSegundaConvocatoria,
  estadoCotizacion,
  itemsFirma = "",
  itemsListos = false,
}: EquiposRequeridosProps) {
  const { toast } = useToast();
  const userName = useUserName();

  const [datos, setDatos] = useState<RespuestaDesdeItems | null>(null);
  const [loading, setLoading] = useState(true);

  const usuarioRef = useRef("sistema");
  useEffect(() => {
    const perm = (window as any).__userPermission;
    const user = (window as any).__currentUser;
    usuarioRef.current = userName || perm?.email || user?.email || "sistema";
  }, [userName]);

  const fechaEvento = useMemo(
    () => parseFechaEvento(fechaPrimeraConvocatoria),
    [fechaPrimeraConvocatoria]
  );
  const diaEvento = fechaEvento ? diaKeyDeFecha(fechaEvento) : null;

  const diaKeysEvento = useMemo(
    () => construirDiaKeys([fechaPrimeraConvocatoria, fechaSegundaConvocatoria]),
    [fechaPrimeraConvocatoria, fechaSegundaConvocatoria]
  );

  const enVueloRef = useRef<AbortController | null>(null);

  const sincronizar = useCallback(async () => {
    if (!cotizacionId) return;

    enVueloRef.current?.abort();
    const control = new AbortController();
    enVueloRef.current = control;

    setLoading(true);
    try {
      const response = await fetch("/api/inventario/reservas/desde-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cotizacionId, usuario: usuarioRef.current }),
        signal: control.signal,
      });
      const data = await response.json();

      if (!response.ok) {
        toast({
          title: "No se pudo calcular el equipo requerido",
          description: data.error || "Intente de nuevo.",
          variant: "destructive",
          duration: 6000,
        });
        return;
      }
      setDatos(data);
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;

      console.error("[EquiposRequeridos] Error al sincronizar:", error);
      toast({
        title: "No se pudo cargar el equipo requerido",
        description: "Verifique su conexión a internet.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      if (enVueloRef.current === control) setLoading(false);
    }
  }, [cotizacionId, toast]);

  const cotizacionYaSincronizadaRef = useRef<string | null>(null);
  const cambioPendienteRef = useRef(false);
  useEffect(() => {
    if (!itemsListos) return;

    if (cotizacionYaSincronizadaRef.current !== cotizacionId) {
      cotizacionYaSincronizadaRef.current = cotizacionId;
      sincronizar();
      return;
    }

    cambioPendienteRef.current = true;
    const temporizador = setTimeout(() => {
      cambioPendienteRef.current = false;
      sincronizar();
    }, RETARDO_SINCRONIZACION_MS);
    return () => clearTimeout(temporizador);
  }, [
    sincronizar,
    itemsListos,
    itemsFirma,
    fechaPrimeraConvocatoria,
    fechaSegundaConvocatoria,
    estadoCotizacion,
  ]);

  const sincronizarRef = useRef(sincronizar);
  useEffect(() => {
    sincronizarRef.current = sincronizar;
  }, [sincronizar]);

  useEffect(
    () => () => {
      if (cambioPendienteRef.current) {
        cambioPendienteRef.current = false;
        sincronizarRef.current();
      }
    },
    []
  );

  const dispPorTipo = useMemo(() => {
    const mapa = new Map<string, DisponibilidadTipo>();
    for (const d of datos?.disponibilidad || []) mapa.set(d.tipoActivo, d);
    return mapa;
  }, [datos]);

  const filas = useMemo<FilaEquipo[]>(() => {
    if (!datos) return [];

    const objetivo = new Map<TipoActivo, number>(
      datos.equipos.map((e) => [e.tipoActivo, e.cantidad])
    );
    const vivas = datos.reservas.filter((r) => r.estado !== "cancelada");
    const reservaPorTipo = new Map<TipoActivo, ReservaEquipo>();
    for (const reserva of vivas) {
      const previa = reservaPorTipo.get(reserva.tipoActivo);
      if (
        !previa ||
        reserva.unidadIds.length > previa.unidadIds.length ||
        reserva.cantidad > previa.cantidad
      ) {
        reservaPorTipo.set(reserva.tipoActivo, reserva);
      }
    }

    const cobPorTipo = new Map<TipoActivo, CoberturaTipo>(
      datos.cobertura?.map((c) => [c.tipoActivo, c]) || []
    );

    const tipos = new Set<TipoActivo>([...objetivo.keys(), ...reservaPorTipo.keys()]);
    return Array.from(tipos)
      .map((tipoActivo) => ({
        tipoActivo,
        cantidadItems: objetivo.get(tipoActivo) || 0,
        reserva: reservaPorTipo.get(tipoActivo) || null,
        disponibilidad: dispPorTipo.get(tipoActivo) || null,
        cobertura: cobPorTipo.get(tipoActivo) || null,
      }))
      .sort((a, b) =>
        (TIPO_ACTIVO_LABELS[a.tipoActivo] || a.tipoActivo).localeCompare(
          TIPO_ACTIVO_LABELS[b.tipoActivo] || b.tipoActivo,
          "es"
        )
      );
  }, [datos, dispPorTipo]);

  const desfasadas = useMemo(
    () =>
      diaEvento
        ? (datos?.reservas || []).filter(
            (r) =>
              r.estado !== "cancelada" && r.diaKeyPrincipal && r.diaKeyPrincipal !== diaEvento
          )
        : [],
    [datos, diaEvento]
  );

  const avisos = datos?.avisos || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 movil:flex-wrap">
        <div className="flex items-center gap-2">
          <Warehouse className="w-4 h-4 text-gray-600" />
          <h4 className="font-medium">Equipos requeridos</h4>
          {loading && datos && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
        </div>
        {diaEvento && (
          <span className="text-xs text-gray-500 flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5" />
            {diaKeysEvento.length > 1
              ? `Disponibilidad del ${formatearRangoDiaKeys(diaKeysEvento)}`
              : `Disponibilidad al ${formatearDiaKey(diaEvento, false)}`}
          </span>
        )}
      </div>

      {loading && !datos ? (
        <div className="flex items-center gap-2 py-6 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Calculando el equipo de los ítems…
        </div>
      ) : (
        <>
          {datos?.motivo && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>{MENSAJE_MOTIVO[datos.motivo]}</p>
            </div>
          )}

          {avisos.map((aviso, i) => (
            <div
              key={i}
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                aviso.nivel === "critico"
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {aviso.nivel === "critico" ? (
                <PackageX className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <p>{aviso.mensaje}</p>
            </div>
          ))}

          {desfasadas.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                {desfasadas.length === 1 ? "Hay 1 reserva" : `Hay ${desfasadas.length} reservas`}{" "}
                apuntando al {formatearDiaKey(desfasadas[0].diaKeyPrincipal, false)} y el evento
                quedó para el {formatearDiaKey(diaEvento, false)}. Si ya salió de bodega, Logística
                debe resolverlo en Agendas › Logística › Reservas.
              </p>
            </div>
          )}

          {filas.length === 0 ? (
            <p className="text-sm text-gray-500 py-2">
              Ningún ítem de esta cotización mueve equipo de bodega.
            </p>
          ) : (
            <div className="space-y-2">
              {filas.map((fila) => {
                const { reserva, disponibilidad: disp, cobertura: cob } = fila;
                const cantidad = reserva ? reserva.cantidad : fila.cantidadItems;
                const sobra = fila.cantidadItems === 0;
                const falta = (cob?.faltante || 0) > 0;

                return (
                  <div
                    key={fila.tipoActivo}
                    className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${
                      falta
                        ? cob!.bloquea
                          ? "border-red-300 bg-red-50/60"
                          : "border-amber-300 bg-amber-50/60"
                        : "border-gray-200 bg-gray-50/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 movil:flex-wrap">
                      <span className="text-sm font-semibold shrink-0">{cantidad} ×</span>
                      <span className="font-medium text-sm truncate movil:whitespace-normal">
                        {TIPO_ACTIVO_LABELS[fila.tipoActivo] || fila.tipoActivo}
                      </span>
                      {reserva ? (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border shrink-0 ${
                            RESERVA_ESTADO_CLASSES[reserva.estado]
                          }`}
                        >
                          {RESERVA_ESTADO_LABELS[reserva.estado]}
                        </span>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full border shrink-0 text-gray-600 bg-gray-100 border-gray-300">
                          Sin reservar
                        </span>
                      )}
                      {sobra && (
                        <span className="text-[11px] text-amber-700 shrink-0">
                          ya no lo piden los ítems
                        </span>
                      )}
                      {!sobra && reserva?.cantidadLogistica != null && (
                        <span
                          className="text-[11px] text-blue-700 shrink-0"
                          title="Antes Logística podía mandar más tulas desde Agendas › Logística › Reservas. Hoy lo adicional va como extensiones o cables."
                        >
                          Logística mandó {reserva.cantidad} · los ítems piden {fila.cantidadItems}
                        </span>
                      )}
                      {reserva && textoAdicionales(reserva) && (
                        <span
                          className="text-[11px] text-teal-700 shrink-0"
                          title="Lo agrega Logística en Agendas › Logística › Reservas. No se inventaría: solo se anota cuánto va con la tula."
                        >
                          + {textoAdicionales(reserva)}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-gray-500 min-w-[140px]">
                      {reserva && reserva.unidadNombres.length > 0 ? (
                        <span className="flex items-center gap-1 text-gray-700">
                          <PackageCheck className="w-3.5 h-3.5" />
                          {reserva.unidadNombres.join(", ")}
                        </span>
                      ) : (
                        <span>Logística asigna los equipos</span>
                      )}
                      {reserva?.estado === "entregada" && reserva.entregadaEn && (
                        <span className="flex items-center gap-1 mt-0.5 text-violet-700">
                          <Truck className="w-3.5 h-3.5" />
                          Salió de bodega
                        </span>
                      )}
                      {reserva?.estado === "devuelta" && (
                        <span className="flex items-center gap-1 mt-0.5 text-green-700">
                          <Check className="w-3.5 h-3.5" />
                          Devuelto a bodega
                        </span>
                      )}
                    </div>

                    {falta ? (
                      <span
                        className={`text-xs shrink-0 font-medium flex items-center gap-1 ${
                          cob!.bloquea ? "text-red-700" : "text-amber-700"
                        }`}
                        title={
                          `Se necesitan ${cob!.pedido} y hay ${Math.max(cob!.libres, 0)} libre(s) ` +
                          `para esa fecha (${cob!.activas} en bodega).`
                        }
                      >
                        <PackageX className="w-3.5 h-3.5" />
                        {cob!.bloquea
                          ? `Faltan ${cob!.faltante}`
                          : `Faltarían ${cob!.faltante} al aprobar`}
                      </span>
                    ) : (
                      disp && (
                        <span className="text-xs shrink-0 text-gray-500">
                          {`${Math.max(disp.disponibles, 0)} libre(s) de ${disp.activas}`}
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {(datos?.lineas.length || 0) > 0 && (
            <div className="rounded-lg border border-gray-200 p-3 space-y-1.5">
              <p className="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                De dónde sale
              </p>
              {datos!.lineas.map((linea, i) => (
                <p key={linea.itemId || i} className="text-xs text-gray-500">
                  <span className="text-gray-700">
                    {linea.cantidad} × {linea.nombreItem}
                  </span>
                  {" → "}
                  {linea.equipos
                    .map(
                      (e) =>
                        `${e.cantidad} ${TIPO_ACTIVO_LABELS[e.tipoActivo] || e.tipoActivo}`
                    )
                    .join(", ")}
                </p>
              ))}
            </div>
          )}

          <p className="text-xs text-gray-500 border-t pt-3">
            El equipo se deduce de los ítems de la cotización, no se escoge aquí.{" "}
            {estadoCotizacion === "approved"
              ? "La cotización está aprobada, así que estas reservas bloquean el equipo en bodega."
              : "Mientras la cotización no esté aprobada las reservas quedan como tentativas y no bloquean equipo. Al aprobarla se confirman solas."}{" "}
            Logística asigna las unidades físicas y registra la salida y la devolución en Agenda
            Logística → Reservas.
          </p>
        </>
      )}
    </div>
  );
}
