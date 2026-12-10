"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  FileBarChart,
  Loader2,
  Search,
  Filter,
  BarChart3,
  Table2,
  Package,
  FileText,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Hash,
  ChevronUp,
  ChevronDown,
  Check,
  X,
  RefreshCw,
  CalendarDays,
  Download,
} from "lucide-react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";

interface Resumen {
  totalCotizaciones: number;
  totalItems: number;
  totalItemsDistintos: number;
  totalSubtotal: number;
  totalIva: number;
  totalDescuento: number;
  totalFacturado: number;
}

interface CotizacionRow {
  cotizacion: string;
  fecha: string;
  facturas: string;
  estado: string;
  cliente: string;
  nit: string;
  servicio: string;
  cantidadItems: number;
  cantidadTotal: number;
  subtotal: number;
  iva: number;
  descuento: number;
  total: number;
}

interface ItemRow {
  itemNombre: string;
  vecesUsado: number;
  cantidadTotal: number;
  precioPromedio: number;
  subtotalTotal: number;
  ivaTotal: number;
  totalFacturado: number;
}

interface DetalleRow {
  cotizacion: string;
  fecha: string;
  estado: string;
  cliente: string;
  nit: string;
  direccion: string;
  municipio: string;
  itemId: string;
  itemNombre: string;
  cantidad: number;
  precioUnitario: number;
  descuentoPct: number;
  descuentoValor: number;
  impuestoPct: number;
  ivaValor: number;
  subtotal: number;
  total: number;
  factura: string;
  fechaFactura: string;
}

interface InformesData {
  resumen: Resumen;
  cotizaciones: CotizacionRow[];
  items: ItemRow[];
  detalle: DetalleRow[];
  years: number[];
}

type TabId = "resumen" | "cotizaciones" | "items" | "detalle";
type SortDir = "asc" | "desc";

const TAB_IDS: readonly TabId[] = ["resumen", "cotizaciones", "items", "detalle"];

function fmtMoney(n: number | null | undefined): string {
  const v = Number(n) || 0;
  return v.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtNum(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString("es-CO");
}

function fmtDate(d: string | null | undefined): string {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

function statusLabel(s: string): string {
  switch (s) {
    case "approved": return "Aprobada";
    case "not_approved": return "No aprobada";
    case "waiting": return "Pendiente";
    default: return s || "-";
  }
}

function statusColor(s: string): string {
  switch (s) {
    case "approved": return "bg-green-500/15 text-green-700 dark:text-green-400";
    case "not_approved": return "bg-red-500/15 text-red-700 dark:text-red-400";
    case "waiting": return "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400";
    default: return "bg-muted text-muted-foreground";
  }
}

function MetricCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className={`w-4 h-4 ${color || ""}`} />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-2xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function SortHeader({ label, field, current, dir, onSort }: {
  label: string;
  field: string;
  current: string;
  dir: SortDir;
  onSort: (f: string) => void;
}) {
  const active = current === field;
  return (
    <th
      className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors whitespace-nowrap"
      onClick={() => onSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active && (dir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
      </span>
    </th>
  );
}

function Badge({ text, estado }: { text: string; estado: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(estado)}`}>
      {text}
    </span>
  );
}

function SearchableSelect({ values, onChange, options, allLabel, width }: {
  values: string[];
  onChange: (v: string[]) => void;
  options: string[];
  allLabel: string;
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxH: number; up: boolean } | null>(null);

  const updatePos = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(320, vw - 16);
    const left = Math.min(Math.max(8, r.left), Math.max(8, vw - w - 8));
    const spaceBelow = vh - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const up = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxH = Math.max(180, Math.min(420, up ? spaceAbove : spaceBelow));
    setPos({ top: up ? r.top - 4 : r.bottom + 4, left, width: w, maxH, up });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setSearch("");
  }, []);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, close, updatePos]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return options;
    return options.filter(o => o.toLowerCase().includes(q));
  }, [options, search]);

  const toggle = (v: string) => {
    if (values.includes(v)) onChange(values.filter(x => x !== v));
    else onChange([...values, v]);
  };

  const allFilteredSelected = filtered.length > 0 && filtered.every(o => values.includes(o));
  const toggleAllFiltered = () => {
    if (allFilteredSelected) {
      onChange(values.filter(v => !filtered.includes(v)));
    } else {
      const merged = new Set([...values, ...filtered]);
      onChange(Array.from(merged));
    }
  };

  const display = values.length === 0
    ? allLabel
    : values.length === 1
      ? values[0]
      : `${values.length} seleccionados`;

  const panel = open && pos ? (
    <div
      ref={panelRef}
      className="fixed bg-card border border-border rounded-lg shadow-lg z-[100] flex flex-col"
      style={{
        top: pos.top,
        left: pos.left,
        width: pos.width,
        maxHeight: pos.maxH,
        transform: pos.up ? "translateY(-100%)" : undefined,
      }}
    >
      <div className="p-2 border-b border-border space-y-1.5 flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
          <input
            autoFocus={typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches}
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar..."
            className="w-full pl-7 pr-2 py-1 text-xs border border-border rounded bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 pointer-coarse:min-h-11"
          />
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <button
            type="button"
            onClick={toggleAllFiltered}
            disabled={filtered.length === 0}
            className="text-primary hover:underline disabled:opacity-40 disabled:no-underline pointer-coarse:min-h-11 pointer-coarse:text-sm"
          >
            {allFilteredSelected ? "Deseleccionar todo" : "Seleccionar todo"}
          </button>
          {values.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:text-sm"
            >
              Limpiar ({values.length})
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto py-1">
        {filtered.map(o => {
          const checked = values.includes(o);
          return (
            <button
              key={o}
              type="button"
              onClick={() => toggle(o)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-muted flex items-center gap-2 ${checked ? "bg-primary/5 text-primary font-medium" : ""} pointer-coarse:min-h-11 pointer-coarse:text-sm`}
              title={o}
            >
              <span className={`w-3.5 h-3.5 border rounded flex items-center justify-center flex-shrink-0 ${checked ? "bg-primary border-primary" : "border-border"}`}>
                {checked && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
              </span>
              <span className="truncate">{o}</span>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="px-3 py-2 text-xs text-muted-foreground">Sin resultados</p>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="relative movil:w-full!" style={{ width: width || "200px" }}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => {
          if (open) { close(); return; }
          updatePos();
          setOpen(true);
        }}
        className="w-full px-3 py-1.5 text-xs border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 flex items-center gap-2 pointer-coarse:min-h-11 pointer-coarse:text-sm"
      >
        <span className="truncate flex-1 text-left" title={values.join(", ") || allLabel}>{display}</span>
        {values.length > 0 && (
          <span className="bg-primary/15 text-primary text-[10px] px-1.5 rounded-full font-medium leading-4">{values.length}</span>
        )}
        <ChevronDown className="w-3 h-3 flex-shrink-0 text-muted-foreground" />
      </button>
      {panel && typeof document !== "undefined" ? createPortal(panel, document.body) : null}
    </div>
  );
}

const DEFAULT_YEAR = String(new Date().getFullYear());

export default function Informes() {
  const [data, setData] = useState<InformesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useEstadoSesion("informes:generado", false);

  const [year, setYear] = useEstadoSesion<string>("informes:anio", DEFAULT_YEAR);
  const [dateFrom, setDateFrom] = useEstadoSesion<string>("informes:desde", "");
  const [dateTo, setDateTo] = useEstadoSesion<string>("informes:hasta", "");
  const [invoiceStatus, setInvoiceStatus] = useEstadoSesion<string>("informes:factura", "");
  const [searchInput, setSearchInput] = useEstadoSesion<string>("informes:busqueda", "");

  const [appliedFilters, setAppliedFilters] = useEstadoSesion("informes:aplicados", {
    year: DEFAULT_YEAR, dateFrom: "", dateTo: "", invoiceStatus: "", search: "",
  });

  const [tab, setTab] = usePestanaUrl("sub", TAB_IDS, "resumen");

  const [sortField, setSortField] = useEstadoSesion<string>("informes:ordenCampo", "");
  const [sortDir, setSortDir] = useEstadoSesion<SortDir>("informes:ordenDireccion", "desc");

  const applyFilters = useCallback(() => {
    const newFilters = {
      year: (dateFrom || dateTo) ? "" : year,
      dateFrom,
      dateTo,
      invoiceStatus,
      search: searchInput.trim(),
    };
    setAppliedFilters(newFilters);
    setHasSearched(true);
  }, [year, dateFrom, dateTo, invoiceStatus, searchInput]);

  const fetchData = useCallback(async () => {
    if (!hasSearched) return;
    try {
      setLoading(true);
      setError(null);
      const p = new URLSearchParams();
      if (appliedFilters.dateFrom) p.set("dateFrom", appliedFilters.dateFrom);
      if (appliedFilters.dateTo) p.set("dateTo", appliedFilters.dateTo);
      if (appliedFilters.year) p.set("year", appliedFilters.year);
      if (appliedFilters.invoiceStatus) p.set("invoiceStatus", appliedFilters.invoiceStatus);
      if (appliedFilters.search) p.set("search", appliedFilters.search);
      const qs = p.toString();
      const res = await fetch(`/api/informes${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("Error al obtener datos del informe");
      const json = await res.json();
      if (json.error) throw new Error(json.message || "Error desconocido");
      setData(json);
    } catch (err: any) {
      setError(err.message || "Error al cargar informe");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, hasSearched]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  function sorted<T>(arr: T[]): T[] {
    if (!sortField) return arr;
    return [...arr].sort((a: any, b: any) => {
      const va = a[sortField];
      const vb = b[sortField];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "number" && typeof vb === "number") {
        return sortDir === "asc" ? va - vb : vb - va;
      }
      const sa = String(va).toLowerCase();
      const sb = String(vb).toLowerCase();
      return sortDir === "asc" ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
  }

  const hasFilters = appliedFilters.year || appliedFilters.dateFrom || appliedFilters.dateTo || appliedFilters.invoiceStatus || appliedFilters.search;
  const inputsDirty = !hasSearched
    || year !== appliedFilters.year
    || dateFrom !== appliedFilters.dateFrom
    || dateTo !== appliedFilters.dateTo
    || invoiceStatus !== appliedFilters.invoiceStatus
    || searchInput.trim() !== appliedFilters.search;

  const clearFilters = () => {
    setYear(DEFAULT_YEAR);
    setDateFrom("");
    setDateTo("");
    setInvoiceStatus("");
    setSearchInput("");
    setAppliedFilters({ year: DEFAULT_YEAR, dateFrom: "", dateTo: "", invoiceStatus: "", search: "" });
    setHasSearched(false);
    setData(null);
  };

  const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: "resumen", label: "Resumen General", icon: BarChart3 },
    { id: "cotizaciones", label: "Por Cotizacion", icon: FileText },
    { id: "items", label: "Por Item", icon: Package },
    { id: "detalle", label: "Detalle Completo", icon: Table2 },
  ];

  const exportCSV = useCallback(() => {
    if (!data || !data.detalle.length) return;
    const headers = ["Direccion","Cliente","Cot","Item","precio","cantidad","IVA","% Descuento","$ Descuento","Total Ventas","Factura","Fecha Factura"];
    const escapeCSV = (v: any) => {
      const s = String(v ?? "");
      if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const rows = data.detalle.map((r) => [
      escapeCSV(r.direccion),
      escapeCSV(r.cliente),
      escapeCSV(r.cotizacion),
      escapeCSV(r.itemNombre),
      escapeCSV(r.precioUnitario),
      escapeCSV(r.cantidad),
      escapeCSV(r.ivaValor),
      escapeCSV(r.descuentoPct ? r.descuentoPct + "%" : "0%"),
      escapeCSV(r.descuentoValor),
      escapeCSV(r.total),
      escapeCSV(r.factura || ""),
      escapeCSV(r.fechaFactura || ""),
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe_${appliedFilters.year || appliedFilters.dateFrom || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data, appliedFilters]);

  const exportExcel = useCallback(() => {
    if (!data || !data.detalle.length) return;
    const esc = (v: any) => String(v ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const sum = data.resumen;

    const rango = appliedFilters.dateFrom && appliedFilters.dateTo
      ? `${appliedFilters.dateFrom} a ${appliedFilters.dateTo}`
      : appliedFilters.year ? `Año ${appliedFilters.year}` : "Todo el periodo";

    const headers = ["Cotización", "Factura", "Fecha Factura", "Cliente", "NIT", "Dirección", "Item", "Cantidad", "Precio Unit.", "% Descuento", "$ Descuento", "IVA", "Subtotal", "Total"];

    const detalleRows = data.detalle.map(r => `<tr>
      <td>${esc(r.cotizacion)}</td>
      <td>${esc(r.factura || "")}</td>
      <td>${esc(r.fechaFactura || "")}</td>
      <td>${esc(r.cliente)}</td>
      <td>${esc(r.nit)}</td>
      <td>${esc(r.direccion)}</td>
      <td>${esc(r.itemNombre)}</td>
      <td class="num">${Number(r.cantidad || 0)}</td>
      <td class="num">${Number(r.precioUnitario || 0)}</td>
      <td class="num">${Number(r.descuentoPct || 0)}%</td>
      <td class="num">${Number(r.descuentoValor || 0)}</td>
      <td class="num">${Number(r.ivaValor || 0)}</td>
      <td class="num">${Number(r.subtotal || 0)}</td>
      <td class="num">${Number(r.total || 0)}</td>
    </tr>`).join("");

    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"/>
<style>
  body{font-family:Arial,sans-serif;font-size:11px}
  h1{font-size:14px;margin:0 0 4px}
  .meta{color:#555;font-size:10px;margin:0 0 12px}
  table{border-collapse:collapse;margin-top:8px}
  th{background:#f5b041;color:#fff;padding:6px 8px;border:1px solid #ccc;text-align:left}
  td{padding:5px 8px;border:1px solid #e6e6e6}
  td.num{text-align:right;mso-number-format:"#,##0"}
  .resumen th{background:#374151}
  .resumen td{font-weight:bold}
</style></head>
<body>
  <h1>Informe de Facturación</h1>
  <p class="meta">Periodo: ${esc(rango)} &middot; Generado: ${esc(new Date().toLocaleString("es-CO"))}</p>
  <table class="resumen">
    <tr><th>Cotizaciones</th><th>Items cotizados</th><th>Items distintos</th><th>Subtotal</th><th>IVA</th><th>Descuento</th><th>Total Facturado</th></tr>
    <tr>
      <td class="num">${sum.totalCotizaciones}</td>
      <td class="num">${sum.totalItems}</td>
      <td class="num">${sum.totalItemsDistintos}</td>
      <td class="num">${sum.totalSubtotal}</td>
      <td class="num">${sum.totalIva}</td>
      <td class="num">${sum.totalDescuento}</td>
      <td class="num">${sum.totalFacturado}</td>
    </tr>
  </table>
  <br/>
  <table>
    <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${detalleRows}</tbody>
  </table>
</body></html>`;

    const blob = new Blob(["\uFEFF" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe_${appliedFilters.year || appliedFilters.dateFrom || "all"}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data, appliedFilters]);

  const exportPDF = useCallback(async () => {
    if (!data) return;
    const { default: jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 10;
    const sum = data.resumen;

    const rango = appliedFilters.dateFrom && appliedFilters.dateTo
      ? `${appliedFilters.dateFrom} al ${appliedFilters.dateTo}`
      : appliedFilters.year ? `Año ${appliedFilters.year}` : "Todo el periodo";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("Informe de Facturación", marginX, 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text(`Periodo: ${rango}`, marginX, 20);
    doc.text(`Generado: ${new Date().toLocaleString("es-CO")}`, marginX, 25);
    doc.setTextColor(0);

    let y = 34;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Resumen general", marginX, y);
    y += 5;
    doc.setFontSize(9);

    const resumenCells: [string, string][] = [
      ["Cotizaciones", fmtNum(sum.totalCotizaciones)],
      ["Items cotizados", fmtNum(sum.totalItems)],
      ["Items distintos", fmtNum(sum.totalItemsDistintos)],
      ["Subtotal", fmtMoney(sum.totalSubtotal)],
      ["IVA", fmtMoney(sum.totalIva)],
      ["Descuento", fmtMoney(sum.totalDescuento)],
      ["Total Facturado", fmtMoney(sum.totalFacturado)],
    ];
    const cellW = (pageWidth - marginX * 2) / resumenCells.length;
    doc.setFillColor(245, 176, 65);
    doc.setTextColor(255);
    doc.rect(marginX, y, pageWidth - marginX * 2, 6, "F");
    resumenCells.forEach((c, i) => {
      doc.text(c[0], marginX + cellW * i + 2, y + 4);
    });
    y += 6;
    doc.setTextColor(0);
    doc.setFont("helvetica", "bold");
    resumenCells.forEach((c, i) => {
      doc.text(c[1], marginX + cellW * i + 2, y + 4);
    });
    y += 8;
    doc.setFont("helvetica", "normal");

    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Detalle por item", marginX, y);
    y += 5;
    doc.setFontSize(7.5);

    const cols: { label: string; w: number; key: keyof DetalleRow; money?: boolean; num?: boolean }[] = [
      { label: "Cot.",     w: 20, key: "cotizacion" },
      { label: "Factura",  w: 24, key: "factura" },
      { label: "Fecha",    w: 22, key: "fechaFactura" },
      { label: "Cliente",  w: 50, key: "cliente" },
      { label: "Item",     w: 55, key: "itemNombre" },
      { label: "Cant.",    w: 13, key: "cantidad", num: true },
      { label: "Precio",   w: 22, key: "precioUnitario", money: true },
      { label: "Subtot.",  w: 25, key: "subtotal", money: true },
      { label: "IVA",      w: 20, key: "ivaValor", money: true },
      { label: "Total",    w: 26, key: "total", money: true },
    ];
    const totalW = cols.reduce((s, c) => s + c.w, 0);

    const drawHeader = () => {
      doc.setFillColor(55, 65, 81);
      doc.setTextColor(255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.rect(marginX, y, totalW, 5.5, "F");
      let x = marginX;
      cols.forEach(c => {
        doc.text(c.label, x + 1.5, y + 3.8);
        x += c.w;
      });
      y += 5.5;
      doc.setTextColor(0);
      doc.setFont("helvetica", "normal");
    };

    drawHeader();
    let zebra = false;

    data.detalle.forEach(r => {
      if (y > pageHeight - 10) {
        doc.addPage();
        y = 12;
        drawHeader();
        zebra = false;
      }
      if (zebra) {
        doc.setFillColor(249, 250, 251);
        doc.rect(marginX, y, totalW, 4.5, "F");
      }
      let x = marginX;
      cols.forEach(c => {
        const raw: any = (r as any)[c.key];
        let val: string;
        if (c.money) val = fmtMoney(Number(raw || 0));
        else if (c.num) val = fmtNum(Number(raw || 0));
        else val = String(raw ?? "");
        const maxW = c.w - 2;
        const txt = doc.splitTextToSize(val, maxW)[0] || "";
        doc.text(txt, x + 1.5, y + 3.2);
        x += c.w;
      });
      y += 4.5;
      zebra = !zebra;
    });

    if (y > pageHeight - 10) { doc.addPage(); y = 12; }
    doc.setFont("helvetica", "bold");
    doc.setFillColor(245, 176, 65);
    doc.setTextColor(255);
    doc.rect(marginX, y, totalW, 5.5, "F");
    doc.text(`Total (${data.detalle.length} registros)`, marginX + 1.5, y + 3.8);
    doc.text(fmtMoney(sum.totalFacturado), marginX + totalW - 27, y + 3.8);
    doc.setTextColor(0);

    doc.save(`informe_${appliedFilters.year || appliedFilters.dateFrom || "all"}.pdf`);
  }, [data, appliedFilters]);

  const detalleSubtotals = useMemo(() => {
    if (!data) return { cantidad: 0, subtotal: 0, iva: 0, total: 0 };
    return data.detalle.reduce(
      (acc, r) => ({
        cantidad: acc.cantidad + Number(r.cantidad || 0),
        subtotal: acc.subtotal + Number(r.subtotal || 0),
        iva: acc.iva + Number(r.ivaValor || 0),
        total: acc.total + Number(r.total || 0),
      }),
      { cantidad: 0, subtotal: 0, iva: 0, total: 0 }
    );
  }, [data]);

  const resumen = data?.resumen;

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
  

        <div className="flex flex-wrap items-center gap-2" onKeyDown={e => { if (e.key === "Enter") applyFilters(); }}>
          <Filter className="w-4 h-4 text-muted-foreground" />
          <div className="relative movil:w-full">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar cotizacion o cliente..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-border rounded-lg bg-background text-foreground w-56 focus:outline-none focus:ring-1 focus:ring-primary/40 pointer-coarse:min-h-11 movil:w-full"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 border border-border rounded-lg px-2.5 py-1 bg-background pointer-coarse:min-h-11 movil:flex movil:w-full">
            <CalendarDays className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <input
              type="date"
              value={dateFrom}
              onChange={e => { setDateFrom(e.target.value); if (e.target.value) setYear(""); }}
              className="text-xs bg-transparent text-foreground focus:outline-none w-[110px] pointer-coarse:w-[140px] movil:w-auto movil:min-w-0 movil:flex-1"
              placeholder="Desde"
            />
            <span className="text-xs text-muted-foreground">a</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => { setDateTo(e.target.value); if (e.target.value) setYear(""); }}
              className="text-xs bg-transparent text-foreground focus:outline-none w-[110px] pointer-coarse:w-[140px] movil:w-auto movil:min-w-0 movil:flex-1"
              placeholder="Hasta"
            />
          </div>
          <select
            value={dateFrom || dateTo ? "" : year}
            onChange={e => { setYear(e.target.value); setDateFrom(""); setDateTo(""); }}
            disabled={!!(dateFrom || dateTo)}
            className="px-3 py-1.5 text-xs border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-40 pointer-coarse:min-h-11 movil:min-w-0 movil:flex-1"
          >
            <option value="">Ano</option>
            {(data?.years ?? []).map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            value={invoiceStatus}
            onChange={e => setInvoiceStatus(e.target.value)}
            className="px-3 py-1.5 text-xs border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 pointer-coarse:min-h-11 movil:min-w-0 movil:flex-1"
            title="Estado de la factura"
          >
            <option value="">Todas (sin anuladas)</option>
            <option value="closed">Cobradas</option>
            <option value="open">Por cobrar</option>
            <option value="draft">Borrador</option>
          </select>
          <button
            onClick={applyFilters}
            disabled={loading || !inputsDirty}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              inputsDirty
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-muted text-muted-foreground cursor-default"
            } disabled:opacity-50 pointer-coarse:min-h-11 movil:flex-1 movil:justify-center`}
          >
            <Search className="w-3.5 h-3.5" />
            Aplicar
          </button>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pointer-coarse:min-h-11"
            >
              <X className="w-3 h-3" />
              Limpiar
            </button>
          )}
          {loading && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
          {hasSearched && (
            <div className="inline-flex items-center gap-2 ml-auto movil:ml-0 movil:w-full movil:flex-wrap">
              <button
                onClick={fetchData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-50 pointer-coarse:min-h-11"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                Actualizar
              </button>
              {data && data.detalle.length > 0 && (
                <div className="inline-flex items-center gap-1.5 movil:flex-wrap">
                  <button
                    onClick={exportCSV}
                    title="Exportar como CSV"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors pointer-coarse:min-h-11"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    onClick={exportExcel}
                    title="Exportar como Excel (.xls)"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-green-700 text-white hover:bg-green-800 transition-colors pointer-coarse:min-h-11"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Excel
                  </button>
                  <button
                    onClick={exportPDF}
                    title="Exportar como PDF"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors pointer-coarse:min-h-11"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {loading && !data && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
          <p className="text-sm text-muted-foreground">Cargando informe...</p>
        </div>
      )}

      {error && !data && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <button onClick={fetchData} className="mt-3 text-xs text-primary hover:underline">Reintentar</button>
        </div>
      )}

      {!data && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Search className="w-8 h-8 mb-3 opacity-40" />
          <p className="text-sm">Aplica los filtros para generar el informe.</p>
        </div>
      )}

      {data && resumen && (
        <div className="relative">
          {loading && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-20 flex items-center justify-center rounded-2xl">
              <div className="bg-card border border-border rounded-xl px-4 py-3 shadow-lg flex items-center gap-2">
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
                <span className="text-sm text-foreground">Actualizando informe...</span>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <MetricCard icon={FileText} label="Cotizaciones" value={fmtNum(resumen.totalCotizaciones)} color="text-blue-500" />
            <MetricCard icon={Hash} label="Items cotizados" value={fmtNum(resumen.totalItems)} sub={`${fmtNum(resumen.totalItemsDistintos)} distintos`} color="text-violet-500" />
            <MetricCard icon={TrendingUp} label="Subtotal" value={fmtMoney(resumen.totalSubtotal)} color="text-emerald-500" />
            <MetricCard icon={DollarSign} label="IVA" value={fmtMoney(resumen.totalIva)} color="text-amber-500" />
            <MetricCard icon={TrendingDown} label="Descuento" value={fmtMoney(resumen.totalDescuento)} color="text-rose-500" />
            <MetricCard icon={DollarSign} label="Total Facturado" value={fmtMoney(resumen.totalFacturado)} color="text-primary" />
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="border-b border-border flex overflow-x-auto">
              {tabs.map(t => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => { setTab(t.id); setSortField(""); }}
                    className={`flex items-center gap-2 px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
                      active
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="p-4">
              {tab === "resumen" && <ResumenTab resumen={resumen} items={data.items} />}
              {tab === "cotizaciones" && (
                <CotizacionesTab rows={sorted(data.cotizaciones)} sortField={sortField} sortDir={sortDir} onSort={handleSort} />
              )}
              {tab === "items" && (
                <ItemsTab rows={sorted(data.items)} sortField={sortField} sortDir={sortDir} onSort={handleSort} />
              )}
              {tab === "detalle" && (
                <DetalleTab rows={sorted(data.detalle)} subtotals={detalleSubtotals} sortField={sortField} sortDir={sortDir} onSort={handleSort} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ResumenTab({ resumen, items }: { resumen: Resumen; items: ItemRow[] }) {
  const rows = [
    { metrica: "Total cotizaciones", valor: fmtNum(resumen.totalCotizaciones) },
    { metrica: "Total items cotizados", valor: fmtNum(resumen.totalItems) },
    { metrica: "Items distintos", valor: fmtNum(resumen.totalItemsDistintos) },
    { metrica: "Subtotal", valor: fmtMoney(resumen.totalSubtotal) },
    { metrica: "IVA total", valor: fmtMoney(resumen.totalIva) },
    { metrica: "Descuento total", valor: fmtMoney(resumen.totalDescuento) },
    { metrica: "Total facturado", valor: fmtMoney(resumen.totalFacturado) },
  ];

  const topItems = items.slice(0, 10);
  const maxItemValue = topItems.reduce((m, i) => Math.max(m, i.totalFacturado), 0) || 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="overflow-x-auto">
        <table className="w-full max-w-lg">
          <thead>
            <tr className="border-b border-border">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Metrica</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Valor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={`border-b border-border/50 ${i === rows.length - 1 ? "font-bold bg-primary/5" : ""}`}>
                <td className="px-4 py-3 text-sm text-foreground">{r.metrica}</td>
                <td className="px-4 py-3 text-sm text-foreground text-right">{r.valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-muted/20 border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <Package className="w-4 h-4 text-violet-500" />
          <h3 className="text-sm font-semibold text-foreground">Top items facturados</h3>
        </div>
        {topItems.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">Sin datos para graficar.</p>
        ) : (
          <div className="space-y-2.5">
            {topItems.map((it, i) => {
              const pct = (it.totalFacturado / maxItemValue) * 100;
              return (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between items-center gap-2 text-xs">
                    <span className="truncate text-foreground flex-1" title={it.itemNombre}>
                      {i + 1}. {it.itemNombre}
                    </span>
                    <span className="tabular-nums font-medium text-muted-foreground whitespace-nowrap">
                      {fmtMoney(it.totalFacturado)}
                    </span>
                  </div>
                  <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-400 to-orange-600 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function CotizacionesTab({ rows, sortField, sortDir, onSort }: {
  rows: CotizacionRow[];
  sortField: string;
  sortDir: SortDir;
  onSort: (f: string) => void;
}) {
  const [filterCotizacion, setFilterCotizacion] = useEstadoSesion<string[]>("informes:cotizaciones:cotizacion", []);
  const [filterCliente, setFilterCliente] = useEstadoSesion<string[]>("informes:cotizaciones:cliente", []);

  const cotizacionOptions = useMemo(() => {
    const set = new Set<string>();
    rows
      .filter(r => filterCliente.length === 0 || filterCliente.includes(r.cliente))
      .forEach(r => { if (r.cotizacion) set.add(r.cotizacion); });
    return Array.from(set).sort();
  }, [rows, filterCliente]);

  const clienteOptions = useMemo(() => {
    const set = new Set<string>();
    rows
      .filter(r => filterCotizacion.length === 0 || filterCotizacion.includes(r.cotizacion))
      .forEach(r => { if (r.cliente) set.add(r.cliente); });
    return Array.from(set).sort();
  }, [rows, filterCotizacion]);

  const filteredRows = useMemo(() => {
    return rows.filter(r =>
      (filterCotizacion.length === 0 || filterCotizacion.includes(r.cotizacion)) &&
      (filterCliente.length === 0 || filterCliente.includes(r.cliente))
    );
  }, [rows, filterCotizacion, filterCliente]);

  const totals = useMemo(() => filteredRows.reduce(
    (acc, r) => ({
      items: acc.items + Number(r.cantidadItems || 0),
      subtotal: acc.subtotal + Number(r.subtotal || 0),
      iva: acc.iva + Number(r.iva || 0),
      descuento: acc.descuento + Number(r.descuento || 0),
      total: acc.total + Number(r.total || 0),
    }),
    { items: 0, subtotal: 0, iva: 0, descuento: 0, total: 0 }
  ), [filteredRows]);

  if (rows.length === 0) return <Empty />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="w-3.5 h-3.5 text-muted-foreground" />
        <SearchableSelect
          values={filterCotizacion}
          onChange={setFilterCotizacion}
          options={cotizacionOptions}
          allLabel="Todas las cotizaciones"
          width="200px"
        />
        <SearchableSelect
          values={filterCliente}
          onChange={setFilterCliente}
          options={clienteOptions}
          allLabel="Todos los clientes"
          width="240px"
        />
        {(filterCotizacion.length > 0 || filterCliente.length > 0) && (
          <button
            onClick={() => { setFilterCotizacion([]); setFilterCliente([]); }}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pointer-coarse:min-h-11"
          >
            <X className="w-3 h-3" />
            Limpiar
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {filteredRows.length} de {rows.length} cotizaciones
        </span>
      </div>
      {filteredRows.length === 0 ? <Empty /> : (
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            <SortHeader label="Cotizacion" field="cotizacion" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Factura" field="facturas" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Cliente" field="cliente" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Items" field="cantidadItems" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Subtotal" field="subtotal" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="IVA" field="iva" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Desc." field="descuento" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Total" field="total" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Fecha factura" field="fecha" current={sortField} dir={sortDir} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {filteredRows.map((r, i) => (
            <tr key={i} className="border-b border-border/40 hover:bg-muted/30 transition-colors">
              <td className="px-3 py-2.5 font-medium text-foreground whitespace-nowrap">{r.cotizacion}</td>
              <td className="px-3 py-2.5 text-foreground max-w-[160px] truncate" title={r.facturas}>{r.facturas || "-"}</td>
              <td className="px-3 py-2.5 text-foreground max-w-[200px] truncate" title={r.cliente}>{r.cliente || "-"}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{r.cantidadItems}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.subtotal)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.iva)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.descuento)}</td>
              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{fmtMoney(r.total)}</td>
              <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{fmtDate(r.fecha)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-border bg-muted/40 font-semibold">
            <td className="px-3 py-3" colSpan={4}>Total ({filteredRows.length} cotizaciones)</td>
            <td className="px-3 py-3 text-right tabular-nums">{fmtNum(totals.items)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.subtotal)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.iva)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.descuento)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.total)}</td>
            <td className="px-3 py-3"></td>
          </tr>
        </tfoot>
      </table>
      </div>
      )}
    </div>
  );
}

function ItemsTab({ rows, sortField, sortDir, onSort }: {
  rows: ItemRow[];
  sortField: string;
  sortDir: SortDir;
  onSort: (f: string) => void;
}) {
  const [filterItem, setFilterItem] = useEstadoSesion<string[]>("informes:items:item", []);

  const itemOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach(r => { if (r.itemNombre) set.add(r.itemNombre); });
    return Array.from(set).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter(r => filterItem.length === 0 || filterItem.includes(r.itemNombre));
  }, [rows, filterItem]);

  const totals = useMemo(() => filteredRows.reduce(
    (acc, r) => ({
      veces: acc.veces + Number(r.vecesUsado || 0),
      cantidad: acc.cantidad + Number(r.cantidadTotal || 0),
      subtotal: acc.subtotal + Number(r.subtotalTotal || 0),
      iva: acc.iva + Number(r.ivaTotal || 0),
      total: acc.total + Number(r.totalFacturado || 0),
    }),
    { veces: 0, cantidad: 0, subtotal: 0, iva: 0, total: 0 }
  ), [filteredRows]);

  if (rows.length === 0) return <Empty />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="w-3.5 h-3.5 text-muted-foreground" />
        <SearchableSelect
          values={filterItem}
          onChange={setFilterItem}
          options={itemOptions}
          allLabel="Todos los items"
          width="320px"
        />
        {filterItem.length > 0 && (
          <button
            onClick={() => setFilterItem([])}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pointer-coarse:min-h-11"
          >
            <X className="w-3 h-3" />
            Limpiar
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {filteredRows.length} de {rows.length} items
        </span>
      </div>
      {filteredRows.length === 0 ? <Empty /> : (
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            <SortHeader label="Item" field="itemNombre" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Veces usado" field="vecesUsado" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Cant. Total" field="cantidadTotal" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Precio Prom." field="precioPromedio" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Subtotal" field="subtotalTotal" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="IVA" field="ivaTotal" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Total Facturado" field="totalFacturado" current={sortField} dir={sortDir} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {filteredRows.map((r, i) => (
            <tr key={i} className="border-b border-border/40 hover:bg-muted/30 transition-colors">
              <td className="px-3 py-2.5 font-medium text-foreground max-w-[250px] truncate" title={r.itemNombre}>{r.itemNombre}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(r.vecesUsado)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(r.cantidadTotal)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.precioPromedio)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.subtotalTotal)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.ivaTotal)}</td>
              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{fmtMoney(r.totalFacturado)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-border bg-muted/40 font-semibold">
            <td className="px-3 py-3">Total ({filteredRows.length} items distintos)</td>
            <td className="px-3 py-3 text-right tabular-nums">{fmtNum(totals.veces)}</td>
            <td className="px-3 py-3 text-right tabular-nums">{fmtNum(totals.cantidad)}</td>
            <td className="px-3 py-3"></td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.subtotal)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.iva)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(totals.total)}</td>
          </tr>
        </tfoot>
      </table>
      </div>
      )}
    </div>
  );
}

function DetalleTab({ rows, subtotals, sortField, sortDir, onSort }: {
  rows: DetalleRow[];
  subtotals: { cantidad: number; subtotal: number; iva: number; total: number };
  sortField: string;
  sortDir: SortDir;
  onSort: (f: string) => void;
}) {
  const [filterCotizacion, setFilterCotizacion] = useEstadoSesion<string[]>("informes:detalle:cotizacion", []);
  const [filterItem, setFilterItem] = useEstadoSesion<string[]>("informes:detalle:item", []);
  const [filterCliente, setFilterCliente] = useEstadoSesion<string[]>("informes:detalle:cliente", []);

  const cotizacionOptions = useMemo(() => {
    const set = new Set<string>();
    rows
      .filter(r =>
        (filterItem.length === 0 || filterItem.includes(r.itemNombre)) &&
        (filterCliente.length === 0 || filterCliente.includes(r.cliente))
      )
      .forEach(r => { if (r.cotizacion) set.add(r.cotizacion); });
    return Array.from(set).sort();
  }, [rows, filterItem, filterCliente]);

  const itemOptions = useMemo(() => {
    const set = new Set<string>();
    rows
      .filter(r =>
        (filterCotizacion.length === 0 || filterCotizacion.includes(r.cotizacion)) &&
        (filterCliente.length === 0 || filterCliente.includes(r.cliente))
      )
      .forEach(r => { if (r.itemNombre) set.add(r.itemNombre); });
    return Array.from(set).sort();
  }, [rows, filterCotizacion, filterCliente]);

  const clienteOptions = useMemo(() => {
    const set = new Set<string>();
    rows
      .filter(r =>
        (filterCotizacion.length === 0 || filterCotizacion.includes(r.cotizacion)) &&
        (filterItem.length === 0 || filterItem.includes(r.itemNombre))
      )
      .forEach(r => { if (r.cliente) set.add(r.cliente); });
    return Array.from(set).sort();
  }, [rows, filterCotizacion, filterItem]);

  const filteredRows = useMemo(() => {
    return rows.filter(r =>
      (filterCotizacion.length === 0 || filterCotizacion.includes(r.cotizacion)) &&
      (filterItem.length === 0 || filterItem.includes(r.itemNombre)) &&
      (filterCliente.length === 0 || filterCliente.includes(r.cliente))
    );
  }, [rows, filterCotizacion, filterItem, filterCliente]);

  const localSubtotals = useMemo(() => filteredRows.reduce(
    (acc, r) => ({
      cantidad: acc.cantidad + Number(r.cantidad || 0),
      subtotal: acc.subtotal + Number(r.subtotal || 0),
      iva: acc.iva + Number(r.ivaValor || 0),
      total: acc.total + Number(r.total || 0),
    }),
    { cantidad: 0, subtotal: 0, iva: 0, total: 0 }
  ), [filteredRows]);

  if (rows.length === 0) return <Empty />;

  const hasLocalFilter = filterCotizacion.length > 0 || filterItem.length > 0 || filterCliente.length > 0;
  const displaySubtotals = hasLocalFilter ? localSubtotals : subtotals;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="w-3.5 h-3.5 text-muted-foreground" />
        <SearchableSelect
          values={filterCotizacion}
          onChange={setFilterCotizacion}
          options={cotizacionOptions}
          allLabel="Todas las cotizaciones"
          width="200px"
        />
        <SearchableSelect
          values={filterItem}
          onChange={setFilterItem}
          options={itemOptions}
          allLabel="Todos los items"
          width="260px"
        />
        <SearchableSelect
          values={filterCliente}
          onChange={setFilterCliente}
          options={clienteOptions}
          allLabel="Todos los clientes"
          width="220px"
        />
        {hasLocalFilter && (
          <button
            onClick={() => { setFilterCotizacion([]); setFilterItem([]); setFilterCliente([]); }}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pointer-coarse:min-h-11"
          >
            <X className="w-3 h-3" />
            Limpiar
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {filteredRows.length} de {rows.length} registros
        </span>
      </div>
      {filteredRows.length === 0 ? <Empty /> : (
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            <SortHeader label="Cotizacion" field="cotizacion" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Factura" field="factura" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Cliente" field="cliente" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Item" field="itemNombre" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Cant." field="cantidad" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Precio Unit." field="precioUnitario" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Desc. %" field="descuentoPct" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Subtotal" field="subtotal" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="IVA" field="ivaValor" current={sortField} dir={sortDir} onSort={onSort} />
            <SortHeader label="Total" field="total" current={sortField} dir={sortDir} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {filteredRows.map((r, i) => (
            <tr key={i} className="border-b border-border/40 hover:bg-muted/30 transition-colors">
              <td className="px-3 py-2.5 font-medium text-foreground whitespace-nowrap">{r.cotizacion}</td>
              <td className="px-3 py-2.5 text-foreground max-w-[140px] truncate" title={r.factura}>{r.factura || "-"}</td>
              <td className="px-3 py-2.5 text-foreground max-w-[160px] truncate" title={r.cliente}>{r.cliente || "-"}</td>
              <td className="px-3 py-2.5 text-foreground max-w-[200px] truncate" title={r.itemNombre}>{r.itemNombre || "-"}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(r.cantidad)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.precioUnitario)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{Number(r.descuentoPct || 0)}%</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.subtotal)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMoney(r.ivaValor)}</td>
              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{fmtMoney(r.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-border bg-muted/40 font-semibold">
            <td className="px-3 py-3" colSpan={4}>Total ({filteredRows.length} registros)</td>
            <td className="px-3 py-3 text-right tabular-nums">{fmtNum(displaySubtotals.cantidad)}</td>
            <td className="px-3 py-3"></td>
            <td className="px-3 py-3"></td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(displaySubtotals.subtotal)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(displaySubtotals.iva)}</td>
            <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtMoney(displaySubtotals.total)}</td>
          </tr>
        </tfoot>
      </table>
      </div>
      )}
    </div>
  );
}

function Empty() {
  return (
    <div className="flex flex-col items-center py-12 text-muted-foreground">
      <Table2 className="w-10 h-10 mb-3 opacity-40" />
      <p className="text-sm">No se encontraron datos con los filtros seleccionados.</p>
    </div>
  );
}
