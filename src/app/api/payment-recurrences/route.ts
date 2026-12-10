import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarEsquemaRecurrentes, listarRecurrentes } from "@/lib/pagos-recurrentes-db";
import { camposPlantilla } from "./campos";

export async function GET() {
  try {
    const data = await listarRecurrentes(getDbPool());
    return NextResponse.json({ data });
  } catch (e: any) {
    console.error("payment-recurrences GET:", e);
    return NextResponse.json({ error: "No se pudieron cargar los pagos recurrentes" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const campos = camposPlantilla(await req.json());
    if ("error" in campos) return NextResponse.json({ error: campos.error }, { status: 400 });

    const pool = getDbPool();
    await asegurarEsquemaRecurrentes(pool);
    const columnas = Object.keys(campos.valores);
    const [result]: any = await pool.query(
      `INSERT INTO payment_recurrences (${columnas.join(", ")}) VALUES (${columnas.map(() => "?").join(", ")})`,
      Object.values(campos.valores)
    );
    return NextResponse.json({ id: result.insertId });
  } catch (e: any) {
    console.error("payment-recurrences POST:", e);
    return NextResponse.json({ error: "No se pudo crear el pago recurrente" }, { status: 500 });
  }
}
