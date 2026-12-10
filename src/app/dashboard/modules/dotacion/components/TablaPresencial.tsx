"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Link2, Medal, Pencil, Search, X } from "lucide-react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  FALTA_CAMISA, coincideChaleco, estadoPago, normalizarChaleco, normalizarNombre, saldoDotacion,
  type PrestadorDotacion,
} from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { ChipEstadoPlan, OtrosRoles, TONO, chip } from "./comunes";
import { colorSuave, progresoRango, serviciosTotales, type NivelRango } from "@/lib/rangos";
import { useNivelesRango } from "../hooks/useDotacion";

type Estado = "activos" | "inactivos" | "todos";
type Orden = "lista" | "nombre" | "servicios" | "saldo";
type FiltroDisciplinario = "todos" | "con" | "sin";

const ESTADOS: { id: Estado; etiqueta: string }[] = [
  { id: "activos", etiqueta: "Activos" },
  { id: "inactivos", etiqueta: "Inactivos" },
  { id: "todos", etiqueta: "Todos" },
];

const encabezado = "text-xs uppercase tracking-wider text-muted-foreground font-medium";

export default function TablaPresencial({
  prestadores, repetidos, onEditar, onConfirmar, onAbrirContacto, onVerPlan,
}: {
  prestadores: PrestadorDotacion[];
  /** Números de chaleco que tienen dos prestadores a la vez. */
  repetidos: Set<string>;
  onEditar: (p: PrestadorDotacion) => void;
  onConfirmar: (p: PrestadorDotacion) => void;
  onAbrirContacto: (contactId: string) => void;
  onVerPlan: (planId: number) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<Estado>("activos");
  const [orden, setOrden] = useState<Orden>("lista");
  const [soloConSaldo, setSoloConSaldo] = useState(false);
  const [disciplinario, setDisciplinario] = useState<FiltroDisciplinario>("todos");
  const niveles = useNivelesRango();

  const cuantos = useMemo(() => {
    const activos = prestadores.filter((p) => p.activo).length;
    return { activos, inactivos: prestadores.length - activos, todos: prestadores.length };
  }, [prestadores]);

  const filas = useMemo(() => {
    const palabras = normalizarNombre(busqueda).split(" ").filter(Boolean);
    const lista = prestadores.filter((p) => {
      if (estado === "activos" && !p.activo) return false;
      if (estado === "inactivos" && p.activo) return false;
      if (soloConSaldo && saldoDotacion(p) === 0) return false;
      if (disciplinario === "con" && !p.disciplinario) return false;
      if (disciplinario === "sin" && p.disciplinario) return false;
      if (!busqueda.trim()) return true;
      const porChaleco = coincideChaleco(busqueda, p.numero_chaleco);
      if (porChaleco !== null) return porChaleco;
      if (palabras.length === 0) return false;
      const dondeBuscar = `${normalizarNombre(p.nombre)} ${normalizarNombre(p.contacto?.nombre)}`;
      return palabras.every((palabra) => dondeBuscar.includes(palabra));
    });
    if (orden === "nombre") lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    if (orden === "servicios") lista.sort((a, b) => serviciosTotales(b) - serviciosTotales(a) || a.nombre.localeCompare(b.nombre, "es"));
    if (orden === "saldo") lista.sort((a, b) => saldoDotacion(b) - saldoDotacion(a) || a.nombre.localeCompare(b.nombre, "es"));
    return lista;
  }, [prestadores, busqueda, estado, orden, soloConSaldo, disciplinario]);

  const totales = useMemo(
    () =>
      filas.reduce(
        (t, p) => ({
          valor: t.valor + p.valor_total,
          descontado: t.descontado + p.valor_descontado,
          saldo: t.saldo + saldoDotacion(p),
        }),
        { valor: 0, descontado: 0, saldo: 0 }
      ),
    [filas]
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-6" role="search">
        <div className="relative w-full sm:w-72">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Nombre o # de chaleco…"
            aria-label="Buscar en la dotación"
            className="w-full rounded-md border bg-background py-2 pl-9 pr-9 text-sm shadow-xs focus:outline-none focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/40 pointer-coarse:h-11 pointer-coarse:pr-11"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:right-0 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:place-items-center"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-border bg-background p-0.5" role="group" aria-label="Estado">
          {ESTADOS.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => setEstado(e.id)}
              aria-pressed={estado === e.id}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors area-tactil ${
                estado === e.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {e.etiqueta} <span className="tabular-nums opacity-80">{cuantos[e.id]}</span>
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground pointer-coarse:min-h-11">
          <input
            type="checkbox"
            checked={soloConSaldo}
            onChange={(e) => setSoloConSaldo(e.target.checked)}
            className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
          />
          Solo con saldo
        </label>

        <div className="ml-auto flex flex-wrap items-center gap-3 max-sm:ml-0 max-sm:w-full">
          <select
            value={disciplinario}
            onChange={(e) => setDisciplinario(e.target.value as FiltroDisciplinario)}
            aria-label="Filtrar por plan disciplinario"
            title="Filtrar por plan disciplinario"
            className={`h-9 min-w-0 cursor-pointer rounded-md border bg-background px-2 text-sm text-foreground max-sm:flex-1 pointer-coarse:h-11 ${
              disciplinario === "todos" ? "border-input" : "border-primary/60 ring-1 ring-primary/30"
            }`}
          >
            <option value="todos">Disciplinario</option>
            <option value="con">Con plan</option>
            <option value="sin">Sin plan</option>
          </select>
          <label className="flex items-center gap-2 text-sm text-muted-foreground max-sm:flex-1">
            Orden
            <select
              value={orden}
              onChange={(e) => setOrden(e.target.value as Orden)}
              className="h-9 min-w-0 cursor-pointer rounded-md border border-input bg-background px-2 text-sm text-foreground max-sm:flex-1 pointer-coarse:h-11"
            >
              <option value="lista">Como en Talento Humano</option>
              <option value="nombre">Nombre</option>
              <option value="servicios">Más servicios</option>
              <option value="saldo">Mayor saldo</option>
            </select>
          </label>
          <span className="text-sm text-muted-foreground">
            <span className="font-medium tabular-nums text-foreground">{filas.length}</span> prestador{filas.length === 1 ? "" : "es"}
          </span>
        </div>
      </div>

      <Table className="tabla-tarjetas movil-md:px-3 movil-md:pt-3">
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className={`${encabezado} pl-4 sm:pl-6`}>Nombre</TableHead>
            <TableHead className={`${encabezado} text-center`}>Servicios</TableHead>
            <TableHead className={encabezado}>Nivel</TableHead>
            <TableHead className={`${encabezado} text-center`}>Activo</TableHead>
            <TableHead className={`${encabezado} text-center`}>T. chaleco</TableHead>
            <TableHead className={encabezado}># Chaleco</TableHead>
            <TableHead className={`${encabezado} text-center`}>T. camisa</TableHead>
            <TableHead className={`${encabezado} text-right`}>Valor total</TableHead>
            <TableHead className={`${encabezado} text-right`}>Descontado</TableHead>
            <TableHead className={`${encabezado} text-right`}>Saldo</TableHead>
            <TableHead className={encabezado}>Disciplinario</TableHead>
            <TableHead className={`${encabezado} pr-4 text-right sm:pr-6`}>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={12} className="py-14 text-center text-sm text-muted-foreground movil-md:justify-center!">
                {prestadores.length === 0
                  ? "Todavía no hay prestadores con dotación."
                  : "Ningún prestador coincide con lo que buscas."}
              </TableCell>
            </TableRow>
          ) : (
            filas.map((p) => (
              <Fila
                key={p.id}
                p={p}
                repetido={!!p.numero_chaleco && repetidos.has(normalizarChaleco(p.numero_chaleco))}
                niveles={niveles}
                onEditar={onEditar}
                onConfirmar={onConfirmar}
                onAbrirContacto={onAbrirContacto}
                onVerPlan={onVerPlan}
              />
            ))
          )}
        </TableBody>
        {filas.length > 0 && (
          <TableFooter className="movil-md:block movil-md:border-0 movil-md:bg-transparent">
            <TableRow className="hover:bg-transparent movil-md:mb-3 movil-md:flex movil-md:flex-col movil-md:gap-1.5 movil-md:rounded-xl movil-md:border movil-md:border-border movil-md:bg-muted/50 movil-md:p-3">
              <TableCell colSpan={7} className="pl-4 text-sm text-muted-foreground sm:pl-6 movil-md:block movil-md:p-0 movil-md:font-semibold movil-md:text-foreground">
                Total de {filas.length === prestadores.length ? "todos" : "los que se ven"}
              </TableCell>
              <TableCell data-label="Valor total" className="text-right tabular-nums movil-md:flex movil-md:justify-between movil-md:gap-3 movil-md:p-0 movil-md:before:content-[attr(data-label)] movil-md:before:text-[0.8125rem] movil-md:before:font-normal movil-md:before:text-muted-foreground">{formatearPesos(totales.valor)}</TableCell>
              <TableCell data-label="Descontado" className="text-right tabular-nums movil-md:flex movil-md:justify-between movil-md:gap-3 movil-md:p-0 movil-md:before:content-[attr(data-label)] movil-md:before:text-[0.8125rem] movil-md:before:font-normal movil-md:before:text-muted-foreground">{formatearPesos(totales.descontado)}</TableCell>
              <TableCell data-label="Saldo" className="text-right tabular-nums movil-md:flex movil-md:justify-between movil-md:gap-3 movil-md:p-0 movil-md:before:content-[attr(data-label)] movil-md:before:text-[0.8125rem] movil-md:before:font-normal movil-md:before:text-muted-foreground">{formatearPesos(totales.saldo)}</TableCell>
              <TableCell colSpan={2} className="movil-md:hidden" />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}

function Fila({
  p, repetido, niveles, onEditar, onConfirmar, onAbrirContacto, onVerPlan,
}: {
  p: PrestadorDotacion;
  repetido: boolean;
  niveles: NivelRango[];
  onEditar: (p: PrestadorDotacion) => void;
  onConfirmar: (p: PrestadorDotacion) => void;
  onAbrirContacto: (contactId: string) => void;
  onVerPlan: (planId: number) => void;
}) {
  const planId = p.plan_disciplinario_id;
  const pago = estadoPago(p);
  const saldo = saldoDotacion(p);
  const debeChaleco = !p.activo && !!p.numero_chaleco && !p.chaleco_devuelto;
  const otroNombre = p.contacto && normalizarNombre(p.contacto.nombre) !== normalizarNombre(p.nombre);

  return (
    <TableRow
      className="group cursor-pointer hover:bg-accent/50 dark:hover:bg-muted/30"
      onClick={() => onEditar(p)}
    >
      <TableCell className="pl-4 sm:pl-6 movil-md:flex-col movil-md:items-start!">
        <div className="flex items-center gap-1.5 movil-md:max-w-full movil-md:flex-wrap pointer-coarse:min-h-11">
          <span className="max-w-[22rem] truncate font-medium text-foreground movil-md:min-w-0 movil-md:whitespace-normal" title={p.nombre}>
            {p.nombre}
          </span>
          <OtrosRoles roles={p.roles} />
          {p.contacto && !otroNombre && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAbrirContacto(p.contacto!.id);
              }}
              title={`Enlazado con su contacto${p.contacto.documento ? ` (doc. ${p.contacto.documento})` : ""}. Clic para verlo.`}
              aria-label={`Ver el contacto de ${p.nombre}`}
              className="cursor-pointer rounded p-0.5 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400 area-tactil"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>
          )}
          {p.contacto && !otroNombre && p.contacto.documento && (
            <span className="hidden text-[11px] text-muted-foreground tabular-nums pointer-coarse:inline">Doc. {p.contacto.documento}</span>
          )}
        </div>
        {p.vinculo === "pendiente" ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onConfirmar(p);
            }}
            className="mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-amber-700 hover:underline dark:text-amber-300 pointer-coarse:min-h-11"
          >
            <AlertTriangle className="h-3 w-3" />
            Contacto por confirmar
          </button>
        ) : (
          otroNombre && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAbrirContacto(p.contacto!.id);
              }}
              title="Ver el contacto"
              className="mt-0.5 inline-flex max-w-[24rem] cursor-pointer items-center gap-1 truncate text-[12px] text-muted-foreground hover:text-foreground hover:underline movil-md:max-w-full pointer-coarse:min-h-11"
            >
              <Link2 className="h-3 w-3 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
              {p.contacto!.nombre}
            </button>
          )
        )}
      </TableCell>
      <TableCell
        data-label="Servicios"
        className="text-center font-semibold tabular-nums"
        title={`${p.servicios} a mano + ${p.servicios_auto} de cuentas de cobro aprobadas`}
      >
        {serviciosTotales(p)}
      </TableCell>
      <TableCell data-label="Nivel">
        <ChipNivel niveles={niveles} servicios={serviciosTotales(p)} />
      </TableCell>
      <TableCell data-label="Activo" className="text-center">
        <span className={`${chip} ${p.activo ? TONO.verde : TONO.rojo}`}>{p.activo ? "Activo" : "Inactivo"}</span>
        {debeChaleco && (
          <span className={`${chip} ${TONO.ambar} ml-1`} title="Está inactivo y no ha devuelto el chaleco">
            Debe chaleco
            <span className="hidden pointer-coarse:inline">(no lo devolvió)</span>
          </span>
        )}
      </TableCell>
      <TableCell data-label="T. chaleco" className="text-center">{p.talla_chaleco || <Vacio />}</TableCell>
      <TableCell data-label="# Chaleco" className="tabular-nums">
        {p.numero_chaleco || <Vacio />}
        {repetido && (
          <span className={`${chip} ${TONO.rojo} ml-1.5`} title="Otro prestador tiene este mismo número">
            Repetido
            <span className="hidden pointer-coarse:inline">con otro prestador</span>
          </span>
        )}
      </TableCell>
      <TableCell data-label="T. camisa" className="text-center">
        {p.talla_camisa === FALTA_CAMISA ? (
          <span className={`${chip} ${TONO.ambar}`}>Falta camisa</span>
        ) : (
          p.talla_camisa || <Vacio />
        )}
      </TableCell>
      <TableCell data-label="Valor total" className="text-right tabular-nums">{p.valor_total ? formatearPesos(p.valor_total) : <Vacio />}</TableCell>
      <TableCell data-label="Descontado" className="text-right tabular-nums">
        {p.valor_descontado ? formatearPesos(p.valor_descontado) : <Vacio />}
      </TableCell>
      <TableCell data-label="Saldo" className="text-right tabular-nums">
        {pago === "sin-valor" ? (
          <Vacio />
        ) : pago === "pagada" ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Pagada
          </span>
        ) : (
          <span className="font-semibold text-rose-700 dark:text-rose-400">{formatearPesos(saldo)}</span>
        )}
      </TableCell>
      <TableCell data-label="Disciplinario">
        {!p.disciplinario ? (
          <Vacio />
        ) : planId !== null ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onVerPlan(planId);
            }}
            title="Ver el plan disciplinario"
            aria-label={`Ver el plan disciplinario de ${p.nombre}`}
            className="cursor-pointer rounded-full hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 area-tactil"
          >
            <ChipEstadoPlan estado={p.disciplinario} conIcono={false} />
          </button>
        ) : (
          <span title="Marcado a mano antes del control disciplinario: no tiene plan">
            <ChipEstadoPlan estado={p.disciplinario} conIcono={false} />
            <span className="mt-0.5 block text-[11px] text-muted-foreground">sin plan<span className="hidden pointer-coarse:inline"> (marcado a mano)</span></span>
          </span>
        )}
      </TableCell>
      <TableCell className="pr-4 text-right sm:pr-6 movil-md:justify-end!">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditar(p);
          }}
          aria-label={`Editar la dotación de ${p.nombre}`}
          title="Editar"
          className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 area-tactil"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </TableCell>
    </TableRow>
  );
}

function Vacio() {
  return <span className="text-muted-foreground/60">—</span>;
}

function ChipNivel({ niveles, servicios }: { niveles: NivelRango[]; servicios: number }) {
  const { nivel, siguiente, porcentaje, faltan } = progresoRango(niveles, servicios);
  return (
    <div className="flex w-36 flex-col gap-1" title={siguiente ? `Faltan ${faltan} para ${siguiente.nombre}` : "Nivel máximo"}>
      <span
        className="inline-flex items-center gap-1.5 self-start rounded-full px-2 py-0.5 text-xs font-semibold"
        style={{ background: colorSuave(nivel.color), color: nivel.color }}
      >
        <Medal className="h-3 w-3" />
        {nivel.nombre}
      </span>
      <span className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="block h-full" style={{ width: `${porcentaje}%`, background: nivel.color }} />
      </span>
    </div>
  );
}
