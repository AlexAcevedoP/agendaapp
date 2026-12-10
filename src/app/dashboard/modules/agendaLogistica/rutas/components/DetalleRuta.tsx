"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle, Ban, Building2, CheckCircle2, ChevronDown, Circle, CircleCheck, ClipboardList, History, Info, Loader2,
  Mail, MapPin, MinusCircle, Package, PenLine, Phone, Plug, RefreshCw, RotateCcw, StickyNote, Ticket, UserRound, X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { direccionCompleta, enlaceGoogleMaps, enlaceTelefono, referenciaDeParada } from "@/lib/rutas";
import type { EquipoDeParada } from "@/lib/rutas-equipos";
import type { Fase, FaseParada, ParadaRuta, Ruta } from "../types";
import {
  ESTADO_PARADA_UI, FASE_UI, TIPO_PARADA_UI, esClaveDiligencia, esUrlSegura, formatearHora, nombreDeParada,
} from "../types";
import { useEquiposRuta } from "../hooks/useEquiposRuta";
import {
  deshacerFaseLogistica, useSeguimientoRuta, type EntradaBitacora, type EvidenciaRuta,
} from "../hooks/useSeguimiento";
import { RESERVA_ESTADO_CLASSES, RESERVA_ESTADO_LABELS, textoAdicionales } from "../../inventario/types/reservas";
import type { FichosCotizacion } from "../../inventario/types/fichos";
import type { TarifaAplicable } from "@/lib/rutas-tarifas";
import RegistroFaseModal from "./RegistroFaseModal";
import RecorridoRuta from "./RecorridoRuta";
import CorregirHorasModal from "./CorregirHorasModal";
import { MuestraColor, tieneColor } from "./ColorCanasta";
import { ConfirmadaEnCalendario, EnlaceGoogleMaps } from "./DireccionParada";
import { TONO_FASE, botonSecundarioCompacto, botonTexto, chipClass } from "./ui";

interface Props {
  ruta: Ruta;
  onCambio: (ruta: Ruta) => void;
  onRecargar: () => void;
  /** El valor hora vigente del conductor, para el sugerido. `undefined` mientras carga. */
  tarifas?: TarifaAplicable[];
}

function firmaDeFases(ruta: Ruta): string {
  return (
    `${ruta.estado}|` +
    ruta.paradas
      .map((p) => `${p.cot_id}:${p.estado}:${p.entrega.estado}:${p.entrega.at ?? ""}:${p.recogida.estado}:${p.recogida.at ?? ""}`)
      .join("|")
  );
}

export default function DetalleRuta({ ruta, onCambio, onRecargar, tarifas }: Props) {
  const { toast } = useToast();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const firma = `${firmaDeFases(ruta)}|${ruta.iniciada_at ?? ""}|${ruta.finalizada_at ?? ""}`;
  const firmaParadas = ruta.paradas.map((p) => p.cot_id).sort().join("|") + "#" + firma;
  const { equipos, fichos, loading, error, recargar } = useEquiposRuta(ruta.id, firmaParadas);
  const seguimiento = useSeguimientoRuta(ruta.id, firma);

  const [registro, setRegistro] = useState<{ parada: ParadaRuta; fase: Fase } | null>(null);
  const [visor, setVisor] = useState<string | null>(null);
  const [bitacoraAbierta, setBitacoraAbierta] = useState(false);
  const [deshaciendo, setDeshaciendo] = useState<string | null>(null);

  const editable = ruta.estado_pago === "pendiente" && ruta.corte_id == null && ruta.estado !== "cancelada";

  const deshacer = async (parada: ParadaRuta, fase: Fase) => {
    const ref = referenciaDeParada(parada);
    const motivo = window.prompt(
      `¿Por qué se deshace la ${FASE_UI[fase].label.toLowerCase()} de ${ref}? Queda en la bitácora.`
    );
    if (!motivo || !motivo.trim()) return;
    const clave = `${parada.cot_id}:${fase}`;
    setDeshaciendo(clave);
    try {
      const actualizada = await deshacerFaseLogistica(ruta.id, parada.cot_id, fase, motivo.trim());
      toast({
        variant: "success",
        title: `${FASE_UI[fase].label} deshecha`,
        description: `${parada.clase === "diligencia" ? nombreDeParada(parada) : parada.cot_id} quedó pendiente.`,
      });
      onCambio(actualizada);
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se pudo deshacer", description: e?.message || "Intenta de nuevo." });
    } finally {
      setDeshaciendo(null);
    }
  };

  return (
    <div className="border-t border-border bg-muted/30 px-3 py-4 @2xl:px-5 @2xl:py-5 space-y-4">
      {ruta.instrucciones && (
        <div className="flex items-start gap-3 rounded-lg border border-sky-200 dark:border-sky-900/60 bg-sky-50 dark:bg-sky-950/30 px-4 py-3">
          <Info className="h-5 w-5 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">Indicaciones para el conductor</p>
            <p className="text-sm text-foreground/90 break-words">{ruta.instrucciones}</p>
          </div>
        </div>
      )}

      {error && (
        <Aviso texto={error} onReintentar={recargar} />
      )}
      {seguimiento.error && (
        <Aviso texto={`Evidencia: ${seguimiento.error}`} onReintentar={seguimiento.recargar} />
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">
          Paradas de la ruta
          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground tabular-nums">
            {ruta.paradas.length}
          </span>
        </h3>
        <p className="text-[13px] text-muted-foreground">El número es el orden en que el conductor las va a hacer</p>
      </div>

      <ol className="space-y-3">
        {ruta.paradas.map((p) => {
          const ui = ESTADO_PARADA_UI[p.estado];
          const evidencias = seguimiento.evidencias[p.cot_id] ?? [];
          const direccion = direccionCompleta(p);
          const mapa = enlaceGoogleMaps(p);
          const diligencia = p.clase === "diligencia";
          const fases = (["entrega", "recogida"] as const).filter((f) => !diligencia || p[f].aplica);
          return (
            <li
              key={p.id ?? `${ruta.id}-${p.cot_id}`}
              className="rounded-xl border border-border bg-card p-3 @2xl:flex @2xl:items-start @2xl:gap-4 @2xl:p-4"
            >
              <NumeroParada orden={p.orden} className="hidden @2xl:grid h-8 w-8 text-sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2.5 @2xl:block">
                  <NumeroParada orden={p.orden} className="grid @2xl:hidden h-7 w-7 text-[13px]" />
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="text-base font-semibold text-foreground break-words">{nombreDeParada(p)}</span>
                    {diligencia ? (
                      <span className={`${chipClass} bg-primary/10 text-primary ring-primary/20`}>
                        <Mail className="h-3.5 w-3.5" />
                        Diligencia
                      </span>
                    ) : (
                      <span className="font-mono text-[13px] text-muted-foreground">{p.cot_id}</span>
                    )}
                    <span className={`${chipClass} bg-muted text-foreground ring-border`}>{TIPO_PARADA_UI[p.tipo].label}</span>
                    {p.estado !== "pendiente" && (
                      <span className={`${chipClass} ${ui.clase}`}>
                        {p.estado === "cancelada" ? "No se pudo" : ui.label}
                      </span>
                    )}
                  </div>
                </div>
                {diligencia && (p.lugar || p.contacto) && (
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/85">
                    {p.lugar && (
                      <span className="inline-flex items-start gap-1.5 min-w-0">
                        <Building2 className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
                        <span className="break-words">{p.lugar}</span>
                      </span>
                    )}
                    {p.contacto && (
                      <span className="inline-flex items-start gap-1.5 min-w-0">
                        <UserRound className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
                        <span className="break-words">
                          <span className="text-muted-foreground">Buscar a:</span> {p.contacto}
                        </span>
                      </span>
                    )}
                  </div>
                )}
                {p.estado === "cancelada" && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm text-rose-800 dark:text-rose-300">
                    <Ban className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span className="break-words">
                      {p.no_se_pudo_motivo ? (
                        <>
                          <span className="font-medium">Motivo:</span> {p.no_se_pudo_motivo}
                        </>
                      ) : (
                        "El conductor no dejó el motivo."
                      )}
                      {p.no_se_pudo_at && (
                        <span className="text-muted-foreground"> · {formatearHora(p.no_se_pudo_at)}</span>
                      )}
                    </span>
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <p className="flex items-start gap-1.5 text-sm text-muted-foreground min-w-0">
                    <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span className="break-words">
                      {direccion || (p.mapa_url ? "Solo la ubicación en Google Maps" : "Sin dirección registrada")}
                    </span>
                  </p>
                  {p.direccion_confirmada_at ? (
                    <span
                      className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/30`}
                      title={`Confirmada${p.direccion_confirmada_por ? ` por ${p.direccion_confirmada_por.replace(/^logistica:/, "")}` : ""} · ${formatearHora(p.direccion_confirmada_at)}`}
                    >
                      <CircleCheck className="h-3.5 w-3.5" />
                      Dirección confirmada
                    </span>
                  ) : p.clase === "servicio" ? (
                    <ConfirmadaEnCalendario
                      cot={p.cot_id}
                      className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/30`}
                    >
                      {p.estado === "pendiente" && (
                        <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/30`}>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {direccion || p.mapa_url ? "Dirección sin confirmar" : "Falta la dirección"}
                        </span>
                      )}
                    </ConfirmadaEnCalendario>
                  ) : (
                    p.estado === "pendiente" && (
                      <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/30`}>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {direccion || p.mapa_url ? "Dirección sin confirmar" : "Falta la dirección"}
                      </span>
                    )
                  )}
                  {mapa && (
                    <EnlaceGoogleMaps
                      href={mapa}
                      className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {p.mapa_url ? "Ver ubicación en Google Maps" : "Ver en Google Maps"}
                    </EnlaceGoogleMaps>
                  )}
                </div>
                {p.instrucciones && (
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-foreground/85">
                    <StickyNote className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
                    <span className="break-words">{p.instrucciones}</span>
                  </p>
                )}

                {!diligencia && (
                  <EquipoDeLaParada
                    loading={loading}
                    equipos={equipos ? equipos[p.cot_id] ?? [] : null}
                    fichos={fichos ? fichos[p.cot_id] ?? null : null}
                  />
                )}

                <div className={`mt-3 grid grid-cols-1 gap-3 ${fases.length > 1 ? "md:grid-cols-2" : ""}`}>
                  {fases.map((fase) => (
                    <TarjetaFase
                      key={fase}
                      fase={fase}
                      datos={p[fase]}
                      detalle={fase === "recogida" ? p.recogida.detalle : null}
                      evidencias={evidencias.filter((e) => e.fase === fase && !e.anulada)}
                      cargandoEvidencia={seguimiento.loading}
                      puedeRegistrar={
                        editable &&
                        p.estado !== "cancelada" &&
                        p[fase].aplica &&
                        p[fase].estado === "pendiente" &&
                        (fase === "entrega" || p.tipo !== "entrega_recogida" || p.entrega.estado !== "pendiente") &&
                        !(fase === "recogida" && loading && !diligencia)
                      }
                      puedeDeshacer={
                        editable &&
                        p[fase].estado !== "pendiente" &&
                        (fase === "recogida" || p.recogida.estado === "pendiente")
                      }
                      deshaciendo={deshaciendo === `${p.cot_id}:${fase}`}
                      onRegistrar={() => setRegistro({ parada: p, fase })}
                      onDeshacer={() => deshacer(p, fase)}
                      onVer={setVisor}
                    />
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <RecorridoRuta
        ruta={ruta}
        tarifas={tarifas}
        correccion={seguimiento.bitacora.find((e) => e.accion === "horas_corregidas") ?? null}
        onCorregir={
          editable && !!ruta.iniciada_at && (ruta.estado === "en_curso" || ruta.estado === "completada")
            ? () => setCorrigiendo(true)
            : undefined
        }
      />

      {corrigiendo && (
        <CorregirHorasModal
          ruta={ruta}
          tarifas={tarifas ?? []}
          onClose={() => setCorrigiendo(false)}
          onCorregida={(r) => {
            setCorrigiendo(false);
            onCambio(r.ruta);
            toast({
              variant: "success",
              title: "Horas corregidas",
              description: r.cuenta
                ? `El conductor ve la corrección en su app. La ruta está en ${r.cuenta}, sin aprobar: en la revisión verás el sugerido nuevo.`
                : "El conductor ve la corrección en su app, y el sugerido ya usa las horas nuevas.",
            });
          }}
        />
      )}

      <Bitacora
        abierta={bitacoraAbierta}
        onAlternar={() => setBitacoraAbierta((v) => !v)}
        entradas={seguimiento.bitacora}
        cargando={seguimiento.loading}
        diligencias={
          new Map(ruta.paradas.filter((p) => p.clase === "diligencia").map((p) => [p.cot_id, nombreDeParada(p)]))
        }
      />

      {registro && (
        <RegistroFaseModal
          isOpen
          onClose={() => setRegistro(null)}
          ruta={ruta}
          parada={registro.parada}
          fase={registro.fase}
          equipos={
            registro.parada.clase === "diligencia" ? [] : equipos ? equipos[registro.parada.cot_id] ?? [] : null
          }
          onDesactualizada={(mensaje) => {
            toast({ variant: "destructive", title: "La ruta cambió", description: mensaje });
            onRecargar();
          }}
          onGuardado={(actualizada) => {
            const p = registro.parada;
            toast({
              variant: "success",
              title: `${FASE_UI[registro.fase].label} registrada`,
              description: `${p.clase === "diligencia" ? nombreDeParada(p) : p.cot_id} a nombre de ${
                ruta.conductor_nombre || "el conductor"
              }.`,
            });
            onCambio(actualizada);
          }}
        />
      )}

      {visor && <VisorEvidencia url={visor} onClose={() => setVisor(null)} />}
    </div>
  );
}

function NumeroParada({ orden, className }: { orden: number; className: string }) {
  return (
    <span
      className={`rounded-full place-items-center font-semibold flex-shrink-0 ${
        orden > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground ring-1 ring-border"
      } ${className}`}
      title={orden > 0 ? `Parada ${orden}` : "El conductor aún no la ordenó"}
    >
      {orden > 0 ? orden : "–"}
    </span>
  );
}

function Aviso({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <span className="flex-1 min-w-0">{texto}</span>
      <button
        type="button"
        onClick={onReintentar}
        className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-800 px-3 py-1.5 text-sm font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Reintentar
      </button>
    </div>
  );
}

function TarjetaFase({
  fase, datos, detalle, evidencias, cargandoEvidencia, puedeRegistrar, puedeDeshacer, deshaciendo,
  onRegistrar, onDeshacer, onVer,
}: {
  fase: Fase;
  datos: FaseParada;
  detalle: ParadaRuta["recogida"]["detalle"] | null;
  evidencias: EvidenciaRuta[];
  cargandoEvidencia: boolean;
  puedeRegistrar: boolean;
  puedeDeshacer: boolean;
  deshaciendo: boolean;
  onRegistrar: () => void;
  onDeshacer: () => void;
  onVer: (url: string) => void;
}) {
  if (!datos.aplica) {
    return (
      <div className={`rounded-lg border-2 px-4 py-3 ${TONO_FASE.otra}`}>
        <p className="text-[13px] font-medium text-muted-foreground">{FASE_UI[fase].label}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MinusCircle className="h-4 w-4" />
          La hace otra ruta
        </p>
      </div>
    );
  }

  const Icono = datos.estado === "hecha" ? CheckCircle2 : datos.estado === "novedad" ? AlertTriangle : Circle;
  const titulo =
    datos.estado === "hecha"
      ? FASE_UI[fase].hecha
      : datos.estado === "novedad"
        ? `${FASE_UI[fase].hecha} con novedad`
        : fase === "entrega"
          ? "Falta entregar"
          : "Falta recoger";
  const faltantes = (detalle ?? []).filter((d) => d.recogido < d.esperado);
  const porLogistica = datos.por?.startsWith("logistica:");
  const firmaAt = evidencias.find((e) => e.tipo === "firma")?.capturada_at ?? null;

  return (
    <div className={`rounded-lg border-2 px-4 py-3 ${TONO_FASE[datos.estado]}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{FASE_UI[fase].label}</p>
          <p className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
            <Icono
              className={`h-4 w-4 flex-shrink-0 ${
                datos.estado === "hecha"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : datos.estado === "novedad"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
              }`}
            />
            {titulo}
          </p>
        </div>
        {datos.at && (
          <span className="text-sm text-muted-foreground tabular-nums whitespace-nowrap" title="Hora del registro (Colombia)">
            {formatearHora(datos.at)}
          </span>
        )}
      </div>

      {datos.estado !== "pendiente" && (
        <div className="mt-2 space-y-1.5 text-sm">
          {(datos.persona || datos.telefono || firmaAt) && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1">
              {datos.persona && (
                <>
                  <dt className="text-muted-foreground">{fase === "entrega" ? "Recibió" : "Entregó"}</dt>
                  <dd className="text-foreground font-medium break-words">{datos.persona}</dd>
                </>
              )}
              {datos.telefono && (
                <>
                  <dt className="text-muted-foreground">Teléfono</dt>
                  <dd className="min-w-0">
                    <TelefonoFase telefono={datos.telefono} />
                  </dd>
                </>
              )}
              {firmaAt && (
                <>
                  <dt className="text-muted-foreground">Firmó</dt>
                  <dd className="text-foreground tabular-nums">{formatearHora(firmaAt)}</dd>
                </>
              )}
            </dl>
          )}
          {datos.notas && <p className="text-foreground break-words">{datos.notas}</p>}
          {faltantes.map((f) => (
            <p key={f.reservaId} className="text-amber-800 dark:text-amber-300 font-semibold">
              Faltaron {f.esperado - f.recogido} × {f.nombre}
            </p>
          ))}
          {porLogistica && <p className="text-muted-foreground">Registrada por logística</p>}
        </div>
      )}

      {evidencias.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {evidencias.filter((e) => esUrlSegura(e.url)).map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onVer(e.url)}
                className="block h-14 w-14 rounded-md overflow-hidden border border-border bg-white cursor-pointer hover:ring-2 hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                aria-label={e.tipo === "firma" ? "Ver la firma" : "Ver la foto"}
                title={e.tipo === "firma" ? "Ver la firma" : "Ver la foto"}
              >
                <img
                  src={e.url}
                  alt=""
                  loading="lazy"
                  className={`h-full w-full ${e.tipo === "firma" ? "object-contain" : "object-cover"}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {datos.estado !== "pendiente" && cargandoEvidencia && evidencias.length === 0 && (
        <p className="mt-2 text-[13px] text-muted-foreground inline-flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Cargando evidencia…
        </p>
      )}

      {(puedeRegistrar || puedeDeshacer) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {puedeRegistrar && (
            <button
              type="button"
              onClick={onRegistrar}
              className={botonSecundarioCompacto}
              title="Registrar a nombre del conductor"
            >
              <PenLine className="h-4 w-4" />
              Registrar {FASE_UI[fase].label.toLowerCase()}
            </button>
          )}
          {puedeDeshacer && (
            <button type="button" onClick={onDeshacer} disabled={deshaciendo} className={botonTexto}>
              {deshaciendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Deshacer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TelefonoFase({ telefono }: { telefono: string }) {
  const enlace = enlaceTelefono(telefono);
  if (!enlace) return <span className="text-foreground tabular-nums break-words">{telefono}</span>;
  return (
    <a
      href={enlace}
      className="inline-flex items-center gap-1.5 rounded-md font-medium text-primary tabular-nums hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:-my-2 max-sm:py-2"
      title="Llamar"
    >
      <Phone className="h-3.5 w-3.5 flex-shrink-0" />
      {telefono}
    </a>
  );
}

const ACCIONES: Record<string, string> = {
  entrega_registrada: "Registró la entrega",
  entrega_con_novedad: "Registró la entrega con novedad",
  entrega_deshecha: "Deshizo la entrega",
  recogida_registrada: "Registró la recogida",
  recogida_con_novedad: "Registró la recogida con novedad",
  recogida_deshecha: "Deshizo la recogida",
  ruta_en_curso: "Empezó la ruta",
  ruta_completada: "Llegó a la oficina",
  ruta_planeada: "Devolvió la ruta a por empezar",
  ruta_cancelada: "Canceló la ruta",
  ruta_reabierta: "Volvió a poner la ruta en curso",
  parada_no_se_pudo: "Marcó la parada como no se pudo",
  parada_reabierta: "Reabrió la parada",
  cobro_aprobado: "Aprobó la cuenta de cobro",
  cobro_aprobacion_quitada: "Quitó la aprobación de la cuenta de cobro",
  horas_corregidas: "Corrigió las horas de la ruta",
  cobro_valor_cambiado: "Cambió el valor que cobra el conductor",
};

function Bitacora({
  abierta, onAlternar, entradas, cargando, diligencias,
}: {
  abierta: boolean;
  onAlternar: () => void;
  entradas: EntradaBitacora[];
  cargando: boolean;
  diligencias: Map<string, string>;
}) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierta}
        className="w-full flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <History className="h-4 w-4 text-muted-foreground" />
        Bitácora de la ruta
        <span className="text-muted-foreground font-normal @max-2xl:hidden">
          {entradas.length} movimiento{entradas.length === 1 ? "" : "s"}
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground tabular-nums @2xl:hidden">
          {entradas.length}
          <span className="sr-only"> movimiento{entradas.length === 1 ? "" : "s"}</span>
        </span>
        {cargando && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        <span className="ml-auto inline-flex items-center gap-1 text-muted-foreground font-normal">
          <span className="@max-2xl:sr-only">{abierta ? "Ocultar" : "Ver"}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${abierta ? "rotate-180" : ""}`} />
        </span>
      </button>
      {abierta && (
        <ol className="border-t border-border px-4 py-3 space-y-2 max-h-80 overflow-y-auto">
          {entradas.length === 0 && (
            <li className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
              <ClipboardList className="h-4 w-4" /> Todavía no hay movimientos.
            </li>
          )}
          {entradas.map((e) => (
            <li key={e.id} className="grid gap-0.5 text-sm @2xl:grid-cols-[8.5rem_1fr] @2xl:gap-3">
              <span className="text-muted-foreground tabular-nums">{formatearHora(e.created_at)}</span>
              <span className="min-w-0">
                <span className="font-medium text-foreground">{e.actor_nombre || e.actor}</span>{" "}
                <span className="text-foreground">{(ACCIONES[e.accion] ?? e.accion).toLowerCase()}</span>
                {e.cot_id &&
                  (esClaveDiligencia(e.cot_id) ? (
                    <span className="text-muted-foreground"> · {diligencias.get(e.cot_id) ?? "diligencia"}</span>
                  ) : (
                    <span className="font-mono text-[13px] text-muted-foreground"> {e.cot_id}</span>
                  ))}
                {e.detalle && <span className="block text-muted-foreground break-words">{e.detalle}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function VisorEvidencia({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onClose]);

  if (!esUrlSegura(url)) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative max-w-3xl w-full">
        <button
          type="button"
          onClick={onClose}
          className="absolute -top-11 right-0 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer movil-md:fixed movil-md:top-3 movil-md:right-3 movil-md:z-10 movil-md:bg-black/70 pointer-coarse:fixed pointer-coarse:top-3 pointer-coarse:right-3 pointer-coarse:z-10 pointer-coarse:h-11 pointer-coarse:bg-black/70"
          aria-label="Cerrar"
        >
          <X className="h-5 w-5" />
          Cerrar
        </button>
        <img src={url} alt="Evidencia" className="w-full max-h-[80vh] object-contain rounded-lg bg-white movil-md:max-h-[75dvh] pointer-coarse:max-h-[75dvh]" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-sm text-white underline pointer-coarse:py-3"
        >
          Abrir en otra pestaña
        </a>
      </div>
    </div>
  );
}

function EquipoDeLaParada({
  loading,
  equipos,
  fichos,
}: {
  loading: boolean;
  equipos: EquipoDeParada[] | null;
  fichos: FichosCotizacion | null;
}) {
  if (loading && equipos === null) {
    return (
      <div className="mt-3 pt-3 border-t border-border/70 text-[13px] text-muted-foreground inline-flex items-center gap-1.5">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Cargando equipo…
      </div>
    );
  }
  if (equipos === null) return null;

  const cantidadFichos = fichos?.cantidad || 0;

  return (
    <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center gap-2">
      <span className="text-[13px] font-medium text-foreground inline-flex items-center gap-1.5 mr-1">
        <Package className="h-4 w-4 text-muted-foreground" />
        Equipo
      </span>

      {equipos.length === 0 && cantidadFichos === 0 && (
        <span className="text-sm text-muted-foreground">Sin equipo reservado</span>
      )}

      {equipos.map((e) => (
        <span
          key={e.reservaId}
          title={
            `${RESERVA_ESTADO_LABELS[e.estado]}` +
            (e.unidades.length > 0 ? ` · ${e.unidades.join(", ")}` : " · sin equipos asignados") +
            (e.cantidadLogistica !== null ? ` · Logística mandó ${e.cantidad}, los ítems piden ${e.minimo}` : "")
          }
          className={`inline-flex flex-wrap items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] ${RESERVA_ESTADO_CLASSES[e.estado]}`}
        >
          <span className="font-semibold">{e.cantidad}</span>×{" "}
          {e.nombre}
          {e.cantidadLogistica !== null && <span className="opacity-80">(los ítems piden {e.minimo})</span>}
          {textoAdicionales(e) && (
            <span className="ml-1 inline-flex items-center gap-1 font-medium">
              <Plug className="h-3.5 w-3.5" />+ {textoAdicionales(e)}
            </span>
          )}
          {e.unidades.filter(tieneColor).map((unidad) => (
            <span key={unidad} className="ml-1 inline-flex items-center gap-1 font-medium">
              <MuestraColor nombreUnidad={unidad} />
              {unidad}
            </span>
          ))}
        </span>
      ))}

      {cantidadFichos > 0 && (
        <span
          title={`Se registra en Reservas${fichos?.updatedBy ? ` · último cambio: ${fichos.updatedBy}` : ""}`}
          className="inline-flex items-center gap-1 rounded-full border border-sky-300 dark:border-sky-800 bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300 px-2.5 py-0.5 text-[13px]"
        >
          <Ticket className="h-3.5 w-3.5" />
          {cantidadFichos} fichos
        </span>
      )}
    </div>
  );
}
