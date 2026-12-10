"use client";

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface FirmaCanvasHandle {
  obtener: () => Promise<Blob | null>;
  horaDeFirma: () => Date | null;
  limpiar: () => void;
}

const FirmaCanvas = forwardRef<FirmaCanvasHandle, { disabled?: boolean }>(function FirmaCanvas({ disabled }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dibujando = useRef(false);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const firmadaAt = useRef<Date | null>(null);
  const [vacia, setVacia] = useState(true);

  const preparar = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
    firmadaAt.current = null;
    setVacia(true);
  }, []);

  useEffect(() => {
    const t = setTimeout(preparar, 60);
    return () => clearTimeout(t);
  }, [preparar]);

  const vaciaRef = useRef(true);
  vaciaRef.current = vacia;
  useEffect(() => {
    const alCambiar = () => {
      if (vaciaRef.current) preparar();
    };
    window.addEventListener("resize", alCambiar);
    return () => window.removeEventListener("resize", alCambiar);
  }, [preparar]);

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const empezar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    const p = punto(e);
    ultimo.current = p;
    const ctx = e.currentTarget.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = "#111827";
      ctx.fill();
    }
    if (vacia) setVacia(false);
  };

  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujando.current || !ultimo.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const p = punto(e);
    ctx.beginPath();
    ctx.moveTo(ultimo.current.x, ultimo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
    if (vacia) setVacia(false);
  };

  const terminar = () => {
    if (dibujando.current) firmadaAt.current = new Date();
    dibujando.current = false;
    ultimo.current = null;
  };

  useImperativeHandle(
    ref,
    () => ({
      limpiar: preparar,
      horaDeFirma: () => (vacia ? null : firmadaAt.current),
      obtener: () =>
        new Promise<Blob | null>((resolve) => {
          const canvas = canvasRef.current;
          if (!canvas || vacia) return resolve(null);
          canvas.toBlob((b) => resolve(b), "image/png");
        }),
    }),
    [preparar, vacia]
  );

  return (
    <div>
      <div className="relative h-36 rounded-lg border-2 border-dashed border-border bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={terminar}
          onPointerCancel={terminar}
          onPointerLeave={terminar}
          aria-label="Área de firma"
        />
        {vacia && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-base text-gray-500">
            Firme aquí
          </span>
        )}
      </div>
      <div className="mt-1.5 flex justify-end">
        <button
          type="button"
          onClick={preparar}
          disabled={vacia || disabled}
          className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted hover:underline disabled:opacity-40 cursor-pointer"
        >
          Borrar firma
        </button>
      </div>
    </div>
  );
});

export default FirmaCanvas;
