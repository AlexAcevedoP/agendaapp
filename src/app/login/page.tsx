"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import { destinoTrasLogin } from "@/lib/destino-login";

function destino(): string {
  return destinoTrasLogin(new URLSearchParams(window.location.search).get("next"));
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, authLoading] = useAuthState(auth);

  useEffect(() => {
    if (user && !authLoading) {
      router.replace(destino());
    }
  }, [user, authLoading, router]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace(destino());
    } catch (err: any) {
      setError("Correo o contraseña incorrectos.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-card p-6 sm:p-8 rounded-xl shadow-lg flex flex-col gap-6 border border-border"
      >
        <img src="/clasealpha.png" alt="Logo Clase Alpha" className="w-20 h-20 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-center mb-2">Bienvenido a Control de Prestadores Clase Alpha</h1>
        <Input
          type="email"
          placeholder="Correo electrónico"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
          required
          className="pointer-coarse:h-11"
        />
        <Input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete="current-password"
          required
          className="pointer-coarse:h-11"
        />
        {error && (
          <div className="text-destructive text-sm text-center">{error}</div>
        )}
        <Button type="submit" className="w-full cursor-pointer" disabled={loading}>
          {loading ? "Ingresando..." : "Entrar"}
        </Button>
      </form>
    </div>
  );
}