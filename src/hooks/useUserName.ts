"use client";

import { useState, useEffect } from 'react';

export function useUserName() {
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    const getUserName = () => {
      const userPermission = (window as any).__userPermission;
      const user = (window as any).__currentUser;
      
      console.log("🔍 Debug userPermission:", userPermission);
      console.log("🔍 Debug user:", user);
      
      const displayName = userPermission?.displayName || user?.displayName || user?.email || 'admin';
      console.log("🔍 DisplayName obtenido:", displayName);
      
      return displayName;
    };

    setUserName(getUserName());
  }, []);

  return userName;
}
