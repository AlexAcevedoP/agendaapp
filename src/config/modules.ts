import { Home, Calendar, CalendarClock, ClipboardList, Users, Receipt, FileText, CreditCard, Shield, Eye, BookOpen, UserCheck, Lock, Calculator, FileBarChart, FileCheck2, MessagesSquare, Truck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { GrupoMenuId } from "@/types/permissions";

export interface ModuleConfig {
  name: string;
  icon: LucideIcon;
  desc: string;
}

export const ALL_MODULES: ModuleConfig[] = [
  { name: "Dashboard", icon: Home, desc: "Resumen y accesos rápidos" },
  { name: "Programación de Pagos", icon: CalendarClock, desc: "Gestión de pagos programados" },
  { name: "Cuentas de cobro", icon: Receipt, desc: "Facturación y cobros" },
  { name: "Cuentas de cobro (Aprobación)", icon: Receipt, desc: "Aprobación de cuentas de cobro" },
  { name: "Cuentas de cobro (Pagos)", icon: Receipt, desc: "Pago y aprobación de estado del pago" },
  { name: "Fopagos", icon: CreditCard, desc: "Fopagos (FOPAGOS)" },
  { name: "Fopagos (Contabilidad)", icon: CreditCard, desc: "Vista contable de pagos" },
  { name: "Relatorias de Actas", icon: ClipboardList, desc: "Registros y relatorías" },
  { name: "Relatorias de Actas (Solo Lectura)", icon: Eye, desc: "Vista de solo lectura de relatorías" },
  { name: "Contratos", icon: FileText, desc: "Gestión de contratos" },
  { name: "Contactos Prestadores", icon: Users, desc: "Directorio de prestadores" },
  { name: "Agendas Asesorias", icon: BookOpen, desc: "Agendas con sesión comercial y fecha editables" },
  { name: "Agenda RH", icon: UserCheck, desc: "Agendas con sección comercial de solo lectura" },
  { name: "Calendario Contabilidad", icon: Calculator, desc: "Vista contable de cotizaciones con totales" },
  { name: "Agendas Lectura", icon: Lock, desc: "Vista completa de agendas de solo lectura" },
  { name: "Informes", icon: FileBarChart, desc: "Generación y consulta de informes" },
  { name: "Informes Aprobados", icon: FileCheck2, desc: "Informes confirmados en Calendario Contabilidad" },
  { name: "Agenda Logistica", icon: Truck, desc: "Agenda, inventario, reservas y rutas de logística" },
  { name: "Quejas y sugerencias", icon: MessagesSquare, desc: "Quejas, sugerencias y felicitaciones de prestadores" },
  { name: "Panel de Administración", icon: Shield, desc: "Gestión de usuarios y permisos" },
];

export const ALLOWED_MODULE_NAMES = new Set(ALL_MODULES.map(m => m.name));

export const MODULE_ICONS: Record<string, LucideIcon> = Object.fromEntries(
  ALL_MODULES.map(m => [m.name, m.icon])
);

export const GRUPOS_MENU_UI: Record<GrupoMenuId, { icon: LucideIcon; desc: string }> = {
  "grupo:agendas": { icon: Calendar, desc: "Calendarios de las cotizaciones" },
  "grupo:cuentas-cobro": { icon: Receipt, desc: "Facturación y cobros" },
  "grupo:fopagos": { icon: CreditCard, desc: "Fopagos y su vista contable" },
  "grupo:informes": { icon: FileBarChart, desc: "Generación, consulta e informes aprobados" },
  "grupo:relatorias": { icon: ClipboardList, desc: "Registros y relatorías" },
};
