"use client";

import React from "react";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";

type PreactaNotification = {
  cotId: string;
  file: { name: string; url: string };
  createdAt: number;
};

const FETCH_TIMEOUT_MS = 5000;

export default function NotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [notifs, setNotifs] = React.useState<PreactaNotification[]>([]);
  const [loading, setLoading] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const withTimeout = React.useCallback(<T,>(p: Promise<T>, ms: number): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), ms);
      p.then((v) => { clearTimeout(t); resolve(v); })
        .catch((e) => { clearTimeout(t); reject(e); });
    });
  }, []);

  const fetchCandidateCots = React.useCallback(async (): Promise<string[] | null> => {
    try {
      const year = new Date().getFullYear();
      const params = new URLSearchParams();
      params.set("year", String(year));
      params.set("pageSize", "10000");
      params.set("page", "1");
      const res = await withTimeout(fetch(`/api/relatorias?${params.toString()}`, { cache: "no-store" }), FETCH_TIMEOUT_MS);
      if (!res.ok) return [];
      const json = await res.json();
      const events: any[] = json?.events || [];
      const allowedEstados = new Set([null, undefined, '', 'PENDIENTE', 'EN PROCESO', 'DEVOLUCIÓN']);
      const cots = events
        .filter((ev: any) => ev?.notificacion !== true && allowedEstados.has(ev?.estado || ''))
        .map((ev: any) => String(ev.cot || ev.id))
        .filter(Boolean);
      const normalized = cots.map((c) => {
        const u = String(c).trim().toUpperCase();
        return u.startsWith("COT-") ? u : `COT-${u}`;
      });
      return Array.from(new Set(normalized));
    } catch {
      return null;
    }
  }, [withTimeout]);

  const runProbe = React.useCallback(async () => {
    setLoading(true);
    try {
      const candidates = await fetchCandidateCots();
      if (candidates === null) return;
      const candidateSet = new Set(candidates);
      let batchData: Record<string, any> = {};
      if (candidates.length > 0) {
        try {
          const ctrl = new AbortController();
          const abortTimer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
          const res = await fetch('/api/candelario/reportes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: candidates }),
            signal: ctrl.signal,
          }).finally(() => clearTimeout(abortTimer));
          if (res.ok) {
            const json = await res.json();
            batchData = json?.data || {};
          }
        } catch {}
      }
      const re = /preacta/i;
      const newNotifs: PreactaNotification[] = [];
      for (const cot of candidates) {
        const data = batchData[cot] || null;
        const raw = data?.c_reports;
        let items: any[] = [];
        if (Array.isArray(raw)) items = raw;
        else if (typeof raw === 'string') { try { items = JSON.parse(raw); } catch {} }
        const mapped = items
          .map((r: any) => ({ name: String(r?.name || ''), url: String(r?.url || '') }))
          .filter((r) => r.url && (re.test(r.name) || re.test(r.url)));
        if (mapped.length > 0) {
          newNotifs.push({ cotId: cot, file: mapped[0], createdAt: Date.now() });
        }
      }
      setNotifs((prev) => {
        const updated = prev.filter((x) => candidateSet.has(x.cotId));
        for (const n of newNotifs) {
          const key = `${n.cotId}|${n.file.name}`;
          if (!updated.some((x) => `${x.cotId}|${x.file.name}` === key)) {
            updated.push(n);
          }
        }
        return updated;
      });
    } finally {
      setLoading(false);
    }
  }, [fetchCandidateCots]);

  React.useEffect(() => {
    runProbe();
  }, []);

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!open) return;
      const el = containerRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  React.useEffect(() => {
    const onFinalizada = (e: Event) => {
      const raw = (e as CustomEvent).detail?.cotId;
      if (!raw) return;
      const u = String(raw).trim().toUpperCase();
      const cotId = u.startsWith("COT-") ? u : `COT-${u}`;
      setNotifs((prev) => prev.filter((x) => x.cotId !== cotId));
    };
    window.addEventListener("relatoria:finalizada", onFinalizada as EventListener);
    return () => window.removeEventListener("relatoria:finalizada", onFinalizada as EventListener);
  }, []);

  const handleClickNotif = async (n: PreactaNotification) => {
    const params = new URLSearchParams();
    params.set("module", "Relatorias de Actas");
    params.set("cot", n.cotId);
    params.set("file", n.file.name || "");
    try {
      await fetch('/api/relatorias', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cot_id: n.cotId, notificacion: true }),
      });
    } catch { }
    router.push(`/dashboard?${params.toString()}`);
    setNotifs((prev) => prev.filter((x) => !(x.cotId === n.cotId && x.file.name === n.file.name)));
  };

  const count = notifs.length;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label="Notificaciones"
        className="relative rounded-full p-2 border border-border bg-background shadow hover:bg-accent transition-colors cursor-pointer z-40 area-tactil"
        onClick={() => { setOpen(true);  runProbe(); }}
      >
        <Bell className="w-5 h-5" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] leading-none font-semibold w-5 h-5 pointer-events-none">
            {count}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-auto bg-card border border-border rounded-md shadow-lg z-50 cajon:fixed cajon:right-2 cajon:top-[4.5rem] cajon:mt-0 cajon:max-h-[min(24rem,calc(100dvh-5rem))] movil:left-2 movil:w-auto">
          <div className="p-2 border-b border-border flex items-center justify-between pointer-coarse:py-2.5">
            <span className="text-sm font-medium">Notificaciones</span>
            {count > 0 && (
              <button className="text-xs px-2 py-1 border rounded hover:bg-muted/50 area-tactil" onClick={() => setNotifs([])}>Limpiar</button>
            )}
          </div>
          {count === 0 ? (
            <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
              {loading ? (
                <>
                  <span className="inline-block w-3 h-3 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" aria-hidden="true"></span>
                  <span>Buscando…</span>
                </>
              ) : ' Sin Notificaciones'}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {notifs.map((n, idx) => (
                <li key={`${n.cotId}-${n.file.name}-${idx}`}>
                  <button
                    className="w-full text-left p-3 hover:bg-muted/50"
                    onClick={() => handleClickNotif(n)}
                    title={`Ir a ${n.cotId}`}
                  >
                    <div className="text-sm font-medium">Nuevo PREACTA en {n.cotId.replace(/^COT-/i, "")}</div>
                    <div className="text-xs text-muted-foreground truncate" title={n.file.name}>{n.file.name}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
