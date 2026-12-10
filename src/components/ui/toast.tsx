"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type ToastVariant = "default" | "destructive" | "success" | "info";

export type Toast = {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
};

interface ToastContextValue {
  toast: (t: Omit<Toast, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idSeq = useRef(0);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = `${Date.now()}_${idSeq.current++}`;
    const duration = t.duration ?? 3500;
    setToasts((prev) => [...prev, { id, ...t, duration }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, duration);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-2 z-[100] mx-auto flex w-full max-w-sm flex-col gap-2 px-3"
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const { variant = "default", title, description } = toast;
  const styles = getStyles(variant);
  return (
    <div className={`pointer-events-auto rounded-md border p-3 shadow-md ring-1 ${styles.container}`}>
      {title ? <div className={`text-sm font-medium ${styles.title}`}>{title}</div> : null}
      {description ? (
        <div className={`mt-0.5 text-xs ${styles.description}`}>{description}</div>
      ) : null}
    </div>
  );
}

function getStyles(variant: ToastVariant) {
  switch (variant) {
    case "destructive":
      return {
        container: "border-red-300/40 bg-red-50 dark:bg-red-950/30 ring-red-400/20",
        title: "text-red-900 dark:text-red-200",
        description: "text-red-700 dark:text-red-300",
      };
    case "success":
      return {
        container: "border-emerald-300/40 bg-emerald-50 dark:bg-emerald-950/30 ring-emerald-400/20",
        title: "text-emerald-900 dark:text-emerald-200",
        description: "text-emerald-700 dark:text-emerald-300",
      };
    case "info":
      return {
        container: "border-blue-300/40 bg-blue-50 dark:bg-blue-950/30 ring-blue-400/20",
        title: "text-blue-900 dark:text-blue-200",
        description: "text-blue-700 dark:text-blue-300",
      };
    default:
      return {
        container: "border-slate-300/40 bg-card ring-slate-400/20",
        title: "text-foreground",
        description: "text-muted-foreground",
      };
  }
}
