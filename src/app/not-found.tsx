"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function NotFound() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          router.replace("/dashboard");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <img
          src="/clasealpha.png"
          alt="Logo Clase Alpha"
          className="w-24 h-24 mx-auto"
        />
        <h1 className="text-2xl font-bold text-foreground">
          Página no encontrada
        </h1>
        <p className="text-muted-foreground">
          Serás redirigido en {" "}
          <span className="font-semibold text-primary">{countdown}</span>{" "}
          segundo{countdown !== 1 ? "s" : ""}...
        </p>
      </div>
    </div>
  );
}
