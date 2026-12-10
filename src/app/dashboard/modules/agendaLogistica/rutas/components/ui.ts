export const etiquetaClass = "block text-sm font-medium text-foreground mb-1.5";

export const rotuloClass = "block text-[13px] font-medium text-muted-foreground";

export const chipClass =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium ring-1";

const enfoque = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export const botonPrimario =
  "inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

export const botonSecundario =
  "inline-flex items-center justify-center gap-2 h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

export const botonSecundarioCompacto =
  "inline-flex items-center justify-center gap-1.5 h-9 pointer-coarse:h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

export const botonPeligro =
  "inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

export const botonTexto =
  "inline-flex items-center gap-1.5 h-9 pointer-coarse:h-11 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed " +
  enfoque;

export const botonIcono =
  "inline-grid place-items-center h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed " +
  enfoque;

export const campoTactil = "max-sm:h-11 max-sm:text-base pointer-coarse:h-11";

export const botonTactil =
  "inline-flex items-center justify-center gap-1.5 h-11 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted active:bg-muted cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

export const botonIconoTactil =
  "inline-grid place-items-center h-11 w-11 flex-shrink-0 rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed " +
  enfoque;

export const TONO_FASE = {
  pendiente: "border-dashed border-border bg-background",
  hecha: "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30",
  novedad: "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30",
  otra: "border-dashed border-border bg-muted/40",
} as const;
