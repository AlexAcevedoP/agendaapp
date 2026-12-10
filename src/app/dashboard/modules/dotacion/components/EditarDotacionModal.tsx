"use client";

import React, { useEffect, useId, useState } from "react";
import { ExternalLink, Flag, Link2, Link2Off, Loader2, Plus, Save, Scale, UserSearch, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  DISCIPLINARIO, MAX_CUENTA_COBRO, MAX_SERVICIOS, MAX_VALOR_DOTACION, TALLAS, TALLAS_CAMISA, parsearChaleco,
  saldoDotacion, type CamposDotacion, type DescuentoDotacion, type PrestadorDotacion,
} from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { inputClass, labelClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonPrimario, botonSecundarioCompacto, botonTexto } from "../../agendaLogistica/rutas/components/ui";
import type { AccionesDotacion } from "../hooks/useDotacion";
import { Aviso, ChipEstadoPlan, Modal, TONO, chip } from "./comunes";
import Movimientos from "./Movimientos";

interface Formulario {
  servicios: string;
  activo: boolean;
  numero_chaleco: string;
  talla_chaleco: string;
  chaleco_devuelto: boolean;
  talla_camisa: string;
  valor_total: string;
}

const aFormulario = (p: PrestadorDotacion): Formulario => ({
  servicios: String(p.servicios),
  activo: p.activo,
  numero_chaleco: p.numero_chaleco,
  talla_chaleco: p.talla_chaleco,
  chaleco_devuelto: p.chaleco_devuelto,
  talla_camisa: p.talla_camisa,
  valor_total: p.valor_total ? p.valor_total.toLocaleString("es-CO") : "",
});

const enlaceDisciplinario =
  "inline-flex cursor-pointer items-center gap-1 rounded text-[13px] font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

const soloDigitos = (texto: string) => texto.replace(/\D/g, "");
const comoPesos = (texto: string) => {
  const digitos = soloDigitos(texto).slice(0, 9);
  return digitos ? Number(digitos).toLocaleString("es-CO") : "";
};

/** Edita la dotación de un prestador: sus datos, su contacto y los descuentos que se le han hecho. */
export default function EditarDotacionModal({
  prestador, acciones, onCambiarContacto, onAbrirContacto, onVerPlan, onIniciarPlan, onClose,
}: {
  prestador: PrestadorDotacion;
  acciones: Pick<
    AccionesDotacion,
    "guardar" | "agregarDescuento" | "anularDescuento" | "desvincular" | "quitarMarcaDisciplinaria"
  >;
  onCambiarContacto: () => void;
  onAbrirContacto: (contactId: string) => void;
  onVerPlan: (planId: number) => void;
  onIniciarPlan: (dotacionId: number) => void;
  onClose: () => void;
}) {
  const id = useId();
  const { toast } = useToast();
  const [form, setForm] = useState<Formulario>(() => aFormulario(prestador));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [valorDescuento, setValorDescuento] = useState("");
  const [cuentaDescuento, setCuentaDescuento] = useState("");
  const [ocupado, setOcupado] = useState<"descuento" | "enlace" | "marca" | number | null>(null);

  // Solo al abrir otro prestador: refrescar la lista no pisa lo que se está escribiendo.
  useEffect(() => {
    setForm(aFormulario(prestador));
    setError(null);
    setValorDescuento("");
    setCuentaDescuento("");
  }, [prestador.id]);

  const poner = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const saldo = saldoDotacion(prestador);
  const trabajando = guardando || ocupado !== null;

  const cambios = (): Partial<CamposDotacion> => {
    const c: Partial<CamposDotacion> = {};
    const servicios = Number(soloDigitos(form.servicios) || 0);
    const valorTotal = Number(soloDigitos(form.valor_total) || 0);
    const numero = form.numero_chaleco.replace(/\s+/g, "").toUpperCase();
    if (servicios !== prestador.servicios) c.servicios = servicios;
    if (form.activo !== prestador.activo) c.activo = form.activo;
    if (numero !== prestador.numero_chaleco) c.numero_chaleco = numero;
    if (form.talla_chaleco !== prestador.talla_chaleco) c.talla_chaleco = form.talla_chaleco;
    if (form.chaleco_devuelto !== prestador.chaleco_devuelto) c.chaleco_devuelto = form.chaleco_devuelto;
    if (form.talla_camisa !== prestador.talla_camisa) c.talla_camisa = form.talla_camisa;
    if (valorTotal !== prestador.valor_total) c.valor_total = valorTotal;
    return c;
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trabajando) return;
    const c = cambios();
    if (Object.keys(c).length === 0) {
      onClose();
      return;
    }
    if (c.numero_chaleco && !parsearChaleco(c.numero_chaleco)) {
      setError("El número de chaleco es un número con H o D al final (12H, 7D) o solo el número (104).");
      return;
    }
    if ((c.servicios ?? 0) > MAX_SERVICIOS) {
      setError("Revisa los servicios: ese número es demasiado alto.");
      return;
    }
    if ((c.valor_total ?? 0) > MAX_VALOR_DOTACION) {
      setError("Ese valor total es demasiado alto: revisa que no sobren ceros.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await acciones.guardar(prestador.id, c);
      toast({ variant: "success", title: "Dotación guardada", description: prestador.nombre });
      onClose();
    } catch (err: any) {
      setError(err?.message || "No se pudieron guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  };

  const agregarDescuento = async () => {
    if (trabajando) return;
    const valor = Number(soloDigitos(valorDescuento) || 0);
    if (valor < 1) {
      setError("Escribe cuánto se descontó, en pesos.");
      return;
    }
    setOcupado("descuento");
    setError(null);
    try {
      await acciones.agregarDescuento(prestador.id, { valor, cuenta_cobro: cuentaDescuento.trim(), nota: null });
      setValorDescuento("");
      setCuentaDescuento("");
    } catch (err: any) {
      setError(err?.message || "No se pudo guardar el descuento.");
    } finally {
      setOcupado(null);
    }
  };

  const anular = async (d: DescuentoDotacion) => {
    if (trabajando) return;
    const cuenta = d.cuenta_cobro ? ` (${d.cuenta_cobro})` : "";
    if (!window.confirm(`¿Anular el descuento de ${formatearPesos(d.valor)}${cuenta}? Deja de contar como descontado.`)) return;
    setOcupado(d.id);
    setError(null);
    try {
      await acciones.anularDescuento(prestador.id, d.id);
    } catch (err: any) {
      setError(err?.message || "No se pudo anular el descuento.");
    } finally {
      setOcupado(null);
    }
  };

  const planId = prestador.plan_disciplinario_id;
  const marcaAMano = prestador.disciplinario && planId === null ? prestador.disciplinario : null;

  const quitarMarca = async () => {
    if (trabajando || !marcaAMano) return;
    if (
      !window.confirm(
        `¿Quitar la marca «${DISCIPLINARIO[marcaAMano]}»? Se puso a mano antes del control disciplinario y no tiene un plan detrás.`
      )
    ) {
      return;
    }
    setOcupado("marca");
    setError(null);
    try {
      await acciones.quitarMarcaDisciplinaria(prestador.id);
    } catch (err: any) {
      setError(err?.message || "No se pudo quitar la marca.");
    } finally {
      setOcupado(null);
    }
  };

  const quitarEnlace = async () => {
    if (trabajando || !prestador.contacto) return;
    if (!window.confirm(`¿Quitar el enlace con ${prestador.contacto.nombre}? El prestador vuelve a quedar por confirmar.`)) return;
    setOcupado("enlace");
    setError(null);
    try {
      await acciones.desvincular(prestador.id);
    } catch (err: any) {
      setError(err?.message || "No se pudo quitar el enlace.");
    } finally {
      setOcupado(null);
    }
  };

  return (
    <Modal
      titulo={prestador.nombre}
      subtitulo="Dotación del prestador"
      onClose={onClose}
      bloqueado={trabajando}
      ancho="max-w-2xl"
      pie={
        <>
          <button type="button" onClick={onClose} disabled={trabajando} className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}>
            Cancelar
          </button>
          <button type="submit" form={`${id}-form`} disabled={trabajando} className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar cambios
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Contacto */}
        <section aria-label="Contacto">
          {prestador.contacto ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Contacto enlazado
                  {prestador.vinculo === "automatico" && <span className={`${chip} ${TONO.gris} normal-case tracking-normal`}>Por nombre</span>}
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground break-words">{prestador.contacto.nombre}</p>
                {prestador.contacto.documento && (
                  <p className="text-[12px] tabular-nums text-muted-foreground">Doc. {prestador.contacto.documento}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                <button type="button" onClick={() => onAbrirContacto(prestador.contacto!.id)} disabled={trabajando} className={botonTexto}>
                  <ExternalLink className="h-4 w-4" />
                  Ver
                </button>
                <button type="button" onClick={onCambiarContacto} disabled={trabajando} className={botonTexto}>
                  <UserSearch className="h-4 w-4" />
                  Cambiar
                </button>
                <button type="button" onClick={quitarEnlace} disabled={trabajando} className={botonTexto}>
                  {ocupado === "enlace" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2Off className="h-4 w-4" />}
                  Quitar
                </button>
              </div>
            </div>
          ) : (
            <Aviso>
              <p className="font-medium">Todavía no tiene un contacto confirmado.</p>
              <p className="mt-0.5">Sin el contacto no se le puede descontar la dotación de sus cuentas de cobro.</p>
              <button type="button" onClick={onCambiarContacto} disabled={trabajando} className={`${botonSecundarioCompacto} mt-2`}>
                <UserSearch className="h-4 w-4" />
                Escoger contacto
              </button>
            </Aviso>
          )}
        </section>

        {/* Datos */}
        <form id={`${id}-form`} onSubmit={guardar} noValidate className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
          <div>
            <label htmlFor={`${id}-servicios`} className={labelClass}>Servicios a mano</label>
            <input
              id={`${id}-servicios`}
              type="text"
              inputMode="numeric"
              value={form.servicios}
              onChange={(e) => poner("servicios", soloDigitos(e.target.value).slice(0, 4))}
              aria-describedby={`${id}-servicios-auto`}
              className={`${inputClass} tabular-nums`}
            />
            <p id={`${id}-servicios-auto`} className="mt-1 text-xs text-muted-foreground">
              + {prestador.servicios_auto} de cuentas de cobro aprobadas
            </p>
          </div>
          <div>
            <label htmlFor={`${id}-activo`} className={labelClass}>Estado</label>
            <select
              id={`${id}-activo`}
              value={form.activo ? "1" : "0"}
              onChange={(e) => poner("activo", e.target.value === "1")}
              className={selectClass}
            >
              <option value="1">Activo</option>
              <option value="0">Inactivo</option>
            </select>
          </div>
          <div>
            <span className={labelClass}>Disciplinario</span>
            <div className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1">
              {prestador.disciplinario ? (
                <ChipEstadoPlan estado={prestador.disciplinario} />
              ) : (
                <span className="text-sm text-muted-foreground">Sin proceso</span>
              )}
              {planId !== null ? (
                <button type="button" onClick={() => onVerPlan(planId)} disabled={trabajando} className={enlaceDisciplinario}>
                  <Scale className="h-3.5 w-3.5" />
                  Ver plan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onIniciarPlan(prestador.id)}
                  disabled={trabajando}
                  className={enlaceDisciplinario}
                >
                  <Flag className="h-3.5 w-3.5" />
                  Iniciar plan
                </button>
              )}
              {marcaAMano && (
                <button
                  type="button"
                  onClick={quitarMarca}
                  disabled={trabajando}
                  className="inline-flex cursor-pointer items-center gap-1 rounded text-[13px] font-medium text-muted-foreground hover:text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {ocupado === "marca" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                  Quitar
                </button>
              )}
            </div>
            {marcaAMano && <p className="mt-0.5 text-[12px] text-muted-foreground">Marcado a mano, sin plan.</p>}
          </div>
          <div>
            <label htmlFor={`${id}-numero`} className={labelClass}># Chaleco</label>
            <input
              id={`${id}-numero`}
              type="text"
              autoComplete="off"
              value={form.numero_chaleco}
              onChange={(e) => poner("numero_chaleco", e.target.value.toUpperCase().slice(0, 6))}
              placeholder="12H, 7D o 104"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-talla-chaleco`} className={labelClass}>Talla chaleco</label>
            <select
              id={`${id}-talla-chaleco`}
              value={form.talla_chaleco}
              onChange={(e) => poner("talla_chaleco", e.target.value)}
              disabled={!form.numero_chaleco.trim()}
              className={selectClass}
            >
              <option value="">—</option>
              {TALLAS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-talla-camisa`} className={labelClass}>Talla camisa</label>
            <select
              id={`${id}-talla-camisa`}
              value={form.talla_camisa}
              onChange={(e) => poner("talla_camisa", e.target.value)}
              className={selectClass}
            >
              <option value="">—</option>
              {TALLAS_CAMISA.map((t) => <option key={t} value={t}>{t === "FALTA CAMISA" ? "Falta camisa" : t}</option>)}
            </select>
          </div>
          {!form.activo && form.numero_chaleco.trim() && (
            <label className="col-span-full inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.chaleco_devuelto}
                onChange={(e) => poner("chaleco_devuelto", e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
              />
              Ya devolvió el chaleco <span className="text-muted-foreground">(el número queda libre en el inventario)</span>
            </label>
          )}
          <div>
            <label htmlFor={`${id}-valor`} className={labelClass}>Valor total de la dotación</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
              <input
                id={`${id}-valor`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.valor_total}
                onChange={(e) => poner("valor_total", comoPesos(e.target.value))}
                placeholder="0"
                className={`${inputClass} pl-7 font-semibold tabular-nums`}
              />
            </div>
          </div>
        </form>

        {/* Descuentos */}
        <section aria-labelledby={`${id}-descuentos`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id={`${id}-descuentos`} className="text-sm font-semibold text-foreground">Descuentos</h3>
            <p className="text-sm tabular-nums text-muted-foreground">
              Descontado <span className="font-semibold text-foreground">{formatearPesos(prestador.valor_descontado)}</span>
              {" · "}Saldo{" "}
              <span className={`font-semibold ${saldo > 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>
                {formatearPesos(saldo)}
              </span>
            </p>
          </div>

          <div className="mt-2">
            <Movimientos
              valorTotal={prestador.valor_total}
              descuentos={prestador.descuentos}
              onAnular={anular}
              anulando={typeof ocupado === "number" ? ocupado : null}
              deshabilitado={trabajando}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="w-36">
              <label htmlFor={`${id}-desc-valor`} className={labelClass}>Nuevo descuento</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <input
                  id={`${id}-desc-valor`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={valorDescuento}
                  onChange={(e) => setValorDescuento(comoPesos(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      agregarDescuento();
                    }
                  }}
                  placeholder="0"
                  className={`${inputClass} pl-7 tabular-nums`}
                />
              </div>
            </div>
            <div className="min-w-0 flex-1 basis-40">
              <label htmlFor={`${id}-desc-cuenta`} className={labelClass}>Cuenta de cobro (opcional)</label>
              <input
                id={`${id}-desc-cuenta`}
                type="text"
                autoComplete="off"
                maxLength={MAX_CUENTA_COBRO}
                value={cuentaDescuento}
                onChange={(e) => setCuentaDescuento(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    agregarDescuento();
                  }
                }}
                placeholder="CC-1903"
                className={inputClass}
              />
            </div>
            <button type="button" onClick={agregarDescuento} disabled={trabajando || !valorDescuento} className={botonSecundarioCompacto}>
              {ocupado === "descuento" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Agregar
            </button>
          </div>
          {saldo > 0 && (
            <button
              type="button"
              onClick={() => setValorDescuento(saldo.toLocaleString("es-CO"))}
              className="mt-2 inline-flex cursor-pointer items-center rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium tabular-nums text-foreground hover:bg-muted"
            >
              Todo el saldo: {formatearPesos(saldo)}
            </button>
          )}
          <p className="mt-2 text-[12px] text-muted-foreground">
            Lo que se retenga en una cuenta de cobro entra aquí solo cuando la cuenta se aprueba. Los que agregues a mano
            se guardan de una vez, sin esperar a «Guardar cambios». Uno anulado deja de contar, pero queda registrado.
          </p>
        </section>

        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </Modal>
  );
}
