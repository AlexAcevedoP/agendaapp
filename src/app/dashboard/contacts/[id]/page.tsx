"use client";

import React, { use, useEffect, useMemo, useState, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { storage } from "@/lib/firebase";
import { listAll, ref, getDownloadURL } from "firebase/storage";

interface ContactDetailProps {
  params: Promise<{ id: string }>;
}

export default function ContactDetailPage({ params }: ContactDetailProps) {
  const { id: contactId } = use(params);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contact, setContact] = useState<any | null>(null);
  const [docs, setDocs] = useState<Array<{ name: string; url: string }>>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch(`/api/contacts/${encodeURIComponent(contactId)}`);
        if (!res.ok) {
          let msg = "Error obteniendo contacto";
          try { const j = await res.json(); msg = j?.error || msg; } catch {}
          throw new Error(msg);
        }
        const data = await res.json();
        if (!mounted) return;
        setContact(data);
        try {
          const basePath = `Prestadores/${contactId}/Documentos`;
          const dirRef = ref(storage, basePath);
          const listing = await listAll(dirRef);
          const files = await Promise.all(listing.items.map(async (itemRef) => ({ name: itemRef.name, url: await getDownloadURL(itemRef) })));
          if (!mounted) return;
          setDocs(files);
        } catch (e: any) {
          console.warn('No se pudieron listar documentos:', e?.message || e);
        }
      } catch (e: any) {
        if (!mounted) return;
        setError(e.message || String(e));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [contactId]);

  const renderPreview = (doc: { name: string; url: string }) => {
    const lower = doc.name.toLowerCase();
    if (lower.endsWith('.pdf')) {
      return (
        <iframe className="w-full h-[70vh] border rounded" src={doc.url} title={doc.name} loading="lazy" />
      );
    }
    if (lower.match(/\.(png|jpe?g|gif|webp|svg)$/)) {
      return (
        <img src={doc.url} alt={doc.name} className="max-h-[70vh] object-contain w-full" loading="lazy" />
      );
    }
    return (
      <a href={doc.url} target="_blank" rel="noreferrer" className="text-blue-600 underline">Abrir</a>
    );
  };

  return (
    <div className="p-6 space-y-6 movil:p-4">
      <div className="flex items-center justify-between movil:gap-2">
        <h2 className="text-xl font-semibold">Detalle del contacto</h2>
        <Button variant="outline" onClick={() => history.back()} className="cursor-pointer">Volver</Button>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground">Cargando...</div>
      ) : error ? (
        <div className="text-sm text-red-600">{error}</div>
      ) : contact ? (
        <div className="space-y-8">
          <div className="bg-card p-4 rounded border">
            <h3 className="font-medium mb-3">Información</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm movil:wrap-anywhere">
              <div><span className="text-muted-foreground">ID:</span> {contact.id}</div>
              <div><span className="text-muted-foreground">NIT:</span> {contact.c_nit}</div>
              <div><span className="text-muted-foreground">Nombre:</span> {contact.c_name} {contact.c_apellidos || ''}</div>
              <div><span className="text-muted-foreground">Correo:</span> {contact.c_email}</div>
              <div><span className="text-muted-foreground">Teléfono:</span> {contact.c_phone}</div>
              <div><span className="text-muted-foreground">Dirección:</span> {contact.c_address}</div>
              <div><span className="text-muted-foreground">Ciudad:</span> {contact.c_city}</div>
              <div><span className="text-muted-foreground">Departamento:</span> {contact.c_department}</div>
              <div><span className="text-muted-foreground">Rol:</span> {contact.c_rol || '—'}</div>
            </div>
          </div>

          <div className="bg-card p-4 rounded border">
            <h3 className="font-medium mb-3">Documentos</h3>
            {docs.length === 0 ? (
              <div className="text-sm text-muted-foreground">No hay documentos disponibles.</div>
            ) : (
              <div className="space-y-6">
                {docs.map((d) => (
                  <div key={d.name} className="space-y-2">
                    <div className="flex items-center justify-between text-sm movil:gap-2">
                      <span className="truncate movil:min-w-0" title={d.name}>{d.name}</span>
                      <a className="text-blue-600 underline movil:shrink-0" href={d.url} target="_blank" rel="noreferrer">Abrir en pestaña</a>
                    </div>
                    <Suspense fallback={<div className="text-xs text-muted-foreground">Cargando vista previa…</div>}>
                      {renderPreview(d)}
                    </Suspense>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}



