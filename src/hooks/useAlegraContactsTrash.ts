import { useEffect, useRef, useState } from "react";
import type { AlegraContact } from "./useAlegraContacts";
import { useEstadoSesion } from "./useEstadoSesion";

export function useAlegraContactsTrash() {
  const [contacts, setContacts] = useState<AlegraContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useEstadoSesion<number>("contactos:papelera:pagina", 1);
  const [limit, setLimit] = useEstadoSesion<number>("contactos:papelera:limite", 10);
  const [total, setTotal] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [search, setSearch] = useEstadoSesion<string>("contactos:papelera:busqueda", "");
  const [searchDebounced, setSearchDebounced] = useState<string>(search);
  const [orderField] = useState<string>("modified");
  const [orderDirection] = useState<"ASC" | "DESC">("DESC");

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

      const res = await fetch(`/api/contacts/trash?${params.toString()}`, { signal: controller.signal });
      if (!res.ok) throw new Error("Error obteniendo contactos eliminados");
      const data = await res.json();

      const parsedTotal = typeof data?.total === 'number' ? data.total : undefined;
      if (parsedTotal !== undefined) setTotal(parsedTotal); else setTotal(null);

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
  }, [searchDebounced]);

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
  };
}
