"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Home, Menu } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import NotificationsBell from "@/components/notifications-bell";
import LogoutButton from "@/components/LogoutButton";
import UserProfilePopover from "@/components/UserProfilePopover";
import { PermissionsProvider, usePermissions } from "@/contexts/PermissionsContext";
import { ModuleGuard } from "@/components/ModuleGuard";
import { ALLOWED_MODULE_NAMES, GRUPOS_MENU_UI, MODULE_ICONS } from "@/config/modules";
import { grupoDeModulo } from "@/lib/menu";
import { getModuleIdFromName, getModuleNameFromId } from "@/types/permissions";
import { useMenu } from "@/hooks/useMenu";
import { useAvisosMenu, type AvisosMenu } from "@/hooks/useAvisosMenu";
import { useAvisosConfirmacion } from "@/hooks/useAvisosConfirmacion";
import { MODULO_PQRS_MENU, useAvisosPqrs } from "@/hooks/useAvisosPqrs";
import CampanaConfirmaciones from "@/components/avisosConfirmacion/CampanaConfirmaciones";
import ToastsConfirmacion from "@/components/avisosConfirmacion/ToastsConfirmacion";
import HistorialConfirmaciones from "@/components/avisosConfirmacion/HistorialConfirmaciones";
import { destinoDeAviso, prepararCalendarioParaCotizacion } from "@/lib/avisos-confirmacion/abrir";
import type { AreaAviso, AvisoConfirmacion } from "@/lib/avisos-confirmacion/tipos";
import ContadorAvisos from "@/components/ContadorAvisos";
import CampanaCuentasConductores from "@/components/CampanaCuentasConductores";
import type { AvisoCuentaConductor } from "@/lib/rutas-cobros";
import { PARAMETROS_DEL_MODULO } from "@/lib/parametro-url";
import { soltarEstadoDeOtrosModulos } from "@/hooks/useEstadoSesion";
import EstilosTagsServicio from "@/components/EstilosTagsServicio";

const Sidebar = React.lazy(() => import("./Sidebar"));

const Dashboard = React.lazy(() => import("./modules/Dashboard"));
const ProgramacionPagos = React.lazy(() => import("./modules/ProgramacionPagos"));
const CuentasDeCobro = React.lazy(() => import("./modules/CuentasDeCobro"));
const ControlPagos = React.lazy(() => import("./modules/ControlPagos"));
const FopagosContabilidad = React.lazy(() => import("./modules/FopagosContabilidad"));
const RelatoriasActas = React.lazy(() => import("./modules/RelatoriasActas"));
const RelatoriasActasReadOnly = React.lazy(() => import("./modules/RelatoriasActasReadOnly"));
const Contratos = React.lazy(() => import("./modules/Contratos"));
const ContactosAlegra = React.lazy(() => import("./modules/ContactosAlegra"));
const AgendasAsesorias = React.lazy(() => import("./modules/AgendasAsesorias"));
const AgendaRH = React.lazy(() => import("./modules/AgendaRH"));
const AgendasLectura = React.lazy(() => import("./modules/AgendasLectura"));
const AgendaLogistica = React.lazy(() => import("./modules/AgendaLogistica"));
const CalendarioContabilidad = React.lazy(() => import("./modules/CalendarioContabilidad"));
const Informes = React.lazy(() => import("./modules/Informes"));
const InformesAprobados = React.lazy(() => import("./modules/InformesAprobados"));
const QuejasSugerencias = React.lazy(() => import("./modules/QuejasSugerencias"));
const AdminPanel = React.lazy(() => import("./modules/AdminPanel"));

const CONSULTA_CAJON = "screen and (max-width: 767.98px), screen and (max-width: 1023.98px) and (pointer: coarse)";

const ModuleSpinner = () => (
  <div className="flex items-center justify-center py-20">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
);

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background"><div className="text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div><p className="mt-2 text-muted-foreground">Cargando...</p></div></div>}>
      <PermissionsProvider>
        <DashboardPageContent />
      </PermissionsProvider>
    </Suspense>
  );
}

function DashboardPageContent() {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return !window.matchMedia(CONSULTA_CAJON).matches;
    }
    return true;
  });
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, loading] = useAuthState(auth);
  const [activeModule, setActiveModule] = useState("Dashboard");
  const { hasModuleAccessByName, userPermission, getModuleLabelByName, getNombreMenu } = usePermissions();
  const { entradaDe, recordarPestana } = useMenu();
  const avisosInformes = useAvisosMenu(activeModule);
  const pendientesPqrs = useAvisosPqrs();
  const showNotificationsBell = hasModuleAccessByName("Relatorias de Actas");
  const [aperturaModulo, setAperturaModulo] = useState(0);
  const aperturaPendiente = useRef<{
    area: AreaAviso;
    modulo: string;
    cotizacion: string;
    fechaServicio: string | null;
    mismoModulo: boolean;
    pedidaEn: number;
  } | null>(null);

  const abrirCotizacionDeAviso = useCallback((area: AreaAviso, aviso: AvisoConfirmacion) => {
    const cotizacion = aviso.cotizacion.trim().toUpperCase();
    const destino = destinoDeAviso(area, cotizacion);
    const actual = new URLSearchParams(window.location.search);
    const mismoModulo = (actual.get('module') || 'Dashboard') === destino.modulo;
    if (mismoModulo && actual.get('cotizacion') === cotizacion && (actual.get('seccion') || 'general') === destino.seccion) return;
    aperturaPendiente.current = {
      area,
      modulo: destino.modulo,
      cotizacion,
      fechaServicio: aviso.fechaServicio,
      mismoModulo,
      pedidaEn: Date.now(),
    };
    if (window.matchMedia(CONSULTA_CAJON).matches) setSidebarOpen(false);
    router.push(destino.url, { scroll: false });
  }, [router]);

  const avisosConfirmacion = useAvisosConfirmacion({
    email: user?.email,
    nombre: userPermission?.displayName || user?.displayName,
    alAbrir: abrirCotizacionDeAviso,
  });

  const avisos = useMemo<AvisosMenu>(() => {
    const resultado: AvisosMenu = { ...avisosInformes };
    if (pendientesPqrs > 0) resultado[MODULO_PQRS_MENU] = (resultado[MODULO_PQRS_MENU] ?? 0) + pendientesPqrs;
    const area = avisosConfirmacion.area;
    const cantidad = avisosConfirmacion.pendientes.length;
    if (!area || cantidad === 0) return resultado;
    const nombre = getModuleNameFromId(area);
    return { ...resultado, [nombre]: (resultado[nombre] ?? 0) + cantidad };
  }, [avisosInformes, pendientesPqrs, avisosConfirmacion.area, avisosConfirmacion.pendientes.length]);

  useEffect(() => {
    const pendiente = aperturaPendiente.current;
    if (!pendiente) return;
    if (Date.now() - pendiente.pedidaEn > 15000) {
      aperturaPendiente.current = null;
      return;
    }
    if ((searchParams.get('module') || 'Dashboard') !== pendiente.modulo) return;
    if (searchParams.get('cotizacion') !== pendiente.cotizacion) return;
    aperturaPendiente.current = null;
    prepararCalendarioParaCotizacion(pendiente.area, pendiente.cotizacion, pendiente.fechaServicio);
    if (pendiente.mismoModulo) setAperturaModulo((n) => n + 1);
  }, [searchParams]);

  // Ya dentro de Agenda Logística, sus pestañas solo leen la URL al montarse: se vuelve a montar cuando llega la nueva.
  const cuentaPendiente = useRef<string | null>(null);
  useEffect(() => {
    if (!cuentaPendiente.current || searchParams.get('cuenta') !== cuentaPendiente.current) return;
    cuentaPendiente.current = null;
    setAperturaModulo((n) => n + 1);
  }, [searchParams]);

  const abrirCuentaConductor = useCallback((cuenta: AvisoCuentaConductor) => {
    const modulo = getModuleNameFromId("agenda-logistica");
    const params = new URLSearchParams({ module: modulo, sub: "rutas", vista: "cobros" });
    if (cuenta.devuelta) params.set("cobros", "devueltas");
    params.set("cuenta", cuenta.id);
    if ((new URLSearchParams(window.location.search).get('module') || 'Dashboard') === modulo) cuentaPendiente.current = cuenta.id;
    if (window.matchMedia(CONSULTA_CAJON).matches) setSidebarOpen(false);
    router.push(`/dashboard?${params.toString()}`, { scroll: false });
  }, [router]);

  useEffect(() => {
    soltarEstadoDeOtrosModulos(searchParams.get('module') || 'Dashboard');
  }, []);

  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_CAJON);
    const alCambiar = (evento: MediaQueryListEvent) => {
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      setSidebarOpen(!evento.matches);
    };
    if (typeof consulta.addEventListener === "function") {
      consulta.addEventListener("change", alCambiar);
      return () => consulta.removeEventListener("change", alCambiar);
    }
    consulta.addListener(alCambiar);
    return () => consulta.removeListener(alCambiar);
  }, []);

  const llevarPestanaALaVista = useCallback((pestana: HTMLButtonElement | null) => {
    const barra = pestana?.parentElement;
    if (!pestana || !barra || !window.matchMedia(CONSULTA_CAJON).matches) return;
    const inicio = pestana.offsetLeft;
    const fin = inicio + pestana.offsetWidth;
    if (inicio < barra.scrollLeft) barra.scrollLeft = inicio;
    else if (fin > barra.scrollLeft + barra.clientWidth) barra.scrollLeft = fin - barra.clientWidth;
  }, []);

  useEffect(() => {
    const module = searchParams.get('module') || 'Dashboard';
    const normalizedModule = ALLOWED_MODULE_NAMES.has(module) ? module : 'Dashboard';
    setActiveModule(normalizedModule);

    if (module !== normalizedModule) {
      const params = new URLSearchParams(searchParams);
      params.delete('module');
      const qs = params.toString();
      router.replace(qs ? `/dashboard?${qs}` : '/dashboard', { scroll: false });
    }
  }, [searchParams, router]);

  useEffect(() => {
    recordarPestana(activeModule);
  }, [activeModule, recordarPestana]);

  const tuvoSesion = useRef(false);
  useEffect(() => {
    if (user) {
      tuvoSesion.current = true;
      return;
    }
    if (!loading) {
      const destino = `${window.location.pathname}${window.location.search}`;
      if (tuvoSesion.current || destino === "/dashboard") router.push("/login");
      else router.replace(`/login?next=${encodeURIComponent(destino)}`);
    }
  }, [user, loading, router]);

  const handleModuleChange = (moduleName: string) => {
    if (window.matchMedia(CONSULTA_CAJON).matches) setSidebarOpen(false);
    if (moduleName === activeModule) return;
    setActiveModule(moduleName);
    const params = new URLSearchParams(searchParams);
    if (moduleName === 'Dashboard') params.delete('module');
    else params.set('module', moduleName);
    for (const clave of PARAMETROS_DEL_MODULO) params.delete(clave);
    const qs = params.toString();
    router.push(qs ? `/dashboard?${qs}` : '/dashboard', { scroll: false });
  };

  const enInicio = activeModule === 'Dashboard';
  const grupoActivo = grupoDeModulo(getModuleIdFromName(activeModule));
  const ActiveIcon = enInicio ? Home : grupoActivo ? GRUPOS_MENU_UI[grupoActivo.id].icon : MODULE_ICONS[activeModule] || Home;
  const tituloActivo = enInicio ? 'Inicio' : grupoActivo ? getNombreMenu(grupoActivo.id) : getModuleLabelByName(activeModule);
  const entradaActiva = enInicio ? null : entradaDe(activeModule);
  const pestanas = entradaActiva?.grupo?.pestanas ? entradaActiva.accesibles : [];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'Dashboard':
        return <ModuleGuard moduleName="Dashboard"><Dashboard /></ModuleGuard>;
      case 'Programación de Pagos':
        return <ModuleGuard moduleName="Programación de Pagos"><ProgramacionPagos /></ModuleGuard>;
      case 'Cuentas de cobro':
        return <ModuleGuard moduleName="Cuentas de cobro"><CuentasDeCobro /></ModuleGuard>;
      case 'Cuentas de cobro (Aprobación)':
        return <ModuleGuard moduleName="Cuentas de cobro (Aprobación)"><CuentasDeCobro /></ModuleGuard>;
      case 'Cuentas de cobro (Pagos)':
        return <ModuleGuard moduleName="Cuentas de cobro (Pagos)"><CuentasDeCobro /></ModuleGuard>;
      case 'Fopagos':
        return <ModuleGuard moduleName="Fopagos"><ControlPagos /></ModuleGuard>;
      case 'Fopagos (Contabilidad)':
        return <ModuleGuard moduleName="Fopagos (Contabilidad)"><FopagosContabilidad /></ModuleGuard>;
      case 'Relatorias de Actas':
        return <ModuleGuard moduleName="Relatorias de Actas"><RelatoriasActas /></ModuleGuard>;
      case 'Relatorias de Actas (Solo Lectura)':
        return <ModuleGuard moduleName="Relatorias de Actas (Solo Lectura)"><RelatoriasActasReadOnly /></ModuleGuard>;
      case 'Contratos':
        return <ModuleGuard moduleName="Contratos"><Contratos /></ModuleGuard>;
      case 'Contactos Prestadores':
        return <ModuleGuard moduleName="Contactos Prestadores"><ContactosAlegra /></ModuleGuard>;
      case 'Agendas Asesorias':
        return <ModuleGuard moduleName="Agendas Asesorias"><AgendasAsesorias /></ModuleGuard>;
      case 'Agenda RH':
        return <ModuleGuard moduleName="Agenda RH"><AgendaRH /></ModuleGuard>;
      case 'Agendas Lectura':
        return <ModuleGuard moduleName="Agendas Lectura"><AgendasLectura /></ModuleGuard>;
      case 'Agenda Logistica':
        return <ModuleGuard moduleName="Agenda Logistica"><AgendaLogistica /></ModuleGuard>;
      case 'Calendario Contabilidad':
        return <ModuleGuard moduleName="Calendario Contabilidad"><CalendarioContabilidad /></ModuleGuard>;
      case 'Informes':
        return <ModuleGuard moduleName="Informes"><Informes /></ModuleGuard>;
      case 'Informes Aprobados':
        return <ModuleGuard moduleName="Informes Aprobados"><InformesAprobados /></ModuleGuard>;
      case 'Quejas y sugerencias':
        return <ModuleGuard moduleName="Quejas y sugerencias"><QuejasSugerencias /></ModuleGuard>;
      case 'Panel de Administración':
        return <AdminPanel />;
      default:
        return <ModuleGuard moduleName="Dashboard"><Dashboard /></ModuleGuard>;
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-background overflow-clip">
      <EstilosTagsServicio />
      <Suspense fallback={<div className='hidden md:block w-80 p-6 cajon:hidden'>Cargando sidebar...</div>}>
        <Sidebar onModuleChange={handleModuleChange} activeModule={activeModule} avisos={avisos} isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      </Suspense>
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/30 md:hidden cajon:block cajon:z-40"
          aria-hidden="true"
        />
      )}

      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarOpen ? 'md:ml-80' : 'md:ml-16'} cajon:ml-0`}>
        <header className="h-16 border-b border-border bg-card flex items-center justify-between gap-2 px-4 md:px-6 cajon:sticky cajon:top-0 cajon:z-30">
          <div className="flex min-w-0 items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 bg-card border border-border rounded-md shadow-sm mr-2 max-md:mr-0 cursor-pointer flex-shrink-0 area-tactil"
                aria-label="Abrir menú"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <h1 className="min-w-0 text-lg md:text-xl font-semibold text-foreground flex items-center gap-2">
              <ActiveIcon className="w-5 h-5 flex-shrink-0 max-md:hidden" />
              <span className="max-md:truncate cajon:truncate">{tituloActivo}</span>
            </h1>
            {/* Los módulos pueden poner aquí sus controles con createPortal */}
            <div id="encabezado-modulo-slot" className="flex min-w-0 items-center empty:hidden md:ml-2" />
          </div>
          <div className="flex flex-shrink-0 items-center gap-2 md:gap-3 pointer-coarse:gap-3">
            <CampanaCuentasConductores onAbrir={abrirCuentaConductor} />
            {avisosConfirmacion.habilitado && <CampanaConfirmaciones estado={avisosConfirmacion} />}
            {showNotificationsBell && <NotificationsBell />}
            <ThemeToggle className="movil:hidden area-tactil" />
            <div className="w-px h-6 bg-border max-md:hidden" />
            <UserProfilePopover
              userEmail={user?.email || ""}
              userName={userPermission?.displayName || user?.displayName || ""}
              photoURL={userPermission?.photoURL}
            />
            <LogoutButton className="movil:hidden area-tactil" />
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 md:p-6">
          {pestanas.length > 1 && (
            <div className="relative mb-4">
              <div className="absolute inset-x-0 bottom-0 h-px bg-border" />
              <nav aria-label={`Vistas de ${tituloActivo}`} className="relative flex gap-1 overflow-x-auto">
                {pestanas.map((nombre) => {
                  const id = getModuleIdFromName(nombre);
                  const Icono = MODULE_ICONS[nombre] || Home;
                  const activa = nombre === activeModule;
                  return (
                    <button
                      key={nombre}
                      ref={activa ? llevarPestanaALaVista : undefined}
                      type="button"
                      onClick={() => handleModuleChange(nombre)}
                      aria-current={activa ? 'page' : undefined}
                      className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer pointer-coarse:min-h-11 ${
                        activa
                          ? 'border-primary text-foreground'
                          : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                      }`}
                    >
                      <Icono className="w-4 h-4" />
                      {id ? getNombreMenu(id) : nombre}
                      <ContadorAvisos cantidad={avisos[nombre] ?? 0} />
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
          <Suspense fallback={<ModuleSpinner />}>
            <React.Fragment key={aperturaModulo}>{renderModule()}</React.Fragment>
          </Suspense>
        </main>
      </div>
      {avisosConfirmacion.habilitado && (
        <>
          <ToastsConfirmacion estado={avisosConfirmacion} />
          <HistorialConfirmaciones estado={avisosConfirmacion} />
        </>
      )}
    </div>
  );
}
