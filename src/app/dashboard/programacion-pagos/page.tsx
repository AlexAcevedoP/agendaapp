import { Suspense } from "react";
import ProgramacionPagos from "../modules/ProgramacionPagos";
import { PermissionsProvider } from "@/contexts/PermissionsContext";

export default function Page() {
  return (
    <div className="p-4 md:p-6 movil:p-3">
      <PermissionsProvider>
        <Suspense>
          <ProgramacionPagos />
        </Suspense>
      </PermissionsProvider>
    </div>
  );
}
