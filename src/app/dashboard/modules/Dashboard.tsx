"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useMenu } from "@/hooks/useMenu";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 18) return "Buenas tardes";
  return "Buenas noches";
}

function getFormattedDate(): string {
  return new Date().toLocaleDateString("es-CO", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function Dashboard() {
  const { loading, userPermission } = usePermissions();
  const { entradas, destinoDe } = useMenu();
  const greeting = getGreeting();
  const formattedDate = getFormattedDate();
  const displayName = userPermission?.displayName?.split(" ")[0] || "";

  const visibleModules = [...entradas].sort((a, b) => {
    if (a.clave === 'admin-panel') return 1;
    if (b.clave === 'admin-panel') return -1;
    return a.nombre.localeCompare(b.nombre, 'es');
  });

  return (
    <div className="space-y-4">
      <div
        className="bg-card border border-border rounded-[20px] p-5 md:p-6 header-card"
        style={{ animation: "fadeInDown 0.6s ease forwards" }}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 relative flex-shrink-0">
            <Image src="/favicon.ico" alt="Clase Alpha" fill className="object-contain rounded" />
          </div>
          <div className="flex-1">
            <h2 className="text-2xl md:text-3xl font-semibold mb-1">
              {displayName ? `${greeting}, ${displayName}` : `${greeting}, bienvenido a Clase Alpha`}
            </h2>
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CalendarDays className="w-4 h-4" />
              <span className="text-sm capitalize">{formattedDate}</span>
            </div>
            <p className="text-muted-foreground text-sm">
              {loading
                ? "Cargando módulos disponibles..."
                : (<>Tienes acceso a <span className="font-semibold text-foreground">{visibleModules.length}</span> módulo{visibleModules.length !== 1 ? 's' : ''}. Selecciona uno para comenzar.</>)
              }
            </p>
          </div>
        </div>
      </div>

      <div
        className="grid gap-[25px] cursor-pointer"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}
      >
        {visibleModules.map((item, idx) => {
          const Icon = item.icon;
          const delay = (idx + 1) * 0.1;
          return (
            <Link
              key={item.clave}
              href={`/dashboard?module=${encodeURIComponent(destinoDe(item))}`}
              className={`module-card group relative rounded-[20px] p-[35px] border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary/40 transition-transform duration-[400ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:-translate-y-[10px] hover:scale-[1.02]`}
              style={{ animation: "fadeInUp 0.6s ease forwards", animationDelay: `${delay}s`, opacity: 0 }}
            >
              <span className={`absolute top-0 left-0 h-[5px] w-full origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-400 ease-in-out rounded-t-[20px] bg-primary/40 dark:bg-primary/50`} />
              <div className="flex items-start gap-4">
                <div className={`w-[70px] h-[70px] rounded-[18px] flex items-center justify-center text-foreground bg-transparent border border-border transition-transform duration-[400ms] group-hover:scale-110 group-hover:rotate-[5deg]`}>
                  <Icon className="w-8 h-8" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base md:text-lg font-semibold text-foreground truncate">{item.nombre}</h3>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{item.desc}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <style jsx global>{`
        @keyframes fadeInDown {
          from { opacity: 0; transform: translateY(-30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .module-card { box-shadow: 0 10px 30px rgba(0,0,0,0.1); }
        @media (hover: hover) { .module-card:hover { box-shadow: 0 20px 50px rgba(0,0,0,0.2); } }
        .header-card { box-shadow: 0 10px 30px rgba(0,0,0,0.08); }
      `}</style>

    </div>
  );
}
