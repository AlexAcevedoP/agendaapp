"use client";

import React, { Suspense, useEffect, useRef } from "react";
import { X } from "lucide-react";
import Image from "next/image";
import { auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { usePermissions } from "@/contexts/PermissionsContext";
import type { AvisosMenu } from "@/hooks/useAvisosMenu";

const Agendas = React.lazy(() => import("./agendas/SidebarMenu"));

interface SidebarProps {
  onModuleChange: (moduleName: string) => void;
  activeModule: string;
  avisos: AvisosMenu;
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function Sidebar({ onModuleChange, activeModule, avisos, isOpen, setIsOpen }: SidebarProps) {
  const [user] = useAuthState(auth);
  const { userPermission } = usePermissions();

  const isCollapsed = !isOpen;

  const asideRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (userPermission && user) {
      (window as any).__userPermission = userPermission;
      (window as any).__currentUser = user;
    }
  }, [userPermission, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!asideRef.current) return;
      const target = e.target as Node;
      if (!asideRef.current.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, setIsOpen]);

  
  return (
    <aside
      ref={asideRef}
      className={`fixed top-0 left-0 h-screen z-40 border-r border-border bg-card shadow-sm transition-all duration-300 cajon:h-dvh cajon:z-50
        ${isCollapsed ? "w-16" : "w-full md:w-80"}
        ${isCollapsed ? "hidden md:flex cajon:hidden" : "flex"}
      `}
    >
      <div className={`flex flex-col h-full ${isCollapsed ? "p-3" : "p-6"}`}>
        <div className={`flex items-center ${isCollapsed ? "justify-center" : "justify-between"} mb-6`}>
          <button
            type="button"
            onClick={() => onModuleChange("Dashboard")}
            title="Ir al inicio"
            aria-label="Ir al inicio"
            aria-current={activeModule === "Dashboard" ? "page" : undefined}
            className="group/logo flex items-center space-x-2 rounded-lg text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <div className={`${isCollapsed ? "w-8 h-8" : "w-10 h-10"} relative mx-auto`}>
              <Image src="/clasealpha.png" alt="Logo Clase Alpha" fill className="object-contain rounded-lg" />
            </div>
            {!isCollapsed && (
              <span className="text-xl font-bold text-foreground group-hover/logo:scale-105 transition-transform duration-300 ml-2">ERP Clase Alpha 🧡</span>
            )}
          </button>

          {!isCollapsed && (
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer md:hidden cajon:inline-flex cajon:size-11 cajon:shrink-0 cajon:items-center cajon:justify-center cajon:border cajon:border-border"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto cajon:overscroll-contain">
          <Suspense fallback={<div>Cargando...</div>}>
            <Agendas onModuleChange={onModuleChange} activeModule={activeModule} avisos={avisos} collapsed={isCollapsed} onExpand={() => setIsOpen(true)} />
          </Suspense>
        </div>

      </div>
    </aside>
  );
}