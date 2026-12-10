"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { appagendaDb } from "@/lib/firebase";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fetchPanel } from "@/lib/fetch-panel";
import { refrescarVistas } from "@/lib/avisos-confirmacion/vistas";
import { getModuleIdFromName } from "@/types/permissions";
import {
  AREAS_AVISO,
  MINUTOS_VISIBLE_TRAS_ABRIR,
  PRIORIDAD_AREAS,
  esAreaAviso,
  type AperturaArea,
  type AreaAviso,
  type AvisoConfirmacion,
  type OrigenClic,
  type RespuestaAvisos,
} from "@/lib/avisos-confirmacion/tipos";
import {
  alCambiarSonido,
  estadoSonido,
  guardarSonidoActivado,
  prepararSonido,
  probarSonido,
  sonarAviso,
  sonidoActivado,
  type EstadoSonido,
} from "@/lib/avisos-confirmacion/sonido";
import { emitirCambiosConfirmacion } from "@/lib/avisos-confirmacion/cambios";

const RUTA = "/api/avisos-confirmacion";
const RESPALDO_MS = 60000;
const VISIBLE_TRAS_ABRIR_MS = MINUTOS_VISIBLE_TRAS_ABRIR * 60000;
const CLAVE_AREA = "appagenda:avisosConfirmacion:area";
const CLAVE_ANUNCIADO = "appagenda:avisosConfirmacion:anunciado";
const CLAVE_ULTIMA_PESTANA = "appagenda:ultimaPestana";

export type ToastAviso =
  | { clave: string; tipo: "aviso"; aviso: AvisoConfirmacion }
  | { clave: string; tipo: "resumen"; cantidad: number };

export interface AvisoAbierto {
  aviso: AvisoConfirmacion;
  apertura: AperturaArea;
  venceEn: number;
}

interface Datos {
  avisos: AvisoConfirmacion[];
  desfase: number;
}

function leerMapa(clave: string): Record<string, unknown> {
  try {
    const valor = JSON.parse(window.localStorage.getItem(clave) || "{}");
    return valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {};
  } catch {
    return {};
  }
}

function guardarEnMapa(clave: string, correo: string, valor: unknown) {
  try {
    window.localStorage.setItem(clave, JSON.stringify({ ...leerMapa(clave), [correo]: valor }));
  } catch {}
}

function areaPorDefecto(accesibles: AreaAviso[]): AreaAviso {
  const ultima = leerMapa(CLAVE_ULTIMA_PESTANA)["grupo:agendas"];
  const id = typeof ultima === "string" ? getModuleIdFromName(ultima) : null;
  if (esAreaAviso(id) && accesibles.includes(id)) return id;
  return PRIORIDAD_AREAS.find((a) => accesibles.includes(a)) ?? accesibles[0];
}

export function useAvisosConfirmacion({
  email,
  nombre,
  alAbrir,
}: {
  email: string | null | undefined;
  nombre: string | null | undefined;
  alAbrir: (area: AreaAviso, aviso: AvisoConfirmacion) => void;
}) {
  const { loading, hasModuleAccess } = usePermissions();
  const accesibles = useMemo(
    () => (loading ? [] : AREAS_AVISO.filter((a) => hasModuleAccess(a))),
    [loading, hasModuleAccess]
  );
  const correo = email ? email.trim().toLowerCase() : null;
  const habilitado = !!correo && accesibles.length > 0;

  const alAbrirActual = useRef(alAbrir);
  useLayoutEffect(() => {
    alAbrirActual.current = alAbrir;
  });

  const [areaGuardada, setAreaGuardada] = useState<AreaAviso | null>(null);
  useEffect(() => {
    if (!correo || accesibles.length === 0) return;
    const guardada = leerMapa(CLAVE_AREA)[correo];
    if (esAreaAviso(guardada) && accesibles.includes(guardada)) {
      setAreaGuardada(guardada);
      return;
    }
    const porDefecto = areaPorDefecto(accesibles);
    guardarEnMapa(CLAVE_AREA, correo, porDefecto);
    setAreaGuardada(porDefecto);
  }, [correo, accesibles]);
  const area = habilitado && areaGuardada && accesibles.includes(areaGuardada) ? areaGuardada : null;

  const elegirArea = useCallback(
    (nueva: AreaAviso) => {
      if (!correo || !accesibles.includes(nueva)) return;
      guardarEnMapa(CLAVE_AREA, correo, nueva);
      setAreaGuardada(nueva);
    },
    [correo, accesibles]
  );

  const [datos, setDatos] = useState<Datos | null>(null);
  const [reloj, setReloj] = useState(() => Date.now());
  const pedido = useRef(0);
  const cursorCambios = useRef<string | null>(null);
  const cambiosVistos = useRef<Set<string>>(new Set());

  const cargar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const cursor = cursorCambios.current;
      const url = cursor ? `${RUTA}?cambiosDesde=${encodeURIComponent(cursor)}` : RUTA;
      const res = await fetchPanel(url, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as RespuestaAvisos;
      if (n !== pedido.current) return;
      const ahora = new Date(json.ahora).getTime();
      const cambios = Array.isArray(json.cambios) ? json.cambios : [];
      const nuevos = cambios.filter((c) => c && typeof c.clave === "string" && !cambiosVistos.current.has(c.clave));
      for (const cambio of nuevos) cambiosVistos.current.add(cambio.clave);
      if (cambiosVistos.current.size > 2000) cambiosVistos.current = new Set(cambios.map((c) => c.clave));
      if (Number.isFinite(ahora)) cursorCambios.current = json.ahora;
      setDatos({
        avisos: Array.isArray(json.avisos) ? json.avisos : [],
        desfase: Number.isFinite(ahora) ? ahora - Date.now() : 0,
      });
      setReloj(Date.now());
      refrescarVistas();
      if (nuevos.length > 0) {
        emitirCambiosConfirmacion({ cambios: nuevos, ahoraServidor: Number.isFinite(ahora) ? ahora : Date.now() });
      }
    } catch {}
  }, []);

  useEffect(() => {
    cursorCambios.current = null;
    cambiosVistos.current = new Set();
    if (!habilitado) {
      pedido.current++;
      setDatos(null);
      return;
    }
    prepararSonido();
    cargar();
    let soltar: (() => void) | undefined;
    if (appagendaDb) {
      try {
        soltar = onSnapshot(
          doc(appagendaDb, "sync", "avisos-confirmacion"),
          () => {
            cargar();
          },
          () => undefined
        );
      } catch {}
    }
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") cargar();
    }, RESPALDO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") cargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      soltar?.();
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [habilitado, correo, cargar]);

  const [toasts, setToasts] = useState<ToastAviso[]>([]);
  const [llegada, setLlegada] = useState(0);
  const conocidos = useRef<Set<number> | null>(null);

  useEffect(() => {
    conocidos.current = null;
    setToasts([]);
  }, [correo]);

  useEffect(() => {
    if (!datos || !area || !correo) return;
    const pendientes = datos.avisos.filter((a) => !a.aperturas[area]);
    const maximo = datos.avisos.reduce((m, a) => Math.max(m, a.id), 0);
    const anunciadoAntes = Number(leerMapa(CLAVE_ANUNCIADO)[correo]) || 0;
    let nuevos: AvisoConfirmacion[];
    let resumen = false;
    if (conocidos.current === null) {
      nuevos = pendientes.filter((a) => a.id > anunciadoAntes);
      resumen = nuevos.length > 1;
      conocidos.current = new Set(datos.avisos.map((a) => a.id));
    } else {
      const vistos = conocidos.current;
      nuevos = pendientes.filter((a) => !vistos.has(a.id));
      for (const a of datos.avisos) vistos.add(a.id);
    }
    if (maximo > anunciadoAntes) guardarEnMapa(CLAVE_ANUNCIADO, correo, maximo);
    const vigentes = new Set(datos.avisos.map((a) => a.id));
    setToasts((previos) => {
      const quedan = previos.filter((t) => t.tipo !== "aviso" || vigentes.has(t.aviso.id));
      if (nuevos.length === 0) return quedan.length === previos.length ? previos : quedan;
      const agregados: ToastAviso[] = resumen
        ? [{ clave: `resumen-${maximo}`, tipo: "resumen", cantidad: nuevos.length }]
        : nuevos.map((aviso) => ({ clave: `aviso-${aviso.id}`, tipo: "aviso", aviso }));
      const claves = new Set(agregados.map((t) => t.clave));
      return [...agregados, ...quedan.filter((t) => !claves.has(t.clave))];
    });
    if (nuevos.length === 0) return;
    setLlegada(Date.now());
    const mayorNuevo = nuevos.reduce((m, a) => Math.max(m, a.id), 0);
    if (mayorNuevo > anunciadoAntes && sonidoActivado()) sonarAviso();
  }, [datos, area, correo]);

  const cerrarToast = useCallback((clave: string) => {
    setToasts((previos) => previos.filter((t) => t.clave !== clave));
  }, []);

  const desfase = datos?.desfase ?? 0;
  const ahoraServidor = reloj + desfase;

  const { pendientes, abiertas, proximoVencimiento } = useMemo(() => {
    const pendientes: AvisoConfirmacion[] = [];
    const abiertas: AvisoAbierto[] = [];
    if (!datos || !area) return { pendientes, abiertas, proximoVencimiento: null as number | null };
    for (const aviso of datos.avisos) {
      const apertura = aviso.aperturas[area];
      if (!apertura) {
        pendientes.push(aviso);
        continue;
      }
      const venceEn = new Date(apertura.en).getTime() + VISIBLE_TRAS_ABRIR_MS;
      if (venceEn > ahoraServidor) abiertas.push({ aviso, apertura, venceEn });
    }
    abiertas.sort((a, b) => new Date(a.apertura.en).getTime() - new Date(b.apertura.en).getTime());
    const proximoVencimiento = abiertas.length ? Math.min(...abiertas.map((x) => x.venceEn)) : null;
    return { pendientes, abiertas, proximoVencimiento };
  }, [datos, area, ahoraServidor]);

  useEffect(() => {
    if (proximoVencimiento === null) return;
    const espera = Math.max(250, proximoVencimiento - ahoraServidor + 100);
    const temporizador = setTimeout(() => setReloj(Date.now()), espera);
    return () => clearTimeout(temporizador);
  }, [proximoVencimiento, ahoraServidor]);

  const abrir = useCallback(
    (aviso: AvisoConfirmacion, origen: OrigenClic) => {
      if (!area) return;
      pedido.current++;
      const en = new Date(Date.now() + desfase).toISOString();
      setDatos((previos) =>
        previos
          ? {
              ...previos,
              avisos: previos.avisos.map((a) =>
                a.id === aviso.id && !a.aperturas[area]
                  ? { ...a, aperturas: { ...a.aperturas, [area]: { nombre: nombre ?? null, mia: true, en } } }
                  : a
              ),
            }
          : previos
      );
      setReloj(Date.now());
      setToasts((previos) => previos.filter((t) => !(t.tipo === "aviso" && t.aviso.id === aviso.id)));
      fetchPanel(`${RUTA}/${aviso.id}/abrir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area, origen }),
      })
        .catch(() => undefined)
        .finally(() => {
          cargar();
        });
      alAbrirActual.current(area, aviso);
    },
    [area, desfase, nombre, cargar]
  );

  const [panelAbierto, setPanelAbierto] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);

  const [sonido, setSonido] = useState<{ activo: boolean; estado: EstadoSonido }>({ activo: true, estado: "bloqueado" });
  useEffect(() => {
    const actualizar = () => setSonido({ activo: sonidoActivado(), estado: estadoSonido() });
    actualizar();
    return alCambiarSonido(actualizar);
  }, []);

  const alternarSonido = useCallback(() => {
    const activo = !sonidoActivado();
    guardarSonidoActivado(activo);
    if (activo) probarSonido();
  }, []);

  return {
    habilitado: habilitado && area !== null,
    area,
    accesibles,
    elegirArea,
    pendientes,
    abiertas,
    desfase,
    cargado: datos !== null,
    toasts,
    cerrarToast,
    abrir,
    llegada,
    panelAbierto,
    setPanelAbierto,
    historialAbierto,
    setHistorialAbierto,
    sonido,
    alternarSonido,
    probarSonido,
  };
}

export type EstadoAvisosConfirmacion = ReturnType<typeof useAvisosConfirmacion>;
