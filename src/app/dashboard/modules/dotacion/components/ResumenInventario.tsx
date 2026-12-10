"use client";

import React from "react";
import { Package, Plus, Shirt } from "lucide-react";
import { totalCamisas, type InventarioChalecos, type RevisionCamisas } from "@/lib/dotacion";
import { existenciaTotal, variantesBajas, type ArticuloInventario } from "@/lib/dotacion-inventario";
import { TONO, chip } from "./comunes";

/** Todo el inventario de un vistazo: chalecos, camisas y cada artículo, con lo que hay que pedir. */
export default function ResumenInventario({
  chalecos, camisas, articulos, onAbrir, onNuevo,
}: {
  chalecos: InventarioChalecos;
  /** La revisión de camisas más reciente, si hay; undefined mientras carga. */
  camisas: RevisionCamisas | null | undefined;
  articulos: ArticuloInventario[];
  onAbrir: (cual: string) => void;
  onNuevo: () => void;
}) {
  const activos = articulos.filter((a) => !a.archivado);
  const porPedir = activos.filter((a) => variantesBajas(a).length > 0);

  return (
    <div className="space-y-4">
      {porPedir.length > 0 && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          Hay que pedir: {porPedir.map((a) => `${a.nombre} (${variantesBajas(a).map((v) => v.nombre).join(", ")})`).join(" · ")}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Tarjeta
          icono={<Shirt className="h-4 w-4" />}
          nombre="Chalecos"
          valor={`${chalecos.libres} libres`}
          detalle={`${chalecos.asignados} asignados de ${chalecos.total}`}
          alerta={chalecos.repetidos.length > 0 ? `${chalecos.repetidos.length} repetido${chalecos.repetidos.length === 1 ? "" : "s"}` : null}
          onClick={() => onAbrir("chalecos")}
        />
        <Tarjeta
          icono={<Shirt className="h-4 w-4" />}
          nombre="Camisas"
          valor={camisas === undefined ? "…" : camisas ? `${totalCamisas(camisas.items)} en bodega` : "Sin revisiones"}
          detalle={camisas ? `Según la revisión del ${new Date(`${camisas.fecha}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })}` : "Se cuentan con «Nueva revisión»"}
          onClick={() => onAbrir("camisas")}
        />
        {activos.map((a) => {
          const bajas = variantesBajas(a);
          return (
            <Tarjeta
              key={a.id}
              icono={<Package className="h-4 w-4" />}
              nombre={a.nombre}
              valor={`${existenciaTotal(a)} en bodega`}
              detalle={`${a.variantes.length} variante${a.variantes.length === 1 ? "" : "s"}${a.descripcion ? ` · ${a.descripcion}` : ""}`}
              alerta={bajas.length > 0 ? `${bajas.length} bajo el mínimo` : null}
              onClick={() => onAbrir(String(a.id))}
            />
          );
        })}
        <li>
          <button
            type="button"
            onClick={onNuevo}
            className="flex h-full min-h-[104px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
          >
            <Plus className="h-5 w-5" />
            Nuevo artículo de inventario
          </button>
        </li>
      </ul>
    </div>
  );
}

function Tarjeta({
  icono, nombre, valor, detalle, alerta = null, onClick,
}: {
  icono: React.ReactNode;
  nombre: string;
  valor: string;
  detalle: string;
  alerta?: string | null;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`flex h-full w-full cursor-pointer flex-col items-start gap-1 rounded-xl border bg-background px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
          alerta ? "border-rose-300 dark:border-rose-900/70" : "border-border"
        }`}
      >
        <span className="flex w-full items-center gap-2 text-sm font-semibold text-foreground">
          <span className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md bg-primary/10 text-primary">{icono}</span>
          <span className="min-w-0 flex-1 truncate">{nombre}</span>
          {alerta && <span className={`${chip} ${TONO.rojo}`}>{alerta}</span>}
        </span>
        <span className="mt-1 text-xl font-semibold tabular-nums text-foreground">{valor}</span>
        <span className="line-clamp-1 text-[13px] text-muted-foreground">{detalle}</span>
      </button>
    </li>
  );
}
