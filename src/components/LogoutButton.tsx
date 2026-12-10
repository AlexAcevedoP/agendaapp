"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { LogOut } from "lucide-react";

export default function LogoutButton({ className = "", conTexto = false }: { className?: string; conTexto?: boolean }) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/login");
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
    }
  };

  return (
    <button
      onClick={handleLogout}
      className={conTexto ? `flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive hover:bg-muted transition-colors cursor-pointer ${className}` : `p-2 bg-card border border-border rounded-md shadow-sm hover:bg-muted transition-colors cursor-pointer ${className}`}
      title="Cerrar sesión"
    >
      <LogOut className="w-5 h-5 cursor-pointer" />
      {conTexto && "Salir"}
    </button>
  );
} 