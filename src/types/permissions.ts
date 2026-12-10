export type ModuleId =
  | 'dashboard'
  | 'programacion-pagos'
  | 'cuentas-cobro'
  | 'cuentas-cobro-aprobacion'
  | 'cuentas-cobro-pagos'
  | 'control-pagos'
  | 'relatorias-actas'
  | 'relatorias-actas-readonly'
  | 'contratos'
  | 'agendas-asesorias'
  | 'agenda-rh'
  | 'agendas-lectura'
  | 'calendario-contabilidad'
  | 'contactos-prestadores'
  | 'fopagos-contabilidad'
  | 'informes'
  | 'informes-aprobados'
  | 'agenda-logistica'
  | 'quejas-sugerencias'
  | 'admin-panel';

export interface ModuleDefinition {
  id: ModuleId;
  name: string;
  description: string;
  icon: string;
  isAdminOnly?: boolean;
}

export type GrupoMenuId =
  | 'grupo:agendas'
  | 'grupo:cuentas-cobro'
  | 'grupo:fopagos'
  | 'grupo:informes'
  | 'grupo:relatorias';

export type ClaveMenu = ModuleId | GrupoMenuId;

export type ModuleNames = Partial<Record<ClaveMenu, string>>;

export interface UserPermission {
  id?: string;
  email: string;
  displayName?: string;
  modules: ModuleId[];
  isAdmin: boolean;
  isActive: boolean;
  photoURL?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  notes?: string;
  sidebarOrder?: ModuleId[];
  lastSeenAt?: Date | null;
}

export interface PermissionLogChange {
  field: string;
  label: string;
  from: string;
  to: string;
}

export interface PermissionLog {
  id?: string;
  action: 'create' | 'update' | 'delete' | 'module_access' | 'module_denied' | 'invite' | 'resend_invite' | 'password_reset';
  targetEmail: string;
  performedBy: string;
  details: string;
  changes?: PermissionLogChange[] | null;
  timestamp: Date;
  moduleId?: ModuleId;
}

export interface PermissionCheckResult {
  hasAccess: boolean;
  isAdmin: boolean;
  isActive: boolean;
  allowedModules: ModuleId[];
  message?: string;
}

export const MODULE_NAME_TO_ID: Record<string, ModuleId> = {
  'Dashboard': 'dashboard',
  'Programación de Pagos': 'programacion-pagos',
  'Cuentas de cobro': 'cuentas-cobro',
  'Cuentas de cobro (Aprobación)': 'cuentas-cobro-aprobacion',
  'Cuentas de cobro (Pagos)': 'cuentas-cobro-pagos',
  'Fopagos': 'control-pagos',
  'Relatorias de Actas': 'relatorias-actas',
  'Relatorias de Actas (Solo Lectura)': 'relatorias-actas-readonly',
  'Contratos': 'contratos',
  'Agendas Asesorias': 'agendas-asesorias',
  'Agenda RH': 'agenda-rh',
  'Agendas Lectura': 'agendas-lectura',
  'Calendario Contabilidad': 'calendario-contabilidad',
  'Contactos Prestadores': 'contactos-prestadores',
  'Fopagos (Contabilidad)': 'fopagos-contabilidad',
  'Informes': 'informes',
  'Informes Aprobados': 'informes-aprobados',
  'Panel de Administración': 'admin-panel',
  'Agenda Logistica': 'agenda-logistica',
  'Quejas y sugerencias': 'quejas-sugerencias',
};

export const MODULE_ID_TO_NAME: Record<ModuleId, string> = {
  'dashboard': 'Dashboard',
  'programacion-pagos': 'Programación de Pagos',
  'cuentas-cobro': 'Cuentas de cobro',
  'cuentas-cobro-aprobacion': 'Cuentas de cobro (Aprobación)',
  'cuentas-cobro-pagos': 'Cuentas de cobro (Pagos)',
  'control-pagos': 'Fopagos',
  'relatorias-actas': 'Relatorias de Actas',
  'relatorias-actas-readonly': 'Relatorias de Actas (Solo Lectura)',
  'contratos': 'Contratos',
  'agendas-asesorias': 'Agendas Asesorias',
  'agenda-rh': 'Agenda RH',
  'agendas-lectura': 'Agendas Lectura',
  'calendario-contabilidad': 'Calendario Contabilidad',
  'contactos-prestadores': 'Contactos Prestadores',
  'fopagos-contabilidad': 'Fopagos (Contabilidad)',
  'informes': 'Informes',
  'informes-aprobados': 'Informes Aprobados',
  'admin-panel': 'Panel de Administración',
  'agenda-logistica': 'Agenda Logistica',
  'quejas-sugerencias': 'Quejas y sugerencias',
};

export const ALL_MODULES: ModuleDefinition[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    description: 'Panel principal con resumen y estadísticas',
    icon: 'Home',
  },
  {
    id: 'programacion-pagos',
    name: 'Programación de Pagos',
    description: 'Gestión de programación de pagos a prestadores',
    icon: 'CalendarClock',
  },
  {
    id: 'cuentas-cobro',
    name: 'Cuentas de cobro',
    description: 'Gestión de cuentas de cobro',
    icon: 'Receipt',
  },
  {
    id: 'cuentas-cobro-aprobacion',
    name: 'Cuentas de cobro (Aprobación)',
    description: 'Aprobación de cuentas de cobro',
    icon: 'CheckCircle',
  },
  {
    id: 'cuentas-cobro-pagos',
    name: 'Cuentas de cobro (Pagos)',
    description: 'Pago y aprobación de estado del pago',
    icon: 'CreditCard',
  },
  {
    id: 'control-pagos',
    name: 'Fopagos',
    description: 'Control y seguimiento de pagos realizados',
    icon: 'CreditCard',
  },
  {
    id: 'relatorias-actas',
    name: 'Relatorias de Actas',
    description: 'Gestión de relatorías y actas',
    icon: 'ClipboardList',
  },
  {
    id: 'relatorias-actas-readonly',
    name: 'Relatorias de Actas (Solo Lectura)',
    description: 'Vista de solo lectura de relatorías y actas',
    icon: 'Eye',
  },
  {
    id: 'contratos',
    name: 'Contratos',
    description: 'Gestión de contratos de prestadores',
    icon: 'FileText',
  },
  {
    id: 'agendas-asesorias',
    name: 'Agendas Asesorias',
    description: 'Agendas con solo sesión comercial y fecha 1ra convocatoria editables',
    icon: 'Eye',
  },
  {
    id: 'agenda-rh',
    name: 'Agenda RH',
    description: 'Agendas con sesión comercial y fecha 1ra convocatoria de solo lectura',
    icon: 'Eye',
  },
  {
    id: 'agendas-lectura',
    name: 'Agendas Lectura',
    description: 'Vista de solo lectura completa de las agendas',
    icon: 'Eye',
  },
  {
    id: 'calendario-contabilidad',
    name: 'Calendario Contabilidad',
    description: 'Calendario especializado para contabilidad con vista de lista por defecto',
    icon: 'Calculator',
  },
  {
    id: 'contactos-prestadores',
    name: 'Contactos Prestadores',
    description: 'Directorio de contactos de prestadores',
    icon: 'Users',
  },
  {
    id: 'fopagos-contabilidad',
    name: 'Fopagos (Contabilidad)',
    description: 'Vista restringida de pagos con edición de doc pago',
    icon: 'CreditCard',
  },
  {
    id: 'informes',
    name: 'Informes',
    description: 'Generación y consulta de informes',
    icon: 'FileBarChart',
  },
  {
    id: 'informes-aprobados',
    name: 'Informes Aprobados',
    description: 'Lista de los informes confirmados desde Calendario Contabilidad, del más reciente al más antiguo',
    icon: 'FileCheck2',
  },
  {
    id: 'agenda-logistica',
    name: 'Agenda Logistica',
    description: 'Vista de solo lectura de agendas para el equipo de logística',
    icon: 'Truck',
  },
  {
    id: 'quejas-sugerencias',
    name: 'Quejas y sugerencias',
    description: 'Bandeja de quejas, sugerencias y felicitaciones de los prestadores, y editor de sus formularios',
    icon: 'MessagesSquare',
  },
  {
    id: 'admin-panel',
    name: 'Panel de Administración',
    description: 'Administración de permisos y usuarios',
    icon: 'Shield',
    isAdminOnly: true,
  },
];

export function getModuleIdFromName(name: string): ModuleId | null {
  return MODULE_NAME_TO_ID[name] || null;
}

export function getModuleNameFromId(id: ModuleId): string {
  return MODULE_ID_TO_NAME[id] || id;
}
