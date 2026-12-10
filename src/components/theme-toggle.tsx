"use client";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle({ className = "", conTexto = false }: { className?: string; conTexto?: boolean }) {
  const { theme, setTheme } = useTheme();

  return (
    <button
      aria-label={conTexto ? undefined : "Cambiar tema"}
      className={conTexto ? `flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted transition-colors cursor-pointer ${className}` : `relative z-50 inline-flex items-center justify-center rounded-full p-2 border border-border bg-background shadow hover:bg-accent transition-colors cursor-pointer ${className}`}
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      type="button"
    >
      {theme === "dark" ? (
        <Sun className="w-5 h-5 pointer-events-none" />
      ) : (
        <Moon className="w-5 h-5 pointer-events-none" />
      )}
      {conTexto && (theme === "dark" ? "Tema claro" : "Tema oscuro")}
    </button>
  );
}