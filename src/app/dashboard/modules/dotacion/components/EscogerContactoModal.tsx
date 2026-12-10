"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { CandidatoContacto } from "@/lib/dotacion";
import { buscarContactos } from "../hooks/useDotacion";
import { Aviso, FilaCandidato, Modal } from "./comunes";

/**
 * Busca un contacto por nombre o documento y lo entrega al escogerlo. Sirve
 * para enlazar a mano un prestador de la dotación y para abrirle dotación a
 * alguien nuevo.
 */
export default function EscogerContactoModal({
  titulo, descripcion, etiqueta, busquedaInicial = "", onElegir, onClose,
}: {
  titulo: string;
  descripcion?: React.ReactNode;
  /** Lo que dice el botón de cada contacto: «Enlazar», «Abrir dotación»… */
  etiqueta: string;
  busquedaInicial?: string;
  onElegir: (contacto: CandidatoContacto) => Promise<void>;
  onClose: () => void;
}) {
  const [consulta, setConsulta] = useState(busquedaInicial);
  const [resultados, setResultados] = useState<CandidatoContacto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [buscado, setBuscado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const enVuelo = useRef<AbortController | null>(null);

  useEffect(() => {
    const texto = consulta.trim();
    enVuelo.current?.abort();
    if (texto.length < 2) {
      setResultados([]);
      setBuscado(false);
      setBuscando(false);
      return;
    }
    const control = new AbortController();
    enVuelo.current = control;
    setBuscando(true);
    const espera = setTimeout(async () => {
      try {
        const encontrados = await buscarContactos(texto, control.signal);
        if (control.signal.aborted) return;
        setResultados(encontrados);
        setBuscado(true);
        setError(null);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setError(e?.message || "No se pudieron buscar los contactos.");
      } finally {
        if (!control.signal.aborted) setBuscando(false);
      }
    }, 300);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [consulta]);

  const elegir = async (contacto: CandidatoContacto) => {
    if (guardando) return;
    setGuardando(contacto.id);
    setError(null);
    try {
      await onElegir(contacto);
    } catch (e: any) {
      setError(e?.message || "No se pudo guardar. Intenta de nuevo.");
      setGuardando(null);
    }
  };

  return (
    <Modal titulo={titulo} subtitulo={descripcion} onClose={onClose} bloqueado={!!guardando} ancho="max-w-xl">
      <div className="space-y-4">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            placeholder="Nombre, apellido o documento…"
            aria-label="Buscar contacto"
            className="h-10 w-full rounded-md border bg-background pl-9 pr-9 text-sm shadow-xs focus:outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/40 max-sm:h-11 max-sm:text-base"
          />
          {buscando && (
            <Loader2 aria-hidden className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>

        {error && <Aviso tono="rojo">{error}</Aviso>}

        {consulta.trim().length < 2 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Escribe al menos dos letras del nombre o los primeros números del documento.
          </p>
        ) : buscado && resultados.length === 0 && !buscando ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Ningún contacto coincide con «{consulta.trim()}»</p>
            <p className="mt-1">
              Si la persona todavía no está en el Directorio, créala allá con «Agregar contacto» y vuelve.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {resultados.map((c) => (
              <FilaCandidato
                key={c.id}
                candidato={c}
                etiqueta={etiqueta}
                ocupado={guardando === c.id}
                deshabilitado={!!guardando}
                onElegir={() => elegir(c)}
              />
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
