"use client";

import React, { useId, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  MAX_DESCRIPCION_ARTICULO, MAX_NOMBRE_ARTICULO, MAX_NOMBRE_VARIANTE, MAX_VARIANTES, PLANTILLAS_VARIANTES, VARIANTE_UNICA,
  type ArticuloInventario, type DatosArticulo,
} from "@/lib/dotacion-inventario";
import { inputClass, labelClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonPrimario, botonSecundario, botonTexto } from "../../agendaLogistica/rutas/components/ui";
import { Aviso, Modal } from "./comunes";

type Fila = { clave: number; nombre: string; minimo: string; existencia: number };

let siguienteClave = 1;
const fila = (nombre: string, minimo = "", existencia = 0): Fila => ({ clave: siguienteClave++, nombre, minimo, existencia });

/** Crear un artículo nuevo de inventario, o cambiar el nombre, las variantes y los mínimos de uno que ya existe. */
export default function ArticuloModal({
  articulo, onClose, onGuardar,
}: {
  /** null = crear uno nuevo. */
  articulo: ArticuloInventario | null;
  onClose: () => void;
  onGuardar: (datos: DatosArticulo) => Promise<void>;
}) {
  const id = useId();
  const [nombre, setNombre] = useState(articulo?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(articulo?.descripcion ?? "");
  const [filas, setFilas] = useState<Fila[]>(() =>
    articulo
      ? articulo.variantes.map((v) => fila(v.nombre, v.minimo ? String(v.minimo) : "", articulo.existencias[v.nombre] ?? 0))
      : [fila(VARIANTE_UNICA)]
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiar = (clave: number, campo: "nombre" | "minimo", valor: string) =>
    setFilas((fs) =>
      fs.map((f) =>
        f.clave === clave ? { ...f, [campo]: campo === "minimo" ? valor.replace(/\D/g, "").slice(0, 5) : valor } : f
      )
    );

  const usarPlantilla = (variantes: string[]) => {
    // Las que tienen existencia no se pueden quitar: se quedan y se agregan las de la plantilla que falten.
    setFilas((fs) => {
      const conExistencia = fs.filter((f) => f.existencia !== 0);
      const nombres = new Set(conExistencia.map((f) => f.nombre.trim().toUpperCase()));
      return [...conExistencia, ...variantes.filter((v) => !nombres.has(v.toUpperCase())).map((v) => fila(v))];
    });
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!nombre.trim()) {
      setError("Escribe el nombre del artículo.");
      return;
    }
    const variantes = filas
      .filter((f) => f.nombre.trim())
      .map((f) => ({ nombre: f.nombre.trim(), minimo: Number(f.minimo || 0) }));
    if (variantes.length === 0) {
      setError("Agrega al menos una variante.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ nombre: nombre.trim(), descripcion: descripcion.trim(), variantes });
    } catch (err: any) {
      setError(err?.message || "No se pudo guardar el artículo.");
      setGuardando(false);
    }
  };

  return (
    <Modal
      titulo={articulo ? `Editar ${articulo.nombre}` : "Nuevo artículo de inventario"}
      subtitulo={articulo ? "Nombre, variantes y mínimos" : "Gorras, chaquetas, carnés… lo que se le entregue a los prestadores"}
      onClose={onClose}
      bloqueado={guardando}
      ancho="max-w-xl"
      pie={
        <>
          <button type="button" onClick={onClose} disabled={guardando} className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}>
            Cancelar
          </button>
          <button type="submit" form={`${id}-form`} disabled={guardando} className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {articulo ? "Guardar cambios" : "Crear artículo"}
          </button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={guardar} noValidate className="space-y-4">
        <div>
          <label htmlFor={`${id}-nombre`} className={labelClass}>Nombre</label>
          <input
            id={`${id}-nombre`}
            type="text"
            value={nombre}
            maxLength={MAX_NOMBRE_ARTICULO}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej.: Gorras"
            autoFocus
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${id}-descripcion`} className={labelClass}>Descripción (opcional)</label>
          <input
            id={`${id}-descripcion`}
            type="text"
            value={descripcion}
            maxLength={MAX_DESCRIPCION_ARTICULO}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Ej.: Gorra azul con logo bordado"
            className={inputClass}
          />
        </div>

        <fieldset>
          <legend className={labelClass}>Variantes</legend>
          <p className="mb-2 text-[13px] text-muted-foreground">
            Tallas, colores o «Única». El mínimo avisa cuando quedan pocas; déjalo vacío si no hace falta.
          </p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {PLANTILLAS_VARIANTES.map((p) => (
              <button
                key={p.nombre}
                type="button"
                onClick={() => usarPlantilla(p.variantes)}
                className="cursor-pointer rounded-full border border-border px-2.5 py-1 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {p.nombre}
              </button>
            ))}
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="py-1.5 font-medium">Variante</th>
                <th className="w-24 py-1.5 text-center font-medium">Mínimo</th>
                {articulo && <th className="w-16 py-1.5 text-right font-medium">Hay</th>}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.clave} className="border-b border-border/60">
                  <td className="py-1 pr-1">
                    <input
                      type="text"
                      value={f.nombre}
                      maxLength={MAX_NOMBRE_VARIANTE}
                      // Renombrar una variante con existencia dejaría huérfanas sus unidades.
                      disabled={f.existencia !== 0}
                      title={f.existencia !== 0 ? "Tiene existencia: no se puede renombrar" : undefined}
                      onChange={(e) => cambiar(f.clave, "nombre", e.target.value)}
                      aria-label="Nombre de la variante"
                      placeholder="Ej.: M"
                      className={`${inputClass} h-8`}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={f.minimo}
                      onChange={(e) => cambiar(f.clave, "minimo", e.target.value)}
                      aria-label={`Mínimo de ${f.nombre || "la variante"}`}
                      placeholder="—"
                      className={`${inputClass} h-8 text-center`}
                    />
                  </td>
                  {articulo && <td className="py-1 text-right tabular-nums text-muted-foreground">{f.existencia}</td>}
                  <td className="py-1 text-right">
                    <button
                      type="button"
                      onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}
                      disabled={f.existencia !== 0}
                      aria-label={`Quitar ${f.nombre || "la variante"}`}
                      title={f.existencia !== 0 ? "Tiene existencia: no se puede quitar" : "Quitar"}
                      className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 area-tactil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => setFilas((fs) => [...fs, fila("")])}
            disabled={filas.length >= MAX_VARIANTES}
            className={`${botonSecundario} mt-2`}
          >
            <Plus className="h-4 w-4" />
            Agregar variante
          </button>
        </fieldset>

        {!articulo && (
          <p className="text-[13px] text-muted-foreground">
            El artículo empieza en cero. Lo que ya tengas en bodega regístralo después con «Entrada» o «Ajuste por conteo».
          </p>
        )}
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </Modal>
  );
}
