"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, storage } from '@/lib/firebase';
import { collection, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  UserPermission, 
  ModuleId, 
  ALL_MODULES, 
  PermissionLog,
  PermissionLogChange,
  ClaveMenu,
  getModuleNameFromId,
} from '@/types/permissions';
import { GRUPOS_MENU, MODULOS_SUELTOS, type GrupoMenu } from '@/lib/menu';
import { GRUPOS_MENU_UI, MODULE_ICONS } from '@/config/modules';
import type { LucideIcon } from 'lucide-react';
import {
  getAllUserPermissions,
  createUserPermission,
  updateUserPermission,
  deleteUserPermission,
  toggleUserActive,
  getPermissionLogs,
  getPermissionStats,
} from '@/services/permissions';
import { createUserAndSendInvite } from '@/services/userInvite';
import { usePermissions } from '@/contexts/PermissionsContext';
import { usePestanaUrl } from '@/hooks/usePestanaUrl';
import { useEstadoSesion } from '@/hooks/useEstadoSesion';
import { fetchPanel } from '@/lib/fetch-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Shield,
  ShieldCheck,
  Ban,
  ShieldX,
  Plus,
  Pencil,
  Trash2,
  Search,
  Users,
  Activity,
  RefreshCw,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  History,
  AlertTriangle,
  Save,
  UserPlus,
  Settings,
  BarChart3,
  Eye,
  EyeOff,
  Rocket,
  Lock,
  Loader2,
  Mail,
  Camera,
  Clock,
  CreditCard,
  Send,
  KeyRound,
  ArrowRight,
  ChevronsDown,
  UserCog,
} from 'lucide-react';

interface UserFormData {
  email: string;
  displayName: string;
  modules: ModuleId[];
  isAdmin: boolean;
  isActive: boolean;
  notes: string;
  sendInvite: boolean;
  photoURL: string;
  photoFile: File | null;
}

const initialFormData: UserFormData = {
  email: '',
  displayName: '',
  modules: ['dashboard'],
  isAdmin: false,
  isActive: true,
  notes: '',
  sendInvite: true,
  photoURL: '',
  photoFile: null,
};

const DELETE_CONFIRM_WORD = 'Elimin4R';

function formatLastSeen(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'hace un momento';
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `hace ${days} d`;
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

const ALL_MODULE_IDS: ModuleId[] = [
  'dashboard',
  'programacion-pagos',
  'cuentas-cobro',
  'cuentas-cobro-aprobacion',
  'cuentas-cobro-pagos',
  'control-pagos',
  'relatorias-actas',
  'contratos',
  'agendas-asesorias',
  'agenda-rh',
  'agendas-lectura',
  'calendario-contabilidad',
  'contactos-prestadores',
  'admin-panel',
  'fopagos-contabilidad',
  'informes',
];

interface BloquePermisos {
  clave: ClaveMenu;
  ids: ModuleId[];
  grupo: GrupoMenu | null;
}

const BLOQUES_PERMISOS: BloquePermisos[] = [
  ...MODULOS_SUELTOS.filter(id => id !== 'admin-panel').map(id => ({ clave: id, ids: [id], grupo: null })),
  ...GRUPOS_MENU.map(grupo => ({ clave: grupo.id, ids: grupo.modulos, grupo })),
];

const DEFINICION_MODULO = new Map(ALL_MODULES.map(m => [m.id, m]));

type NivelRelatorias = 'ninguno' | 'lectura' | 'edicion';

const NIVELES_RELATORIAS: { valor: NivelRelatorias; etiqueta: string; ids: ModuleId[] }[] = [
  { valor: 'ninguno', etiqueta: 'Sin acceso', ids: [] },
  { valor: 'lectura', etiqueta: 'Solo lectura', ids: ['relatorias-actas-readonly'] },
  { valor: 'edicion', etiqueta: 'Edición', ids: ['relatorias-actas'] },
];

const PERMISOS_COMPLETOS: ModuleId[] = [
  'dashboard',
  ...BLOQUES_PERMISOS.flatMap((bloque): ModuleId[] => {
    if (bloque.clave === 'grupo:cuentas-cobro') return ['cuentas-cobro'];
    if (bloque.clave === 'grupo:relatorias') return ['relatorias-actas'];
    return bloque.ids;
  }),
];

function cuentasDe(modules: ModuleId[]) {
  const completo = modules.includes('cuentas-cobro');
  return {
    aprobar: completo || modules.includes('cuentas-cobro-aprobacion'),
    pagar: completo || modules.includes('cuentas-cobro-pagos'),
  };
}

function idsCuentas(aprobar: boolean, pagar: boolean): ModuleId[] {
  if (aprobar && pagar) return ['cuentas-cobro'];
  if (aprobar) return ['cuentas-cobro-aprobacion'];
  if (pagar) return ['cuentas-cobro-pagos'];
  return [];
}

function nivelRelatoriasDe(modules: ModuleId[]): NivelRelatorias {
  if (modules.includes('relatorias-actas')) return 'edicion';
  if (modules.includes('relatorias-actas-readonly')) return 'lectura';
  return 'ninguno';
}

function reemplazarIds(modules: ModuleId[], quitar: ModuleId[], poner: ModuleId[]): ModuleId[] {
  return [...modules.filter(m => !quitar.includes(m)), ...poner];
}

function bloqueConAcceso(bloque: BloquePermisos, modules: ModuleId[]): boolean {
  return bloque.ids.some(id => modules.includes(id));
}

function bloqueCompleto(bloque: BloquePermisos, modules: ModuleId[]): boolean {
  if (bloque.clave === 'grupo:cuentas-cobro') {
    const { aprobar, pagar } = cuentasDe(modules);
    return aprobar && pagar;
  }
  if (bloque.clave === 'grupo:relatorias') return nivelRelatoriasDe(modules) === 'edicion';
  return bloque.ids.every(id => modules.includes(id));
}

function resumenCuentas(modules: ModuleId[]): string {
  const { aprobar, pagar } = cuentasDe(modules);
  if (aprobar && pagar) return 'Aprobar y pagar';
  if (aprobar) return 'Aprobar';
  if (pagar) return 'Pagar';
  return 'Sin acceso';
}

function opcionesDelBloque(bloque: BloquePermisos, modules: ModuleId[], getNombreMenu: (clave: ClaveMenu) => string): string {
  if (bloque.clave === 'grupo:cuentas-cobro') return resumenCuentas(modules);
  if (bloque.clave === 'grupo:relatorias') {
    return NIVELES_RELATORIAS.find(n => n.valor === nivelRelatoriasDe(modules))?.etiqueta ?? '';
  }
  if (!bloque.grupo) return '';
  return bloque.ids.filter(id => modules.includes(id)).map(id => getNombreMenu(id)).join(', ');
}

function bloquesOrdenados(getNombreMenu: (clave: ClaveMenu) => string): BloquePermisos[] {
  return [...BLOQUES_PERMISOS].sort((a, b) => getNombreMenu(a.clave).localeCompare(getNombreMenu(b.clave), 'es'));
}

export default function AdminPanel() {
  const [user] = useAuthState(auth);
  const { isAdmin, loading: permissionsLoading, refreshPermissions } = usePermissions();
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [setupError, setSetupError] = useState(false);

  const checkSetup = useCallback(async () => {
    try {
      setCheckingSetup(true);
      setSetupError(false);
      const response = await fetch('/api/permissions/setup');
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      setNeedsSetup(data.needsSetup === true);
    } catch (err) {
      console.error('Error checking setup:', err);
      setNeedsSetup(false);
      setSetupError(true);
    } finally {
      setCheckingSetup(false);
    }
  }, []);

  useEffect(() => {
    if (!permissionsLoading) {
      checkSetup();
    }
  }, [permissionsLoading, checkSetup]);

  const handleSetupComplete = async () => {
    await refreshPermissions();
    setNeedsSetup(false);
  };

  if (permissionsLoading || checkingSetup) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground">Cargando panel de administración...</p>
      </div>
    );
  }

  if (setupError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="bg-card border border-border rounded-xl p-8 max-w-md text-center shadow-sm">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <AlertTriangle className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">No se pudo cargar el panel</h2>
          <p className="text-sm text-muted-foreground mb-5">
            Hubo un problema de conexión con el servidor. Intente nuevamente en unos segundos.
          </p>
          <Button onClick={() => checkSetup()} className="cursor-pointer">
            <RefreshCw className="w-4 h-4 mr-2" />
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  if (needsSetup) {
    return <SetupWizard userEmail={user?.email || ''} userName={user?.displayName || ''} onComplete={handleSetupComplete} />;
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="bg-card border border-border rounded-xl p-8 max-w-md text-center shadow-lg">
          <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldX className="w-10 h-10 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-3">Acceso Denegado</h2>
          <p className="text-muted-foreground mb-4">
            Solo los administradores pueden acceder a este panel.
          </p>
          <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
            <Lock className="w-4 h-4 inline mr-2" />
            Contacte al administrador del sistema para solicitar acceso.
          </div>
        </div>
      </div>
    );
  }

  return <AdminPanelContent />;
}

interface SetupWizardProps {
  userEmail: string;
  userName: string;
  onComplete: () => void;
}

function SetupWizard({ userEmail, userName, onComplete }: SetupWizardProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleCreateAdmin = async () => {
    if (!userEmail) {
      setError('No se pudo obtener el correo del usuario actual');
      return;
    }

    try {
      setCreating(true);
      setError(null);

      const response = await fetch('/api/permissions/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: userEmail,
          displayName: userName || 'Administrador',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al crear administrador');
      }

      setSuccess(true);
      setTimeout(() => {
        onComplete();
      }, 2000);
    } catch (err: any) {
      console.error('Error creating admin:', err);
      setError(err.message || 'Error al crear el administrador');
    } finally {
      setCreating(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-8 max-w-md text-center">
          <Check className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">
            ¡Configuración completada!
          </h2>
          <p className="text-muted-foreground">
            Su cuenta ha sido configurada como administrador.
            Redirigiendo al panel...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
      <div className="bg-card border border-border rounded-xl p-8 max-w-lg shadow-lg">
        <div className="text-center mb-6">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Rocket className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Configuración Inicial
          </h1>
          <p className="text-muted-foreground">
            El sistema de permisos no tiene usuarios configurados.
            Configure su cuenta como administrador para comenzar.
          </p>
        </div>

        <div className="bg-muted/50 rounded-lg p-4 mb-6">
          <h3 className="font-medium text-foreground mb-2 flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Se creará un administrador con:
          </h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Correo: <strong className="text-foreground">{userEmail}</strong></li>
            <li>• Acceso a todos los módulos</li>
            <li>• Permisos de administración</li>
            <li>• Capacidad de gestionar otros usuarios</li>
          </ul>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg p-3 mb-4 flex items-center gap-2 text-sm">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <Button
          onClick={handleCreateAdmin}
          className="w-full"
          disabled={creating}
        >
          {creating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Configurando...
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4 mr-2" />
              Configurar como Administrador
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

const PESTANAS_ADMIN = ['users', 'logs', 'stats'] as const;

type FiltroUsuarios = 'todos' | 'activos' | 'inactivos' | 'admins';
type OrdenUsuarios = 'correo' | 'nombre' | 'conexion';

const LOGS_POR_CARGA = 50;

function convertirLogs(lista: any[] | undefined): PermissionLog[] {
  return (lista || []).map((l: any) => ({ ...l, timestamp: new Date(l.timestamp) }));
}

function AdminPanelContent() {
  const [user] = useAuthState(auth);
  const { getModuleLabel } = usePermissions();
  const [permissions, setPermissions] = useState<UserPermission[]>([]);
  const [logs, setLogs] = useState<PermissionLog[]>([]);
  const [stats, setStats] = useState<{
    totalUsers: number;
    activeUsers: number;
    adminUsers: number;
    activeAdmins: number;
    moduleStats: Record<ModuleId, number>;
  } | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useEstadoSesion('admin:busqueda', '');
  const [activeTab, setActiveTab] = usePestanaUrl('sub', PESTANAS_ADMIN, 'users');
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPermission | null>(null);
  const [formData, setFormData] = useState<UserFormData>(initialFormData);
  const [expandedUser, setExpandedUser] = useEstadoSesion<string | null>('admin:usuarioAbierto', null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [hayMasLogs, setHayMasLogs] = useState(false);
  const [cargandoMasLogs, setCargandoMasLogs] = useState(false);
  const [busquedaHistorial, setBusquedaHistorial] = useEstadoSesion('admin:historial:busqueda', '');
  const [filtroUsuarios, setFiltroUsuarios] = useEstadoSesion<FiltroUsuarios>('admin:filtroUsuarios', 'todos');
  const [ordenUsuarios, setOrdenUsuarios] = useEstadoSesion<OrdenUsuarios>('admin:ordenUsuarios', 'correo');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [permissionsRes, logsRes] = await Promise.all([
        fetch('/api/permissions/users'),
        fetchPanel(`/api/permissions/logs?limit=${LOGS_POR_CARGA}`),
      ]);

      const permissionsData = await permissionsRes.json();
      const logsData = await logsRes.json();

      const perms = (permissionsData.permissions || []).map((p: any) => ({
        ...p,
        createdAt: new Date(p.createdAt),
        updatedAt: new Date(p.updatedAt),
        lastSeenAt: p.lastSeenAt ? new Date(p.lastSeenAt) : null,
      }));

      const logsList = convertirLogs(logsData.logs);

      setPermissions(perms);
      setLogs(logsList);
      setHayMasLogs(logsList.length === LOGS_POR_CARGA);
      
      const moduleStats: Record<string, number> = {};
      ALL_MODULES.forEach(m => { moduleStats[m.id] = 0; });
      let activeUsers = 0;
      let adminUsers = 0;
      let activeAdmins = 0;
      perms.forEach((p: any) => {
        if (p.isAdmin) adminUsers++;
        if (!p.isActive) return;
        activeUsers++;
        if (p.isAdmin) activeAdmins++;
        const userModules: string[] = p.isAdmin ? ALL_MODULES.map(m => m.id) : (p.modules || []);
        new Set(userModules).forEach(m => {
          if (moduleStats[m] !== undefined) moduleStats[m]++;
        });
      });
      setStats({
        totalUsers: perms.length,
        activeUsers,
        adminUsers,
        activeAdmins,
        moduleStats: moduleStats as Record<ModuleId, number>,
      });
    } catch (err) {
      console.error('Error loading admin data:', err);
      setError('Error al cargar los datos. Intente nuevamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cargarMasLogs = async () => {
    const ultimo = logs[logs.length - 1];
    if (!ultimo || cargandoMasLogs) return;
    try {
      setCargandoMasLogs(true);
      const res = await fetchPanel(`/api/permissions/logs?limit=${LOGS_POR_CARGA}&before=${encodeURIComponent(new Date(ultimo.timestamp).toISOString())}`);
      if (!res.ok) throw new Error(String(res.status));
      const nuevos = convertirLogs((await res.json()).logs);
      setLogs(prev => [...prev, ...nuevos.filter(n => !prev.some(p => p.id === n.id))]);
      setHayMasLogs(nuevos.length === LOGS_POR_CARGA);
    } catch (err) {
      console.error('Error loading more logs:', err);
      setError('No se pudieron cargar más registros. Intente nuevamente.');
    } finally {
      setCargandoMasLogs(false);
    }
  };

  const verHistorialDe = (email: string) => {
    setBusquedaHistorial(email);
    setActiveTab('logs');
  };

  const filtrarUsuarios = (filtro: FiltroUsuarios) => {
    setFiltroUsuarios(filtroUsuarios === filtro ? 'todos' : filtro);
    setActiveTab('users');
  };

  const filteredPermissions = permissions
    .filter(p =>
      p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.notes?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter(p =>
      filtroUsuarios === 'activos' ? p.isActive
        : filtroUsuarios === 'inactivos' ? !p.isActive
        : filtroUsuarios === 'admins' ? p.isAdmin
        : true
    )
    .sort((a, b) =>
      ordenUsuarios === 'nombre'
        ? (a.displayName || a.email).localeCompare(b.displayName || b.email, 'es', { sensitivity: 'base' })
        : ordenUsuarios === 'conexion'
          ? (b.lastSeenAt?.getTime() ?? 0) - (a.lastSeenAt?.getTime() ?? 0)
          : a.email.localeCompare(b.email)
    );

  const handleOpenForm = (userToEdit?: UserPermission) => {
    if (userToEdit) {
      setEditingUser(userToEdit);
      setFormData({
        email: userToEdit.email,
        displayName: userToEdit.displayName || '',
        modules: userToEdit.modules,
        isAdmin: userToEdit.isAdmin,
        isActive: userToEdit.isActive,
        notes: userToEdit.notes || '',
        sendInvite: false,
        photoURL: userToEdit.photoURL || '',
        photoFile: null,
      });
    } else {
      setEditingUser(null);
      setFormData(initialFormData);
    }
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingUser(null);
    setFormData(initialFormData);
  };

  const handleModulesChange = (cambio: (modules: ModuleId[]) => ModuleId[]) => {
    setFormData(prev => ({
      ...prev,
      modules: cambio(prev.modules),
    }));
  };

  const handleSelectAllModules = () => {
    setFormData(prev => ({
      ...prev,
      modules: PERMISOS_COMPLETOS,
    }));
  };

  const handleDeselectAllModules = () => {
    setFormData(prev => ({
      ...prev,
      modules: ['dashboard'],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user?.email) {
      setError('No se pudo identificar al usuario actual');
      return;
    }

    if (!formData.email.trim()) {
      setError('El correo electrónico es requerido');
      return;
    }

    const modules: ModuleId[] = formData.modules.includes('dashboard')
      ? formData.modules
      : ['dashboard', ...formData.modules];

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      let photoURL = formData.photoURL || null;
      if (formData.photoFile) {
        try {
          const fileExt = formData.photoFile.name.split('.').pop();
          const path = `user-photos/${formData.email.toLowerCase().trim()}.${fileExt}`;
          const storageRef = ref(storage, path);
          await uploadBytes(storageRef, formData.photoFile);
          photoURL = await getDownloadURL(storageRef);
        } catch (uploadError: any) {
          console.error('[Upload] Error subiendo foto:', uploadError);
          throw new Error(`Error al subir la foto: ${uploadError.message}`);
        }
      }

      if (editingUser?.id) {
        const response = await fetch('/api/permissions/users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingUser.id,
            displayName: formData.displayName || null,
            modules,
            isAdmin: formData.isAdmin,
            isActive: formData.isActive,
            photoURL,
            notes: formData.notes || null,
            updatedBy: user.email,
            targetEmail: editingUser.email,
          }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al actualizar');
        setSuccess(`Permisos de ${formData.email} actualizados correctamente`);
      } else {
        const emailToCreate = formData.email.toLowerCase().trim();
        
        if (formData.sendInvite) {
          const inviteResult = await createUserAndSendInvite(emailToCreate);
          
          if (!inviteResult.success) {
            throw new Error(inviteResult.error || 'Error al crear usuario');
          }
          
          const response = await fetch('/api/permissions/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: emailToCreate,
              displayName: formData.displayName || null,
              modules,
              isAdmin: formData.isAdmin,
              isActive: formData.isActive,
              photoURL,
              createdBy: user.email,
              notes: formData.notes || null,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Error al crear permisos');

          if (inviteResult.userCreated) {
            setSuccess(`Usuario creado y correo de invitación enviado a ${emailToCreate}`);
          } else {
            setSuccess(`El usuario ya existía. Se envió correo de recuperación a ${emailToCreate}`);
          }
        } else {
          const response = await fetch('/api/permissions/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: emailToCreate,
              displayName: formData.displayName || null,
              modules,
              isAdmin: formData.isAdmin,
              isActive: formData.isActive,
              photoURL,
              createdBy: user.email,
              notes: formData.notes || null,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Error al crear');
          setSuccess(`Permisos creados para ${emailToCreate}`);
        }
      }

      handleCloseForm();
      await loadData();
    } catch (err: any) {
      console.error('Error saving permissions:', err);
      setError(err.message || 'Error al guardar los permisos');
    } finally {
      setSaving(false);
    }
  };

  const [deletePasswordModal, setDeletePasswordModal] = useState<UserPermission | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePasswordError, setDeletePasswordError] = useState('');

  const handleDelete = async (permission: UserPermission) => {
    if (!user?.email || !permission.id) return;

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(
        `/api/permissions/users?id=${permission.id}&deletedBy=${encodeURIComponent(user.email)}&email=${encodeURIComponent(permission.email)}`,
        { method: 'DELETE' }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Error al eliminar');

      setSuccess(`Permisos de ${permission.email} eliminados`);
      setDeleteConfirm(null);
      setDeletePasswordModal(null);
      setDeletePassword('');
      setDeletePasswordError('');
      await loadData();
    } catch (err: any) {
      console.error('Error deleting permissions:', err);
      setError(err.message || 'Error al eliminar los permisos');
    } finally {
      setSaving(false);
    }
  };

  const deleteWordMatches = deletePassword.trim() === DELETE_CONFIRM_WORD;

  const handleDeleteWithPassword = () => {
    if (deleteWordMatches) {
      if (deletePasswordModal) {
        handleDelete(deletePasswordModal);
      }
    } else {
      setDeletePasswordError(`Escribe exactamente "${DELETE_CONFIRM_WORD}" para confirmar.`);
    }
  };

  const handleToggleActive = async (permission: UserPermission) => {
    if (!user?.email || !permission.id) return;

    try {
      setSaving(true);
      setError(null);
      
      const response = await fetch('/api/permissions/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: permission.id,
          isActive: !permission.isActive,
          updatedBy: user.email,
          targetEmail: permission.email,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Error al actualizar');
      
      setSuccess(`Usuario ${permission.isActive ? 'desactivado' : 'activado'}`);
      await loadData();
    } catch (err: any) {
      console.error('Error toggling user:', err);
      setError(err.message || 'Error al cambiar estado del usuario');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPasswordReset = async (permission: UserPermission) => {
    if (!user?.email) return;

    try {
      setSaving(true);
      setError(null);
      
      const response = await fetch('/api/permissions/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: permission.email,
          performedBy: user.email,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Error al enviar correo');
      
      setSuccess(`Correo de restablecimiento enviado a ${permission.email}`);
    } catch (err: any) {
      console.error('Error sending password reset:', err);
      setError(err.message || 'Error al enviar el correo de restablecimiento');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <RefreshCw className="w-10 h-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground">Cargando panel de administración...</p>
      </div>
    );
  }

  const totalUsers = stats?.totalUsers ?? permissions.length;
  const activeCount = stats?.activeUsers ?? permissions.filter(p => p.isActive).length;
  const adminCount = stats?.adminUsers ?? permissions.filter(p => p.isAdmin).length;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-card">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full bg-primary/5 blur-3xl pointer-events-none" />

        <div className="relative p-4 md:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="grid grid-cols-4 gap-3 flex-1 lg:max-w-3xl movil:grid-cols-2">
              {[
                { filtro: 'todos' as const, label: 'Usuarios', value: totalUsers, detail: 'registrados', icon: Users, tone: 'text-foreground', box: 'border-border/60 bg-card/70', iconBox: 'bg-muted text-muted-foreground' },
                { filtro: 'activos' as const, label: 'Activos', value: activeCount, detail: totalUsers ? `${Math.round((activeCount / totalUsers) * 100)} % del total` : 'sin usuarios', icon: Activity, tone: 'text-emerald-600 dark:text-emerald-400', box: 'border-emerald-500/20 bg-emerald-500/5', iconBox: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
                { filtro: 'inactivos' as const, label: 'Inactivos', value: totalUsers - activeCount, detail: 'sin acceso', icon: Ban, tone: 'text-amber-600 dark:text-amber-400', box: 'border-amber-500/20 bg-amber-500/5', iconBox: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
                { filtro: 'admins' as const, label: 'Admins', value: adminCount, detail: 'acceso total', icon: ShieldCheck, tone: 'text-primary', box: 'border-primary/20 bg-primary/5', iconBox: 'bg-primary/10 text-primary' },
              ].map(({ filtro, label, value, detail, icon: Icon, tone, box, iconBox }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => filtrarUsuarios(filtro)}
                  aria-pressed={activeTab === 'users' && filtroUsuarios === filtro}
                  title={filtro === 'todos' ? 'Ver todos los usuarios' : `Ver solo ${label.toLowerCase()}`}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left cursor-pointer transition-all hover:shadow-sm hover:-translate-y-px pointer-coarse:min-h-11 ${box} ${activeTab === 'users' && filtroUsuarios === filtro && filtro !== 'todos' ? 'ring-2 ring-primary/40' : ''}`}
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBox}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className={`text-2xl font-bold leading-none tabular-nums ${tone}`}>{value}</span>
                      <span className="text-xs font-medium text-muted-foreground truncate">{label}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground truncate">{detail}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                onClick={() => loadData()}
                variant="outline"
                size="sm"
                disabled={loading}
                className='cursor-pointer'
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Actualizar
              </Button>
              <Button
                onClick={() => handleOpenForm()}
                size="sm"
                className='cursor-pointer shadow-sm'
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Nuevo Usuario
              </Button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-xl p-4 flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="w-8 h-8 rounded-lg bg-destructive/15 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <p className="text-sm font-medium">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-destructive/60 hover:text-destructive transition-colors flex-shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl p-4 flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center flex-shrink-0">
            <Check className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <p className="text-sm font-medium">{success}</p>
          </div>
          <button
            onClick={() => setSuccess(null)}
            className="text-emerald-600/60 hover:text-emerald-600 dark:text-emerald-400/60 dark:hover:text-emerald-400 transition-colors flex-shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border bg-muted/40 w-full sm:w-auto overflow-x-auto">
        {([
          { id: 'users', label: 'Usuarios', icon: Users, count: permissions.length },
          { id: 'logs', label: 'Historial', icon: History, count: logs.length },
          { id: 'stats', label: 'Estadísticas', icon: BarChart3, count: null },
        ] as const).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer whitespace-nowrap pointer-coarse:min-h-11 ${
                isActive
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card/50 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={`text-xs px-1.5 py-0.5 rounded-md ${
                  isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'users' && (
        <UsersTab
          permissions={filteredPermissions}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          expandedUser={expandedUser}
          setExpandedUser={setExpandedUser}
          deleteConfirm={deleteConfirm}
          setDeleteConfirm={setDeleteConfirm}
          handleOpenForm={handleOpenForm}
          handleDelete={handleDelete}
          handleToggleActive={handleToggleActive}
          handleSendPasswordReset={handleSendPasswordReset}
          onRequestDelete={(perm) => { setDeletePasswordModal(perm); setDeletePassword(''); setDeletePasswordError(''); }}
          onVerHistorial={verHistorialDe}
          filtro={filtroUsuarios}
          setFiltro={setFiltroUsuarios}
          orden={ordenUsuarios}
          setOrden={setOrdenUsuarios}
          saving={saving}
        />
      )}

      {activeTab === 'logs' && (
        <LogsTab
          logs={logs}
          permissions={permissions}
          busqueda={busquedaHistorial}
          setBusqueda={setBusquedaHistorial}
          hayMas={hayMasLogs}
          cargandoMas={cargandoMasLogs}
          onCargarMas={cargarMasLogs}
        />
      )}

      {activeTab === 'stats' && stats && (
        <StatsTab stats={stats} />
      )}

      {showForm && (
        <UserFormModal
          formData={formData}
          setFormData={setFormData}
          editingUser={editingUser}
          handleSubmit={handleSubmit}
          handleCloseForm={handleCloseForm}
          handleModulesChange={handleModulesChange}
          handleSelectAllModules={handleSelectAllModules}
          handleDeselectAllModules={handleDeselectAllModules}
          saving={saving}
        />
      )}

      {deletePasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 hoja:p-0">
          <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md hoja:flex hoja:flex-col hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0">
            <div className="p-6 border-b border-border movil-md:p-4">
              <h2 className="text-lg font-semibold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Eliminar usuario
              </h2>
            </div>
            <div className="p-6 space-y-4 hoja:flex-1 hoja:min-h-0 hoja:overflow-y-auto movil-md:p-4">
              <p className="text-sm text-muted-foreground">
                Estás a punto de eliminar los permisos de <span className="font-semibold text-foreground">{deletePasswordModal.displayName || deletePasswordModal.email}</span>.
                Esta acción no se puede deshacer.
              </p>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Escribe la palabra "{DELETE_CONFIRM_WORD}" para que puedas borrar efectivamente
                </label>
                <Input
                  type="text"
                  value={deletePassword}
                  onChange={(e) => { setDeletePassword(e.target.value); setDeletePasswordError(''); }}
                  placeholder={DELETE_CONFIRM_WORD}
                  onKeyDown={(e) => { if (e.key === 'Enter' && deleteWordMatches) handleDeleteWithPassword(); }}
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                />
              </div>
              {deletePasswordError && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-destructive flex-shrink-0" />
                  <p className="text-sm text-destructive">{deletePasswordError}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 p-6 pt-0 movil-md:p-4 movil-md:pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                variant="outline"
                onClick={() => { setDeletePasswordModal(null); setDeletePassword(''); setDeletePasswordError(''); }}
                disabled={saving}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteWithPassword}
                disabled={saving || !deleteWordMatches}
                className="cursor-pointer"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Eliminando...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Eliminar
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface UsersTabProps {
  permissions: UserPermission[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  expandedUser: string | null;
  setExpandedUser: (id: string | null) => void;
  deleteConfirm: string | null;
  setDeleteConfirm: (id: string | null) => void;
  handleOpenForm: (user?: UserPermission) => void;
  handleDelete: (user: UserPermission) => void;
  handleToggleActive: (user: UserPermission) => void;
  handleSendPasswordReset: (user: UserPermission) => void;
  onRequestDelete: (user: UserPermission) => void;
  onVerHistorial: (email: string) => void;
  filtro: FiltroUsuarios;
  setFiltro: (f: FiltroUsuarios) => void;
  orden: OrdenUsuarios;
  setOrden: (o: OrdenUsuarios) => void;
  saving: boolean;
}

const ETIQUETAS_FILTRO: Record<FiltroUsuarios, string> = {
  todos: 'Todos',
  activos: 'Activos',
  inactivos: 'Inactivos',
  admins: 'Admins',
};

function UsersTab({
  permissions,
  searchQuery,
  setSearchQuery,
  expandedUser,
  setExpandedUser,
  deleteConfirm,
  setDeleteConfirm,
  handleOpenForm,
  handleDelete,
  handleToggleActive,
  handleSendPasswordReset,
  onRequestDelete,
  onVerHistorial,
  filtro,
  setFiltro,
  orden,
  setOrden,
  saving,
}: UsersTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Buscar por correo, nombre o notas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-10 h-11 rounded-xl"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 movil:flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl border border-border bg-muted/40 overflow-x-auto [scrollbar-width:none]">
            {(Object.keys(ETIQUETAS_FILTRO) as FiltroUsuarios[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltro(f)}
                aria-pressed={filtro === f}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors pointer-coarse:min-h-11 ${filtro === f ? 'bg-card text-foreground shadow-sm border border-border' : 'text-muted-foreground hover:text-foreground border border-transparent'}`}
              >
                {ETIQUETAS_FILTRO[f]}
              </button>
            ))}
          </div>
          <select
            value={orden}
            onChange={(e) => setOrden(e.target.value as OrdenUsuarios)}
            aria-label="Ordenar usuarios"
            className="h-11 rounded-xl border border-input bg-card px-3 text-sm text-foreground cursor-pointer movil:flex-1"
          >
            <option value="correo">Orden: correo</option>
            <option value="nombre">Orden: nombre</option>
            <option value="conexion">Orden: última conexión</option>
          </select>
        </div>
        {(searchQuery || filtro !== 'todos') && (
          <div className="text-xs text-muted-foreground px-3 py-2 rounded-lg bg-muted/50 border border-border whitespace-nowrap">
            <span className="font-semibold text-foreground">{permissions.length}</span> resultado{permissions.length !== 1 && 's'}
          </div>
        )}
      </div>

      {permissions.length === 0 ? (
        <div className="text-center py-16 bg-card border border-dashed border-border rounded-2xl">
          <div className="w-16 h-16 rounded-2xl bg-muted/60 flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground mb-1">
            {searchQuery || filtro !== 'todos' ? 'Sin coincidencias' : 'Aún no hay usuarios'}
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            {searchQuery || filtro !== 'todos'
              ? `No hay usuarios ${filtro !== 'todos' ? `en «${ETIQUETAS_FILTRO[filtro]}»` : ''}${searchQuery ? ` que coincidan con "${searchQuery}"` : ''}. Pruebe con otro filtro.`
              : 'Empiece agregando el primer usuario para asignar permisos de acceso.'}
          </p>
          {!searchQuery && filtro === 'todos' && (
            <Button onClick={() => handleOpenForm()} className="mt-5 cursor-pointer" size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Agregar primer usuario
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {permissions.map((permission) => (
            <UserCard
              key={permission.id}
              permission={permission}
              isExpanded={expandedUser === permission.id}
              isDeleteConfirm={deleteConfirm === permission.id}
              onToggleExpand={() => setExpandedUser(
                expandedUser === permission.id ? null : permission.id!
              )}
              onEdit={() => handleOpenForm(permission)}
              onDelete={() => handleDelete(permission)}
              onToggleActive={() => handleToggleActive(permission)}
              onSendPasswordReset={() => handleSendPasswordReset(permission)}
              onDeleteConfirm={() => onRequestDelete(permission)}
              onVerHistorial={() => onVerHistorial(permission.email)}
              onCancelDelete={() => setDeleteConfirm(null)}
              saving={saving}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface UserCardProps {
  permission: UserPermission;
  isExpanded: boolean;
  isDeleteConfirm: boolean;
  onToggleExpand: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
  onSendPasswordReset: () => void;
  onDeleteConfirm: () => void;
  onCancelDelete: () => void;
  onVerHistorial: () => void;
  saving: boolean;
}

function UserCard({
  permission,
  isExpanded,
  isDeleteConfirm,
  onToggleExpand,
  onEdit,
  onDelete,
  onToggleActive,
  onSendPasswordReset,
  onDeleteConfirm,
  onCancelDelete,
  onVerHistorial,
  saving,
}: UserCardProps) {
  const { getNombreMenu } = usePermissions();
  const displayName = permission.displayName || permission.email.split('@')[0];
  const initials = (permission.displayName || permission.email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(s => s.charAt(0).toUpperCase())
    .join('') || permission.email.charAt(0).toUpperCase();
  const userBlocks = bloquesOrdenados(getNombreMenu).filter(bloque => bloqueConAcceso(bloque, permission.modules));
  const moduleCount = permission.isAdmin ? 'Todos' : userBlocks.length;

  return (
    <div className={`group bg-card border rounded-xl overflow-hidden transition-all duration-200 ${
      permission.isActive
        ? 'border-border hover:border-primary/30 hover:shadow-md'
        : 'border-destructive/20 bg-destructive/[0.02]'
    } ${isExpanded ? 'ring-1 ring-primary/20 border-primary/30 shadow-sm' : ''}`}>
      <div
        className="p-4 flex items-center justify-between cursor-pointer transition-colors"
        onClick={onToggleExpand}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative flex-shrink-0">
            {permission.photoURL ? (
              <img
                src={permission.photoURL}
                alt={displayName}
                className="w-11 h-11 rounded-xl object-cover border border-border"
              />
            ) : (
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-sm font-semibold ${
                permission.isAdmin
                  ? 'bg-gradient-to-br from-primary to-primary/80 text-primary-foreground'
                  : 'bg-gradient-to-br from-muted to-muted/50 text-muted-foreground border border-border'
              }`}>
                {permission.isAdmin ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  initials
                )}
              </div>
            )}
            <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-card ${
              permission.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/40'
            }`} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-foreground truncate">
                {displayName}
              </span>
              {permission.isAdmin && (
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-md border border-primary/20">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  Admin
                </span>
              )}
              {!permission.isActive && (
                <span className="text-[10px] uppercase tracking-wide font-semibold bg-destructive/10 text-destructive px-2 py-0.5 rounded-md border border-destructive/20">
                  Inactivo
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{permission.email}</p>
            <p
              className="text-[11px] text-muted-foreground/80 mt-0.5 flex items-center gap-1 min-w-0"
              title={permission.lastSeenAt
                ? permission.lastSeenAt.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
                : 'Nunca ha iniciado sesión'}
            >
              <Clock className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">
                {permission.lastSeenAt
                  ? `Última conexión ${formatLastSeen(permission.lastSeenAt)}`
                  : 'Sin conexiones registradas'}
              </span>
            </p>
            {permission.lastSeenAt && (
              <p className="hidden pointer-coarse:block text-[11px] text-muted-foreground/80 mt-0.5 truncate">
                {permission.lastSeenAt.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md bg-muted/50 border border-border text-muted-foreground">
            <Settings className="w-3 h-3" />
            <span className="font-medium text-foreground">{moduleCount}</span>
            <span>{typeof moduleCount === 'number' && moduleCount === 1 ? 'módulo' : 'módulos'}</span>
          </div>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all pointer-coarse:w-11 pointer-coarse:h-11 ${
            isExpanded ? 'bg-primary/10 text-primary rotate-180' : 'text-muted-foreground group-hover:bg-muted'
          }`}>
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-border bg-muted/20 px-4 pt-4 pb-4 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">Módulos habilitados</h4>
              {!permission.isAdmin && userBlocks.length > 0 && (
                <span className="text-xs text-muted-foreground">· {userBlocks.length}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {permission.isAdmin ? (
                <span className="inline-flex items-center gap-1.5 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-md border border-primary/20 font-medium">
                  <ShieldCheck className="w-3 h-3" />
                  Acceso total (administrador)
                </span>
              ) : userBlocks.length === 0 ? (
                <span className="text-xs text-muted-foreground italic px-2 py-1">
                  Sin módulos asignados
                </span>
              ) : (
                userBlocks.map((bloque) => {
                  const opciones = opcionesDelBloque(bloque, permission.modules, getNombreMenu);
                  return (
                    <span
                      key={bloque.clave}
                      className="text-xs bg-card border border-border text-foreground px-2.5 py-1 rounded-md hover:border-primary/30 transition-colors"
                    >
                      {getNombreMenu(bloque.clave)}
                      {opciones && <span className="text-muted-foreground"> · {opciones}</span>}
                    </span>
                  );
                })
              )}
            </div>
          </div>

          {permission.notes && (
            <div className="mb-4 p-3 rounded-lg bg-card border border-border">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-1">Notas</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{permission.notes}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mb-4 pb-4 border-b border-border/60">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-muted-foreground/60" />
              Creado el {permission.createdAt.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-muted-foreground/60" />
              Actualizado el {permission.updatedAt.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-muted-foreground/60" />
              por <span className="text-foreground font-medium">{permission.createdBy}</span>
            </span>
          </div>

          {isDeleteConfirm ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
              <span className="text-sm text-foreground flex-1">
                ¿Eliminar permisos de <span className="font-semibold">{permission.email}</span>?
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(e) => { e.stopPropagation(); onCancelDelete(); }}
                  disabled={saving}
                  className='cursor-pointer'
                >
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={(e) => { e.stopPropagation(); onDelete(); }}
                  disabled={saving}
                  className='cursor-pointer'
                >
                  {saving ? 'Eliminando...' : 'Confirmar'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="default"
                size="sm"
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                disabled={saving}
                className='cursor-pointer'
              >
                <Pencil className="w-3.5 h-3.5 mr-1.5" />
                Editar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => { e.stopPropagation(); onToggleActive(); }}
                disabled={saving}
                className='cursor-pointer'
              >
                {permission.isActive ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                    Desactivar
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 mr-1.5" />
                    Activar
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => { e.stopPropagation(); onSendPasswordReset(); }}
                disabled={saving}
                className='cursor-pointer text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 border-blue-500/30 hover:bg-blue-500/10'
                title="Enviar correo de restablecimiento de contraseña"
              >
                <Mail className="w-3.5 h-3.5 mr-1.5" />
                Restablecer contraseña
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => { e.stopPropagation(); onVerHistorial(); }}
                className='cursor-pointer'
              >
                <History className="w-3.5 h-3.5 mr-1.5" />
                Ver historial
              </Button>
              <div className="flex-1" />
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer"
                onClick={(e) => { e.stopPropagation(); onDeleteConfirm(); }}
                disabled={saving}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Eliminar
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface LogsTabProps {
  logs: PermissionLog[];
  permissions: UserPermission[];
  busqueda: string;
  setBusqueda: (q: string) => void;
  hayMas: boolean;
  cargandoMas: boolean;
  onCargarMas: () => void;
}

const ESTILOS_LOG: Record<string, { icon: LucideIcon; label: string; color: string }> = {
  create: { icon: UserPlus, label: 'Creación', color: 'bg-green-500/10 text-green-600 dark:text-green-400' },
  update: { icon: Pencil, label: 'Cambio', color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  delete: { icon: Trash2, label: 'Eliminación', color: 'bg-destructive/10 text-destructive' },
  invite: { icon: Mail, label: 'Invitación', color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  resend_invite: { icon: Send, label: 'Reenvío de invitación', color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  password_reset: { icon: KeyRound, label: 'Contraseña', color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400' },
  module_access: { icon: Check, label: 'Acceso', color: 'bg-green-500/10 text-green-600 dark:text-green-400' },
  module_denied: { icon: X, label: 'Denegado', color: 'bg-destructive/10 text-destructive' },
};

const FILTROS_LOG = [
  { id: 'todos', label: 'Todos', acciones: [] as string[] },
  { id: 'cambios', label: 'Cambios', acciones: ['update'] },
  { id: 'creacion', label: 'Creación', acciones: ['create'] },
  { id: 'invitacion', label: 'Invitación', acciones: ['invite', 'resend_invite'] },
  { id: 'contrasena', label: 'Contraseña', acciones: ['password_reset'] },
  { id: 'eliminacion', label: 'Eliminación', acciones: ['delete'] },
];

const CAMPOS_EN_LINEA = ['isActive', 'isAdmin'];

function estiloLog(action: string) {
  return ESTILOS_LOG[action] || { icon: Activity, label: action, color: 'bg-muted text-muted-foreground' };
}

function listaModulos(valor: string): string[] {
  return valor && valor !== '(vacío)' ? valor.split(', ').filter(Boolean) : [];
}

function diferenciaModulos(cambio: PermissionLogChange) {
  const antes = listaModulos(cambio.from);
  const despues = listaModulos(cambio.to);
  return {
    agregados: despues.filter(m => !antes.includes(m)),
    quitados: antes.filter(m => !despues.includes(m)),
  };
}

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

function resumenLog(log: PermissionLog): string {
  const cambios = log.changes || [];
  if (log.action !== 'update' || cambios.length === 0) {
    return (log.details || '').replace('Admin: true', 'Admin: sí').replace('Admin: false', 'Admin: no');
  }
  return cambios.map((c) => {
    if (c.field === 'modules') {
      const { agregados, quitados } = diferenciaModulos(c);
      const partes = [
        agregados.length ? `dio acceso a ${plural(agregados.length, 'módulo', 'módulos')}` : '',
        quitados.length ? `quitó ${plural(quitados.length, 'módulo', 'módulos')}` : '',
      ].filter(Boolean);
      return partes.length ? partes.join(' y ') : 'reorganizó los módulos';
    }
    if (c.field === 'isActive') return c.to === 'Activo' ? 'activó la cuenta' : 'desactivó la cuenta';
    if (c.field === 'isAdmin') return c.to === 'Sí' ? 'lo hizo administrador' : 'le quitó el rol de administrador';
    return `cambió ${c.label.toLowerCase()}`;
  }).join(' · ').replace(/^./, (l) => l.toUpperCase());
}

function etiquetaDia(fecha: Date): string {
  const hoy = new Date();
  const ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  const larga = fecha.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(fecha.getFullYear() !== hoy.getFullYear() ? { year: 'numeric' as const } : {}),
  });
  if (fecha.toDateString() === hoy.toDateString()) return `Hoy · ${larga}`;
  if (fecha.toDateString() === ayer.toDateString()) return `Ayer · ${larga}`;
  return larga;
}

function haceCuanto(fecha: Date): string {
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'Hace un momento';
  if (minutos < 60) return `Hace ${minutos} min`;
  if (minutos < 1440) return `Hace ${Math.floor(minutos / 60)} h`;
  return '';
}

function ValorCambio({ campo, valor, antes }: { campo: string; valor: string; antes: boolean }) {
  const positivo = campo === 'isActive' ? valor === 'Activo' : campo === 'isAdmin' ? valor === 'Sí' : !antes;
  const texto = campo === 'isAdmin' ? (valor === 'Sí' ? 'Admin' : 'No admin') : valor;
  return (
    <span className={`text-xs px-2 py-0.5 rounded-md border ${
      positivo
        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
        : 'bg-destructive/10 text-destructive border-destructive/20'
    }`}>
      {texto}
    </span>
  );
}

function LogsTab({ logs, permissions, busqueda, setBusqueda, hayMas, cargandoMas, onCargarMas }: LogsTabProps) {
  const [expandedLog, setExpandedLog] = useEstadoSesion<string | null>('admin:historial:abierto', null);
  const [tipo, setTipo] = useEstadoSesion('admin:historial:tipo', 'todos');
  const [autor, setAutor] = useEstadoSesion('admin:historial:autor', '');

  const nombres = new Map(permissions.map(p => [p.email.toLowerCase(), p.displayName || '']));
  const nombreDe = (email: string) => nombres.get((email || '').toLowerCase()) || (email || '').split('@')[0];
  const autores = [...new Set(logs.map(l => l.performedBy).filter(Boolean))].sort();
  const accionesTipo = FILTROS_LOG.find(f => f.id === tipo)?.acciones || [];
  const q = busqueda.trim().toLowerCase();

  const filtrados = logs.filter((log) =>
    (accionesTipo.length === 0 || accionesTipo.includes(log.action)) &&
    (!autor || log.performedBy === autor) &&
    (!q || [log.targetEmail, nombreDe(log.targetEmail), log.performedBy, nombreDe(log.performedBy), log.details]
      .some(v => (v || '').toLowerCase().includes(q)))
  );

  const grupos: { dia: string; items: PermissionLog[] }[] = [];
  filtrados.forEach((log) => {
    const dia = etiquetaDia(new Date(log.timestamp));
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.dia === dia) ultimo.items.push(log);
    else grupos.push({ dia, items: [log] });
  });

  const hayFiltros = !!q || tipo !== 'todos' || !!autor;
  const limpiarFiltros = () => { setBusqueda(''); setTipo('todos'); setAutor(''); };

  if (logs.length === 0) {
    return (
      <div className="text-center py-16 bg-card border border-dashed border-border rounded-2xl">
        <div className="w-16 h-16 rounded-2xl bg-muted/60 flex items-center justify-center mx-auto mb-4">
          <History className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="text-base font-semibold text-foreground mb-1">Sin registros</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Aquí aparecerá el historial de cambios sobre usuarios y permisos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
        <div className="relative flex-1 xl:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Buscar en el historial..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-10 pr-10 h-11 rounded-xl"
          />
          {busqueda && (
            <button
              onClick={() => setBusqueda('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] movil-md:-mx-1 movil-md:px-1">
          {FILTROS_LOG.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTipo(f.id)}
              aria-pressed={tipo === f.id}
              className={`whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors pointer-coarse:min-h-11 ${
                tipo === f.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative xl:ml-auto">
          <UserCog className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <select
            value={autor}
            onChange={(e) => setAutor(e.target.value)}
            aria-label="Hecho por"
            className="h-11 w-full xl:w-auto rounded-xl border border-input bg-card pl-9 pr-3 text-sm text-foreground cursor-pointer"
          >
            <option value="">Hecho por: cualquiera</option>
            {autores.map((a) => (
              <option key={a} value={a}>Hecho por: {nombreDe(a)}</option>
            ))}
          </select>
        </div>
      </div>

      {filtrados.length === 0 ? (
        <div className="text-center py-12 bg-card border border-dashed border-border rounded-2xl">
          <h3 className="text-base font-semibold text-foreground mb-1">Sin coincidencias</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Ningún registro cargado cumple los filtros.{hayMas ? ' Puede cargar registros más antiguos abajo.' : ''}
          </p>
          <Button variant="outline" size="sm" onClick={limpiarFiltros} className="mt-4 cursor-pointer">
            Limpiar filtros
          </Button>
        </div>
      ) : (
        <div className="space-y-1">
          {grupos.map((grupo) => (
            <div key={grupo.dia}>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 pt-3 pb-2 first:pt-0">
                {grupo.dia}
              </div>
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
                {grupo.items.map((log) => {
                  const estilo = estiloLog(log.action);
                  const Icono = estilo.icon;
                  const fecha = new Date(log.timestamp);
                  const hora = fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
                  const relativo = haceCuanto(fecha);
                  const nombre = nombreDe(log.targetEmail);
                  const cambios = log.changes || [];
                  const enLinea = cambios.filter(c => CAMPOS_EN_LINEA.includes(c.field));
                  const detalle = cambios.filter(c => !CAMPOS_EN_LINEA.includes(c.field));
                  const tieneDetalle = detalle.length > 0;
                  const abierto = tieneDetalle && expandedLog === log.id;
                  const iniciales = nombre.split(/[\s._-]+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase();

                  return (
                    <div
                      key={log.id}
                      className={`px-4 py-3 transition-colors ${tieneDetalle ? 'cursor-pointer hover:bg-muted/30' : ''} ${abierto ? 'bg-primary/[0.02]' : ''}`}
                      onClick={() => tieneDetalle && setExpandedLog(abierto ? null : log.id!)}
                    >
                      <div className="flex items-start gap-3">
                        <div className="relative flex-shrink-0">
                          <div className="w-9 h-9 rounded-full bg-muted text-foreground text-xs font-semibold flex items-center justify-center">
                            {iniciales || '?'}
                          </div>
                          <div className={`absolute -right-1 -bottom-1 w-5 h-5 rounded-full ring-2 ring-card bg-card flex items-center justify-center`}>
                            <span className={`w-full h-full rounded-full flex items-center justify-center ${estilo.color}`}>
                              <Icono className="w-3 h-3" />
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                            <span className="text-sm font-semibold text-foreground">{nombre}</span>
                            <span className="text-xs text-muted-foreground truncate movil-md:hidden">{log.targetEmail}</span>
                            <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-md ${estilo.color}`}>
                              {estilo.label}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">{resumenLog(log)}</p>

                          {enLinea.length > 0 && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5">
                              {enLinea.map((c) => (
                                <span key={c.field} className="inline-flex items-center gap-1.5">
                                  <ValorCambio campo={c.field} valor={c.from} antes />
                                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                                  <ValorCambio campo={c.field} valor={c.to} antes={false} />
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="hidden movil-md:block text-xs text-muted-foreground mt-1.5">
                            por <span className="font-medium text-foreground" title={log.performedBy}>{nombreDe(log.performedBy)}</span> · {hora}{relativo && ` · ${relativo}`}
                          </div>

                          {abierto && (
                            <div className="mt-3 space-y-3 rounded-lg border border-border bg-muted/30 p-3 animate-in fade-in slide-in-from-top-1 duration-200" onClick={(e) => e.stopPropagation()}>
                              {detalle.map((c, i) => {
                                if (c.field === 'modules') {
                                  const { agregados, quitados } = diferenciaModulos(c);
                                  return (
                                    <div key={i}>
                                      <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-2">{c.label}</div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {agregados.map((m) => (
                                          <span key={`+${m}`} className="text-xs px-2 py-0.5 rounded-md border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20">+ {m}</span>
                                        ))}
                                        {quitados.map((m) => (
                                          <span key={`-${m}`} className="text-xs px-2 py-0.5 rounded-md border bg-destructive/10 text-destructive border-destructive/20 line-through decoration-destructive/50">− {m}</span>
                                        ))}
                                        {agregados.length === 0 && quitados.length === 0 && (
                                          <span className="text-xs text-muted-foreground">Mismos módulos en otro orden</span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                }
                                return (
                                  <div key={i}>
                                    <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">{c.label}</div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                                      <ValorCambio campo={c.field} valor={c.from} antes />
                                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                                      <ValorCambio campo={c.field} valor={c.to} antes={false} />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="text-right flex-shrink-0 w-44 movil-md:hidden" title={fecha.toLocaleString('es-CO')}>
                          <div className="text-xs text-foreground tabular-nums">{hora}</div>
                          <div className="text-[11px] text-muted-foreground truncate" title={log.performedBy}>por {nombreDe(log.performedBy)}</div>
                          {relativo && <div className="text-[11px] text-muted-foreground/70">{relativo}</div>}
                        </div>

                        {tieneDetalle ? (
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all flex-shrink-0 pointer-coarse:w-11 pointer-coarse:h-11 ${
                            abierto ? 'bg-primary/10 text-primary rotate-180' : 'text-muted-foreground'
                          }`}>
                            <ChevronDown className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-7 flex-shrink-0 pointer-coarse:w-11" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-card border border-border rounded-xl">
        <p className="text-sm text-muted-foreground">
          {hayFiltros ? (
            <>Mostrando <span className="font-semibold text-foreground">{filtrados.length}</span> de <span className="font-semibold text-foreground">{logs.length}</span> registros cargados</>
          ) : (
            <><span className="font-semibold text-foreground">{logs.length}</span> registros cargados</>
          )}
        </p>
        {hayMas ? (
          <Button variant="outline" size="sm" onClick={onCargarMas} disabled={cargandoMas} className="cursor-pointer movil:w-full pointer-coarse:min-h-11">
            {cargandoMas ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ChevronsDown className="w-4 h-4 mr-2" />}
            {cargandoMas ? 'Cargando...' : 'Cargar más antiguos'}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">No hay registros más antiguos</span>
        )}
      </div>
    </div>
  );
}

interface StatsTabProps {
  stats: {
    totalUsers: number;
    activeUsers: number;
    adminUsers: number;
    activeAdmins: number;
    moduleStats: Record<ModuleId, number>;
  };
}

function StatsTab({ stats }: StatsTabProps) {
  const { getRutaModulo } = usePermissions();
  const permissionLabel = (id: ModuleId) => {
    const nivel = NIVELES_RELATORIAS.find(n => n.ids.includes(id))?.etiqueta
      ?? (id.startsWith('cuentas-cobro') ? resumenCuentas([id]) : null);
    return nivel ? `${getRutaModulo(id)} › ${nivel}` : getRutaModulo(id);
  };
  const inactiveUsers = stats.totalUsers - stats.activeUsers;
  const activePct = stats.totalUsers > 0 ? Math.round((stats.activeUsers / stats.totalUsers) * 100) : 0;
  const adminPct = stats.totalUsers > 0 ? Math.round((stats.adminUsers / stats.totalUsers) * 100) : 0;

  const visibleModules = ALL_MODULES.filter(m => !m.isAdminOnly && m.id !== 'dashboard');
  const sortedModules = [...visibleModules].sort((a, b) => (stats.moduleStats[b.id] || 0) - (stats.moduleStats[a.id] || 0));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="relative overflow-hidden bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
          <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-muted/30 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground font-medium">Total Usuarios</p>
              <p className="text-4xl font-bold text-foreground mt-2 leading-none tracking-tight">{stats.totalUsers}</p>
              <p className="text-xs text-muted-foreground mt-2">
                {inactiveUsers > 0 ? `${inactiveUsers} inactivo${inactiveUsers !== 1 ? 's' : ''}` : 'Todos activos'}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-muted/60 border border-border flex items-center justify-center">
              <Users className="w-5 h-5 text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden bg-card border border-emerald-500/20 rounded-2xl p-6 hover:shadow-md transition-shadow">
          <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-emerald-500/10 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground font-medium">Usuarios Activos</p>
              <p className="text-4xl font-bold text-emerald-600 dark:text-emerald-400 mt-2 leading-none tracking-tight">{stats.activeUsers}</p>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1.5 rounded-full bg-emerald-500/10 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${activePct}%` }} />
                </div>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{activePct}%</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Activity className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden bg-card border border-primary/20 rounded-2xl p-6 hover:shadow-md transition-shadow">
          <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-primary/10 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground font-medium">Administradores</p>
              <p className="text-4xl font-bold text-primary mt-2 leading-none tracking-tight">{stats.adminUsers}</p>
              <p className="text-xs text-muted-foreground mt-2">
                {adminPct}% del total con acceso completo
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-primary" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between mb-5 gap-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-primary" />
              </div>
              Usuarios por módulo
            </h3>
            <p className="text-sm text-muted-foreground mt-1 ml-10">
              Distribución de acceso entre los <span className="font-medium text-foreground">{stats.activeUsers}</span> usuarios activos
              {stats.activeAdmins > 0 && (
                <> · incluye {stats.activeAdmins === 1 ? '1 administrador' : `${stats.activeAdmins} administradores`} con acceso completo</>
              )}
            </p>
          </div>
          <span className="text-xs text-muted-foreground px-2.5 py-1 rounded-md bg-muted/50 border border-border whitespace-nowrap">
            {visibleModules.length} permisos
          </span>
        </div>

        <div className="space-y-2.5">
          {sortedModules.map((module, index) => {
            const count = stats.moduleStats[module.id] || 0;
            const share = stats.activeUsers > 0 ? (count / stats.activeUsers) * 100 : 0;
            const percentage = Math.round(share);
            const isTop = index < 3 && count > 0;

            return (
              <div
                key={module.id}
                className="group flex items-center gap-4 py-2 px-3 rounded-lg hover:bg-muted/40 transition-colors movil:flex-wrap movil:gap-x-3 movil:gap-y-1.5"
              >
                <div className="flex items-center gap-2 min-w-0 w-52 flex-shrink-0 movil:w-full">
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                    isTop
                      ? 'bg-primary/10 text-primary border border-primary/20'
                      : 'bg-muted text-muted-foreground border border-border'
                  }`}>
                    {index + 1}
                  </span>
                  <span className="text-sm text-foreground truncate font-medium" title={permissionLabel(module.id)}>{permissionLabel(module.id)}</span>
                </div>

                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      count === 0
                        ? 'bg-muted-foreground/20'
                        : 'bg-gradient-to-r from-primary/70 to-primary'
                    }`}
                    style={{ width: `${share}%` }}
                  />
                </div>

                <div className="flex items-center gap-3 flex-shrink-0 min-w-[110px] justify-end movil:min-w-0">
                  <span className="text-sm font-semibold text-foreground tabular-nums">{count}</span>
                  <span className="text-xs text-muted-foreground tabular-nums w-10 text-right">{percentage}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface UserFormModalProps {
  formData: UserFormData;
  setFormData: React.Dispatch<React.SetStateAction<UserFormData>>;
  editingUser: UserPermission | null;
  handleSubmit: (e: React.FormEvent) => void;
  handleCloseForm: () => void;
  handleModulesChange: (cambio: (modules: ModuleId[]) => ModuleId[]) => void;
  handleSelectAllModules: () => void;
  handleDeselectAllModules: () => void;
  saving: boolean;
}

function UserFormModal({
  formData,
  setFormData,
  editingUser,
  handleSubmit,
  handleCloseForm,
  handleModulesChange,
  handleSelectAllModules,
  handleDeselectAllModules,
  saving,
}: UserFormModalProps) {
  const selectedCount = BLOQUES_PERMISOS.filter(bloque => bloqueConAcceso(bloque, formData.modules)).length;
  const totalModules = BLOQUES_PERMISOS.length;
  const allSelected = BLOQUES_PERMISOS.every(bloque => bloqueCompleto(bloque, formData.modules));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 hoja:p-0">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0">
        <div className="px-4 sm:px-6 py-3 border-b border-border flex items-center justify-between flex-shrink-0 movil-md:gap-2">
          <div className="flex items-center gap-3 movil-md:min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              editingUser ? 'bg-primary/10 border border-primary/20' : 'bg-emerald-500/10 border border-emerald-500/20'
            }`}>
              {editingUser ? (
                <Pencil className="w-5 h-5 text-primary" />
              ) : (
                <UserPlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground leading-tight">
                {editingUser ? 'Editar permisos' : 'Nuevo usuario'}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {editingUser ? `Modifique los accesos de ${editingUser.email}` : 'Configure el acceso del nuevo usuario'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseForm}
            disabled={saving}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50 pointer-coarse:w-11 pointer-coarse:h-11 pointer-coarse:shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6 movil-md:p-4">
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1 h-4 bg-primary rounded-full" />
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Información personal</h3>
              </div>

              <div className="flex items-center gap-4 p-4 rounded-xl border border-dashed border-border bg-muted/20 mb-4">
                <div className="relative group flex-shrink-0">
                  {formData.photoURL || formData.photoFile ? (
                    <img
                      src={formData.photoFile ? URL.createObjectURL(formData.photoFile) : formData.photoURL}
                      alt="Foto de perfil"
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-border"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-gradient-to-br from-primary to-primary/70 rounded-2xl flex items-center justify-center shadow-sm">
                      <span className="text-primary-foreground font-bold text-xl">
                        {(formData.displayName || formData.email)?.charAt(0).toUpperCase() || "U"}
                      </span>
                    </div>
                  )}
                  <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer pointer-coarse:opacity-100 pointer-coarse:bg-black/35">
                    <Camera className="w-5 h-5 text-white" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setFormData(prev => ({ ...prev, photoFile: file }));
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">Foto de perfil</p>
                  <p className="text-xs text-muted-foreground mt-0.5 pointer-coarse:hidden">
                    Pase el cursor sobre la imagen y haga clic en el ícono de cámara para subir una foto.
                  </p>
                  <p className="hidden pointer-coarse:block text-xs text-muted-foreground mt-0.5">
                    Toque la imagen para subir una foto.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Correo electrónico <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="usuario@ejemplo.com"
                    disabled={!!editingUser}
                    required
                    className="h-10"
                  />
                  {editingUser && (
                    <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      No editable
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Nombre <span className="text-muted-foreground/60 font-normal">(opcional)</span>
                  </label>
                  <Input
                    type="text"
                    value={formData.displayName}
                    onChange={(e) => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                    placeholder="Nombre completo"
                    className="h-10"
                  />
                </div>
              </div>
            </section>

            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1 h-4 bg-primary rounded-full" />
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Estado y rol</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  formData.isAdmin
                    ? 'bg-primary/5 border-primary/30 ring-1 ring-primary/20'
                    : 'bg-card border-border hover:border-primary/30 hover:bg-muted/30'
                }`}>
                  <input
                    type="checkbox"
                    checked={formData.isAdmin}
                    onChange={(e) => setFormData(prev => ({ ...prev, isAdmin: e.target.checked }))}
                    className="w-4 h-4 rounded border-border mt-0.5 accent-primary cursor-pointer"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className={`w-3.5 h-3.5 ${formData.isAdmin ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span className="text-sm font-semibold text-foreground">Administrador</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Acceso completo a todos los módulos y al panel.
                    </p>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  formData.isActive
                    ? 'bg-emerald-500/5 border-emerald-500/30 ring-1 ring-emerald-500/20'
                    : 'bg-card border-border hover:border-emerald-500/30 hover:bg-muted/30'
                }`}>
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded border-border mt-0.5 accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <Activity className={`w-3.5 h-3.5 ${formData.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`} />
                      <span className="text-sm font-semibold text-foreground">Usuario activo</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Si se desactiva, no podrá iniciar sesión.
                    </p>
                  </div>
                </label>
              </div>

              {!editingUser && (
                <label className={`mt-3 flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  formData.sendInvite
                    ? 'bg-blue-500/5 border-blue-500/30 ring-1 ring-blue-500/20'
                    : 'bg-card border-border hover:border-blue-500/30 hover:bg-muted/30'
                }`}>
                  <input
                    type="checkbox"
                    checked={formData.sendInvite}
                    onChange={(e) => setFormData(prev => ({ ...prev, sendInvite: e.target.checked }))}
                    className="w-4 h-4 rounded border-border mt-0.5 accent-blue-500 cursor-pointer"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <Mail className={`w-3.5 h-3.5 ${formData.sendInvite ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                      <span className="text-sm font-semibold text-foreground">Crear cuenta y enviar invitación</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Crea la cuenta en Firebase Authentication y envía un correo automático para establecer la contraseña.
                    </p>
                  </div>
                </label>
              )}
            </section>

            <section>
              <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-1 h-4 bg-primary rounded-full" />
                  <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Módulos habilitados</h3>
                  {!formData.isAdmin && (
                    <span className="text-xs text-muted-foreground px-2 py-0.5 rounded-md bg-muted/60 border border-border tabular-nums">
                      {selectedCount}/{totalModules}
                    </span>
                  )}
                </div>
                {!formData.isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={allSelected ? handleDeselectAllModules : handleSelectAllModules}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer px-2 py-1 rounded-md pointer-coarse:min-h-11"
                    >
                      {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
                    </button>
                  </div>
                )}
              </div>

              {formData.isAdmin ? (
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Acceso total como administrador</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Los administradores tienen acceso a todos los módulos automáticamente, incluyendo este panel.
                    </p>
                  </div>
                </div>
              ) : (
                <ModulesEditor modules={formData.modules} onChange={handleModulesChange} />
              )}
            </section>

            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1 h-4 bg-primary rounded-full" />
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Notas <span className="font-normal text-muted-foreground/60 normal-case">(opcional)</span>
                </h3>
              </div>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Notas internas sobre este usuario..."
                className="w-full p-3 border border-border rounded-xl bg-background text-foreground text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
                rows={3}
              />
            </section>
          </div>

          <div className="flex justify-end gap-3 px-6 py-4 border-t border-border bg-muted/20 flex-shrink-0 hoja:sticky hoja:bottom-0 hoja:bg-card movil-md:px-4 hoja:pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseForm}
              disabled={saving}
              className='cursor-pointer'
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving} className='cursor-pointer shadow-sm'>
              {saving ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {editingUser ? 'Guardar cambios' : 'Crear usuario'}
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PermissionPill({
  active,
  icon: Icon,
  title,
  onClick,
  children,
}: {
  active: boolean;
  icon: LucideIcon;
  title?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer pointer-coarse:min-h-11 ${
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/30'
      }`}
    >
      {active ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
      {children}
    </button>
  );
}

function ModulesEditor({
  modules,
  onChange,
}: {
  modules: ModuleId[];
  onChange: (cambio: (modules: ModuleId[]) => ModuleId[]) => void;
}) {
  const { getNombreMenu } = usePermissions();
  const toggle = (id: ModuleId) =>
    onChange(prev => (prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {bloquesOrdenados(getNombreMenu).map((bloque) => {
        const hasAccess = bloqueConAcceso(bloque, modules);
        const cardClass = hasAccess
          ? 'bg-primary/5 border-primary/30 ring-1 ring-primary/10'
          : 'bg-card border-border';

        if (!bloque.grupo) {
          const id = bloque.clave as ModuleId;
          const Icon = MODULE_ICONS[getModuleNameFromId(id)] || Settings;
          return (
            <label
              key={id}
              className={`group flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${hasAccess ? cardClass : `${cardClass} hover:border-primary/30 hover:bg-muted/30`}`}
            >
              <input
                type="checkbox"
                checked={hasAccess}
                onChange={() => toggle(id)}
                className="w-4 h-4 rounded border-border mt-0.5 accent-primary cursor-pointer flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  {getNombreMenu(id)}
                </p>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{DEFINICION_MODULO.get(id)?.description}</p>
              </div>
              {hasAccess && (
                <Check className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-1" />
              )}
            </label>
          );
        }

        const grupo = bloque.grupo;
        const GroupIcon = GRUPOS_MENU_UI[grupo.id].icon;
        const fullWidth = grupo.id === 'grupo:cuentas-cobro' || grupo.id === 'grupo:relatorias' || grupo.modulos.length > 2;
        let summary = '';
        let body: React.ReactNode;

        if (grupo.id === 'grupo:cuentas-cobro') {
          const { aprobar, pagar } = cuentasDe(modules);
          summary = resumenCuentas(modules);
          const set = (nextApprove: boolean, nextPay: boolean) =>
            onChange(prev => reemplazarIds(prev, grupo.modulos, idsCuentas(nextApprove, nextPay)));
          body = (
            <div className="flex flex-wrap gap-1.5">
              <PermissionPill active={aprobar} icon={ShieldCheck} title="Aprobar o devolver las cuentas de cobro" onClick={() => set(!aprobar, pagar)}>
                Aprobar cuentas
              </PermissionPill>
              <PermissionPill active={pagar} icon={CreditCard} title="Marcar el pago de las cuentas de cobro" onClick={() => set(aprobar, !pagar)}>
                Marcar pagos
              </PermissionPill>
            </div>
          );
        } else if (grupo.id === 'grupo:relatorias') {
          const nivel = nivelRelatoriasDe(modules);
          body = (
            <div
              role="radiogroup"
              aria-label={`Acceso a ${getNombreMenu(grupo.id)}`}
              className="inline-flex items-center rounded-lg border border-border bg-muted p-1 gap-1"
            >
              {NIVELES_RELATORIAS.map((opcion) => (
                <button
                  key={opcion.valor}
                  type="button"
                  role="radio"
                  aria-checked={nivel === opcion.valor}
                  onClick={() => onChange(prev => reemplazarIds(prev, grupo.modulos, opcion.ids))}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer pointer-coarse:min-h-11 ${
                    nivel === opcion.valor
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opcion.etiqueta}
                </button>
              ))}
            </div>
          );
        } else {
          summary = `${grupo.modulos.filter(id => modules.includes(id)).length} de ${grupo.modulos.length}`;
          body = (
            <div className="flex flex-wrap gap-1.5">
              {grupo.modulos.map((id) => (
                <PermissionPill
                  key={id}
                  active={modules.includes(id)}
                  icon={MODULE_ICONS[getModuleNameFromId(id)] || Settings}
                  title={DEFINICION_MODULO.get(id)?.description}
                  onClick={() => toggle(id)}
                >
                  {getNombreMenu(id)}
                </PermissionPill>
              ))}
            </div>
          );
        }

        return (
          <div
            key={grupo.id}
            className={`${fullWidth ? 'sm:col-span-2' : ''} rounded-lg border p-3 transition-all ${cardClass}`}
          >
            <div className="flex items-center gap-2">
              <GroupIcon className={`w-4 h-4 flex-shrink-0 ${hasAccess ? 'text-foreground' : 'text-muted-foreground'}`} />
              <p className="text-sm font-medium text-foreground flex-1 min-w-0 truncate">{getNombreMenu(grupo.id)}</p>
              {summary && <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{summary}</span>}
            </div>
            <div className="mt-2.5">{body}</div>
          </div>
        );
      })}
    </div>
  );
}
