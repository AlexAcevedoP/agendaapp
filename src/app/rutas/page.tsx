import { redirect } from "next/navigation";

export default function RutasPage() {
  redirect(`/dashboard?module=${encodeURIComponent("Agenda Logistica")}&sub=rutas`);
}
