"use client";

import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { TipoActivo, UnidadEquipoInput } from "../types/unidades";
import type { FichaEquipo, SugerenciasFicha } from "../types/ficha";
import type { EstadoNovedad, NovedadEquipo } from "../types/novedades";
import type { GrupoInventario } from "../types/grupos";

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function crearUnidadConFicha(
  unidad: UnidadEquipoInput,
  campos: Record<string, string>
): Promise<string> {
  const res = await fetchPanel("/api/inventario/unidades", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ unidad, campos }),
  });
  const { id } = await jsonOError<{ id: string }>(res, "No se pudo crear la unidad.");
  return id;
}

export async function actualizarUnidadConFicha(
  id: string,
  unidad: UnidadEquipoInput,
  campos: Record<string, string>
): Promise<void> {
  const res = await fetchPanel(`/api/inventario/unidades/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ unidad, campos }),
  });
  await jsonOError(res, "No se pudo guardar la unidad.");
}

export async function obtenerFicha(
  id: string
): Promise<{ ficha: FichaEquipo | null; novedades: NovedadEquipo[] }> {
  const res = await fetchPanel(`/api/inventario/unidades/${encodeURIComponent(id)}/ficha`);
  return jsonOError(res, "No se pudo cargar la ficha del equipo.");
}

export async function obtenerSugerenciasFicha(tipo: TipoActivo): Promise<SugerenciasFicha> {
  const res = await fetchPanel(`/api/inventario/sugerencias-ficha?tipo=${encodeURIComponent(tipo)}`);
  return jsonOError(res, "No se pudieron cargar las sugerencias.");
}

export async function listarGrupos(): Promise<GrupoInventario[]> {
  const res = await fetchPanel("/api/inventario/grupos");
  const { grupos } = await jsonOError<{ grupos: GrupoInventario[] }>(res, "No se pudieron cargar los grupos.");
  return grupos;
}

export async function crearGrupo(nombre: string): Promise<GrupoInventario> {
  const res = await fetchPanel("/api/inventario/grupos", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ nombre }),
  });
  const { grupo } = await jsonOError<{ grupo: GrupoInventario }>(res, "No se pudo crear el grupo.");
  return grupo;
}

export async function actualizarGrupo(
  id: string,
  cambio: { nombre?: string; agregar?: string[]; quitar?: string[] }
): Promise<GrupoInventario> {
  const res = await fetchPanel(`/api/inventario/grupos/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(cambio),
  });
  const { grupo } = await jsonOError<{ grupo: GrupoInventario }>(res, "No se pudo actualizar el grupo.");
  return grupo;
}

export async function eliminarGrupo(id: string): Promise<void> {
  const res = await fetchPanel(`/api/inventario/grupos/${encodeURIComponent(id)}`, { method: "DELETE" });
  await jsonOError(res, "No se pudo eliminar el grupo.");
}

export async function listarNovedades(): Promise<NovedadEquipo[]> {
  const res = await fetchPanel("/api/inventario/novedades");
  const { novedades } = await jsonOError<{ novedades: NovedadEquipo[] }>(res, "No se pudieron cargar las novedades.");
  return novedades;
}

export async function gestionarNovedad(
  id: string,
  cambio: { estado: EstadoNovedad; tecnico: string | null; fechaSolucion: string | null; observaciones: string | null }
): Promise<NovedadEquipo> {
  const res = await fetchPanel(`/api/inventario/novedades/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(cambio),
  });
  const { novedad } = await jsonOError<{ novedad: NovedadEquipo }>(res, "No se pudo guardar la novedad.");
  return novedad;
}
