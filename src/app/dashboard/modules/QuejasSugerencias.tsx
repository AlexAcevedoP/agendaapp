"use client";

import React from "react";
import { ClipboardList, Inbox, ListChecks } from "lucide-react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import SelectorSeccionEncabezado from "@/components/SelectorSeccionEncabezado";
import Bandeja from "./quejasSugerencias/components/Bandeja";
import Formularios from "./quejasSugerencias/components/Formularios";
import HojasVida from "./quejasSugerencias/hojasVida/HojasVida";
import { useFormularios } from "./quejasSugerencias/hooks/usePqrs";

type SubModulo = "bandeja" | "formularios" | "hojas";

const SUBMODULOS: { key: SubModulo; label: string; icon: typeof Inbox }[] = [
  { key: "bandeja", label: "Bandeja", icon: Inbox },
  { key: "formularios", label: "Formularios", icon: ListChecks },
  { key: "hojas", label: "Hojas de vida", icon: ClipboardList },
];

const CLAVES_SUBMODULO = SUBMODULOS.map((s) => s.key);

export default function QuejasSugerencias() {
  const [subModulo, setSubModulo] = usePestanaUrl("sub", CLAVES_SUBMODULO, "bandeja");
  const formularios = useFormularios();

  return (
    <div className="space-y-4">
      <SelectorSeccionEncabezado
        secciones={SUBMODULOS}
        activa={subModulo}
        onCambiar={setSubModulo}
        ariaLabel="Secciones de Quejas y Sugerencias"
      />

      <div className={subModulo === "bandeja" ? "" : "hidden"}>
        <Bandeja formularios={formularios.formularios} />
      </div>
      {subModulo === "formularios" && <Formularios api={formularios} />}
      {subModulo === "hojas" && <HojasVida activa />}
    </div>
  );
}
