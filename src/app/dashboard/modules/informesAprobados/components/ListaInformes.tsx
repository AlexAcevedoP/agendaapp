"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckCircle2, FolderOpen, Loader2, MailCheck, Paperclip, Send, Undo2 } from "lucide-react";
import type { InformeAprobado } from "@/lib/informes-aprobados/tipos";
import { capitalizeFirst } from "../../calendarioComun/utils/eventos";
import { serviceBg, serviceBorderClass, serviceIcon } from "../../calendarioComun/utils/servicio";
import { fechaDeAprobacion, fechaDelServicio } from "../utils";

export function numeroDeCotizacion(cotizacion: string): string {
  return cotizacion.replace(/^COT-/i, "");
}

export function ChipTipoServicio({ tipo }: { tipo: string | null }) {
  if (!tipo) return <span className="text-muted-foreground">—</span>;
  const { Icon, className } = serviceIcon(tipo);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border ${serviceBg(tipo)} ${serviceBorderClass(tipo)}`}
    >
      <Icon className={`w-3.5 h-3.5 ${className}`} aria-hidden="true" />
      {capitalizeFirst(tipo)}
    </span>
  );
}

function Archivos({ cantidad }: { cantidad: number }) {
  if (cantidad === 0) return <span className="text-muted-foreground">Sin archivos</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <Paperclip className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
      {cantidad} {cantidad === 1 ? "archivo" : "archivos"}
    </span>
  );
}

function textoDeEnvio(informe: InformeAprobado): string {
  const fecha = fechaDeAprobacion(informe.enviadoEn);
  return `${informe.enviadoPor ?? ""}${fecha ? ` · ${fecha.dia}, ${fecha.hora}` : ""}`;
}

function BotonEnvio({
  informe,
  guardando,
  onEnviado,
}: {
  informe: InformeAprobado;
  guardando: boolean;
  onEnviado: (informe: InformeAprobado, enviado: boolean) => void;
}) {
  const enviado = !!informe.enviadoPor;
  const fecha = fechaDeAprobacion(informe.enviadoEn);
  return (
    <div className="flex flex-col items-start gap-0.5">
      <button
        type="button"
        disabled={guardando}
        onClick={(e) => {
          e.stopPropagation();
          onEnviado(informe, !enviado);
        }}
        title={enviado ? `Enviado por ${textoDeEnvio(informe)}. Clic para quitar la marca` : "Marcar como enviado"}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors disabled:cursor-wait disabled:opacity-70 pointer-coarse:min-h-11 pointer-coarse:px-3.5 ${
          enviado
            ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600"
            : "border-border bg-background text-muted-foreground hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
        }`}
      >
        {guardando ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : enviado ? (
          <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        {enviado ? "Enviado" : "Marcar enviado"}
      </button>
      {enviado && (
        <span className="text-[11px] leading-tight text-emerald-800 dark:text-emerald-300">
          {informe.enviadoPor}
          {fecha ? ` · ${fecha.dia}` : ""}
        </span>
      )}
    </div>
  );
}

interface Menu {
  x: number;
  y: number;
  informe: InformeAprobado;
}

function MenuContextual({
  menu,
  onCerrar,
  onAbrir,
  onEnviado,
}: {
  menu: Menu;
  onCerrar: () => void;
  onAbrir: (informe: InformeAprobado) => void;
  onEnviado: (informe: InformeAprobado, enviado: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: menu.x, y: menu.y });
  const enviado = !!menu.informe.enviadoPor;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      x: Math.max(8, Math.min(menu.x, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(menu.y, window.innerHeight - height - 8)),
    });
  }, [menu.x, menu.y]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onCerrar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", onCerrar, true);
    window.addEventListener("resize", onCerrar);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", onCerrar, true);
      window.removeEventListener("resize", onCerrar);
    };
  }, [onCerrar]);

  const opcion = "w-full px-3 py-2 text-left text-sm flex items-center gap-2.5 hover:bg-muted cursor-pointer pointer-coarse:min-h-11";

  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 min-w-[220px] rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-lg"
      style={{ left: pos.x, top: pos.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 pt-1.5 pb-1 text-xs font-semibold text-muted-foreground">
        Cotización {numeroDeCotizacion(menu.informe.cotizacion)}
      </div>
      <button
        type="button"
        role="menuitem"
        className={opcion}
        onClick={() => {
          onEnviado(menu.informe, !enviado);
          onCerrar();
        }}
      >
        {enviado ? (
          <Undo2 className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        ) : (
          <MailCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        )}
        {enviado ? "Quitar marca de enviado" : "Marcar como enviado"}
      </button>
      <button
        type="button"
        role="menuitem"
        className={opcion}
        onClick={() => {
          onAbrir(menu.informe);
          onCerrar();
        }}
      >
        <FolderOpen className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        Ver informes
      </button>
      {enviado && (
        <div className="mt-1 border-t border-border px-3 pt-2 pb-1.5 text-xs text-muted-foreground">
          Enviado por {textoDeEnvio(menu.informe)}
        </div>
      )}
    </div>
  );
}

export default function ListaInformes({
  informes,
  onAbrir,
  onEnviado,
  guardandoEnvio,
}: {
  informes: InformeAprobado[];
  onAbrir: (informe: InformeAprobado) => void;
  onEnviado: (informe: InformeAprobado, enviado: boolean) => void;
  guardandoEnvio: Set<string>;
}) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const cerrarMenu = React.useCallback(() => setMenu(null), []);
  const abrirMenu = (informe: InformeAprobado) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, informe });
  };

  return (
    <>
      <ul className="md:hidden divide-y divide-border">
        {informes.map((informe) => {
          const aprobado = fechaDeAprobacion(informe.aprobadoEn);
          const servicio = fechaDelServicio(informe.fechaServicio);
          const enviado = !!informe.enviadoPor;
          return (
            <li
              key={informe.cotizacion}
              onContextMenu={abrirMenu(informe)}
              className={enviado ? "border-l-4 border-l-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : ""}
            >
              <button
                type="button"
                onClick={() => onAbrir(informe)}
                className="w-full px-4 py-3.5 text-left hover:bg-muted/40 active:bg-muted/40 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-semibold text-foreground">{numeroDeCotizacion(informe.cotizacion)}</span>
                  <ChipTipoServicio tipo={informe.tipoServicio} />
                </div>
                <p className="mt-1 text-sm text-foreground">{informe.cliente || "Cliente sin nombre"}</p>
                {informe.nit && <p className="text-[13px] text-muted-foreground">NIT {informe.nit}</p>}
                <p className="mt-2 flex items-center gap-1.5 text-[13px] text-foreground">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span className="min-w-0 truncate">
                    {informe.aprobadoPor}
                    {aprobado ? ` · ${aprobado.dia}, ${aprobado.hora}` : ""}
                  </span>
                </p>
                <div className="mt-1 flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
                  <span>{servicio ? `Servicio: ${servicio}` : "Sin fecha de servicio"}</span>
                  <Archivos cantidad={informe.archivos} />
                </div>
              </button>
              <div className="flex items-center justify-between gap-3 px-4 pb-3">
                {enviado ? (
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-emerald-700 dark:text-emerald-300">
                    <MailCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Enviado · {textoDeEnvio(informe)}</span>
                  </span>
                ) : (
                  <span className="text-[13px] text-muted-foreground">Sin enviar</span>
                )}
                <button
                  type="button"
                  disabled={guardandoEnvio.has(informe.cotizacion)}
                  onClick={() => onEnviado(informe, !enviado)}
                  className="shrink-0 text-[13px] font-medium text-primary hover:underline cursor-pointer disabled:opacity-60 pointer-coarse:min-h-11 pointer-coarse:px-2"
                >
                  {enviado ? "Quitar marca" : "Marcar enviado"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="max-md:hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-3 py-2 font-semibold">Cotización N°</th>
              <th className="px-3 py-2 font-semibold">Cliente</th>
              <th className="px-3 py-2 font-semibold">Tipo de servicio</th>
              <th className="px-3 py-2 font-semibold">Fecha del servicio</th>
              <th className="px-3 py-2 font-semibold">Aprobado por</th>
              <th className="px-3 py-2 font-semibold">Fecha de aprobación</th>
              <th className="px-3 py-2 font-semibold">Informes</th>
              <th className="px-3 py-2 font-semibold">Envío</th>
            </tr>
          </thead>
          <tbody>
            {informes.map((informe) => {
              const aprobado = fechaDeAprobacion(informe.aprobadoEn);
              const enviado = !!informe.enviadoPor;
              return (
                <tr
                  key={informe.cotizacion}
                  onClick={() => onAbrir(informe)}
                  onContextMenu={abrirMenu(informe)}
                  className={`border-t border-border cursor-pointer transition-colors ${
                    enviado
                      ? "bg-emerald-50 hover:bg-emerald-100/70 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50"
                      : "hover:bg-muted/30"
                  }`}
                >
                  <td
                    className={`px-3 py-2 whitespace-nowrap border-l-4 ${enviado ? "border-l-emerald-500" : "border-l-transparent"}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAbrir(informe);
                      }}
                      className="font-medium text-foreground hover:text-primary hover:underline cursor-pointer"
                      title="Ver los informes"
                    >
                      {numeroDeCotizacion(informe.cotizacion)}
                    </button>
                  </td>
                  <td className="px-3 py-2 min-w-[220px]">
                    <div>{informe.cliente || "—"}</div>
                    {informe.nit && <div className="text-xs text-muted-foreground">NIT {informe.nit}</div>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <ChipTipoServicio tipo={informe.tipoServicio} />
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{fechaDelServicio(informe.fechaServicio) ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      {informe.aprobadoPor}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {aprobado ? (
                      <>
                        <div>{aprobado.dia}</div>
                        <div className="text-xs text-muted-foreground">{aprobado.hora}</div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Archivos cantidad={informe.archivos} />
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <BotonEnvio
                      informe={informe}
                      guardando={guardandoEnvio.has(informe.cotizacion)}
                      onEnviado={onEnviado}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {menu && <MenuContextual menu={menu} onCerrar={cerrarMenu} onAbrir={onAbrir} onEnviado={onEnviado} />}
    </>
  );
}
