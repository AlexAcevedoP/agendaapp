"use client";

import { useEffect, useRef, useCallback, useState } from 'react';
import { doc, setDoc, deleteDoc, onSnapshot, collection, Timestamp } from 'firebase/firestore';
import { appagendaDb } from '@/lib/firebase';

export interface PresenceUser {
  email: string;
  displayName: string;
  rowId: string | null;
  field: string | null;
  color: string;
  lastSeen: number;
}

const COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1', '#14b8a6',
];

function getColorForEmail(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

function emailToDocId(email: string): string {
  return email.replace(/[^a-zA-Z0-9]/g, '_');
}

export function usePresence(module: string, userEmail: string | null, displayName?: string | null) {
  const [otherUsers, setOtherUsers] = useState<PresenceUser[]>([]);
  const docIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!appagendaDb || !userEmail) return;

    const docId = emailToDocId(userEmail);
    docIdRef.current = docId;

    const presenceRef = doc(appagendaDb, 'presence', module, 'users', docId);

    setDoc(presenceRef, {
      email: userEmail,
      displayName: displayName || userEmail.split('@')[0],
      rowId: null,
      field: null,
      color: getColorForEmail(userEmail),
      lastSeen: Date.now(),
    });

    const sendHeartbeat = () => {
      if (!document.hidden) {
        setDoc(presenceRef, { lastSeen: Date.now() }, { merge: true });
      }
    };
    const interval = setInterval(sendHeartbeat, 60000);

    const onVisible = () => {
      if (!document.hidden) sendHeartbeat();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      deleteDoc(presenceRef).catch(() => {});
    };
  }, [module, userEmail, displayName]);

  useEffect(() => {
    if (!appagendaDb || !userEmail) return;

    const usersCol = collection(appagendaDb, 'presence', module, 'users');

    const unsubscribe = onSnapshot(usersCol, (snapshot) => {
      const now = Date.now();
      const staleThreshold = 120000;
      const users: PresenceUser[] = [];

      snapshot.forEach((d) => {
        const data = d.data() as PresenceUser;
        if (data.email === userEmail) return;
        if (now - data.lastSeen > staleThreshold) return;
        users.push(data);
      });

      setOtherUsers(users);
    });

    return () => unsubscribe();
  }, [module, userEmail]);

  const setActiveCell = useCallback((rowId: string | null, field: string | null) => {
    if (!appagendaDb || !userEmail || !docIdRef.current) return;

    const presenceRef = doc(appagendaDb, 'presence', module, 'users', docIdRef.current);
    setDoc(presenceRef, {
      rowId,
      field,
      lastSeen: Date.now(),
    }, { merge: true });
  }, [module, userEmail]);

  const getCellEditor = useCallback((rowId: string, field: string): PresenceUser | undefined => {
    return otherUsers.find(u => u.rowId === rowId && u.field === field);
  }, [otherUsers]);

  const getRowEditors = useCallback((rowId: string): PresenceUser[] => {
    return otherUsers.filter(u => u.rowId === rowId);
  }, [otherUsers]);

  return {
    otherUsers,
    setActiveCell,
    getCellEditor,
    getRowEditors,
  };
}
