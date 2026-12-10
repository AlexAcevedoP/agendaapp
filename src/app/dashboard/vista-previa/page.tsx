"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import VistaPreviaCotizacion from "@/components/VistaPreviaCotizacion";

function VistaPreviaContent() {
  const searchParams = useSearchParams();
  const cotizacionId = searchParams.get("cotizacionId");

  const [data, setData] = useState<any>(null);
  const [plantillaItems, setPlantillaItems] = useState<any[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cotizacionId) {
      setError("No se proporcionó un ID de cotización.");
      setLoading(false);
      return;
    }

    const storageKey = 'vistaPrevia_' + cotizacionId;
    let cached: any = null;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        cached = JSON.parse(raw);
        sessionStorage.removeItem(storageKey);
      }
    } catch {}

    if (cached && cached.plantillaItems?.length > 0) {
      if (cached.data?.cliente) {
        setData(cached.data);
      } else {
        setData({
          cliente: {
            c_nombre_ph_empresa: cached.cliente || '',
            c_direccion_ph_empresa: cached.direccion || '',
            c_telefono_porteria: '',
            c_telefono_admin: cached.telefono || '',
            c_NIT_cliente: cached.nit || '',
          },
          servicio: {
            c_fecha_primera_convocatoria: cached.fechaPrimera || '',
            c_direccion_lugar_del_servicio: cached.direccion || '',
            c_municipio: '',
          },
          cotizacion: {
            c_id_cot: cached.cotizacionId || cotizacionId,
            dateCreated: cached.cotDateCreated || '',
          },
        });
      }
      setPlantillaItems(cached.plantillaItems);
      setObservaciones(cached.observaciones || '');
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const [detallesRes, plantillaRes, observacionesRes] = await Promise.all([
          fetch(`/api/agendas-asesorias/detalles/${encodeURIComponent(cotizacionId)}`),
          fetch(`/api/agendas-asesorias/plantilla/${encodeURIComponent(cotizacionId)}`),
          fetch(`/api/agendas-asesorias/observaciones/${encodeURIComponent(cotizacionId)}`),
        ]);

        if (!detallesRes.ok) throw new Error("Error al cargar detalles");

        const detallesData = await detallesRes.json();
        setData(detallesData);

        if (plantillaRes.ok) {
          const plantillaData = await plantillaRes.json();
          setPlantillaItems(plantillaData.data || []);
        }

        if (observacionesRes.ok) {
          const obsData = await observacionesRes.json();
          setObservaciones(obsData.observaciones || "");
        }
      } catch (err: any) {
        setError(err.message || "Error al cargar datos");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [cotizacionId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <span className="ml-3 text-gray-600">Cargando vista previa...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <p className="text-red-800">{error || "No se encontraron datos"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 print:bg-white print:py-0">
      <VistaPreviaCotizacion
        data={data}
        plantillaItems={plantillaItems}
        observaciones={observaciones}
      />
    </div>
  );
}

export default function VistaPreviaPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <span className="ml-3 text-gray-600">Cargando vista previa...</span>
      </div>
    }>
      <VistaPreviaContent />
    </Suspense>
  );
}
