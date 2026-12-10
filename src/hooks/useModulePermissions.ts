import { useState, useEffect, useCallback } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '@/lib/firebase';
import {
  ModuleId,
  UserPermission,
  PermissionCheckResult,
  ALL_MODULES,
  getModuleIdFromName,
} from '@/types/permissions';
import {
  getUserPermissionByEmail,
  checkModuleAccess,
  getUserAllowedModules,
  isUserAdmin,
} from '@/services/permissions';

interface UseModulePermissionsReturn {
  loading: boolean;
  error: string | null;
  
  userEmail: string | null;
  userPermission: UserPermission | null;
  isAdmin: boolean;
  isActive: boolean;
  
  allowedModules: ModuleId[];
  
  hasModuleAccess: (moduleId: ModuleId) => boolean;
  hasModuleAccessByName: (moduleName: string) => boolean;
  checkAccess: (moduleId: ModuleId) => Promise<PermissionCheckResult>;
  
  refreshPermissions: () => Promise<void>;
}

export function useModulePermissions(): UseModulePermissionsReturn {
  const [user, authLoading] = useAuthState(auth);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userPermission, setUserPermission] = useState<UserPermission | null>(null);
  const [allowedModules, setAllowedModules] = useState<ModuleId[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isActive, setIsActive] = useState(false);

  const loadPermissions = useCallback(async () => {
    if (!user?.email) {
      setLoading(false);
      setUserPermission(null);
      setAllowedModules([]);
      setIsAdmin(false);
      setIsActive(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const permission = await getUserPermissionByEmail(user.email);
      
      if (!permission) {
        setUserPermission(null);
        setAllowedModules([]);
        setIsAdmin(false);
        setIsActive(false);
        setError('No tiene permisos configurados. Contacte al administrador.');
        return;
      }

      setUserPermission(permission);
      setIsAdmin(permission.isAdmin);
      setIsActive(permission.isActive);

      if (permission.isAdmin && permission.isActive) {
        setAllowedModules(ALL_MODULES.map(m => m.id));
      } else if (permission.isActive) {
        setAllowedModules(permission.modules);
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

  return {
    loading: loading || authLoading,
    error,
    userEmail: user?.email || null,
    userPermission,
    isAdmin,
    isActive,
    allowedModules,
    hasModuleAccess,
    hasModuleAccessByName,
    checkAccess,
    refreshPermissions,
  };
}

export function useModuleAccess(moduleId: ModuleId) {
  const { hasModuleAccess, loading, isActive, error } = useModulePermissions();
  
  return {
    hasAccess: hasModuleAccess(moduleId),
    loading,
    isActive,
    error,
  };
}

export function useIsAdmin() {
  const { isAdmin, loading, isActive } = useModulePermissions();
  
  return {
    isAdmin: isAdmin && isActive,
    loading,
  };
}
