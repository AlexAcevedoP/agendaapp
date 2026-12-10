export const MAX_PLANTILLA_WHATSAPP = 4000;

export type VariablePlantilla =
  | "unidad"
  | "primera_convocatoria"
  | "hora_llegada"
  | "cot"
  | "admin"
  | "direccion"
  | "coeficiente"
  | "personal"
  | "comentario_asesorias"
  | "comercial";

export interface DefinicionVariable<C extends string = string> {
  clave: C;
  nombre: string;
  descripcion: string;
  bloque: boolean;
}

export const VARIABLES_PLANTILLA: DefinicionVariable<VariablePlantilla>[] = [
  { clave: "unidad", nombre: "Nombre de la unidad", descripcion: "Copropiedad o empresa del servicio", bloque: false },
  {
    clave: "primera_convocatoria",
    nombre: "Primera convocatoria",
    descripcion: "Fecha y hora, p. ej. sábado, 7 de nov de 2026, 8:00 AM",
    bloque: false,
  },
  { clave: "hora_llegada", nombre: "Hora de llegada", descripcion: "Hora y media antes de la primera convocatoria", bloque: false },
  { clave: "cot", nombre: "Número de COT", descripcion: "P. ej. COT-1234", bloque: false },
  { clave: "admin", nombre: "Nombre del administrador", descripcion: "Administrador de la copropiedad", bloque: false },
  { clave: "direccion", nombre: "Dirección", descripcion: "Dirección del servicio", bloque: false },
  {
    clave: "coeficiente",
    nombre: "Suma de coeficientes",
    descripcion: "Suma del coeficiente de todos los usuarios de la cotización, p. ej. 100,00 %. Si aún no hay usuarios, dice «Sin usuarios cargados»",
    bloque: false,
  },
  {
    clave: "personal",
    nombre: "Personal asignado",
    descripcion: "Operarios agrupados por función. Si no hay, la línea no sale",
    bloque: true,
  },
  {
    clave: "comentario_asesorias",
    nombre: "Comentario de Asesorías",
    descripcion: "Lo que Asesorías escribió al confirmar. Si no hay, la línea no sale",
    bloque: true,
  },
  {
    clave: "comercial",
    nombre: "Checks de Comercial",
    descripcion: "Solo los marcados, con ✅. Si no hay, la línea no sale",
    bloque: true,
  },
];

export const PLANTILLA_WHATSAPP_PREDETERMINADA = [
  "*🏢 Nombre de la unidad:* {unidad}",
  "*⏰ Primera convocatoria:* {primera_convocatoria}",
  "*🚗 Hora de llegada:* {hora_llegada}",
  "*🧾 COT:* {cot}",
  "*👤 Nombre del Admin:* {admin}",
  "*📍 Dirección:* {direccion}",
  "*📊 Suma de coeficientes:* {coeficiente}",
  "{personal}",
  "",
  "*⚠️ Observaciones:*",
  "1. Llevar refrigerio y abrigo.",
  "2. Preséntate con el uniforme limpio.",
  "3. Llevar dinero en efectivo para alguna emergencia.",
  "4. El celular debe estar 100% de batería y llevar el cargador.",
  "5. Recuerda que debes contar con datos móviles y es recomendable tener una app para tu transporte.",
  "6. La actitud es una pequeña cosa que hace una gran diferencia.",
  "",
  "{comentario_asesorias}",
  "",
  "{comercial}",
  "",
  "Por favor, confirmar asistencia.",
].join("\n");

const PATRON_VARIABLE = /\{([a-z_]+)\}/g;

export function normalizarPlantilla(texto: unknown): string {
  return String(texto ?? "").replace(/\r\n?/g, "\n");
}

export function variablesDesconocidas(plantilla: string, variables: DefinicionVariable[] = VARIABLES_PLANTILLA): string[] {
  const CLAVES = new Set<string>(variables.map((v) => v.clave));
  const desconocidas = new Set<string>();
  for (const m of plantilla.matchAll(PATRON_VARIABLE)) {
    if (!CLAVES.has(m[1])) desconocidas.add(m[1]);
  }
  return [...desconocidas];
}

export function aplicarPlantilla<C extends string = VariablePlantilla>(
  plantilla: string,
  valores: Record<C, string>,
  variables: DefinicionVariable[] = VARIABLES_PLANTILLA
): string {
  const CLAVES = new Set<string>(variables.map((v) => v.clave));
  const BLOQUES = new Set<string>(variables.filter((v) => v.bloque).map((v) => v.clave));
  const salida: string[] = [];
  let quitarBlanco = false;
  for (const linea of normalizarPlantilla(plantilla).split("\n")) {
    const sola = /^\s*\{([a-z_]+)\}\s*$/.exec(linea);
    if (sola && BLOQUES.has(sola[1]) && !valores[sola[1] as C]) {
      quitarBlanco = true;
      continue;
    }
    if (quitarBlanco && linea.trim() === "") {
      quitarBlanco = false;
      continue;
    }
    quitarBlanco = false;
    salida.push(
      linea.replace(PATRON_VARIABLE, (todo, clave: string) =>
        CLAVES.has(clave) ? valores[clave as C] ?? "" : todo
      )
    );
  }
  return salida.join("\n");
}

export const VALORES_EJEMPLO: Record<VariablePlantilla, string> = {
  unidad: "Conjunto Residencial Los Pinos",
  primera_convocatoria: "sábado, 7 de nov de 2026, 8:00 AM",
  hora_llegada: "6:30 AM",
  cot: "COT-1234",
  admin: "Carlos Ruiz",
  direccion: "Calle 10 # 20-30",
  coeficiente: "100,00 %",
  personal: "*👥 Personal asignado:*\n*Registro:*\n*- Ana Pérez.*\n*Sonido:*\n*- Luis Gómez.*",
  comentario_asesorias: "*💬 Comentario de Asesorías:*\nEl administrador pide entrar por la portería 2.",
  comercial: "*📋 Comercial:*\n✅ Anticipo\n✅ Indumentaria",
};

export interface ConfigPlantilla<C extends string = string> {
  id: number;
  variables: DefinicionVariable<C>[];
  predeterminada: string;
  ejemplo: Record<C, string>;
}

export const PLANTILLA_AGENDA: ConfigPlantilla<VariablePlantilla> = {
  id: 1,
  variables: VARIABLES_PLANTILLA,
  predeterminada: PLANTILLA_WHATSAPP_PREDETERMINADA,
  ejemplo: VALORES_EJEMPLO,
};
