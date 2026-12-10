import { Metadata } from "next";
import { Suspense } from "react";
import ControlPagos from "../modules/ControlPagos";
import { PermissionsProvider } from "@/contexts/PermissionsContext";

export const metadata: Metadata = {
  title: "Fopagos | Dashboard",
  description: "Fopagos integrado con Alegra",
};

export default function ControlPagosPage() {
  return (
    <div className="min-h-screen bg-gray-50 p-6 movil:p-3">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-6 movil:mb-4">
          <h1 className="text-3xl font-bold text-gray-900 movil:text-2xl">Fopagos</h1>
          <p className="text-gray-600 mt-2">
            Gestión de pagos integrada con Alegra - Documentos Soporte y Pagos
          </p>
        </div>

        <PermissionsProvider>
          <Suspense>
            <ControlPagos />
          </Suspense>
        </PermissionsProvider>
      </div>
    </div>
  );
}
