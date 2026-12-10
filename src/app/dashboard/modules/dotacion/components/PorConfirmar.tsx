"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Search, UserSearch } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { saldoDotacion, type CandidatoContacto, type PrestadorDotacion } from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { botonSecundarioCompacto } from "../../agendaLogistica/rutas/components/ui";
import { Aviso, FilaCandidato, TONO, chip } from "./comunes";

/**
 * Los prestadores que vinieron de Talento Humano y cuyo nombre no coincidió
 * exacto con ningún contacto. Una persona escoge a quién corresponde cada uno:
 * sin ese enlace no se les puede descontar la dotación de sus cuentas de cobro.
 */
export default function PorConfirmar({
  pendientes, buscandoParecidos, errorParecidos, onReintentar, onVincular, onBuscar,
}: {
  /** Cada uno trae sus `candidatos` cuando ya se buscaron los contactos parecidos. */
  pendientes: PrestadorDotacion[];
  buscandoParecidos: boolean;
  errorParecidos: string | null;
  onReintentar: () => void;
  onVincular: (id: number, contactId: string) => Promise<unknown>;
  onBuscar: (p: PrestadorDotacion) => void;
}) {
  const { toast } = useToast();
  const [guardando, setGuardando] = useState<{ id: number; contactId: string } | null>(null);

  const confirmar = async (p: PrestadorDotacion, c: CandidatoContacto) => {
    if (guardando) return;
    setGuardando({ id: p.id, contactId: c.id });
    try {
      await onVincular(p.id, c.id);
      toast({ variant: "success", title: "Contacto confirmado", description: `${p.nombre} quedó enlazado con ${c.nombre}.` });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se pudo enlazar", description: e?.message || "Intenta de nuevo." });
    } finally {
      setGuardando(null);
    }
  };

  if (pendientes.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="text-base font-medium text-foreground">Todos los prestadores tienen su contacto</p>
        <p className="max-w-md text-sm text-muted-foreground">
          No queda nadie por confirmar. Si agregas a alguien nuevo, escoges su contacto en ese momento.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <p className="max-w-3xl text-sm text-muted-foreground">
        El nombre de estos prestadores no es idéntico al de ningún contacto, así que no se enlazaron solos. Revisa el
        documento y las cuentas de cobro de cada sugerencia y confirma la correcta, o búscalo a mano. Mientras uno
        no tenga contacto, lo que se le retenga en sus cuentas de cobro no se le abona a la dotación.
      </p>
      {errorParecidos && (
        <Aviso tono="rojo">
          {errorParecidos}{" "}
          <button type="button" onClick={onReintentar} className="cursor-pointer font-medium underline">
            Reintentar
          </button>
        </Aviso>
      )}
      <ul className="space-y-3">
        {pendientes.map((p) => {
          const saldo = saldoDotacion(p);
          const candidatos = p.candidatos;
          return (
            <li key={p.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h3 className="text-[15px] font-semibold text-foreground break-words">{p.nombre}</h3>
                <span className={`${chip} ${p.activo ? TONO.verde : TONO.rojo}`}>{p.activo ? "Activo" : "Inactivo"}</span>
                {p.numero_chaleco && <span className={`${chip} ${TONO.gris}`}>Chaleco {p.numero_chaleco}</span>}
                {saldo > 0 && <span className={`${chip} ${TONO.rojo}`}>Saldo {formatearPesos(saldo)}</span>}
                <button
                  type="button"
                  onClick={() => onBuscar(p)}
                  disabled={!!guardando}
                  className={`${botonSecundarioCompacto} ml-auto max-sm:ml-0 max-sm:w-full`}
                >
                  <Search className="h-4 w-4" />
                  Buscar otro contacto
                </button>
              </div>

              {candidatos === undefined ? (
                buscandoParecidos && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Buscando contactos parecidos…
                  </p>
                )
              ) : candidatos.length === 0 ? (
                <p className="mt-3 flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
                  <UserSearch className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>
                    No hay ningún contacto con un nombre parecido. Búscalo por documento, o créalo en el Directorio con
                    «Agregar contacto» y vuelve.
                  </span>
                </p>
              ) : (
                <>
                  <p className="mt-3 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
                    {candidatos.length === 1 ? "Contacto parecido" : "Contactos parecidos"}
                  </p>
                  <ul className="mt-1.5 space-y-2">
                    {candidatos.map((c) => (
                      <FilaCandidato
                        key={c.id}
                        candidato={c}
                        etiqueta="Es este"
                        ocupado={guardando?.id === p.id && guardando.contactId === c.id}
                        deshabilitado={!!guardando}
                        onElegir={() => confirmar(p, c)}
                      />
                    ))}
                  </ul>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
