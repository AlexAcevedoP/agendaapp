"use client";

import React, { ReactNode } from 'react';
import { usePermissions } from '@/contexts/PermissionsContext';
import { ModuleId, getModuleIdFromName } from '@/types/permissions';
import { ShieldX, Loader2, AlertCircle, Lock } from 'lucide-react';

interface ModuleGuardProps {
  moduleId?: ModuleId;
  moduleName?: string;
  children: ReactNode;
  fallback?: ReactNode;
  showAccessDenied?: boolean;
}

export function ModuleGuard({
  moduleId,
  moduleName,
  children,
  fallback,
  showAccessDenied = true,
}: ModuleGuardProps) {
  const { hasModuleAccess, hasModuleAccessByName, loading, isActive, error, needsSetup, allowedModules, getRutaModulo } = usePermissions();

  const resolvedModuleId = moduleId || (moduleName ? getModuleIdFromName(moduleName) : null);
  
  const isSetupAllowedModule = needsSetup && (
    resolvedModuleId === 'dashboard' || 
    resolvedModuleId === 'admin-panel' ||
    moduleName === 'Dashboard' ||
    moduleName === 'Panel de Administración'
  );
  
  let hasAccess = false;
  if (['Agendas Asesorias', 'Agenda RH', 'Agendas Lectura', 'Agenda Logistica'].includes(moduleName || '')) {
    hasAccess = resolvedModuleId ? allowedModules.includes(resolvedModuleId) : false;
  } else {
    hasAccess = isSetupAllowedModule || (resolvedModuleId 
      ? hasModuleAccess(resolvedModuleId) 
      : moduleName 
        ? hasModuleAccessByName(moduleName) 
        : false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground text-center">Verificando permisos...</p>
      </div>
    );
  }

  if (!isActive && error && !needsSetup) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">Cuenta Inactiva</h2>
          <p className="text-muted-foreground">
            {error || 'Su cuenta está desactivada. Contacte al administrador para más información.'}
          </p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }

    if (!showAccessDenied) {
      return null;
    }

    const displayName = resolvedModuleId 
      ? getRutaModulo(resolvedModuleId) 
      : moduleName || 'este módulo';

    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="bg-card border border-border rounded-xl p-8 max-w-md text-center shadow-lg">
          <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldX className="w-10 h-10 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-3">Acceso Denegado</h2>
          <p className="text-muted-foreground mb-4">
            No tiene permisos para acceder a <strong>{displayName}</strong>.
          </p>
          <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
            <Lock className="w-4 h-4 inline mr-2" />
            Contacte al administrador del sistema para solicitar acceso.
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function ModuleVisibility({
  moduleId,
  moduleName,
  children,
}: Omit<ModuleGuardProps, 'fallback' | 'showAccessDenied'>) {
  return (
    <ModuleGuard
      moduleId={moduleId}
      moduleName={moduleName}
      showAccessDenied={false}
    >
      {children}
    </ModuleGuard>
  );
}

export function useModuleGuard(moduleId: ModuleId) {
  const { hasModuleAccess, loading, isActive } = usePermissions();
  
  return {
    hasAccess: hasModuleAccess(moduleId),
    loading,
    isActive,
    canRender: !loading && isActive && hasModuleAccess(moduleId),
  };
}
