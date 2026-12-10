import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy,
  addDoc,
  Timestamp,
  limit
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { 
  UserPermission, 
  PermissionLog, 
  ModuleId, 
  PermissionCheckResult,
  ALL_MODULES
} from '@/types/permissions';

const PERMISSIONS_COLLECTION = 'user_permissions';
const PERMISSIONS_LOG_COLLECTION = 'permissions_log';

export async function getAllUserPermissions(): Promise<UserPermission[]> {
  try {
    const permissionsRef = collection(db, PERMISSIONS_COLLECTION);
    const snapshot = await getDocs(permissionsRef);
    
    const permissions = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate() || new Date(),
      updatedAt: doc.data().updatedAt?.toDate() || new Date(),
    })) as UserPermission[];
    
    return permissions.sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    console.error('Error fetching all permissions:', error);
    return [];
  }
}

export async function getUserPermissionByEmail(email: string): Promise<UserPermission | null> {
  const permissionsRef = collection(db, PERMISSIONS_COLLECTION);
  const q = query(permissionsRef, where('email', '==', email.toLowerCase().trim()));
  const snapshot = await getDocs(q);
  
  if (snapshot.empty) {
    return null;
  }
  
  const doc = snapshot.docs[0];
  return {
    id: doc.id,
    ...doc.data(),
    createdAt: doc.data().createdAt?.toDate() || new Date(),
    updatedAt: doc.data().updatedAt?.toDate() || new Date(),
  } as UserPermission;
}

export async function checkModuleAccess(
  email: string, 
  moduleId: ModuleId
): Promise<PermissionCheckResult> {
  const permission = await getUserPermissionByEmail(email);
  
  if (!permission) {
    return {
      hasAccess: false,
      isAdmin: false,
      isActive: false,
      allowedModules: [],
      message: 'Usuario no encontrado en el sistema de permisos. Contacte al administrador.',
    };
  }
  
  if (!permission.isActive) {
    return {
      hasAccess: false,
      isAdmin: permission.isAdmin,
      isActive: false,
      allowedModules: [],
      message: 'Su cuenta está desactivada. Contacte al administrador.',
    };
  }
  
  if (permission.isAdmin) {
    return {
      hasAccess: true,
      isAdmin: true,
      isActive: true,
      allowedModules: ALL_MODULES.map(m => m.id),
    };
  }
  
  const hasAccess = permission.modules.includes(moduleId);
  
  const moduleInfo = ALL_MODULES.find(m => m.id === moduleId);
  if (moduleInfo?.isAdminOnly && !permission.isAdmin) {
    return {
      hasAccess: false,
      isAdmin: false,
      isActive: true,
      allowedModules: permission.modules,
      message: 'Este módulo es solo para administradores.',
    };
  }
  
  return {
    hasAccess,
    isAdmin: false,
    isActive: true,
    allowedModules: permission.modules,
    message: hasAccess ? undefined : 'No tiene permisos para acceder a este módulo.',
  };
}

export async function getUserAllowedModules(email: string): Promise<ModuleId[]> {
  const permission = await getUserPermissionByEmail(email);
  
  if (!permission || !permission.isActive) {
    return [];
  }
  
  if (permission.isAdmin) {
    return ALL_MODULES.map(m => m.id);
  }
  
  return permission.modules;
}

export async function createUserPermission(
  permission: Omit<UserPermission, 'id' | 'createdAt' | 'updatedAt'>,
  performedBy: string
): Promise<string> {
  const permissionsRef = collection(db, PERMISSIONS_COLLECTION);
  
  const existing = await getUserPermissionByEmail(permission.email);
  if (existing) {
    throw new Error('Ya existe un permiso configurado para este correo electrónico.');
  }
  
  const now = Timestamp.now();
  const newPermission = {
    ...permission,
    email: permission.email.toLowerCase().trim(),
    createdAt: now,
    updatedAt: now,
  };
  
  const docRef = await addDoc(permissionsRef, newPermission);
  
  await logPermissionAction({
    action: 'create',
    targetEmail: permission.email,
    performedBy,
    details: `Permisos creados con ${permission.modules.length} módulos. Admin: ${permission.isAdmin}`,
    timestamp: new Date(),
  });
  
  return docRef.id;
}

export async function updateUserPermission(
  permissionId: string,
  updates: Partial<Omit<UserPermission, 'id' | 'createdAt' | 'email'>>,
  performedBy: string,
  targetEmail: string
): Promise<void> {
  const permissionRef = doc(db, PERMISSIONS_COLLECTION, permissionId);
  
  await updateDoc(permissionRef, {
    ...updates,
    updatedAt: Timestamp.now(),
  });
  
  const changes = Object.keys(updates).join(', ');
  await logPermissionAction({
    action: 'update',
    targetEmail,
    performedBy,
    details: `Campos actualizados: ${changes}`,
    timestamp: new Date(),
  });
}

export async function deleteUserPermission(
  permissionId: string,
  performedBy: string,
  targetEmail: string
): Promise<void> {
  const permissionRef = doc(db, PERMISSIONS_COLLECTION, permissionId);
  await deleteDoc(permissionRef);
  
  await logPermissionAction({
    action: 'delete',
    targetEmail,
    performedBy,
    details: 'Permisos eliminados completamente',
    timestamp: new Date(),
  });
}

export async function toggleUserActive(
  permissionId: string,
  isActive: boolean,
  performedBy: string,
  targetEmail: string
): Promise<void> {
  await updateUserPermission(
    permissionId, 
    { isActive }, 
    performedBy, 
    targetEmail
  );
}

export async function addModuleToUser(
  permissionId: string,
  moduleId: ModuleId,
  performedBy: string,
  targetEmail: string
): Promise<void> {
  const permissionRef = doc(db, PERMISSIONS_COLLECTION, permissionId);
  const permissionDoc = await getDoc(permissionRef);
  
  if (!permissionDoc.exists()) {
    throw new Error('Permiso no encontrado');
  }
  
  const currentModules = permissionDoc.data().modules || [];
  if (!currentModules.includes(moduleId)) {
    await updateDoc(permissionRef, {
      modules: [...currentModules, moduleId],
      updatedAt: Timestamp.now(),
    });
    
    await logPermissionAction({
      action: 'update',
      targetEmail,
      performedBy,
      details: `Módulo agregado: ${moduleId}`,
      timestamp: new Date(),
      moduleId,
    });
  }
}

export async function removeModuleFromUser(
  permissionId: string,
  moduleId: ModuleId,
  performedBy: string,
  targetEmail: string
): Promise<void> {
  const permissionRef = doc(db, PERMISSIONS_COLLECTION, permissionId);
  const permissionDoc = await getDoc(permissionRef);
  
  if (!permissionDoc.exists()) {
    throw new Error('Permiso no encontrado');
  }
  
  const currentModules = permissionDoc.data().modules || [];
  await updateDoc(permissionRef, {
    modules: currentModules.filter((m: ModuleId) => m !== moduleId),
    updatedAt: Timestamp.now(),
  });
  
  await logPermissionAction({
    action: 'update',
    targetEmail,
    performedBy,
    details: `Módulo removido: ${moduleId}`,
    timestamp: new Date(),
    moduleId,
  });
}

export async function logPermissionAction(log: Omit<PermissionLog, 'id'>): Promise<void> {
  const logsRef = collection(db, PERMISSIONS_LOG_COLLECTION);
  await addDoc(logsRef, {
    ...log,
    timestamp: Timestamp.fromDate(log.timestamp),
  });
}

export async function getPermissionLogs(limitCount: number = 100): Promise<PermissionLog[]> {
  const logsRef = collection(db, PERMISSIONS_LOG_COLLECTION);
  const q = query(logsRef, orderBy('timestamp', 'desc'), limit(limitCount));
  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    timestamp: doc.data().timestamp?.toDate() || new Date(),
  })) as PermissionLog[];
}

export async function getUserPermissionLogs(email: string): Promise<PermissionLog[]> {
  const logsRef = collection(db, PERMISSIONS_LOG_COLLECTION);
  const q = query(
    logsRef, 
    where('targetEmail', '==', email.toLowerCase().trim()),
    orderBy('timestamp', 'desc'),
    limit(50)
  );
  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    timestamp: doc.data().timestamp?.toDate() || new Date(),
  })) as PermissionLog[];
}

export async function logModuleAccess(
  email: string,
  moduleId: ModuleId,
  wasGranted: boolean
): Promise<void> {
  await logPermissionAction({
    action: wasGranted ? 'module_access' : 'module_denied',
    targetEmail: email,
    performedBy: email,
    details: wasGranted 
      ? `Acceso concedido al módulo: ${moduleId}`
      : `Acceso denegado al módulo: ${moduleId}`,
    timestamp: new Date(),
    moduleId,
  });
}

export async function isUserAdmin(email: string): Promise<boolean> {
  const permission = await getUserPermissionByEmail(email);
  return permission?.isAdmin === true && permission?.isActive === true;
}

export async function getPermissionStats(): Promise<{
  totalUsers: number;
  activeUsers: number;
  adminUsers: number;
  moduleStats: Record<ModuleId, number>;
}> {
  const permissions = await getAllUserPermissions();
  
  const moduleStats: Record<string, number> = {};
  ALL_MODULES.forEach(m => {
    moduleStats[m.id] = 0;
  });
  
  let activeUsers = 0;
  let adminUsers = 0;
  
  permissions.forEach(p => {
    if (p.isActive) activeUsers++;
    if (p.isAdmin) adminUsers++;
    p.modules.forEach(m => {
      if (moduleStats[m] !== undefined) {
        moduleStats[m]++;
      }
    });
  });
  
  return {
    totalUsers: permissions.length,
    activeUsers,
    adminUsers,
    moduleStats: moduleStats as Record<ModuleId, number>,
  };
}
