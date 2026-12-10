"use client";

import React from "react";

export function Badge({
  children,
  tone = 'default',
  variant = 'solid',
  className = '',
  colorClass,
}: {
  children: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  variant?: 'solid' | 'outline';
  className?: string;
  colorClass?: string;
}) {
  const solid: Record<string, string> = {
    default: 'bg-muted text-foreground/80',
    success: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    danger: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
    info: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  };
  const outline: Record<string, string> = {
    default: 'border border-foreground/20 text-foreground/80',
    success: 'border border-emerald-400/60 text-emerald-700 dark:text-emerald-300',
    warning: 'border border-amber-400/60 text-amber-700 dark:text-amber-300',
    danger: 'border border-rose-400/60 text-rose-700 dark:text-rose-300',
    info: 'border border-sky-400/60 text-sky-700 dark:text-sky-300',
  };
  const styles = colorClass ? colorClass : (variant === 'outline' ? outline[tone] : solid[tone]);
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${styles} ${className}`}>
      {children}
    </span>
  );
}
