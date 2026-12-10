"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export interface CifraFranja {
  etiqueta: string;
  valor: number | null;
  tono?: string;
}

export default function FranjaCifras({
  cifras,
  children,
}: {
  cifras: CifraFranja[];
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card sm:hidden">
      <dl className="grid grid-cols-4 divide-x divide-border">
        {cifras.map((c) => (
          <div key={c.etiqueta} className="flex flex-col-reverse justify-end items-center px-1 py-2.5 text-center">
            <dt className="text-xs leading-tight text-muted-foreground">{c.etiqueta}</dt>
            <dd className={`text-xl font-semibold tabular-nums ${c.tono ?? "text-foreground"}`}>
              {c.valor === null ? <Loader2 className="my-1 h-5 w-5 animate-spin text-muted-foreground" /> : c.valor}
            </dd>
          </div>
        ))}
      </dl>
      {children && <div className="flex flex-wrap gap-1.5 border-t border-border px-3 py-2.5">{children}</div>}
    </div>
  );
}
