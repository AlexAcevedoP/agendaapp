"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Scale, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { DISCIPLINARIO } from "@/lib/dotacion";
import { estadoDisciplinarioDe, planesAbiertosPorPrestador } from "@/lib/dotacion-disciplinario";
import { botonSecundarioCompacto } from "../../../agendaLogistica/rutas/components/ui";
import { useDisciplinario } from "../../hooks/useDisciplinario";
import { Aviso, ChipEstadoPlan, TONO, chip } from "../comunes";
import DetallePlan from "./DetallePlan";
import NuevoPlan from "./NuevoPlan";
import TarjetaPlan from "./TarjetaPlan";

export default function DisciplinarioDeContacto({ contactId }: { contactId: string }) {
  const { toast } = useToast();
  const disciplinario = useDisciplinario(`/api/dotacion/disciplinario/de-contacto/${encodeURIComponent(contactId)}`);
  const { planes, prestador, cargado, error, recargar } = disciplinario;
  const [vista, setVista] = useState<"lista" | "nuevo" | number>("lista");
  const [quitando, setQuitando] = useState(false);

  useEffect(() => {
    setVista("lista");
  }, [contactId]);

  const abiertos = useMemo(() => planesAbiertosPorPrestador(planes), [planes]);
  const actual = useMemo(() => estadoDisciplinarioDe(planes), [planes]);

  if (error && !cargado) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground shadow-sm">
        No se pudo consultar el control disciplinario de este contacto.{" "}
        <button type="button" onClick={recargar} className="cursor-pointer font-medium text-foreground underline">
          Reintentar
        </button>
      </section>
    );
  }
  if (!cargado || !prestador) return null;

  const plan = typeof vista === "number" ? planes.find((p) => p.id === vista) ?? null : null;
  const estadoVisible = actual.estado || prestador.marca_a_mano;

  const quitarMarca = async () => {
    if (quitando || !prestador.marca_a_mano) return;
    const etiqueta = DISCIPLINARIO[prestador.marca_a_mano];
    if (!window.confirm(`¿Quitar la marca «${etiqueta}»? Se puso a mano en Dotación y no tiene un plan detrás.`)) return;
    setQuitando(true);
    try {
      await disciplinario.quitarMarca(prestador.id);
      toast({ variant: "success", title: "Marca quitada", description: prestador.nombre });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se quitó la marca", description: e?.message || "Intenta de nuevo." });
    } finally {
      setQuitando(false);
    }
  };

  return (
    <section
      aria-labelledby="disciplinario-contacto-titulo"
      className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Scale className="h-4 w-4" />
          </div>
          <h2 id="disciplinario-contacto-titulo" className="text-sm font-semibold">Control disciplinario</h2>
          {estadoVisible ? (
            <ChipEstadoPlan estado={estadoVisible} />
          ) : (
            <span className={`${chip} ${TONO.gris}`}>Sin proceso abierto</span>
          )}
        </div>
        {vista === "lista" && !abiertos.has(prestador.id) && (
          <button type="button" onClick={() => setVista("nuevo")} className={botonSecundarioCompacto}>
            <Plus className="h-4 w-4" />
            Iniciar plan
          </button>
        )}
      </header>

      <div className="@container p-5">
        {vista === "nuevo" ? (
          <NuevoPlan
            prestadores={[
              {
                id: prestador.id,
                nombre: prestador.nombre,
                nombreContacto: prestador.nombre_contacto,
                documento: null,
                chaleco: "",
                activo: prestador.activo,
              },
            ]}
            prestadorFijo
            prestadorInicial={prestador.id}
            planesAbiertos={abiertos}
            onCrear={async (datos) => {
              await disciplinario.crear(datos);
              toast({ variant: "success", title: "Plan iniciado", description: "Queda en periodo de observación." });
              setVista("lista");
            }}
            onCancelar={() => setVista("lista")}
            onVerPlan={(id) => setVista(id)}
          />
        ) : plan ? (
          <DetallePlan plan={plan} acciones={disciplinario} mostrarNombre={false} onVolver={() => setVista("lista")} />
        ) : (
          <div className="space-y-3">
            {prestador.marca_a_mano && (
              <Aviso>
                <p>
                  En Dotación quedó marcado a mano como «{DISCIPLINARIO[prestador.marca_a_mano]}», antes del control
                  disciplinario, y no tiene un plan detrás. Inicia un plan para llevar el proceso o quita la marca.
                </p>
                <button
                  type="button"
                  onClick={quitarMarca}
                  disabled={quitando}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium underline disabled:opacity-60 pointer-coarse:min-h-11"
                >
                  {quitando ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                  Quitar marca
                </button>
              </Aviso>
            )}
            {planes.length === 0 ? (
              <p className="rounded-lg bg-muted/50 px-3 py-6 text-center text-sm text-muted-foreground">
                No tiene planes de alineación.
              </p>
            ) : (
              <ul className="grid gap-3 @lg:grid-cols-2">
                {planes.map((p) => (
                  <TarjetaPlan key={p.id} plan={p} conNombre={false} onAbrir={() => setVista(p.id)} />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
