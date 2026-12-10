import {
  BadgeDollarSign,
  CalendarCheck,
  ClipboardCheck,
  FileCheck,
  FileText,
  Handshake,
  IdCard,
  MessageCircle,
  Search,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from "lucide-react";
import {
  esColumnaChecklist,
  esColumnaComercial,
  type ColumnaChecklist,
  type ColumnaComercial,
  type ItemChecklist,
} from "@/lib/checklist";

export type VistaChecklist = "lista" | "modal";

const ICONOS: Record<VistaChecklist, Record<ColumnaChecklist, LucideIcon>> = {
  lista: {
    poliza: ShieldCheck,
    citacion: CalendarCheck,
    hojaVida: IdCard,
    informeCliente: FileText,
    informeAprobacion: FileCheck,
    whatsapp: MessageCircle,
  },
  modal: {
    poliza: ShieldCheck,
    citacion: FileText,
    hojaVida: IdCard,
    informeCliente: FileCheck,
    informeAprobacion: Handshake,
    whatsapp: MessageCircle,
  },
};

const ICONOS_COMERCIAL: Record<ColumnaComercial, LucideIcon> = {
  comercialAnticipo: BadgeDollarSign,
  comercialCitacion: CalendarCheck,
  comercialBaseDatos: Search,
  comercialIndumentaria: IdCard,
  comercialRefrigeriosCafe: Timer,
};

export function iconoChecklist(item: Pick<ItemChecklist, "columna">, vista: VistaChecklist): LucideIcon {
  return esColumnaChecklist(item.columna) ? ICONOS[vista][item.columna] : ClipboardCheck;
}

export function iconoComercial(
  item: Pick<ItemChecklist, "columna">,
  propios: Partial<Record<ColumnaComercial, LucideIcon>> = {}
): LucideIcon {
  return esColumnaComercial(item.columna) ? propios[item.columna] ?? ICONOS_COMERCIAL[item.columna] : ClipboardCheck;
}

export type PermisoComercial = "comercialTab" | "comercialIndumentaria" | "comercialRefrigeriosCafe";

export function permisoComercial(item: Pick<ItemChecklist, "columna">): PermisoComercial {
  return item.columna === "comercialIndumentaria" || item.columna === "comercialRefrigeriosCafe"
    ? item.columna
    : "comercialTab";
}
