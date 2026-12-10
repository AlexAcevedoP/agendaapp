export type CandelarioView = "week" | "month" | "list";

export interface CandelarioFilters {
  dateRange: null | { from: Date; to: Date };
  serviceType: null | string;
  tag: null | string;
  cotizacion?: string | null;
}

export interface CandelarioEvent {
  id: string;
  title: string;
  start: Date | null;
  end: Date | null;
  serviceType?: string;
  meta?: Record<string, any>;
  isSecondConvocation?: boolean;
  totalCotizacion?: number;
}
