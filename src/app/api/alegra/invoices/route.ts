import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

const CONFIG = {
  sistevot: {
    ids: ["382", "55", "16", "8", "48", "293", "462"],
    targetId: "303"
  },
  asamblea_mixta: {
    ids: ["122", "437"],
    targetId: "122"
  },
  consulta_virtual_sistevot: {
    ids: ["290"],
    targetId: "290"
  },
  alquiler_24h: {
    ids: ["474"],
    targetId: "474"
  },
  hora_extra: {
    ids: ["472"],
    targetId: "472"
  },
  sistevot_virtual_3h: {
    ids: ["467"],
    targetId: "467"
  }
};

const ALEGRA_AUTH = "Basic YXBveW9sb2dpc3RpY29waEBnbWFpbC5jb206MjI2YzFiZDk2NTM0YzczODE2ZmU=";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { items = [], client, totals } = body;

    if (!items || !client) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }

    const pool = getDbPool();

    const cleanNum = (val: string | number) => {
      if (typeof val === 'number') return val;
      return parseFloat(String(val).replace(/,/g, '').replace(/\$/g, '')) || 0;
    };

    const cleanItemName = (name: string) => {
      return name
        .replace(/^\d+[\s-]+/, '')
        .replace(/[®©™]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const lookupAlegraIdInDB = async (itemUUID: string) => {
      try {
        const [rows] = await pool.execute(
          `SELECT b.c_id_alegra
           FROM app_fd_plantilla_cotizacion a
           JOIN app_fd_plantilla_cotizacion b ON a.c_nombre_dp = b.c_nombre_dp
           WHERE a.id = ? AND b.c_id_alegra IS NOT NULL AND b.c_id_alegra != ''
           LIMIT 1`,
          [itemUUID]
        );
        const results = rows as any[];
        return results.length > 0 ? String(results[0].c_id_alegra) : null;
      } catch (e) {
        console.error(`Error buscando c_id_alegra en BD:`, e);
        return null;
      }
    };

    const saveAlegraIdToDB = async (itemId: string, alegraId: string) => {
      try {
        await pool.execute(
          `UPDATE app_fd_plantilla_cotizacion SET c_id_alegra = ? WHERE id = ?`,
          [alegraId, itemId]
        );
        console.log(`💾 Guardado c_id_alegra=${alegraId} para item ${itemId}`);
      } catch (e) {
        console.error(`Error guardando c_id_alegra:`, e);
      }
    };

    const searchAlegraItemByName = async (name: string) => {
      try {
        const searchRes = await fetch(`https://api.alegra.com/api/v1/items?name=${encodeURIComponent(name)}`, {
          headers: { 'Authorization': ALEGRA_AUTH }
        });
        if (searchRes.ok) {
          const itemsFound = await searchRes.json();
          const exactMatch = itemsFound.find((i: any) => i.name.toLowerCase() === name.toLowerCase());
          if (exactMatch) return exactMatch.id;
        }

        const cleaned = cleanItemName(name);
        if (cleaned !== name) {
          console.log(`🔍 Reintentando búsqueda con nombre limpio: "${cleaned}"`);
          const searchRes2 = await fetch(`https://api.alegra.com/api/v1/items?name=${encodeURIComponent(cleaned)}`, {
            headers: { 'Authorization': ALEGRA_AUTH }
          });
          if (searchRes2.ok) {
            const itemsFound2 = await searchRes2.json();
            const exactMatch2 = itemsFound2.find((i: any) => i.name.toLowerCase() === cleaned.toLowerCase());
            if (exactMatch2) return exactMatch2.id;

            const partialMatch = itemsFound2.find((i: any) => {
              const alegraName = i.name.toLowerCase();
              const searchName = cleaned.toLowerCase();
              return alegraName.includes(searchName) || searchName.includes(alegraName);
            });
            if (partialMatch) {
              console.log(`🔍 Coincidencia parcial encontrada: "${partialMatch.name}" -> ID ${partialMatch.id}`);
              return partialMatch.id;
            }
          }
        }

        const keywords = cleaned.split(' ').filter(w => w.length > 3).slice(0, 3).join(' ');
        if (keywords && keywords !== cleaned) {
          console.log(`🔍 Reintentando búsqueda con palabras clave: "${keywords}"`);
          const searchRes3 = await fetch(`https://api.alegra.com/api/v1/items?name=${encodeURIComponent(keywords)}`, {
            headers: { 'Authorization': ALEGRA_AUTH }
          });
          if (searchRes3.ok) {
            const itemsFound3 = await searchRes3.json();
            const partialMatch2 = itemsFound3.find((i: any) => {
              const alegraName = cleanItemName(i.name).toLowerCase();
              const searchName = cleaned.toLowerCase();
              return alegraName.includes(searchName) || searchName.includes(alegraName);
            });
            if (partialMatch2) {
              console.log(`🔍 Coincidencia por palabras clave: "${partialMatch2.name}" -> ID ${partialMatch2.id}`);
              return partialMatch2.id;
            }
          }
        }

        return null;
      } catch (e) {
        console.error(`Error buscando item "${name}":`, e);
        return null;
      }
    };

    const isUUID = (id: any) => !id || (String(id).includes('-') && String(id).length > 20);

    const resolvedItems = await Promise.all(items.map(async (item: any) => {
      let alegraId = item.id || item.c_id_alegra;
      const itemUUID = item.id;
      const name = item.c_name || item.description || item.c_descripcion || "";

      if (isUUID(alegraId)) {
        if (itemUUID && isUUID(itemUUID)) {
          console.log(`📁 Buscando c_id_alegra en BD para item: ${itemUUID}`);
          const dbId = await lookupAlegraIdInDB(itemUUID);
          if (dbId && !isUUID(dbId)) {
            console.log(`📁 ID encontrado en BD para "${name}": ${dbId}`);
            alegraId = dbId;
            await saveAlegraIdToDB(itemUUID, dbId);
          }
        }

        if (isUUID(alegraId)) {
          console.log(`🔍 Buscando item por nombre en Alegra: "${name}"`);
          const foundId = await searchAlegraItemByName(name);
          if (foundId) {
            console.log(`✅ Coincidencia encontrada en Alegra: "${name}" -> ID ${foundId}`);
            alegraId = String(foundId);
            if (itemUUID && isUUID(itemUUID)) {
              await saveAlegraIdToDB(itemUUID, String(foundId));
            }
          } else {
            console.log(`⚠️ No se encontró coincidencia para: "${name}"`);
            alegraId = null;
          }
        }
      }

      return {
        ...item,
        _resolvedId: alegraId ? String(alegraId) : null,
        _name: name
      };
    }));

    let mode = 'default';
    for (const item of resolvedItems) {
      const id = item._resolvedId;
      if (!id || id.includes('-')) continue;
      if (CONFIG.sistevot.ids.includes(id)) { mode = 'sistevot'; break; }
      if (CONFIG.asamblea_mixta.ids.includes(id)) { mode = 'asamblea_mixta'; break; }
      if (CONFIG.consulta_virtual_sistevot.ids.includes(id)) { mode = 'consulta_virtual_sistevot'; break; }
      if (CONFIG.alquiler_24h.ids.includes(id)) { mode = 'alquiler_24h'; break; }
      if (CONFIG.hora_extra.ids.includes(id)) { mode = 'hora_extra'; break; }
      if (CONFIG.sistevot_virtual_3h.ids.includes(id)) { mode = 'sistevot_virtual_3h'; break; }
    }

    let finalItems: any[] = [];

    if (mode !== 'default' && totals) {
      let targetId = '';
      if (mode === 'sistevot') targetId = CONFIG.sistevot.targetId;
      else if (mode === 'asamblea_mixta') targetId = CONFIG.asamblea_mixta.targetId;
      else if (mode === 'consulta_virtual_sistevot') targetId = CONFIG.consulta_virtual_sistevot.targetId;
      else if (mode === 'alquiler_24h') targetId = CONFIG.alquiler_24h.targetId;
      else if (mode === 'hora_extra') targetId = CONFIG.hora_extra.targetId;
      else if (mode === 'sistevot_virtual_3h') targetId = CONFIG.sistevot_virtual_3h.targetId;

      const subtotal = cleanNum(totals.subtotal || 0);
      const totalFinal = cleanNum(totals.total_final || 0);

      let finalPrice = subtotal;
      let discountPct = 0;
      let finalTaxId = "1";

      const netDiscountVal = subtotal - totalFinal;

      if (subtotal > 0 && netDiscountVal > 0) {
        discountPct = (netDiscountVal / subtotal) * 100;
      } else if (netDiscountVal < 0) {
        finalPrice = totalFinal;
        discountPct = 0;
      }

      const description = resolvedItems.map((i: any) => (i.c_descripcion && String(i.c_descripcion).trim()) || i._name || i.name).join(' + ');

      finalItems.push({
        id: targetId,
        quantity: "1",
        price: finalPrice,
        description: description,
        discount: discountPct,
        tax: [{
          id: finalTaxId,
          percentage: 0
        }]
      });

    } else {
      const skippedItems: string[] = [];

      for (const item of resolvedItems) {
        if (!item._resolvedId || item._resolvedId.includes('-')) {
          skippedItems.push(item._name || 'Item desconocido');
          continue;
        }

        let discount = 0;
        if (item.discount || item.descuento || item.c_descuento) {
          discount = parseFloat(String(item.discount || item.descuento || item.c_descuento)) * 100;
        }

        let taxPercentage = 0;
        let finalTaxId = "1";

        if (item.tax || item.impuesto || item.c_impuesto) {
          const taxValue = parseFloat(String(item.tax || item.impuesto || item.c_impuesto));
          taxPercentage = taxValue < 1 ? taxValue * 100 : taxValue;

          if (Math.abs(taxPercentage - 19) < 1) finalTaxId = "3";
          else if (Math.abs(taxPercentage - 5) < 1) finalTaxId = "2";
        }

        finalItems.push({
          id: item._resolvedId,
          quantity: item.quantity || item.c_cantidad || "1",
          price: item.price || item.c_precio || 0,
          description: (item.c_descripcion && String(item.c_descripcion).trim()) || item._name,
          discount: discount,
          tax: [{
            id: finalTaxId,
            percentage: taxPercentage
          }]
        });
      }

      if (skippedItems.length > 0) {
        console.error('❌ Items no encontrados en Alegra:', skippedItems);
        return NextResponse.json({
          error: 'Algunos ítems no se encontraron en Alegra. Verifica que existan y estén activos en tu inventario.',
          itemsNoEncontrados: skippedItems
        }, { status: 400 });
      }
    }

    const clientName = client.name || '';
    const clientNit = client.nit || '';
    const clientEmail = client.email || '';

    const filterActiveContacts = (contacts: any[]): any[] => {
      return contacts.filter((c: any) => c.status !== 'inactive');
    };

    const searchClientInAlegra = async (): Promise<string | null> => {
      if (clientNit) {
        try {
          console.log(`🔍 Buscando cliente en Alegra por NIT: "${clientNit}"`);
          const searchRes = await fetch(
            `https://api.alegra.com/api/v1/contacts?identification=${encodeURIComponent(clientNit)}`,
            { headers: { 'Authorization': ALEGRA_AUTH } }
          );
          if (searchRes.ok) {
            const contacts = await searchRes.json();
            if (Array.isArray(contacts) && contacts.length > 0) {
              const activeContacts = filterActiveContacts(contacts);
              if (activeContacts.length > 0) {
                console.log(`✅ Cliente activo encontrado por NIT: "${activeContacts[0].name}" -> ID ${activeContacts[0].id}`);
                return String(activeContacts[0].id);
              }
              console.log(`⚠️ Contactos encontrados por NIT pero todos inactivos (${contacts.length} resultados)`);
            }
          }
        } catch (e) {
          console.error('Error buscando cliente por NIT:', e);
        }
      }

      if (clientName && clientName !== 'Cliente') {
        try {
          console.log(`🔍 Buscando cliente en Alegra por nombre: "${clientName}"`);
          const searchRes = await fetch(
            `https://api.alegra.com/api/v1/contacts?name=${encodeURIComponent(clientName)}`,
            { headers: { 'Authorization': ALEGRA_AUTH } }
          );
          if (searchRes.ok) {
            const contacts = await searchRes.json();
            if (Array.isArray(contacts) && contacts.length > 0) {
              const activeContacts = filterActiveContacts(contacts);
              const exactMatch = activeContacts.find((c: any) => c.name?.toLowerCase() === clientName.toLowerCase());
              if (exactMatch) {
                console.log(`✅ Cliente activo encontrado por nombre exacto: "${exactMatch.name}" -> ID ${exactMatch.id}`);
                return String(exactMatch.id);
              }
              const partialMatch = activeContacts.find((c: any) =>
                c.name?.toLowerCase().includes(clientName.toLowerCase()) ||
                clientName.toLowerCase().includes(c.name?.toLowerCase())
              );
              if (partialMatch) {
                console.log(`✅ Cliente activo encontrado por nombre parcial: "${partialMatch.name}" -> ID ${partialMatch.id}`);
                return String(partialMatch.id);
              }
            }
          }
        } catch (e) {
          console.error('Error buscando cliente por nombre:', e);
        }
      }

      if (clientName || clientNit) {
        try {
          console.log('🔍 Buscando cliente en BD local...');
          let query = '';
          let queryParams: string[] = [];
          if (clientNit) {
            query = `SELECT id, c_name FROM app_fd_alegra_contacts WHERE c_nit = ? LIMIT 1`;
            queryParams = [clientNit];
          } else {
            query = `SELECT id, c_name FROM app_fd_alegra_contacts WHERE c_name LIKE ? LIMIT 1`;
            queryParams = [`%${clientName}%`];
          }
          const [rows] = await pool.execute(query, queryParams);
          const results = rows as any[];
          if (results.length > 0) {
            console.log(`✅ Cliente encontrado en BD local: "${results[0].c_name}" -> ID ${results[0].id}`);
            return String(results[0].id);
          }
        } catch (e) {
          console.error('Error buscando cliente en BD local:', e);
        }
      }

      return null;
    };

    const saveClientIdToDB = async (foundId: string) => {
      try {
        const cotId = body.cotizacionId || '';
        if (cotId) {
          await pool.execute(
            `UPDATE app_fd_sol_cot_client SET c_id_alegra = ? WHERE id = ?`,
            [foundId, cotId]
          );
          console.log(`💾 Guardado c_id_alegra=${foundId} para cotización ${cotId}`);
        }
      } catch (e) {
        console.error('Error guardando c_id_alegra del cliente:', e);
      }
    };

    let clientId = client.id;

    if (clientNit) {
      console.log('🔍 Verificando cliente por NIT:', clientNit);
      const foundId = await searchClientInAlegra();
      if (foundId) {
        if (clientId && foundId !== clientId) {
          console.log(`⚠️ c_id_alegra almacenado (${clientId}) no coincide con NIT. Usando ID correcto: ${foundId}`);
        }
        clientId = foundId;
        await saveClientIdToDB(clientId);
      }
    }

    if (!clientId) {
      console.log('⚠️ client.id vacío, buscando cliente en Alegra...');
      const foundId = await searchClientInAlegra();
      if (!foundId) {
        console.error('❌ No se pudo encontrar el cliente en Alegra');
        return NextResponse.json({
          error: 'No se encontró el cliente en Alegra. Verifica que el cliente exista en Alegra y que tenga un c_id_alegra asignado en la cotización.',
          details: { name: clientName, nit: clientNit, email: clientEmail }
        }, { status: 400 });
      }
      clientId = foundId;
      await saveClientIdToDB(clientId);
    }

    const buildAlegraPayload = () => ({
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      client: { id: clientId },
      items: finalItems,
      paymentMethod: "INSTRUMENT_NOT_DEFINED",
      paymentForm: "CREDIT",
      type: "NATIONAL",
      status: "draft",
      generateStamp: false
    });

    let alegraPayload = buildAlegraPayload();

    console.log('📊 Modo de facturación:', mode);
    console.log('📦 Items procesados:', finalItems.length);
    console.log('💰 Totales recibidos:', totals);
    console.log('🚀 Enviando a Alegra:', JSON.stringify(alegraPayload, null, 2));

    finalItems.forEach((item, idx) => {
      console.log(`📋 Item ${idx + 1}:`, {
        id: item.id,
        description: item.description,
        price: item.price,
        discount: item.discount,
        tax: item.tax
      });
    });

    let response = await fetch("https://api.alegra.com/api/v1/invoices", {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': ALEGRA_AUTH
      },
      body: JSON.stringify(alegraPayload)
    });

    let data = await response.json();

    if (!response.ok && (data.code === 3003 || data.code === 3082 || data.code === 3229 || data.message?.includes('cliente') || data.message?.includes('contacto'))) {
      console.log(`⚠️ Cliente ID ${clientId} rechazado por Alegra (${data.code}), reintentando búsqueda...`);
      const foundId = await searchClientInAlegra();
      if (foundId && foundId !== clientId) {
        clientId = foundId;
        await saveClientIdToDB(clientId);
        alegraPayload = buildAlegraPayload();
        console.log(`🔄 Reintentando con nuevo client ID: ${clientId}`);

        response = await fetch("https://api.alegra.com/api/v1/invoices", {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'Authorization': ALEGRA_AUTH
          },
          body: JSON.stringify(alegraPayload)
        });
        data = await response.json();
      }
    }

    if (!response.ok) {
      console.error('❌ Error Alegra:', data);
      return NextResponse.json({
        error: 'Error en Alegra',
        details: data
      }, { status: response.status });
    }

    console.log('✅ Factura creada:', data.id);
    return NextResponse.json(data);

  } catch (error) {
    console.error('Error interno:', error);
    return NextResponse.json({ error: 'Error del servidor' }, { status: 500 });
  }
}
