import { useEffect, useRef, useState } from "react";
import { useEstadoSesion } from "./useEstadoSesion";
import { computeNitDv } from "@/lib/nit-dv";

export interface AlegraContact {
  id?: string;
  c_type: string;
  c_nit: string;
  c_name: string;
  c_email: string;
  c_phone?: string;
  c_address: string;
  c_city: string;
  c_department?: string;
  c_password: string;
  c_tipo_identificacion: string;
  c_firstName?: string;
  c_lastName?: string;
  c_document?: string;
  c_is_service_provider?: boolean;
}


export function useAlegraContacts() {
  const [contacts, setContacts] = useState<AlegraContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useEstadoSesion<number>("contactos:directorio:pagina", 1);
  const [limit, setLimit] = useEstadoSesion<number>("contactos:directorio:limite", 10);
  const [total, setTotal] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [search, setSearch] = useEstadoSesion<string>("contactos:directorio:busqueda", "");
  const [searchDebounced, setSearchDebounced] = useState<string>(search);
  const [orderField, setOrderField] = useState<string>("created");
  const [orderDirection, setOrderDirection] = useState<"ASC" | "DESC">("DESC");
  const [excludeExternals, setExcludeExternals] = useState<boolean>(true);
  const [metadataFlag] = useState<boolean>(true);
  const [mode] = useState<string>("simple");

  const inFlightRef = useRef<AbortController | null>(null);

  const fetchContacts = async (opts?: { page?: number; limit?: number }) => {
    const nextPage = opts?.page ?? page;
    const nextLimit = opts?.limit ?? limit;
    inFlightRef.current?.abort();
    const controller = new AbortController();
    inFlightRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(nextPage));
      params.set("limit", String(nextLimit));
      if (searchDebounced && searchDebounced.trim()) params.set("query", searchDebounced.trim());
      if (orderDirection) params.set("order_direction", orderDirection);
      if (orderField) params.set("order_field", orderField);

      const res = await fetch(`/api/contacts?${params.toString()}`, { signal: controller.signal });
      if (!res.ok) throw new Error("Error obteniendo contactos");
      const data = await res.json();

      const parsedTotal = typeof data?.total === 'number' ? data.total : undefined;
      if (parsedTotal !== undefined) {
        setTotal(parsedTotal);
      } else {
        setTotal(null);
      }

      const list: any[] = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      const mapped = list.map((item: any) => ({
        id: String(item.id ?? ''),
        c_type: 'provider',
        c_nit: item.c_nit || '',
        c_name: [item.c_name, item.c_apellidos].filter((v: any) => typeof v === 'string' && v.trim()).join(' ') || (item.c_name || ''),
        c_email: item.c_email || '',
        c_phone: item.c_phone || '',
        c_address: item.c_address || '',
        c_city: item.c_city || '',
        c_department: item.c_department || '',
        c_password: '',
        c_tipo_identificacion: item.c_tipo_identificacion || 'NIT',
      }));
      setContacts(mapped);
      if (parsedTotal !== undefined) {
        const pageCount = Math.ceil(parsedTotal / nextLimit) || 1;
        setHasMore(nextPage < pageCount);
      } else {
        setHasMore(mapped.length === nextLimit);
      }
      setPage(nextPage);
      setLimit(nextLimit);
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      setError(e.message);
    } finally {
      if (inFlightRef.current === controller) {
        setLoading(false);
        inFlightRef.current = null;
      }
    }
  };

  const addContact = async (contact: Omit<AlegraContact, "id">): Promise<{ ok: boolean; id?: string; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      const API_URL = process.env.NEXT_PUBLIC_ALEGRA_APP_API_URL;
      const API_USER = process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER;
      const API_TOKEN = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;
      if (!API_URL || !API_USER || !API_TOKEN) {
        throw new Error("Faltan variables de entorno de Alegra para crear contactos");
      }
      const API_AUTH = btoa(`${API_USER}:${API_TOKEN}`);
      const firstName = (contact as any).c_firstName ?? contact.c_name ?? '';
      const lastName = (contact as any).c_lastName ?? '';
      const document = (contact as any).c_document ?? contact.c_nit ?? '';
      const nitNumber = String(document || '').replace(/\D/g, '');
      const dv = computeNitDv(nitNumber);
      const email = contact.c_email ?? '';
      const phone = (contact as any).c_phone ?? '';
      const tipo = contact.c_type || 'provider';
      const body = {
        address: { address: contact.c_address || "", city: contact.c_city || "", country: "Colombia", department: (contact as any).c_department || "" },
        email,
        identificationObject: { number: nitNumber, type: "NIT", dv },
        ignoreRepeated: false,
        kindOfPerson: "PERSON_ENTITY",
        name: firstName,
        nameObject: { firstName, lastName },
        phonePrimary: phone,
        regime: "SIMPLIFIED_REGIME",
        settings: { sendElectronicDocuments: true },
        statementAttached: true,
        type: tipo,
      } as const;

      const res = await fetch(API_URL as string, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${API_AUTH}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        let msg = "Error creando contacto";
        try { const err = await res.json(); msg = err?.message || msg; } catch {}
        throw new Error(msg);
      }
      const created = await res.json();
      const createdId = String(created?.id ?? '');
      return { ok: true, id: createdId };
    } catch (e: any) {
      setError(e.message);
      return { ok: false, error: e.message };
    } finally {
      setLoading(false);
    }
  };

  const deleteContact = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const resLocal = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!resLocal.ok) {
        let msg = "Error eliminando contacto";
        try { const j = await resLocal.json(); msg = j?.error || msg; } catch {}
        throw new Error(msg);
      }
      await fetchContacts({ page, limit });
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!search) {
      setSearchDebounced('');
      return;
    }
    const handle = setTimeout(() => setSearchDebounced(search), 350);
    return () => clearTimeout(handle);
  }, [search]);

  const ultimaBusqueda = useRef<string | null>(null);
  useEffect(() => {
    const pagina = ultimaBusqueda.current === null || ultimaBusqueda.current === searchDebounced ? page : 1;
    ultimaBusqueda.current = searchDebounced;
    fetchContacts({ page: pagina, limit });
  }, [searchDebounced, orderField, orderDirection, excludeExternals]);

  return {
    contacts,
    loading,
    error,
    page,
    limit,
    total,
    hasMore,
    fetchContacts,
    setPage: (p: number) => fetchContacts({ page: p, limit }),
    setLimit: (l: number) => fetchContacts({ page: 1, limit: l }),
    search,
    setSearch,
    orderField,
    setOrderField,
    orderDirection,
    setOrderDirection,
    excludeExternals,
    setExcludeExternals,
    addContact,
    deleteContact,
  };
}
