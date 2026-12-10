import type { CandelarioEvent } from "../types";

export function normalizeLabel(s: string): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

export function expandWanted(wanted: string): Set<string> {
  const base = normalizeLabel(wanted);
  const set = new Set<string>([base]);
  const aliases: Record<string, string[]> = {
    'relatoria acta': ['acta'],
    'asistencia + votacion': ['asistencia + votación', 'asistencia+votacion', 'asistencia+votación'],
  };
  const extra = aliases[base] || [];
  for (const a of extra) set.add(normalizeLabel(a));
  return set;
}

export function extractExtras(e: CandelarioEvent): string[] {
  const extras: string[] = [];
  const src = `${e.title || ''} ${String(e.meta?.modalidad || '')}`.toLowerCase();
  const pushIf = (label: string, cond: boolean) => { if (cond) extras.push(label); };

  if (typeof e.meta?.modalidad === 'string' && e.meta.modalidad) {
    pushIf(String(e.meta.modalidad), true);
  } else {
    pushIf('Asamblea Virtual', /asamblea\s*virtual/.test(src));
    pushIf('Asamblea Presencial', /asamblea\s*presencial/.test(src));
  }

  pushIf('Indumentaria', /indumentaria/.test(src) || (e.serviceType || '').toLowerCase() === 'indumentaria');

  const sonidoRaw = (e.meta as any)?.sonidoQnty;
  const sonidoQ = Number(sonidoRaw || 0);
  const sonidoText = String(sonidoRaw ?? '').toLowerCase();
  const sonidoByText = /sonido\s*doble/i.test(src) || /(x\s*2|\*\s*2)/i.test(src) || /(doble)/i.test(sonidoText);
  pushIf('Sonido Doble', sonidoQ >= 2 || sonidoByText);

  const actaQ = Number((e.meta as any)?.actaQnty || 0);
  const registroQ = Number((e.meta as any)?.registroQnty || 0);
  const conductorQ = Number((e.meta as any)?.conductorQnty || 0);
  const conexionQ = Number((e.meta as any)?.conexionQnty || 0);
  pushIf('Acta', actaQ > 0);
  pushIf('Registro', registroQ > 0);
  pushIf('Conductor', conductorQ > 0);
  pushIf('Conexión', conexionQ > 0);

  const order: Record<string, number> = {
    'Indumentaria': 10,
    'Asamblea Virtual': 20,
    'Asamblea Presencial': 21,
    'Registro': 30,
    'Acta': 40,
    'Conductor': 50,
    'Conexión': 60,
    'Sonido Doble': 90,
  };
  return Array.from(new Set(extras)).sort((a, b) => (order[a] ?? 999) - (order[b] ?? 999));
}
