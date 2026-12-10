"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '@/lib/firebase';
import {
  ClaveMenu,
  ModuleId,
  ModuleNames,
  UserPermission,
  PermissionCheckResult,
  ALL_MODULES,
  getModuleIdFromName,
  getModuleNameFromId,
} from '@/types/permissions';
import {
  getUserPermissionByEmail,
  checkModuleAccess,
  getAllUserPermissions,
} from '@/services/permissions';
import { fetchPanel, jsonOError } from '@/lib/fetch-panel';
import { grupoDeModulo, nombreMenu } from '@/lib/menu';

interface PermissionsContextType {
  loading: boolean;
  error: string | null;
  
  needsSetup: boolean;
  
  userEmail: string | null;
  userPermission: UserPermission | null;
  isAdmin: boolean;
  isActive: boolean;
  
  allowedModules: ModuleId[];

  sidebarOrder: ModuleId[];
  saveSidebarOrder: (order: ModuleId[]) => Promise<void>;

  getModuleLabel: (moduleId: ModuleId) => string;
  getModuleLabelByName: (moduleName: string) => string;
  getNombreMenu: (clave: ClaveMenu) => string;
  getRutaModulo: (moduleId: ModuleId) => string;
  saveModuleNames: (names: ModuleNames) => Promise<void>;

  hasModuleAccess: (moduleId: ModuleId) => boolean;
  hasModuleAccessByName: (moduleName: string) => boolean;
  checkAccess: (moduleId: ModuleId) => Promise<PermissionCheckResult>;

  refreshPermissions: () => Promise<void>;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

const MODULE_NAMES_STORAGE_KEY = 'moduleNames';

function readStoredModuleNames(): ModuleNames {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MODULE_NAMES_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, name]) => typeof name === 'string'));
  } catch {
    return {};
  }
}

function storeModuleNames(names: ModuleNames) {
  try {
    window.localStorage.setItem(MODULE_NAMES_STORAGE_KEY, JSON.stringify(names));
  } catch {}
}

interface PermissionsProviderProps {
  children: ReactNode;
}

export function PermissionsProvider({ children }: PermissionsProviderProps) {
  const [user, authLoading] = useAuthState(auth);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userPermission, setUserPermission] = useState<UserPermission | null>(null);
  const [allowedModules, setAllowedModules] = useState<ModuleId[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [sidebarOrder, setSidebarOrder] = useState<ModuleId[]>([]);
  const [moduleNames, setModuleNames] = useState<ModuleNames>(readStoredModuleNames);

  const loadPermissions = useCallback(async () => {
    if (!user?.email) {
      setLoading(false);
      setUserPermission(null);
      setAllowedModules([]);
      setIsAdmin(false);
      setIsActive(false);
      setNeedsSetup(false);
      setSidebarOrder([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      console.log('[Permissions] Checking for existing users via API...');
      let needsSetupResult = false;
      try {
        const setupResponse = await fetch('/api/permissions/setup');
        const setupData = await setupResponse.json();
        needsSetupResult = setupData.needsSetup === true;
        console.log('[Permissions] Setup check result:', setupData);
      } catch (apiError) {
        console.error('[Permissions] API error, assuming needs setup:', apiError);
        needsSetupResult = true;
      }
      
      if (needsSetupResult) {
        console.log('[Permissions] No users found - Setup mode enabled');
        setNeedsSetup(true);
        setUserPermission(null);
        setAllowedModules(['admin-panel', 'dashboard']);
        setIsAdmin(false);
        setIsActive(true);
        setError(null);
        setLoading(false);
        return;
      }

      setNeedsSetup(false);
      
      console.log('[Permissions] Getting permissions for:', user.email);
      const permResponse = await fetch(`/api/permissions/me?email=${encodeURIComponent(user.email)}`);
      const permData = await permResponse.json();
      console.log('[Permissions] Permission data:', permData);
      
      if (!permData.found || !permData.permission) {
        setUserPermission(null);
        setAllowedModules([]);
        setIsAdmin(false);
        setIsActive(false);
        setSidebarOrder([]);
        setError('No tiene permisos configurados. Contacte al administrador.');
        return;
      }

      const permission = permData.permission;
      setUserPermission(permission);
      setIsAdmin(permData.isAdmin === true);
      setIsActive(permData.isActive === true);
      setSidebarOrder(Array.isArray(permission.sidebarOrder) ? (permission.sidebarOrder as ModuleId[]) : []);

      if (permData.isAdmin && permData.isActive) {
        const allModuleIds = ALL_MODULES.map(m => m.id);
        setAllowedModules(permData.allowedModules || allModuleIds);
      } else if (permData.isActive) {
        setAllowedModules(permData.allowedModules || permission.modules || []);
      } else {
        setAllowedModules([]);
      }
    } catch (err) {
      console.error('Error loading permissions:', err);
      setError('Error al cargar permisos');
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    if (!authLoading) {
      loadPermissions();
    }
  }, [authLoading, loadPermissions]);

  useEffect(() => {
    if (!user?.email) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetchPanel('/api/permissions/module-names');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data?.names || typeof data.names !== 'object') return;
        setModuleNames(data.names);
        storeModuleNames(data.names);
      } catch (err) {
        console.error('Error loading module names:', err);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [user?.email]);

  const hasModuleAccess = useCallback((moduleId: ModuleId): boolean => {
    if (!isActive) return false;
    if (isAdmin) return true;
    return allowedModules.includes(moduleId);
  }, [allowedModules, isAdmin, isActive]);

  const hasModuleAccessByName = useCallback((moduleName: string): boolean => {
    const moduleId = getModuleIdFromName(moduleName);
    if (!moduleId) return false;
    return hasModuleAccess(moduleId);
  }, [hasModuleAccess]);

  const checkAccess = useCallback(async (moduleId: ModuleId): Promise<PermissionCheckResult> => {
    if (!user?.email) {
      return {
        hasAccess: false,
        isAdmin: false,
        isActive: false,
        allowedModules: [],
        message: 'Usuario no autenticado',
      };
    }
    return checkModuleAccess(user.email, moduleId);
  }, [user?.email]);

  const refreshPermissions = useCallback(async () => {
    await loadPermissions();
  }, [loadPermissions]);

  const saveSidebarOrder = useCallback(async (order: ModuleId[]) => {
    if (!user?.email) return;
    setSidebarOrder(order);
    const res = await fetch('/api/permissions/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, sidebarOrder: order }),
    });
    if (!res.ok) {
      console.error('Error guardando orden del sidebar');
    }
  }, [user?.email]);

  const getModuleLabel = useCallback((moduleId: ModuleId): string => {
    return moduleNames[moduleId] || getModuleNameFromId(moduleId);
  }, [moduleNames]);

  const getModuleLabelByName = useCallback((moduleName: string): string => {
    const moduleId = getModuleIdFromName(moduleName);
    return (moduleId && moduleNames[moduleId]) || moduleName;
  }, [moduleNames]);

  const getNombreMenu = useCallback((clave: ClaveMenu): string => {
    return nombreMenu(clave, moduleNames);
  }, [moduleNames]);

  const getRutaModulo = useCallback((moduleId: ModuleId): string => {
    const grupo = grupoDeModulo(moduleId);
    if (!grupo) return getModuleLabel(moduleId);
    const nombreGrupo = nombreMenu(grupo.id, moduleNames);
    return grupo.pestanas ? `${nombreGrupo} › ${nombreMenu(moduleId, moduleNames)}` : nombreGrupo;
  }, [moduleNames, getModuleLabel]);

  const saveModuleNames = useCallback(async (names: ModuleNames) => {
    const res = await fetchPanel('/api/permissions/module-names', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
    });
    const data = await jsonOError<{ names: ModuleNames }>(res, 'No se pudieron guardar los nombres');
    setModuleNames(data.names);
    storeModuleNames(data.names);
  }, []);

  const value: PermissionsContextType = {
    loading: loading || authLoading,
    error,
    needsSetup,
    userEmail: user?.email || null,
    userPermission,
    isAdmin,
    isActive,
    allowedModules,
    sidebarOrder,
    saveSidebarOrder,
    getModuleLabel,
    getModuleLabelByName,
    getNombreMenu,
    getRutaModulo,
    saveModuleNames,
    hasModuleAccess,
    hasModuleAccessByName,
    checkAccess,
    refreshPermissions,
  };

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions(): PermissionsContextType {
  const context = useContext(PermissionsContext);
  if (context === undefined) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return context;
}

export function usePermissionsOpcional(): PermissionsContextType | undefined {
  return useContext(PermissionsContext);
}

export function useModuleAccessContext(moduleId: ModuleId) {
  const { hasModuleAccess, loading, isActive, error } = usePermissions();
  
  return {
    hasAccess: hasModuleAccess(moduleId),
    loading,
    isActive,
    error,
  };
}
