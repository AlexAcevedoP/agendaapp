import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { crearUnidadConFicha, leerCamposFicha, leerEntradaUnidad } from '@/lib/inventario-fichas';
import { errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

const COLLECTION = 'inventario_unidades';

const TIPOS_VALIDOS = new Set([
  'bafle_tripode',
  'canasta_sonido',
  'pantalla_tripode',
  'videobeam',
  'proyeccion_doble',
  'solo_grabacion',
  'tula_cables',
]);

const ESTADOS_VALIDOS = new Set(['activo', 'fantasma', 'dado_de_baja', 'todos']);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tipo = searchParams.get('tipo');
    const estado = searchParams.get('estado') || 'activo';
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    if (tipo && !TIPOS_VALIDOS.has(tipo)) {
      return NextResponse.json(
        { error: `Tipo de activo inválido: "${tipo}"` },
        { status: 400 }
      );
    }
    if (!ESTADOS_VALIDOS.has(estado)) {
      return NextResponse.json(
        { error: `Estado inválido: "${estado}"` },
        { status: 400 }
      );
    }

    let query: FirebaseFirestore.Query = appagendaDb.collection(COLLECTION);
    if (estado !== 'todos') query = query.where('estado', '==', estado);
    if (tipo) query = query.where('tipoActivo', '==', tipo);

    const snap = await query.get();
    let unidades = snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        tipoActivo: data.tipoActivo,
        nombre: data.nombre || '',
        nombreOriginal: data.nombreOriginal ?? null,
        numero: typeof data.numero === 'number' ? data.numero : null,
        estado: data.estado || 'activo',
        grupo: data.grupo ?? null,
        rfid: data.rfid ?? null,
        idExterno: data.idExterno ?? null,
        requiereRevision: !!data.requiereRevision,
        notaRevision: data.notaRevision ?? null,
      };
    });

    if (q) {
      unidades = unidades.filter((u) =>
        [u.nombre, u.rfid, u.idExterno, u.grupo]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    unidades.sort((a, b) => {
      if (a.tipoActivo !== b.tipoActivo) return String(a.tipoActivo).localeCompare(String(b.tipoActivo));
      const na = a.numero ?? Number.MAX_SAFE_INTEGER;
      const nb = b.numero ?? Number.MAX_SAFE_INTEGER;
      if (na !== nb) return na - nb;
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    return NextResponse.json({ unidades, count: unidades.length });
  } catch (error: any) {
    console.error('[api/inventario/unidades] Error:', error);
    return NextResponse.json(
      { error: 'No se pudo consultar el inventario de unidades.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const body = await request.json().catch(() => null);
    const unidad = leerEntradaUnidad(body?.unidad);
    const campos = leerCamposFicha(unidad.tipoActivo, body?.campos);
    const id = await crearUnidadConFicha(unidad, campos, auth.email);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/unidades POST');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
