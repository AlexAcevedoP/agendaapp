import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import ReportarNovedad from "./ReportarNovedad";

export const metadata: Metadata = {
  title: "Reportar novedad · Inventario",
  description: "Reporta un daño o falla de un equipo del inventario.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Page() {
  return (
    <Suspense>
      <ReportarNovedad />
    </Suspense>
  );
}
