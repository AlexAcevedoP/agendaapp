"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { FileText, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface PlantillaItem {
  id: string;
  c_nombre_dp: string;
  c_descripcion: string;
  c_precio: string;
  c_total: string;
  c_impuesto: string;
  c_descuento: string;
  c_name: string;
  c_cantidad: string;
  c_descuento_val: string;
  c_val_iva: string;
  c_subtotal: string;
  [key: string]: string;
}

interface VistaPreviaCotizacionProps {
  data: {
    cliente: any;
    servicio: any;
    cotizacion: any;
  };
  plantillaItems: PlantillaItem[];
  observaciones: string;
}

const colors = {
  primary: "#F7941D",
  primaryDark: "#D97B0B",
  dark: "#444444",
  darkGray: "#666666",
  gray: "#555555",
  lightGray: "#F9F9F9",
  white: "#FFFFFF",
  accent: "#F7941D",
  dangerText: "#c0392b",
  noteBg: "#FFF8ED",
  noteBorder: "#F7D9A0",
  tableBg: "#FEF7EE",
};

const formatFechaServicio = (val: string) => {
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return val;
    const raw = format(d, "EEEE, d 'de' MMMM 'del' yyyy", { locale: es });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  } catch {
    return val;
  }
};

const formatCurrencyLocal = (v: number | string) => {
  const num = typeof v === 'string' ? parseFloat(v) : v;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(num);
};

const CotizacionTemplate = ({ data }: { data: any }) => {
  const d = data;

  const summary = d.products.reduce((acc: any, p: any) => {
    const subtotal = p.qty * p.price;
    const descVal = subtotal * (p.discount / 100);
    const subtotalConDesc = subtotal - descVal;
    const taxVal = subtotalConDesc * (p.tax / 100);
    return {
      subtotal: acc.subtotal + subtotal,
      descuento: acc.descuento + descVal,
      iva: acc.iva + taxVal,
      total: acc.total + (subtotalConDesc + taxVal),
    };
  }, { subtotal: 0, descuento: 0, iva: 0, total: 0 });

  return (
    <div className="print:p-0 p-8" style={{ fontFamily: "'Segoe UI', Arial, sans-serif", color: colors.dark, background: colors.white, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as React.CSSProperties}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: `3px solid ${colors.primary}`, paddingBottom: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{
            width: 80, height: 80,
            borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
            color: colors.white, fontWeight: 800, fontSize: 14, textAlign: "center", lineHeight: 1.1,
            boxShadow: "0 4px 6px rgba(0,0,0,0.05)"
          }}>
            <img
              src="https://firebasestorage.googleapis.com/v0/b/prestadores-449be.firebasestorage.app/o/Imagenes%2FLOGO%20-%20CLASE%20ALPHA%20png.png?alt=media&token=1e96e3de-9783-43fc-af11-d28bcaef19c6"
              alt="Logo Clase Alpha"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 18, color: colors.primaryDark }}>Clase Alpha S.A.S</div>
            <div style={{ fontSize: 12, color: colors.gray, lineHeight: 1.6 }}>
              TV 34 A SUR 32 B 29 - Envigado<br />
              NIT 901153061-4<br />
              www.clasealpha.com<br />
              +57 3245775666 · info@clasealpha.com
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right", padding: "12px 18px", borderRadius: 8, minWidth: 220 }}>
          <div style={{ fontSize: 11, color: colors.primaryDark, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Cotización</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: colors.dark }}>{d.id}</div>
          <div style={{ marginTop: 8, fontSize: 11, color: colors.gray }}>Fecha Servicio</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: colors.dark }}>{formatFechaServicio(d.fechaServicio)}</div>
          <div style={{ fontSize: 9, color: colors.primary, marginTop: 2, fontWeight: 500 }}>(Sujeto a disponibilidad)</div>
        </div>
      </div>

      <div style={{ background: colors.lightGray, borderRadius: 8, padding: 16, borderLeft: `6px solid ${colors.primary}`, marginBottom: 24 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <table style={{ fontSize: 13, borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ padding: "4px 10px 4px 0", fontWeight: 600, color: colors.gray, width: 100, verticalAlign: "top", fontSize: 11 }}>SEÑOR(ES)</td>
                <td style={{ padding: "4px 0", color: colors.dark, fontWeight: 700 }}>{d.company.title}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 10px 4px 0", fontWeight: 600, color: colors.gray, width: 100, verticalAlign: "top", fontSize: 11 }}>DIRECCIÓN</td>
                <td style={{ padding: "4px 0", color: colors.dark }}>{d.company.addressService}</td>
              </tr>
            </tbody>
          </table>
          <table style={{ fontSize: 13, borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ padding: "4px 10px 4px 0", fontWeight: 600, color: colors.gray, width: 100, verticalAlign: "top", fontSize: 11 }}>TELÉFONO</td>
                <td style={{ padding: "4px 0", color: colors.dark }}>{d.company.phone} / {d.company.phoneWork}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 10px 4px 0", fontWeight: 600, color: colors.gray, width: 100, verticalAlign: "top", fontSize: 11 }}>NIT</td>
                <td style={{ padding: "4px 0", color: colors.dark }}>{d.company.nit}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ overflowX: "auto", marginBottom: 20 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, border: `1px solid #e0e0e0` }}>
          <thead>
            <tr style={{ background: colors.primary, color: colors.white }}>
              {["#", "Concepto", "Descripción", "Cant.", "Precio Unit.", "Desc.", "Imp.", "Importe"].map((h, i) => (
                <th key={i} style={{
                  padding: "12px 8px", textAlign: i > 2 ? "right" : "left",
                  fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.8,
                  border: `1px solid ${colors.primary}`
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.products.map((p: any, i: number) => (
              <tr key={i} style={{ background: i % 2 === 0 ? colors.tableBg : colors.white }}>
                <td style={{ padding: "12px 8px", textAlign: "center", fontWeight: 700, color: colors.primaryDark, border: "1px solid #e0e0e0" }}>{i + 1}</td>
                <td style={{ padding: "12px 8px", fontWeight: 700, color: colors.dark, border: "1px solid #e0e0e0" }}>{p.name}</td>
                <td style={{ padding: "12px 8px", color: colors.gray, maxWidth: 220, fontSize: 11, lineHeight: 1.4, border: "1px solid #e0e0e0" }}>{p.description}</td>
                <td style={{ padding: "12px 8px", textAlign: "right", border: "1px solid #e0e0e0" }}>{p.qty}</td>
                <td style={{ padding: "12px 8px", textAlign: "right", border: "1px solid #e0e0e0" }}>{formatCurrencyLocal(p.price)}</td>
                <td style={{ padding: "12px 8px", textAlign: "right", color: p.discount > 0 ? colors.dangerText : "#ccc", border: "1px solid #e0e0e0" }}>
                  {p.discount > 0 ? `${p.discount}${p.discountType}` : "—"}
                </td>
                <td style={{ padding: "12px 8px", textAlign: "right", color: p.tax > 0 ? colors.dark : "#ccc", border: "1px solid #e0e0e0" }}>
                  {p.tax > 0 ? `${p.tax}%` : "—"}
                </td>
                <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 700, color: colors.dark, border: "1px solid #e0e0e0" }}>{formatCurrencyLocal(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 24 }}>
        <div style={{ minWidth: 300, borderRadius: 8, overflow: "hidden", border: `1px solid ${colors.primary}40` }}>
          {[
            ["Subtotal Bruto", formatCurrencyLocal(summary.subtotal)],
            ["Descuento Total", `- ${formatCurrencyLocal(summary.descuento)}`],
            ["Subtotal Neto", formatCurrencyLocal(summary.subtotal - summary.descuento)],
            ["IVA", formatCurrencyLocal(summary.iva)],
          ].map(([label, val], i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between", padding: "8px 16px",
              fontSize: 12, background: colors.white, color: colors.gray,
              borderBottom: "1px solid #f0f0f0"
            }}>
              <span>{label}</span><span style={{ fontWeight: 600, color: colors.dark }}>{val}</span>
            </div>
          ))}
          <div style={{
            display: "flex", justifyContent: "space-between", padding: "14px 16px",
            fontSize: 16, fontWeight: 700,
            background: colors.primary,
            color: colors.white
          }}>
            <span>TOTAL A PAGAR</span><span>{formatCurrencyLocal(summary.total)}</span>
          </div>
        </div>
      </div>


      <div style={{ border: `1px solid ${colors.primary}`, borderRadius: 8, padding: 14, marginBottom: 16, fontSize: 11 }}>
        <div style={{ fontWeight: 700, color: colors.primaryDark, marginBottom: 6 }}>CUENTAS BANCARIAS CLASE ALPHA SAS — NIT 901.153.061</div>
        <div style={{ color: colors.gray }}>
          AV VILLAS Cuenta corriente No. 477-014864 &nbsp;|&nbsp; BANCOLOMBIA Cuenta ahorros No. 01988951346
        </div>
        <div style={{ color: colors.primaryDark, marginTop: 6, fontWeight: 700 }}>
          Acceder a certificados bancarios y seguridad social en clasealpha.com/documentos/
        </div>
      </div>
    </div>
  );
};

export default function VistaPreviaCotizacion({ data, plantillaItems, observaciones }: VistaPreviaCotizacionProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-muted/20 p-4 rounded-lg print:hidden">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Vista Previa de Cotización
        </h3>
        <Button
          onClick={() => {
            const cotId = data.cotizacion?.c_id_cot || '';
            const nombre = data.cliente?.c_nombre_ph_empresa || '';
            const prev = document.title;
            document.title = nombre ? `${cotId} - ${nombre}` : cotId;
            window.print();
            document.title = prev;
          }}
          className="bg-orange-500 hover:bg-orange-600 text-white shadow-sm cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Imprimir / PDF
        </Button>
      </div>

      <div className="bg-white border rounded-lg shadow-xl overflow-hidden print:border-none print:shadow-none print:max-w-none mx-auto max-w-[850px]">
        <CotizacionTemplate
          data={{
            id: data.cotizacion?.c_id_cot || 'COT-NEW',
            fechaServicio: data.servicio?.c_fecha_primera_convocatoria || '-',
            fechaVencimiento: data.cotizacion?.dateCreated ? format(new Date(new Date(data.cotizacion.dateCreated).setMonth(new Date(data.cotizacion.dateCreated).getMonth() + 1)), "yyyy-MM-dd") : format(new Date(new Date().setMonth(new Date().getMonth() + 1)), "yyyy-MM-dd"),
            company: {
              title: data.cliente?.c_nombre_ph_empresa || '',
              name: data.cliente?.c_nombre_ph_empresa || '',
              address: data.cliente?.c_direccion_ph_empresa || '',
              addressService: data.servicio?.c_direccion_lugar_del_servicio || '',
              city: data.servicio?.c_municipio || '',
              phone: data.cliente?.c_telefono_porteria || '',
              phoneWork: data.cliente?.c_telefono_admin || '',
              nit: data.cliente?.c_NIT_cliente || '',
            },
            products: plantillaItems.map(item => ({
              name: item.c_name || item.c_nombre_dp || '',
              description: item.c_descripcion || '',
              qty: parseFloat(item.c_cantidad || '0'),
              price: parseFloat(item.c_precio || '0'),
              discount: parseFloat(item.c_descuento || '0') * 100,
              discountType: "%",
              tax: parseFloat(item.c_impuesto || '0') * 100,
              total: parseFloat(item.c_total || '0')
            })),
            observaciones: observaciones,
            notas: []
          }}
        />
      </div>
    </div>
  );
}
