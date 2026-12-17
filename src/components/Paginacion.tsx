"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TAMANOS_PAGINA } from "@/lib/informes-aprobados/tipos";
import { botonSecundarioCompacto } from "@/app/dashboard/modules/agendaLogistica/rutas/components/ui";

interface PaginacionProps {
  pagina: number;
  total: number;
  tamano: number;
  loading: boolean;
  onPagina: (pagina: number) => void;
  onTamano: (tamano: number) => void;
}

export default function Paginacion({ pagina, total, tamano, loading, onPagina, onTamano }: PaginacionProps) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const paginas = Math.max(1, Math.ceil(total / tamano));
  const primera = total === 0 ? 0 : (pagina - 1) * tamano + 1;
  const ultima = Math.min(pagina * tamano, total);

  const irA = (valor: string) => {
    const n = parseInt(valor, 10);
    if (n >= 1 && n <= paginas && n !== pagina) onPagina(n);
    setBorrador(null);
  };

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm md:flex-row md:items-center md:justify-between">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-muted-foreground">
        <span>
          Mostrando {primera}–{ultima} de {total}
        </span>
        <label className="inline-flex items-center gap-2">
          Filas por página
          <select
            value={tamano}
            onChange={(e) => onTamano(Number(e.target.value))}
            className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground cursor-pointer max-sm:text-base pointer-coarse:h-11"
          >
            {TAMANOS_PAGINA.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagina <= 1 || loading}
          onClick={() => onPagina(pagina - 1)}
          className={`${botonSecundarioCompacto} pointer-coarse:h-11`}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="max-sm:sr-only">Anterior</span>
        </button>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-foreground">
          Página
          <input
            type="number"
            min={1}
            max={paginas}
            value={borrador ?? pagina}
            onChange={(e) => setBorrador(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") irA(e.currentTarget.value);
            }}
            onBlur={(e) => irA(e.currentTarget.value)}
            className="h-9 w-14 rounded-md border border-input bg-background px-2 text-center text-sm max-sm:text-base pointer-coarse:h-11"
            aria-label="Número de página"
          />
          de {paginas}
        </span>
        <button
          type="button"
          disabled={pagina >= paginas || loading}
          onClick={() => onPagina(pagina + 1)}
          className={`${botonSecundarioCompacto} pointer-coarse:h-11`}
          aria-label="Página siguiente"
        >
          <span className="max-sm:sr-only">Siguiente</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
