"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Pencil,
  Trash2,
  ArrowLeftRight,
  PackageOpen,
  AlertTriangle,
  MapPin,
  Loader2,
} from "lucide-react";
import type { Equipo } from "../types";
import { selectClass } from "./formStyles";

interface CatalogoEquiposProps {
  equipos: Equipo[];
  categorias: string[];
  loading: boolean;
  error: string | null;
  onEdit: (equipo: Equipo) => void;
  onDelete: (equipo: Equipo) => void;
  onMovimiento: (equipo: Equipo) => void;
}

type FiltroStock = "todos" | "bajo" | "sin-disponibles";

export default function CatalogoEquipos({
  equipos,
  categorias,
  loading,
  error,
  onEdit,
  onDelete,
  onMovimiento,
}: CatalogoEquiposProps) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "activo" | "inactivo">("activo");
  const [filtroStock, setFiltroStock] = useState<FiltroStock>("todos");

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return equipos.filter((e) => {
      if (filtroEstado !== "todos" && e.estado !== filtroEstado) return false;
      if (filtroCategoria && e.categoria !== filtroCategoria) return false;
      if (filtroStock === "bajo" && !(e.stockMinimo > 0 && e.cantidadDisponible <= e.stockMinimo)) return false;
      if (filtroStock === "sin-disponibles" && e.cantidadDisponible > 0) return false;
      if (q) {
        const texto = [e.nombre, e.codigo, e.marca, e.modelo, e.categoria, e.ubicacion]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [equipos, busqueda, filtroCategoria, filtroEstado, filtroStock]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando inventario…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30"
            placeholder="Buscar por nombre, código, marca, ubicación…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <select
          className={selectClass + " md:w-52"}
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          className={selectClass + " md:w-40"}
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as any)}
        >
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
          <option value="todos">Todos</option>
        </select>
        <select
          className={selectClass + " md:w-44"}
          value={filtroStock}
          onChange={(e) => setFiltroStock(e.target.value as FiltroStock)}
        >
          <option value="todos">Todo el stock</option>
          <option value="bajo">Stock bajo</option>
          <option value="sin-disponibles">Sin disponibles</option>
        </select>
      </div>

      {filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <PackageOpen className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {equipos.length === 0 ? "El catálogo por cantidades está vacío" : "Sin resultados con estos filtros"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {equipos.length === 0
              ? 'Este catálogo maneja stock por cantidades (consumibles, genéricos). Los equipos de asambleas con RFID están en la pestaña "Equipos por unidad". Crea un equipo aquí con el botón "Nuevo equipo".'
              : "Prueba cambiando la búsqueda o los filtros."}
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-4 py-3">Equipo</th>
                  <th className="text-left font-medium px-4 py-3">Categoría</th>
                  <th className="text-left font-medium px-4 py-3">Ubicación</th>
                  <th className="text-center font-medium px-4 py-3">Total</th>
                  <th className="text-center font-medium px-4 py-3">Disponible</th>
                  <th className="text-center font-medium px-4 py-3">En uso</th>
                  <th className="text-center font-medium px-4 py-3">Estado</th>
                  <th className="text-right font-medium px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((e) => {
                  const enUso = e.cantidadTotal - e.cantidadDisponible;
                  const stockBajo = e.stockMinimo > 0 && e.cantidadDisponible <= e.stockMinimo;
                  return (
                    <tr
                      key={e.id}
                      className={`border-t border-border transition-colors hover:bg-muted/40 ${
                        e.estado === "inactivo" ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{e.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {[e.codigo, e.marca, e.modelo].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground px-2.5 py-0.5 text-xs font-medium">
                          {e.categoria}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {e.ubicacion ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {e.ubicacion}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-foreground">
                        {e.cantidadTotal}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            e.cantidadDisponible === 0
                              ? "text-red-600 dark:text-red-400"
                              : stockBajo
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-green-600 dark:text-green-400"
                          }`}
                        >
                          {stockBajo && <AlertTriangle className="w-3.5 h-3.5" />}
                          {e.cantidadDisponible}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-muted-foreground">{enUso}</td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            e.estado === "activo"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {e.estado === "activo" ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onMovimiento(e)}
                            title="Registrar movimiento"
                            className="p-1.5 rounded-md hover:bg-primary/10 text-primary cursor-pointer"
                          >
                            <ArrowLeftRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(e)}
                            title="Editar equipo"
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(e)}
                            title="Eliminar equipo"
                            className="p-1.5 rounded-md hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-border bg-muted/30 text-xs text-muted-foreground">
            {filtrados.length} equipo(s) mostrado(s) de {equipos.length} en el catálogo
          </div>
        </div>
      )}
    </div>
  );
}
