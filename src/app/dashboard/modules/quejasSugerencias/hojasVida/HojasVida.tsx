"use client";

import React from "react";
import { FileCheck2, ListChecks } from "lucide-react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import Diligenciadas from "./Diligenciadas";
import ListaHojasVida from "./ListaHojasVida";
import { useFormulariosHv } from "./useHojasVida";

type Vista = "formularios" | "diligenciadas";

const VISTAS: readonly Vista[] = ["formularios", "diligenciadas"];

export default function HojasVida({ activa }: { activa: boolean }) {
  const [vista, setVista] = usePestanaUrl("vista", VISTAS, "formularios");
  const formularios = useFormulariosHv();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-1" role="tablist">
          {[
            { k: "formularios" as const, t: "Formularios", i: ListChecks },
            { k: "diligenciadas" as const, t: "Diligenciadas", i: FileCheck2 },
          ].map((o) => (
            <button
              key={o.k}
              type="button"
              role="tab"
              aria-selected={vista === o.k}
              onClick={() => setVista(o.k)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${vista === o.k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <o.i className="h-4 w-4" />
              {o.t}
            </button>
          ))}
        </div>
      </div>

      {vista === "formularios" ? (
        <ListaHojasVida api={formularios} />
      ) : (
        <Diligenciadas activa={activa && vista === "diligenciadas"} formularios={formularios.formularios} />
      )}
    </div>
  );
}
