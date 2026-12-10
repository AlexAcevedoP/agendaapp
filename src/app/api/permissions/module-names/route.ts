import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { autenticarPanel, esErrorPanel, SOLO_ADMINISTRADORES } from '@/lib/auth-panel';
import { MODULE_ID_TO_NAME, type ClaveMenu, type ModuleId, type ModuleNames } from '@/types/permissions';
import { MAX_NOMBRE_MODULO, limpiarNombreModulo } from '@/lib/nombres-modulos';
import { CLAVES_RENOMBRABLES, clavesConNombreRepetido, nombreMenu, nombrePorDefecto } from '@/lib/menu';

const MODULE_IDS = Object.keys(MODULE_ID_TO_NAME) as ModuleId[];
const moduleNamesRef = appagendaDb.collection('app_settings').doc('module_names');

function sanitizeNames(input: unknown): ModuleNames {
  const names: ModuleNames = {};
  if (!input || typeof input !== 'object') return names;
  for (const clave of CLAVES_RENOMBRABLES) {
    const value = (input as Record<string, unknown>)[clave];
    if (typeof value !== 'string') continue;
    const name = limpiarNombreModulo(value);
    if (name && name !== nombrePorDefecto(clave)) names[clave] = name;
  }
  return names;
}

export async function GET(request: NextRequest) {
  const usuario = await autenticarPanel(request, MODULE_IDS);
  if (esErrorPanel(usuario)) {
    return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  }

  try {
    const snapshot = await moduleNamesRef.get();
    return NextResponse.json({ names: sanitizeNames(snapshot.data()?.names) });
  } catch (error: any) {
    console.error('Error fetching module names:', error);
    return NextResponse.json({ error: 'Error al obtener los nombres de los módulos' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const usuario = await autenticarPanel(request, SOLO_ADMINISTRADORES);
  if (esErrorPanel(usuario)) {
    return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  }

  const body = await request.json().catch(() => null);
  const changes: unknown = body?.names;
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return NextResponse.json({ error: 'names es requerido' }, { status: 400 });
  }

  const entries = Object.entries(changes as Record<string, unknown>);
  for (const [clave, value] of entries) {
    if (!CLAVES_RENOMBRABLES.includes(clave as ClaveMenu) || typeof value !== 'string') {
      return NextResponse.json({ error: `Módulo inválido: ${clave}` }, { status: 400 });
    }
    if (limpiarNombreModulo(value).length > MAX_NOMBRE_MODULO) {
      return NextResponse.json({
        error: `El nombre de ${nombrePorDefecto(clave as ClaveMenu)} supera ${MAX_NOMBRE_MODULO} caracteres`,
      }, { status: 400 });
    }
  }

  try {
    const result = await appagendaDb.runTransaction(async (tx) => {
      const snapshot = await tx.get(moduleNamesRef);
      const names = sanitizeNames(snapshot.data()?.names);
      for (const [clave, value] of entries as [ClaveMenu, string][]) {
        const name = limpiarNombreModulo(value);
        if (name && name !== nombrePorDefecto(clave)) names[clave] = name;
        else delete names[clave];
      }

      const [repeated] = clavesConNombreRepetido(names);
      if (repeated) {
        return { repeated: nombreMenu(repeated, names) };
      }

      tx.set(moduleNamesRef, { names, updatedAt: new Date(), updatedBy: usuario.email });
      return { names };
    });

    if ('repeated' in result) {
      return NextResponse.json({ error: `Ya hay otro módulo llamado "${result.repeated}"` }, { status: 409 });
    }
    return NextResponse.json({ names: result.names });
  } catch (error: any) {
    console.error('Error saving module names:', error);
    return NextResponse.json({ error: 'Error al guardar los nombres de los módulos' }, { status: 500 });
  }
}
