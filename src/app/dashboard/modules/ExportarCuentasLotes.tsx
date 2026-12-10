"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { X, Download, Loader2, CheckSquare, Square, FileArchive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CuentaCobro = {
  id: string;
  createdByName: string;
  dateCreated: string;
  c_total: number | string;
  c_total_pagar?: number | string;
  c_cc_status: 0 | 1 | boolean | string;
  c_pay_status: 0 | 1 | boolean | string;
};

type CuentaCobroDetail = CuentaCobro & {
  c_id_alegra?: string | number | null;
  c_documento?: string | number | null;
  c_direccion?: string | null;
  c_email?: string | null;
  c_observations?: string | null;
  c_signature?: string | null;
  c_bank_name?: string | null;
  c_account_type?: string | null;
  c_account_number?: string | null;
  c_cc?: string | number | null;
  services?: Array<any> | null;
  c_extra_hour_value?: number | string | null;
  c_adjust?: number | string | null;
  c_withhold?: number | string | null;
};

function formatCOP(v: any) {
  const n = Number(v) || 0;
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}

function cap(s: string) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function formatDate(str: string) {
  if (!str) return "";
  let dateStr = str.replace(/ /g, "T");
  if (!/Z|[+-]\d{2}:\d{2}/.test(dateStr)) {
    dateStr += "-05:00";
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return str;
  const parts = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (type: string) => parts.find(p => p.type === type)?.value || "";
  const weekday = cap(get("weekday"));
  const day = get("day");
  const month = cap(get("month"));
  const year = get("year");
  let hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod");
  const ampm = dayPeriod ? (dayPeriod.toLowerCase().includes("p") ? " Pm" : " Am") : "";
  return `${weekday}, ${day} de ${month} del ${year} a las ${hour}:${minute}${ampm}`;
}

function asBool(v: any) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v === 1;
  if (typeof v === "string") return v.toLowerCase() === "true" || v === "1";
  return false;
}

export default function ExportarCuentasLotes({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [items, setItems] = useState<CuentaCobro[]>([]);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState("");
  const [ccStatus, setCcStatus] = useState<"all" | "true" | "false">("all");
  const [payStatus, setPayStatus] = useState<"all" | "true" | "false">("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState({ current: 0, total: 0 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageSize = 30;

  const debouncedQ = useDebounced(q, 300);

  useEffect(() => {
    setItems([]);
    setPage(1);
    setHasMore(true);
    setSelected(new Set());
  }, [debouncedQ, ccStatus, payStatus, dateFrom, dateTo]);

  const fetchItems = useCallback(async (pageNum: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    const params = new URLSearchParams();
    params.set("page", String(pageNum));
    params.set("pageSize", String(pageSize));
    if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
    if (ccStatus !== "all") params.set("c_cc_status", ccStatus);
    if (payStatus !== "all") params.set("c_pay_status", payStatus);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    try {
      const res = await fetch(`/api/cuentas-cobro?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const newItems = Array.isArray(data.items) ? data.items : [];
        if (append) {
          setItems(prev => [...prev, ...newItems]);
        } else {
          setItems(newItems);
        }
        setTotalItems(data.total || 0);
        setHasMore(pageNum < (data.totalPages || 1));
      }
    } catch (e) {
      console.error("Error fetching cuentas:", e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedQ, ccStatus, payStatus, dateFrom, dateTo]);

  useEffect(() => {
    if (isOpen) {
      fetchItems(1, false);
    }
  }, [isOpen, fetchItems]);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current || loadingMore || !hasMore) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    if (scrollTop + clientHeight >= scrollHeight - 100) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchItems(nextPage, true);
    }
  }, [page, loadingMore, hasMore, fetchItems]);

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(items.map(i => i.id)));
  };

  const deselectAll = () => {
    setSelected(new Set());
  };

  const getImageAsBase64 = async (url: string): Promise<string | null> => {
    if (!url) return null;
    if (url.startsWith("data:")) return url;
    try {
      const res = await fetch(`/api/proxy-image?url=${encodeURIComponent(url)}`);
      if (res.ok) {
        const data = await res.json();
        return data.dataUrl || null;
      }
    } catch (e) {
      console.error("Failed to proxy image:", e);
    }
    return null;
  };

  const exportSelected = async () => {
    if (selected.size === 0) return;

    setExporting(true);
    setExportProgress({ current: 0, total: selected.size });

    try {
      const [{ default: JSZip }, { default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import("jszip"),
        import("html2canvas"),
        import("jspdf"),
      ]);

      const zip = new JSZip();
      const selectedIds = Array.from(selected);
      let successCount = 0;

      for (let i = 0; i < selectedIds.length; i++) {
        const id = selectedIds[i];
        setExportProgress({ current: i + 1, total: selectedIds.length });

        try {
          const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(id)}`, { cache: "no-store" });
          if (!res.ok) {
            console.error(`Failed to fetch cuenta ${id}: ${res.status}`);
            continue;
          }
          const detail: CuentaCobroDetail = await res.json();

          let signatureBase64: string | null = null;
          if (detail.c_signature && detail.c_signature.startsWith("http")) {
            signatureBase64 = await getImageAsBase64(detail.c_signature);
          } else {
            signatureBase64 = detail.c_signature || null;
          }

          const iframe = document.createElement("iframe");
          iframe.style.position = "fixed";
          iframe.style.left = "-9999px";
          iframe.style.top = "0";
          iframe.style.width = "794px";
          iframe.style.height = "1123px";
          iframe.style.border = "none";
          iframe.style.zIndex = "-1";
          document.body.appendChild(iframe);

          await new Promise<void>((resolve) => {
            iframe.onload = () => resolve();
            iframe.srcdoc = "<!DOCTYPE html><html><head></head><body></body></html>";
          });

          const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
          if (!iframeDoc) {
            document.body.removeChild(iframe);
            continue;
          }

          const htmlContent = generateCuentaCobroHTML({ ...detail, c_signature: signatureBase64 });
          
          iframeDoc.body.innerHTML = htmlContent;
          iframeDoc.body.style.margin = "0";
          iframeDoc.body.style.padding = "0";
          iframeDoc.body.style.backgroundColor = "#ffffff";

          const images = iframeDoc.querySelectorAll("img");
          await Promise.all(
            Array.from(images).map(
              (img) =>
                new Promise<void>((resolve) => {
                  if (img.complete) {
                    resolve();
                  } else {
                    img.onload = () => resolve();
                    img.onerror = () => resolve();
                  }
                })
            )
          );

          await new Promise((resolve) => setTimeout(resolve, 200));

          const container = iframeDoc.body.firstElementChild as HTMLElement || iframeDoc.body;

          const canvas = await html2canvas(container, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: "#ffffff",
            logging: false,
            foreignObjectRendering: false,
            windowWidth: 794,
            windowHeight: 1123,
          });

          const imgData = canvas.toDataURL("image/png", 1.0);
          const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4",
          });

          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = pdf.internal.pageSize.getHeight();
          const imgWidth = canvas.width;
          const imgHeight = canvas.height;
          const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
          const imgX = (pdfWidth - imgWidth * ratio) / 2;
          const imgY = 0;

          pdf.addImage(imgData, "PNG", imgX, imgY, imgWidth * ratio, imgHeight * ratio);

          const pdfArrayBuffer = pdf.output("arraybuffer");

          const safeName = `${id} - ${detail.createdByName || "cuenta"}`
            .replace(/[\\/:*?"<>|]/g, "-")
            .replace(/\s+/g, " ")
            .trim();
          
          zip.file(`${safeName}.pdf`, pdfArrayBuffer);
          successCount++;

          document.body.removeChild(iframe);
        } catch (err) {
          console.error(`Error processing cuenta ${id}:`, err);
          const orphanIframes = document.querySelectorAll('iframe[style*="-9999px"]');
          orphanIframes.forEach(f => f.remove());
        }
      }

      if (successCount === 0) {
        alert("No se pudo generar ningún PDF. Revisa la consola para más detalles.");
        return;
      }

      const blob = await zip.generateAsync({ 
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cuentas_de_cobro_${new Date().toISOString().split("T")[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onClose();
    } catch (err) {
      console.error("Error exporting:", err);
      alert("Error al exportar las cuentas de cobro: " + (err as Error).message);
    } finally {
      setExporting(false);
      setExportProgress({ current: 0, total: 0 });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 pointer-coarse:p-4 hoja:p-0">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:overflow-y-auto hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between p-4 border-b border-border movil:gap-2">
          <div className="flex items-center gap-3 movil:min-w-0">
            <FileArchive className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold movil:text-base">Exportar Cuentas de Cobro por Lotes</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 hover:bg-muted rounded-lg transition-colors pointer-coarse:p-3"
            disabled={exporting}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-border">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 movil:grid-cols-2">
            <div className="flex flex-col gap-1 movil:col-span-2">
              <label className="text-xs text-muted-foreground">Buscador</label>
              <Input
                placeholder="Buscar..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                disabled={exporting}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">Cuenta de Cobro</label>
              <select
                className="h-9 px-3 border border-border rounded-md bg-background text-foreground pointer-coarse:h-11"
                value={ccStatus}
                onChange={(e) => setCcStatus(e.target.value as any)}
                disabled={exporting}
              >
                <option value="all">Todos</option>
                <option value="true">Aprobado</option>
                <option value="false">Pendiente</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">Estado del pago</label>
              <select
                className="h-9 px-3 border border-border rounded-md bg-background text-foreground pointer-coarse:h-11"
                value={payStatus}
                onChange={(e) => setPayStatus(e.target.value as any)}
                disabled={exporting}
              >
                <option value="all">Todos</option>
                <option value="true">Aprobado</option>
                <option value="false">Pendiente</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">Desde</label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} disabled={exporting} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">Hasta</label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} disabled={exporting} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-2 bg-muted/30 movil:flex-wrap movil:gap-x-4 movil:gap-y-2">
          <div className="flex items-center gap-4 movil:flex-wrap movil:gap-x-4 movil:gap-y-1">
            <span className="text-sm text-muted-foreground">
              {totalItems} cuenta{totalItems !== 1 ? "s" : ""} encontrada{totalItems !== 1 ? "s" : ""}
            </span>
            <span className="text-sm font-medium">
              {selected.size} seleccionada{selected.size !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex items-center gap-2 movil:w-full">
            <Button variant="ghost" size="sm" onClick={selectAll} disabled={exporting || items.length === 0} className="pointer-coarse:h-11 movil:flex-1">
              Seleccionar todo
            </Button>
            <Button variant="ghost" size="sm" onClick={deselectAll} disabled={exporting || selected.size === 0} className="pointer-coarse:h-11 movil:flex-1">
              Deseleccionar todo
            </Button>
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto min-h-0 hoja:min-h-40"
        >
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              No se encontraron cuentas de cobro
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((item) => {
                const isSelected = selected.has(item.id);
                const approved = asBool(item.c_cc_status);
                const paid = asBool(item.c_pay_status);
                return (
                  <div
                    key={item.id}
                    onClick={() => !exporting && toggleSelect(item.id)}
                    className={`flex items-center gap-4 p-4 cursor-pointer transition-colors ${
                      isSelected ? "bg-primary/10" : "hover:bg-muted/50"
                    } ${exporting ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <div className="flex-shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5 text-primary" />
                      ) : (
                        <Square className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 movil:flex-wrap movil:gap-y-1">
                        <span className="font-medium">{item.id}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          approved ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        }`}>
                          {approved ? "Aprobado" : "Pendiente"}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          paid ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-red-500/15 text-red-600 dark:text-red-400"
                        }`}>
                          {paid ? "Pagado" : "Sin pagar"}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground truncate">
                        {item.createdByName}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(item.dateCreated)}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-semibold">{formatCOP(item.c_total_pagar ?? item.c_total)}</div>
                    </div>
                  </div>
                );
              })}
              {loadingMore && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-4 border-t border-border bg-muted/30 movil:flex-wrap movil:gap-3">
          {exporting ? (
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">
                Exportando {exportProgress.current} de {exportProgress.total}...
              </span>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              Selecciona las cuentas que deseas exportar
            </div>
          )}
          <div className="flex items-center gap-2 movil:w-full">
            <Button variant="outline" onClick={onClose} disabled={exporting} className="cursor-pointer pointer-coarse:h-11 movil:flex-1">
              Cancelar
            </Button>
            <Button
              onClick={exportSelected}
              disabled={selected.size === 0 || exporting}
              className="gap-2 cursor-pointer pointer-coarse:h-11 movil:flex-1"
            >
              <Download className="w-4 h-4" />
              Exportar {selected.size > 0 ? `(${selected.size})` : ""}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatCOPHTML(v: any) {
  const n = Number(v) || 0;
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}

function capHTML(s: string) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

function formatDateHTML(str: string) {
  if (!str) return "";
  let dateStr = str.replace(/ /g, "T");
  if (!/Z|[+-]\d{2}:\d{2}/.test(dateStr)) {
    dateStr += "-05:00";
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return str;
  const parts = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(d);
  const get = (type: string) => parts.find(p => p.type === type)?.value || "";
  const weekday = capHTML(get("weekday"));
  const day = get("day");
  const month = capHTML(get("month"));
  const year = get("year");
  const dateInBogota = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  return `${weekday}, ${day} de ${month} del ${year} - ${dateInBogota}`;
}

function toNumberSafeHTML(v: any) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const digits = v.replace(/[^0-9\-\.]/g, '');
    if (!digits) return 0;
    const n = Number(digits);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function generateCuentaCobroHTML(detail: CuentaCobroDetail): string {
  const fechaHumana = formatDateHTML(detail.dateCreated);
  const services = Array.isArray(detail.services) ? detail.services : [];
  const baseTotal = Number(detail.c_total ?? 0);
  
  const totalHorasExtras = services.reduce((sum, s) => sum + toNumberSafeHTML(s.c_extra_hours), 0);
  const valorHoraExtra = toNumberSafeHTML(detail.c_extra_hour_value);
  const extraNum = totalHorasExtras * valorHoraExtra;
  const adjustNum = toNumberSafeHTML(detail.c_adjust);
  const withholdNum = toNumberSafeHTML(detail.c_withhold);
  const totalPagar = formatCOPHTML(baseTotal + extraNum);

  const extraHourDisplay = detail.c_extra_hour_value != null && detail.c_extra_hour_value !== '' ? formatCOPHTML(detail.c_extra_hour_value) : "—";
  const adjustDisplay = detail.c_adjust != null && detail.c_adjust !== '' ? formatCOPHTML(detail.c_adjust) : "—";
  const withholdDisplay = detail.c_withhold != null && detail.c_withhold !== '' ? `-${formatCOPHTML(detail.c_withhold).replace(/^-/, "")}` : "—";

  const servicesHTML = services.length > 0
    ? services.map((s: any, idx: number) => `
        <tr style="background: #ffffff;">
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: center;">
            ${(typeof s.c_cot_number === 'string' && s.c_cot_number) ? s.c_cot_number.replace(/^COT[-\s]?/i, '') : (s.c_cot_number ?? '—')}
          </td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: left;">${s.c_nombre_ph_empresa || '—'}</td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: center;">
            ${typeof s.c_funcion === 'string' && s.c_funcion ? s.c_funcion.toUpperCase() : '—'}
          </td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: center;">${s.c_fecha || '—'}</td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: center;">
            ${(s.c_extra_hours ?? s.c_extra_hours === 0) ? String(s.c_extra_hours) : '—'}
          </td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: right;">
            ${(s.c_service_value ?? s.c_service_value === 0) ? formatCOPHTML(s.c_service_value) : '—'}
          </td>
          <td style="padding: 8px 6px; font-size: 10px; color: #111827; border-bottom: 1px solid #e5e7eb; text-align: right;">
            ${(s.c_descripcion_servicio ?? s.c_descripcion_servicio === 0) ? formatCOPHTML(s.c_descripcion_servicio) : '—'}
          </td>
        </tr>
      `).join('')
    : `<tr><td colspan="7" style="padding: 8px 6px; font-size: 10px; color: #6b7280; text-align: center;">Sin registros</td></tr>`;

  return `
    <div style="background: #ffffff; padding: 20px; font-family: system-ui, -apple-system, sans-serif; font-size: 12px; color: #111827; width: 100%; box-sizing: border-box;">
      <!-- Header -->
      <div style="display: flex; justify-content: space-between; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb;">
        <div style="display: flex; align-items: flex-start; gap: 12px;">
          <div style="width: 60px; height: 60px; border-radius: 8px; overflow: hidden; flex-shrink: 0;">
            <img src="/favicon.ico" alt="Logo" style="width: 60px; height: 60px;" crossorigin="anonymous" />
          </div>
          <div style="font-size: 11px; line-height: 1.4; color: #374151;">
            <div style="font-size: 14px; font-weight: 600; color: #111827; margin-bottom: 2px;">Clase Alpha SAS</div>
            <div>TV 34 A SUR 32 B 29 - Envigado</div>
            <div>NIT 901153061-4</div>
            <div style="margin-top: 6px;">
              <div>WWW.CLASEALPHA.COM</div>
              <div>+57 3245775666</div>
              <div>info@clasealpha.com</div>
            </div>
          </div>
        </div>
        <div style="text-align: right; display: flex; flex-direction: column; gap: 4px;">
          <span style="background: #f3f4f6; color: #111827; padding: 4px 8px; border-radius: 6px; font-size: 9px; font-weight: 500; display: inline-block;">${fechaHumana}</span>
          <div style="font-size: 20px; font-weight: 700; padding: 4px 8px; border: 1px solid #e5e7eb; border-radius: 8px; background: #f9fafb; color: #111827;">${detail.id}</div>
          <div style="font-size: 11px; color: #374151;">${detail.c_id_alegra ? `Alegra: ${detail.c_id_alegra}` : ''}</div>
        </div>
      </div>

      <!-- Client Card -->
      <div style="background: #f9fafb; border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #e5e7eb;">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Nombre</span>
            <span style="font-size: 11px; color: #111827; font-weight: 500;">${detail.createdByName || "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Documento</span>
            <span style="font-size: 11px; color: #111827; font-weight: 500;">${detail.c_documento ?? "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Dirección</span>
            <span style="font-size: 11px; color: #111827; font-weight: 500;">${detail.c_direccion || "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Email</span>
            <span style="font-size: 11px; color: #111827; font-weight: 500;">${detail.c_email || "—"}</span>
          </div>
        </div>
      </div>

      <!-- Services Table -->
      <div style="font-size: 12px; font-weight: 600; color: #111827; margin: 12px 0 8px;">Servicios Prestados</div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; border-radius: 6px; overflow: hidden;">
        <thead>
          <tr style="background: #f3f4f6;">
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: center; color: #111827; width: 10%;"># Cotización</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: left; color: #111827; width: 20%;">Nombre Ph/Empr</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: center; color: #111827; width: 10%;">Rol</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: center; color: #111827; width: 12%;">Fecha</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: center; color: #111827; width: 10%;">Horas Extras</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: right; color: #111827; width: 12%;">Valor</th>
            <th style="padding: 8px 6px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; text-align: right; color: #111827; width: 12%;">Otros</th>
          </tr>
        </thead>
        <tbody>
          ${servicesHTML}
        </tbody>
      </table>

      <!-- Cobro Section -->
      <div style="display: grid; grid-template-columns: 1fr 240px; gap: 12px; margin-bottom: 12px;">
        <div style="background: #f9fafb; border: 1px dashed #e5e7eb; border-radius: 6px; padding: 10px; min-height: 60px;">
          <div style="font-weight: 600; font-size: 11px; color: #374151; margin-bottom: 4px;">Observaciones</div>
          <div style="color: #374151; font-size: 10px; white-space: pre-wrap;">${(detail.c_observations || "").trim() || "—"}</div>
        </div>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px;">
          <div style="font-size: 11px; font-weight: 600; color: #111827; margin-bottom: 8px;">Cobros</div>
          <div style="display: grid; grid-template-columns: 1fr; gap: 6px;">
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <span style="font-size: 9px; color: #6b7280;">Valor Hora Extra ${totalHorasExtras > 0 ? `(${totalHorasExtras.toFixed(1)} hrs × tarifa)` : ''}</span>
              <div style="background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 4px; padding: 4px 6px; font-size: 10px; color: #111827;">${extraHourDisplay}</div>
              ${totalHorasExtras > 0 ? `<span style="font-size: 9px; color: #6b7280; text-align: right;">Total: ${formatCOPHTML(extraNum)}</span>` : ''}
            </div>
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <span style="font-size: 9px; color: #6b7280;">Ajuste por Novedades / Transporte</span>
              <div style="background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 4px; padding: 4px 6px; font-size: 10px; color: #111827;">${adjustDisplay}</div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <span style="font-size: 9px; color: #6b7280;">Retener / Descontar</span>
              <div style="background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 4px; padding: 4px 6px; font-size: 10px; color: #111827;">${withholdDisplay}</div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <span style="font-size: 9px; color: #6b7280;">Valor Servicio + Otros + Horas Extras</span>
              <div style="background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 4px; padding: 4px 6px; font-size: 10px; color: #111827;">${formatCOPHTML(baseTotal + extraNum)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Payment Info -->
      <div style="font-size: 11px; font-weight: 600; margin-bottom: 6px;">Información Bancaria</div>
      <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-bottom: 12px;">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Entidad Bancaria</span>
            <span style="font-size: 11px; font-weight: 600; color: #111827;">${typeof detail.c_bank_name === 'string' && detail.c_bank_name ? detail.c_bank_name.toUpperCase() : "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Tipo de Cuenta</span>
            <span style="font-size: 11px; font-weight: 600; color: #111827;">${typeof detail.c_account_type === 'string' && detail.c_account_type ? detail.c_account_type.toUpperCase() : "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Número de Cuenta</span>
            <span style="font-size: 11px; font-weight: 600; color: #111827;">${detail.c_account_number || "—"}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <span style="font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Identificación</span>
            <span style="font-size: 11px; font-weight: 600; color: #111827;">${detail.c_cc || "—"}</span>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; padding-top: 12px; border-top: 1px solid #e5e7eb;">
        <div style="display: flex; flex-direction: column; justify-content: flex-end;">
          <div style="text-align: center; margin-top: 24px;">
            ${detail.c_signature ? `
              <div style="display: flex; justify-content: center; align-items: flex-end; height: 80px; margin-bottom: 0;">
                <img src="${detail.c_signature}" alt="Firma" style="max-height: 80px; max-width: 100%; object-fit: contain;" crossorigin="anonymous" />
              </div>
            ` : `
              <div style="height: 40px; display: flex; align-items: center; justify-content: center; color: #6b7280;">—</div>
            `}
            <div style="height: 1px; background: #9ca3af; width: 160px; margin: 0 auto 6px;"></div>
            <div style="font-weight: 600; font-size: 11px; color: #111827; margin-bottom: 2px;">&nbsp;</div>
            <div style="font-size: 10px; color: #374151;">${detail.createdByName}</div>
            <div style="font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.3px;">Firma Autorizada</div>
          </div>
        </div>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 16px; align-self: flex-end;">
          <div style="display: flex; justify-content: space-between; font-weight: 700; font-size: 14px; color: #111827;">
            <span>TOTAL A PAGAR</span>
            <span>${totalPagar}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function useDebounced(value: string, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}
