"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useAlegraContacts, AlegraContact } from "@/hooks/useAlegraContacts";
import { enviarWhatsApp, getWelcomeMessage } from "@/utils/enviarWhatsApp";

type ContactRole = 'Admin' | 'Superadmin' | 'Técnico' | 'Administrador' | 'Invitado' | 'Proyección';

interface AlegraContactWithRole extends AlegraContact {
  c_rol?: ContactRole;
  id?: string;
  c_id_alegra?: string;
}
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import locations from "@/data/colombia-locations.json";
import { auth, storage, prestadoresStorage, db, medicalDb } from '@/lib/firebase';
import { ref, listAll, getDownloadURL } from 'firebase/storage';
import { getAuth, fetchSignInMethodsForEmail } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, File as FileIcon, ExternalLink, Stethoscope, Phone, Banknote, FileText, GraduationCap, HeartPulse, Landmark, IdCard, ShieldCheck, Shield, CalendarCheck, Monitor, Link2, Volume2, Car, LifeBuoy, User, Gift, Sparkles, Mail, MessageCircle, Recycle, Medal, Home, UserPlus, Crown, Users, UserCheck, ShoppingBag, Video, Search, X, Loader2, Trash2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MapPin, Inbox, Clock, CircleSlash, Check, Pencil, Copy, Shirt, FileSignature } from "lucide-react";
import { useAlegraContactsTrash } from "@/hooks/useAlegraContactsTrash";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { ROLES_OPERATIVOS, normalizeRolOperativo, type RolOperativo } from "@/lib/contact-roles";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import Dotacion from "./dotacion/Dotacion";
import Rangos from "./dotacion/Rangos";
import ContratosPrestadores from "./contratosPrestadores/ContratosPrestadores";
import DotacionDeContacto from "./dotacion/components/DotacionDeContacto";
import DisciplinarioDeContacto from "./dotacion/components/disciplinario/DisciplinarioDeContacto";


interface Documento {
  name: string;
  url: string;
  fullPath: string;
}

function getInitials(name: string | undefined | null): string {
  const clean = (name ?? '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function displayField(v: unknown): string {
  const s = v == null ? '' : String(v);
  const trimmed = s.trim();
  if (!trimmed || /^(null|undefined)$/i.test(trimmed)) return '';
  return trimmed;
}

function avatarColor(seed: string | undefined | null): string {
  const colors = [
    'bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-violet-500',
    'bg-rose-500', 'bg-cyan-500', 'bg-fuchsia-500', 'bg-lime-600',
    'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-pink-500',
  ];
  const s = String(seed ?? '');
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
  return colors[Math.abs(hash) % colors.length];
}

function highlightMatch(text: unknown, query: string | undefined): React.ReactNode {
  const value = text == null ? '' : String(text);
  const q = (query ?? '').trim();
  if (!q || !value) return value;
  const tokens = q
    .split(/\s+/)
    .filter(Boolean)
    .map(tok => tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (tokens.length === 0) return value;
  const re = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = value.split(re);
  return parts.map((part, i) => (
    i % 2 === 1
      ? <mark key={i} className="bg-yellow-200 dark:bg-yellow-700/60 text-inherit rounded px-0.5">{part}</mark>
      : <React.Fragment key={i}>{part}</React.Fragment>
  ));
}

const ROL_OPERATIVO_UI: Record<RolOperativo, {
  Icon: typeof Car;
  descripcion: string;
  chip: string;
  activo: string;
  punto: string;
}> = {
  Temporales: {
    Icon: Clock,
    descripcion: 'Personal de apoyo por temporadas',
    chip: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-400/30',
    activo: 'border-violet-500 ring-2 ring-violet-500/30 bg-violet-500/5',
    punto: 'bg-violet-600',
  },
  Conductores: {
    Icon: Car,
    descripcion: 'Transporte y desplazamientos',
    chip: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-400/30',
    activo: 'border-sky-500 ring-2 ring-sky-500/30 bg-sky-500/5',
    punto: 'bg-sky-600',
  },
};

function RolOperativoBadge({ rol }: { rol: RolOperativo }) {
  const { Icon, chip } = ROL_OPERATIVO_UI[rol];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${chip}`}>
      <Icon className="h-3 w-3" aria-hidden />
      {rol}
    </span>
  );
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = texto;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

function BotonCopiar({ valor, etiqueta, alPasar = false }: { valor: unknown; etiqueta: string; alPasar?: boolean }) {
  const texto = displayField(valor);
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'error'>('listo');
  useEffect(() => {
    if (estado === 'listo') return;
    const t = setTimeout(() => setEstado('listo'), 1500);
    return () => clearTimeout(t);
  }, [estado]);
  if (!texto) return null;
  const titulo = estado === 'copiado' ? 'Copiado' : estado === 'error' ? 'No se pudo copiar' : `Copiar ${etiqueta}`;
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.stopPropagation();
        e.preventDefault();
        setEstado((await copiarTexto(texto)) ? 'copiado' : 'error');
      }}
      onKeyDown={(e) => e.stopPropagation()}
      title={titulo}
      aria-label={titulo}
      className={`inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground/70 area-tactil hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer transition ${alPasar ? 'pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100' : ''} ${estado !== 'listo' ? 'opacity-100' : ''}`}
    >
      {estado === 'copiado' ? (
        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
      ) : estado === 'error' ? (
        <X className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
    </button>
  );
}

type AccesoPrestador =
  | { status: 'checking' }
  | { status: 'exists'; uid: string }
  | { status: 'missing' }
  | { status: 'no-email' }
  | { status: 'error' };

async function consultarUsuarioPrestador(email: string): Promise<AccesoPrestador> {
  if (!email) return { status: 'no-email' };
  try {
    const res = await fetch('/api/get-uid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.uid) return { status: 'exists', uid: json.uid };
    if (res.status === 404) return { status: 'missing' };
    return { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}

async function crearUsuarioFirebase(email: string, password: string): Promise<{ uid: string | null; yaExistia: boolean }> {
  const res = await fetch('/api/firebase/create-user', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Error creando usuario en Prestadores');
  return { uid: json?.uid ?? null, yaExistia: !!json?.yaExistia };
}

async function crearUsuarioSistevot({ email, password, name }: { email: string; password: string; name: string }) {
  const sRes = await fetch('/api/sistevot/create-user', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  });
  if (!sRes.ok) {
    let smsg = "Error creando usuario en Sistevot";
    try { const serr = await sRes.json(); smsg = serr?.error || serr?.message || smsg; } catch { }
    throw new Error(smsg);
  }
}

const LISTAS_CONTACTOS = ['directorio', 'dotacion', 'rangos', 'contratos', 'papelera'] as const;

export default function ContactosAlegra() {
  const { contacts, loading, error, addContact, deleteContact, page, limit, total, hasMore, setPage, setLimit, search, setSearch, fetchContacts } = useAlegraContacts();
  const { contacts: tContacts, loading: tLoading, error: tError, page: tPage, limit: tLimit, total: tTotal, hasMore: tHasMore, setPage: tSetPage, setLimit: tSetLimit, search: tSearch, setSearch: tSetSearch, fetchContacts: tFetchContacts } = useAlegraContactsTrash();
  const router = useRouter();
  const [slotEncabezado, setSlotEncabezado] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlotEncabezado(document.getElementById('encabezado-modulo-slot')); }, []);
  const [anchoEncabezado, setAnchoEncabezado] = useState(true);
  useEffect(() => {
    const consulta = window.matchMedia('(min-width: 1024px), (min-width: 768px) and (pointer: fine)');
    const alCambiar = () => setAnchoEncabezado(consulta.matches);
    alCambiar();
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);
  const slotSelector = anchoEncabezado ? slotEncabezado : null;
  const [contactIdParam, setContactIdParam] = useRegistroUrl('contactId');
  const { toast } = useToast();
  const [lista, setLista] = usePestanaUrl('sub', LISTAS_CONTACTOS, 'directorio');
  const showTrash = lista === 'papelera';
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingTarget = !!target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        (target as HTMLElement).isContentEditable
      );
      const isCmdK = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey);
      const isSlash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget;
      if (isCmdK || isSlash) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  type FormState = Omit<AlegraContact, "id"> & {
    c_registro_asistencia?: boolean;
    c_actas?: boolean;
    c_asamblea_virtual?: boolean;
    c_conexion?: boolean;
    c_operario_sonido?: boolean;
    c_conductor?: boolean;
    c_soporte?: boolean;
    c_deco_navidad?: boolean;
    perfilGuardado?: boolean;
  };
  const [form, setForm] = useState<FormState>({
    c_type: "provider",
    c_nit: "",
    c_name: "",
    c_email: "",
    c_phone: "",
    c_password: "",
    c_tipo_identificacion: "NIT",
    c_address: "",
    c_city: "",
    c_department: "",
    c_firstName: "",
    c_lastName: "",
    c_document: "",
    c_is_service_provider: true,
    perfilGuardado: false,
    c_registro_asistencia: false,
    c_actas: false,
    c_asamblea_virtual: false,
    c_conexion: false,
    c_operario_sonido: false,
    c_conductor: false,
    c_soporte: false,
    c_deco_navidad: false,
  });

  const departments = useMemo(() => (locations as Array<{ department: string; cities: string[] }>).map(l => l.department), []);
  const cities = useMemo(() => {
    const found = (locations as Array<{ department: string; cities: string[] }>).find(l => l.department === (form as any).c_department);
    return found ? found.cities : [];
  }, [(form as any).c_department]);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name?: string } | null>(null);
  const [confirmPermanent, setConfirmPermanent] = useState<{ id: string; name?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const formLocked = !!createdId;
  const [selectedRole, setSelectedRole] = useState<ContactRole>('Técnico');
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [createProfile, setCreateProfile] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [credencialesEnviadas, setCredencialesEnviadas] = useState(false);
  const [skills, setSkills] = useState<any[]>([]);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [caracterizacion, setCaracterizacion] = useState<any[]>([]);
  const [caracterizacionError, setCaracterizacionError] = useState<string | null>(null);
  const habilidadesLabels = useMemo(() => {
    const labels = new Set<string>();
    if (Array.isArray(skills)) {
      for (const row of skills as any[]) {
        const r = (row && (row.raw || row)) || {};
        const map: Array<[keyof any, string]> = [
          ['c_registro_asistencia', 'Registro de asistencia'],
          ['c_actas', 'Actas'],
          ['c_asamblea_virtual', 'Asamblea virtual'],
          ['c_conexion', 'Conexión'],
          ['c_operario_sonido', 'Operario de sonido'],
          ['c_conductor', 'Conductor'],
          ['c_soporte', 'Soporte'],
          ['c_deco_navidad', 'CIA'],
        ];
        let pushed = false;
        for (const [k, label] of map) {
          const v = r?.[k as string];
          if (v === 'si' || v === 'SI' || v === 'Si' || v === 'sí' || v === 'Sí' || v === 'SÍ' || v === true) {
            labels.add(label);
            pushed = true;
          }
        }
        if (!pushed) {
          const nombre = row?.nombre || row?.habilidad || row?.skill || row?.descripcion;
          if (typeof nombre === 'string' && nombre.trim()) labels.add(nombre.trim());
        }
      }
    }
    return Array.from(labels);
  }, [skills]);
  const caracterizacionLabels = useMemo(() => {
    const labels = new Set<string>();
    if (Array.isArray(caracterizacion)) {
      for (const row of caracterizacion as any[]) {
        const r = (row && (row.raw || row)) || {};
        const map: Array<[keyof any, string]> = [
          ['c_moto', 'Moto'],
          ['c_coronita', 'Coronita'],
          ['c_casa', 'Modulos'],
          ['c_persona', 'Reseller'],
          ['c_persona_nueva', 'Persona Nueva'],
          ['c_bolso', 'Bolso'],
          ['c_grabacion', 'Grabación'],
        ];
        let pushed = false;
        for (const [k, label] of map) {
          const v = r?.[k as string];
          if (v === 'si' || v === 'SI' || v === 'Si' || v === 'sí' || v === 'Sí' || v === 'SÍ' || v === true) {
            labels.add(label);
            pushed = true;
          }
        }
        if (!pushed) {
          const nombre = row?.nombre || row?.caracterizacion || row?.descripcion;
          if (typeof nombre === 'string' && nombre.trim()) labels.add(nombre.trim());
        }
      }
    }
    return Array.from(labels);
  }, [caracterizacion]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailDocs, setDetailDocs] = useState<Array<{ name: string; url: string }>>([]);
  const [savingRole, setSavingRole] = useState<RolOperativo | 'none' | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [medicalInfo, setMedicalInfo] = useState<any | null>(null);
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [nombreDraft, setNombreDraft] = useState<string>("");
  const [apellidosDraft, setApellidosDraft] = useState<string>("");
  const [emailDraft, setEmailDraft] = useState<string>("");
  const [phoneDraft, setPhoneDraft] = useState<string>("");
  const [savingContact, setSavingContact] = useState(false);
  const [nombreError, setNombreError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [accesoPrestador, setAccesoPrestador] = useState<AccesoPrestador>({ status: 'checking' });
  const [crearAccesoOpen, setCrearAccesoOpen] = useState(false);
  const [creandoAcceso, setCreandoAcceso] = useState(false);
  const [crearAccesoError, setCrearAccesoError] = useState<string | null>(null);
  const [accesoCreado, setAccesoCreado] = useState<{ yaExistia: boolean } | null>(null);
  const [sistevotCreando, setSistevotCreando] = useState(false);
  const [sistevotResultado, setSistevotResultado] = useState<{ ok: true } | { ok: false; error: string } | null>(null);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [skillsSaving, setSkillsSaving] = useState(false);
  const [skillsModalError, setSkillsModalError] = useState<string | null>(null);
  const [caracterizacionModalOpen, setCaracterizacionModalOpen] = useState(false);
  const [caracterizacionSaving, setCaracterizacionSaving] = useState(false);
  const [caracterizacionModalError, setCaracterizacionModalError] = useState<string | null>(null);
  const habilidadesMap = useMemo(() => (
    [
      { key: 'c_registro_asistencia', label: 'Registro de asistencia' },
      { key: 'c_actas', label: 'Actas' },
      { key: 'c_asamblea_virtual', label: 'Asamblea virtual' },
      { key: 'c_conexion', label: 'Conexión' },
      { key: 'c_operario_sonido', label: 'Operario de sonido' },
      { key: 'c_conductor', label: 'Conductor' },
      { key: 'c_soporte', label: 'Soporte' },
      { key: 'c_deco_navidad', label: 'CIA' },
    ] as const
  ), []);
  const caracterizacionMap = useMemo(() => (
    [
      { key: 'c_moto', label: 'Moto' },
      { key: 'c_coronita', label: 'Coronita' },
      { key: 'c_casa', label: 'Modulos' },
      { key: 'c_persona', label: 'Reseller' },
      { key: 'c_persona_nueva', label: 'Persona Nueva' },
      { key: 'c_bolso', label: 'Bolso' },
      { key: 'c_grabacion', label: 'Grabación' },
    ] as const
  ), []);
  const [skillsDraft, setSkillsDraft] = useState<Record<string, boolean>>({});
  const [caracterizacionDraft, setCaracterizacionDraft] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (skillsModalOpen) {
      const setFromLabels = new Set((habilidadesLabels || []) as string[]);
      const draft: Record<string, boolean> = {};
      for (const { key, label } of habilidadesMap) {
        draft[key] = setFromLabels.has(label);
      }
      setSkillsDraft(draft);
      setSkillsModalError(null);
    }
  }, [skillsModalOpen, habilidadesLabels, habilidadesMap]);
  useEffect(() => {
    if (caracterizacionModalOpen) {
      const setFromLabels = new Set((caracterizacionLabels || []) as string[]);
      const draft: Record<string, boolean> = {};
      for (const { key, label } of caracterizacionMap) {
        draft[key] = setFromLabels.has(label);
      }
      setCaracterizacionDraft(draft);
      setCaracterizacionModalError(null);
    }
  }, [caracterizacionModalOpen, caracterizacionLabels, caracterizacionMap]);

  const [openSkillsSection, setOpenSkillsSection] = useState(true);
  const [openCaracterizacionSection, setOpenCaracterizacionSection] = useState(true);
  const [openDocsSection, setOpenDocsSection] = useState(true);
  const [openMedicalSection, setOpenMedicalSection] = useState(true);

  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  // Desde la ficha de un contacto se puede saltar a editar su dotación.
  const [dotacionAAbrir, setDotacionAAbrir] = useState<number | null>(null);

  const sContacts = showTrash ? tContacts : contacts;
  const sLoading = showTrash ? tLoading : loading;
  const sError = showTrash ? tError : error;
  const sPage = showTrash ? tPage : page;
  const sLimit = showTrash ? tLimit : limit;
  const sSetLimit = showTrash ? tSetLimit : setLimit;
  const sTotal = showTrash ? tTotal : total;
  const sHasMore = showTrash ? tHasMore : hasMore;
  const sSearch = showTrash ? tSearch : search;

  const filteredContacts = useMemo(() => {
    return sContacts.filter(c => !hiddenIds.has(String(c.id || c.c_nit)));
  }, [sContacts, hiddenIds]);

  const pageCount = sTotal != null ? (Math.ceil(sTotal / (sLimit || 1)) || 1) : null;
  const startIndex = (sPage - 1) * (sLimit || 1) + 1;
  const endIndex = startIndex + Math.max(0, filteredContacts.length - 1);

  const handleDelete = (id: string, name?: string) => {
    setConfirmTarget({ id, name });
  };

  const handlePermanentDelete = (id: string, name?: string) => {
    setConfirmPermanent({ id, name });
  };


  useEffect(() => {
    if (contactIdParam) openDetail(contactIdParam);
  }, []);



  const clearFormInputs = () => {
    setForm({
      c_type: "provider",
      c_nit: "",
      c_name: "",
      c_email: "",
      c_phone: "",
      c_password: "",
      c_tipo_identificacion: "NIT",
      c_address: "",
      c_city: "",
      c_department: "",
      c_firstName: "",
      c_lastName: "",
      c_document: "",
      c_is_service_provider: true,
      perfilGuardado: false,
      c_registro_asistencia: false,
      c_actas: false,
      c_asamblea_virtual: false,
      c_conexion: false,
      c_operario_sonido: false,
      c_conductor: false,
      c_soporte: false,
    });
    setFormError(null);
  };

  const confirmDeletion = async () => {
    if (!confirmTarget) return;
    const ok = await deleteContact(confirmTarget.id);
    if (ok) {
      setSuccessMsg("Contacto eliminado satisfactoriamente.");
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.add(confirmTarget.id);
        return next;
      });
      setTimeout(() => setSuccessMsg(null), 4000);
    }
    setConfirmTarget(null);
  };

  const confirmPermanentDeletion = async () => {
    if (!confirmPermanent) return;
    try {
      const res = await fetch(`/api/contacts/trash/${encodeURIComponent(confirmPermanent.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || 'Error al eliminar definitivamente');
      }
      setSuccessMsg('Contacto eliminado definitivamente.');
      try {
        await tFetchContacts({ page: tPage, limit: tLimit });
      } catch { }
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (e: any) {
      setFormError(e?.message || 'No fue posible eliminar definitivamente');
      setTimeout(() => setFormError(null), 5000);
    } finally {
      setConfirmPermanent(null);
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    if (showTrash) tSetSearch(v);
    else setSearch(v);
  };

  const clearSearch = () => {
    if (showTrash) tSetSearch('');
    else setSearch('');
    searchInputRef.current?.focus();
  };

  const handlePageChange = (newPage: number) => {
    if (showTrash) {
      tSetPage(newPage);
    } else {
      setPage(newPage);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if ((name === "c_nit" || name === "c_document") && value && !/^\d*$/.test(value)) return;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveRole = async () => {
    if (!createdId) return;

    setIsSavingRole(true);
    setFormError(null);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_ALEGRA_APP_API_URL}/${createdId}`, {
        headers: {
          'Authorization': `Basic ${btoa(`${process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER}:${process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN}`)}`,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Error al obtener datos actualizados de Alegra');
      }

      const contactData = await response.json();

      const dbData = {
        id: createdId,
        c_id_alegra: createdId,
        c_rol: selectedRole,
        c_name: contactData.name || '',
        c_apellidos: contactData.lastName || '',
        c_email: contactData.email || '',
        c_phone: contactData.phonePrimary || '',
        c_address: contactData.address?.address || '',
        c_city: contactData.address?.city || '',
        c_department: contactData.address?.state || '',
        c_nit: contactData.identification || '',
        c_tipo_identificacion: contactData.identificationType || 'NIT',
        c_kindofperson: contactData.kindOfPerson || '',
        c_full_name: `${contactData.name || ''} ${contactData.lastName || ''}`.trim(),
        c_fecha_nacimiento: contactData.birthDate || null,
        c_prestador_servicios: form.c_is_service_provider || false,
        c_latitud: contactData.address?.latitude || null,
        c_longitud: contactData.address?.longitude || null,
      };

      const saveResponse = await fetch('/api/contacts/save-alegra-contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dbData),
      });

      if (!saveResponse.ok) {
        const errorData = await saveResponse.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error al guardar en la base de datos');
      }

      setForm(prev => ({ ...prev, perfilGuardado: true }));

      if (form.c_phone && form.c_email && form.c_document) {
        try {
          await enviarWhatsApp({
            numero: form.c_phone,
            nombre: form.c_firstName || form.c_name || 'Usuario',
            usuario: form.c_email,
            contrasena: form.c_document
          });
          setCredencialesEnviadas(true);
          setSuccessMsg('Perfil guardado y credenciales enviadas por WhatsApp');
        } catch (error) {
          console.error('Error enviando WhatsApp:', error);
          setSuccessMsg('Perfil guardado, pero hubo un error al enviar las credenciales');
        }
      } else {
        setSuccessMsg('Perfil guardado exitosamente');
      }

      setTimeout(() => setSuccessMsg(null), 5000);

    } catch (error) {
      console.error('Error saving role:', error);
      setFormError(error instanceof Error ? error.message : 'Error al guardar el rol');
      setTimeout(() => setFormError(null), 5000);
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.c_firstName || !form.c_lastName) {
      setFormError("Nombre y Apellidos son obligatorios");
      return;
    }
    if (!form.c_document) {
      setFormError("El Documento es obligatorio");
      return;
    }
    if (!form.c_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.c_email)) {
      setFormError("Correo inválido u obligatorio");
      return;
    }
    setSubmitting(true);
    const payload = {
      ...form,
      c_name: form.c_firstName || form.c_name,
      c_nit: form.c_document || form.c_nit,
    } as Omit<AlegraContact, "id">;
    const res = await addContact(payload);
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || "Error al agregar contacto");
    } else {
      setCreatedId(res.id || null);
      setSuccessMsg(`Contacto creado en Alegra con ID ${res.id}`);
      setTimeout(() => setSuccessMsg(null), 5000);
    }
  };

  const resetForNew = () => {
    setForm({
      c_type: "provider",
      c_nit: "",
      c_name: "",
      c_email: "",
      c_phone: "",
      c_password: "",
      c_tipo_identificacion: "NIT",
      c_address: "",
      c_city: "",
      c_department: "",
      c_firstName: "",
      c_lastName: "",
      c_document: "",
      c_is_service_provider: true,
      c_registro_asistencia: false,
      c_actas: false,
      c_asamblea_virtual: false,
      c_conexion: false,
      c_operario_sonido: false,
      c_conductor: false,
      c_soporte: false,
    });
    setFormError(null);
    setSubmitting(false);
    setCreatedId(null);
    setCreateProfile(false);
    setProfileLoading(false);
    setProfileError(null);
    setFirebaseUid(null);
    setSuccessMsg(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        router.push('/dashboard/contactos');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const abrirContacto = (id: string) => {
    setContactIdParam(id);
    openDetail(id);
  };

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    setFirebaseUid(null);
    setAccesoPrestador({ status: 'checking' });
    setCrearAccesoOpen(false);
    setCrearAccesoError(null);
    setAccesoCreado(null);
    setSistevotResultado(null);
    setIsEditingContact(false);
    setNombreError(null);
    setEmailError(null);
    setPhoneError(null);

    try {
      const contactRes = await fetch(`/api/contacts/${id}`);
      if (!contactRes.ok) {
        throw new Error('Error al cargar los detalles del contacto');
      }
      const contactData = await contactRes.json();
      setDetailData(contactData);
      try {
        setSkillsError(null);
        const skillsRes = await fetch(`/api/contacts/${id}/habilidades`);
        const skillsJson = await skillsRes.json().catch(() => ({}));
        if (!skillsRes.ok) {
          throw new Error(skillsJson?.error || 'Error al cargar habilidades');
        }
        setSkills(Array.isArray(skillsJson?.habilidades) ? skillsJson.habilidades : []);
      } catch (e: any) {
        console.error('Error cargando habilidades:', e);
        setSkills([]);
        setSkillsError(e?.message || 'No fue posible cargar habilidades');
      }
      try {
        setCaracterizacionError(null);
        const caracterizacionRes = await fetch(`/api/contacts/${id}/caracterizacion`);
        const caracterizacionJson = await caracterizacionRes.json().catch(() => ({}));
        if (!caracterizacionRes.ok) {
          throw new Error(caracterizacionJson?.error || 'Error al cargar caracterizacion');
        }
        setCaracterizacion(Array.isArray(caracterizacionJson?.caracterizacion) ? caracterizacionJson.caracterizacion : []);
      } catch (e: any) {
        console.error('Error cargando caracterizacion:', e);
        setCaracterizacion([]);
        setCaracterizacionError(e?.message || 'No fue posible cargar caracterizacion');
      }

      const acceso = await consultarUsuarioPrestador(displayField(contactData.c_email));
      setAccesoPrestador(acceso);
      if (acceso.status !== 'exists') {
        setDetailDocs([]);
        setMedicalInfo(null);
        return;
      }
      const userUid = acceso.uid;
      setFirebaseUid(userUid);

      const fullPath = `Prestadores/${userUid}/Documentos`;

      const storageRef = ref(prestadoresStorage, fullPath);

      try {
        const result = await listAll(storageRef);

        if (result.items.length > 0) {
          const docs = await Promise.all(
            result.items.map(async (itemRef) => {
              try {
                const url = await getDownloadURL(itemRef);
                return {
                  name: itemRef.name,
                  url: url,
                  fullPath: itemRef.fullPath
                };
              } catch (error) {
                console.error('Error al obtener URL del documento:', error);
                return null;
              }
            })
          );
          const validDocs = docs.filter((doc): doc is { name: string; url: string; fullPath: string } => doc !== null);
          setDetailDocs(validDocs);
        } else {
          setDetailDocs([]);
        }
      } catch (error: any) {
        console.error('Error detallado al listar documentos:', {
          code: error.code,
          message: error.message,
          stack: error.stack,
          name: error.name,
          fullError: JSON.stringify(error)
        });

        if (error.code === 'storage/object-not-found' ||
          error.code === 'storage/bucket-not-found' ||
          error.code === 404) {
          setDetailDocs([]);
        } else {
          setDetailError(`Error al cargar los documentos: ${error.message}`);
          setDetailDocs([]);
        }
      }

      try {
        const activeDb = medicalDb ?? db;
        const medRef = doc(activeDb, 'MedicalPrestadoresData', userUid);
        const medSnap = await getDoc(medRef);
        if (medSnap.exists()) {
          setMedicalInfo(medSnap.data());
        } else {
          setMedicalInfo(null);
        }
      } catch (err: any) {
        setMedicalInfo(null);
      }
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : 'Error al cargar los detalles del contacto');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateRolOperativo = async (next: RolOperativo | null) => {
    const targetId = detailData?.id || contactIdParam;
    if (!targetId) return;
    if (normalizeRolOperativo(detailData?.c_role) === next) return;
    setRoleError(null);
    setSavingRole(next ?? 'none');
    try {
      const res = await fetch(`/api/contacts/${encodeURIComponent(String(targetId))}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ c_role: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'No fue posible actualizar el rol');
      setDetailData((prev: any) => (prev ? { ...prev, c_role: next } : prev));
      toast({
        variant: 'success',
        title: next ? `Rol asignado: ${next}` : 'Rol removido',
        description: next
          ? 'El contacto quedó marcado con este rol operativo.'
          : 'El contacto quedó sin rol operativo.',
      });
    } catch (e: any) {
      setRoleError(e?.message || 'Error al guardar el rol');
      toast({
        variant: 'destructive',
        title: 'No se pudo actualizar el rol',
        description: e?.message || 'Intenta nuevamente.',
      });
    } finally {
      setSavingRole(null);
    }
  };

  const credencialesAcceso = () => ({
    email: displayField(detailData?.c_email),
    password: displayField(detailData?.c_document) || displayField(detailData?.c_nit),
    nombre: [displayField(detailData?.c_name), displayField(detailData?.c_apellidos)].filter(Boolean).join(' '),
  });

  const crearSistevotPrestador = async (): Promise<string | null> => {
    const { email, password, nombre } = credencialesAcceso();
    setSistevotCreando(true);
    try {
      await crearUsuarioSistevot({ email, password, name: nombre });
      setSistevotResultado({ ok: true });
      return null;
    } catch (e: any) {
      const error = e?.message || 'Error creando usuario en Sistevot';
      setSistevotResultado({ ok: false, error });
      return error;
    } finally {
      setSistevotCreando(false);
    }
  };

  const crearAccesoPrestador = async () => {
    const { email, password } = credencialesAcceso();
    setCrearAccesoError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCrearAccesoError('El contacto no tiene un correo válido. Edítalo antes de crear el usuario.');
      return;
    }
    if (password.length < 6) {
      setCrearAccesoError('El documento debe tener al menos 6 caracteres para usarse como contraseña.');
      return;
    }
    setCreandoAcceso(true);
    try {
      const fb = await crearUsuarioFirebase(email, password);
      const uid = fb.uid;
      if (!uid) {
        throw new Error(fb.yaExistia
          ? 'El correo ya está registrado en Prestadores, pero no fue posible vincular el usuario.'
          : 'No fue posible confirmar el usuario creado.');
      }
      setFirebaseUid(uid);
      setAccesoPrestador({ status: 'exists', uid });
      const sistevotError = fb.yaExistia ? null : await crearSistevotPrestador();
      setAccesoCreado({ yaExistia: fb.yaExistia });
      toast({
        variant: sistevotError ? 'info' : 'success',
        title: fb.yaExistia ? 'Usuario vinculado' : 'Usuario creado en Prestadores',
        description: sistevotError
          ? `El usuario de Prestadores quedó creado, pero Sistevot respondió: ${sistevotError}`
          : fb.yaExistia
            ? 'El correo ya tenía usuario en Prestadores; quedó vinculado a este contacto.'
            : 'El prestador ya puede ingresar con su correo y documento.',
      });
    } catch (e: any) {
      setCrearAccesoError(e?.message || 'No fue posible crear el usuario');
    } finally {
      setCreandoAcceso(false);
    }
  };

  const closeDetail = () => {
    setContactIdParam(null);
    setDetailData(null);
    setDetailDocs([]);
    setDetailError(null);
    setSkills([]);
    setSkillsError(null);
    setCaracterizacion([]);
    setCaracterizacionError(null);
  };

  if (detailData) {
    const _fullName = [displayField(detailData?.c_name), displayField(detailData?.c_apellidos)].filter(Boolean).join(' ') || displayField(detailData?.c_name) || '—';
    const _email = displayField(detailData?.c_email);
    const _phone = displayField(detailData?.c_phone);
    const _city = displayField(detailData?.c_city);
    const _dept = displayField(detailData?.c_department);
    const _location = [_city, _dept].filter(Boolean).join(', ');
    const _document = displayField(detailData?.c_document) || displayField(detailData?.c_nit);
    const _seed = String(detailData?.id || detailData?.c_nit || _fullName || 'contacto');
    const _rolOperativo = normalizeRolOperativo(detailData?.c_role);
    return (
      <div className="space-y-6">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 pt-4 movil:px-4">
            <button
              type="button"
              onClick={closeDetail}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
            >
              <ArrowLeft className="h-4 w-4" />
              {lista === 'dotacion' ? 'Volver a la dotación' : 'Volver al directorio'}
            </button>
          </div>
          <div className="px-6 py-5 flex flex-wrap items-start gap-4 movil:px-4">
            <div className={`flex-shrink-0 h-16 w-16 rounded-2xl grid place-items-center text-lg font-semibold text-white select-none shadow-sm ${avatarColor(_seed)}`}>
              {getInitials(_fullName)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Detalle del contacto</div>
              <h1 className="text-xl md:text-2xl font-semibold leading-tight break-words mt-0.5" title={_fullName}>
                {_fullName}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {_rolOperativo && <RolOperativoBadge rol={_rolOperativo} />}
                {accesoPrestador.status === 'checking' ? (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 bg-muted text-muted-foreground ring-border">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    Verificando usuario…
                  </span>
                ) : accesoPrestador.status === 'exists' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCrearAccesoError(null);
                      setAccesoCreado(null);
                      setSistevotResultado(null);
                      setCrearAccesoOpen(true);
                    }}
                    title="Ver acceso y crear en Sistevot"
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30 cursor-pointer hover:bg-emerald-500/20 area-tactil focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
                  >
                    <UserCheck className="h-3 w-3" aria-hidden />
                    Usuario en Prestadores
                  </button>
                ) : accesoPrestador.status === 'error' ? (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 bg-red-500/10 text-red-700 dark:text-red-300 ring-red-400/30">
                    <CircleSlash className="h-3 w-3" aria-hidden />
                    Usuario sin verificar
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-400/30">
                    <UserPlus className="h-3 w-3" aria-hidden />
                    Sin usuario en Prestadores
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-muted-foreground">
                {detailData?.c_id_alegra && (
                  <span className="inline-flex items-center gap-0.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-mono tabular-nums">
                      <span className="text-muted-foreground/70">Alegra</span>
                      <span className="text-foreground">{detailData.c_id_alegra}</span>
                    </span>
                    <BotonCopiar valor={detailData.c_id_alegra} etiqueta="id de Alegra" />
                  </span>
                )}
                {_document && (
                  <span className="inline-flex items-center gap-1">
                    <IdCard className="h-3.5 w-3.5" aria-hidden />
                    <span className="font-mono tabular-nums">{_document}</span>
                  </span>
                )}
                {_email && (
                  <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                    <Mail className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                    <span className="truncate lowercase">{_email}</span>
                  </span>
                )}
                {_phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" aria-hidden />
                    <span className="tabular-nums">{_phone}</span>
                  </span>
                )}
                {_location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    <span>{_location}</span>
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              {_email && (
                <Button asChild variant="outline" size="sm" className="gap-2 cursor-pointer">
                  <a href={`mailto:${_email}`}>
                    <Mail className="h-4 w-4" />
                    Enviar correo
                  </a>
                </Button>
              )}
              {_phone && (
                <Button asChild size="sm" className="gap-2 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white">
                  <a
                    href={`https://api.whatsapp.com/send?phone=57${_phone.replace(/\D/g, '')}&text=${encodeURIComponent(
                      getWelcomeMessage({
                        nombre: detailData?.c_firstName || detailData?.c_name || 'Usuario',
                        usuario: _email || '',
                        contrasena: _document || '',
                      })
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
        <div>
          {detailLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Cargando información…</span>
            </div>
          ) : detailError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 flex items-start gap-3">
              <Shield className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-700 dark:text-red-200">{detailError}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {(accesoPrestador.status === 'missing' || accesoPrestador.status === 'no-email' || accesoPrestador.status === 'error') && (
                  <div
                    role="status"
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${accesoPrestador.status === 'error'
                      ? 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30'
                      : 'border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30'}`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`h-9 w-9 rounded-lg grid place-items-center flex-shrink-0 ${accesoPrestador.status === 'error'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                        {accesoPrestador.status === 'error' ? <CircleSlash className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        {accesoPrestador.status === 'error' ? (
                          <>
                            <p className="text-sm font-semibold text-red-900 dark:text-red-200">No se pudo verificar el usuario en Prestadores</p>
                            <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">Hubo un problema consultando el acceso de este prestador. Intenta de nuevo.</p>
                          </>
                        ) : accesoPrestador.status === 'no-email' ? (
                          <>
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Este prestador no tiene usuario en Prestadores</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">Para crearlo, primero registra su correo con el botón Editar de Información general.</p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Este prestador no tiene usuario en Prestadores. ¿Deseas crearlo?</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">Se crea igual que al registrar un contacto nuevo: usuario = correo y contraseña = documento.</p>
                          </>
                        )}
                      </div>
                    </div>
                    {accesoPrestador.status === 'error' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="cursor-pointer self-start sm:self-center"
                        onClick={() => {
                          const targetId = detailData?.id || contactIdParam;
                          if (targetId) openDetail(String(targetId));
                        }}
                      >
                        Reintentar
                      </Button>
                    ) : accesoPrestador.status === 'missing' ? (
                      <Button
                        type="button"
                        size="sm"
                        className="gap-1.5 cursor-pointer self-start sm:self-center"
                        onClick={() => {
                          setCrearAccesoError(null);
                          setAccesoCreado(null);
                          setSistevotResultado(null);
                          setCrearAccesoOpen(true);
                        }}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Crear usuario
                      </Button>
                    ) : null}
                  </div>
                )}

                {crearAccesoOpen && (() => {
                  const acEmail = displayField(detailData?.c_email);
                  const acPassword = _document;
                  const acPhone = (_phone || '').replace(/\D/g, '');
                  const modo: 'crear' | 'resultado' | 'existente' = accesoCreado ? 'resultado' : accesoPrestador.status === 'exists' ? 'existente' : 'crear';
                  const ocupado = creandoAcceso || sistevotCreando;
                  const cerrar = () => { if (!ocupado) setCrearAccesoOpen(false); };
                  const puedeCrearSistevot = sistevotResultado?.ok !== true
                    && (modo === 'existente' || !!accesoCreado?.yaExistia || sistevotResultado?.ok === false);
                  return (
                    <div role="dialog" aria-modal="true" aria-labelledby="crear-acceso-title" className="fixed inset-0 z-50 flex items-center justify-center px-4 hoja:p-0">
                      <div className="absolute inset-0 bg-black/40" onClick={cerrar} />
                      <div className="relative z-10 w-full max-w-md rounded-xl border border-border bg-card shadow-lg hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
                        <div className="px-5 py-4 border-b border-border flex items-center justify-between hoja:shrink-0 hoja:py-2">
                          <h4 id="crear-acceso-title" className="text-sm font-semibold">
                            {modo === 'resultado'
                              ? (accesoCreado?.yaExistia ? 'Usuario vinculado' : 'Usuario creado')
                              : modo === 'existente' ? 'Usuario en Prestadores' : 'Crear usuario en Prestadores'}
                          </h4>
                          <button
                            onClick={cerrar}
                            disabled={ocupado}
                            className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50 area-tactil hoja:h-11 hoja:w-11 hoja:inline-flex hoja:items-center hoja:justify-center hoja:text-base"
                            aria-label="Cerrar"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="p-5 space-y-4 hoja:flex-1 hoja:min-h-0 hoja:overflow-y-auto">
                          {modo === 'crear' && (
                            <p className="text-sm text-muted-foreground">
                              ¿Deseas crear el usuario de acceso para <span className="font-medium text-foreground">{_fullName}</span>? Se creará en Prestadores y en Sistevot, igual que al registrar un contacto nuevo.
                            </p>
                          )}
                          {modo === 'existente' && (
                            <p className="text-sm text-muted-foreground">
                              <span className="font-medium text-foreground">{_fullName}</span> ya tiene usuario en Prestadores. Si todavía no tiene usuario en Sistevot, puedes crearlo con estas mismas credenciales.
                            </p>
                          )}
                          {modo === 'resultado' && (
                            <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200 px-3 py-2.5 text-sm">
                              <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden />
                              <span>
                                {accesoCreado?.yaExistia
                                  ? 'Este correo ya tenía usuario en Prestadores y quedó vinculado al contacto.'
                                  : 'El prestador ya puede ingresar a Prestadores con estas credenciales.'}
                              </span>
                            </div>
                          )}
                          {sistevotResultado?.ok === true && (
                            <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200 px-3 py-2.5 text-sm">
                              <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden />
                              <span>Usuario creado en Sistevot.</span>
                            </div>
                          )}
                          {sistevotResultado?.ok === false && (
                            <div className="rounded p-2 text-sm text-amber-800 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-200">
                              No se pudo crear el usuario en Sistevot: {sistevotResultado.error}
                            </div>
                          )}
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 min-w-0 flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Usuario (correo)</dt>
                                <dd className="text-sm text-foreground mt-0.5 break-all lowercase">{acEmail || '—'}</dd>
                              </div>
                              <BotonCopiar valor={acEmail} etiqueta="usuario" />
                            </div>
                            <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 min-w-0 flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Contraseña (documento)</dt>
                                <dd className="text-sm text-foreground mt-0.5 font-mono tabular-nums break-all">{acPassword || '—'}</dd>
                              </div>
                              <BotonCopiar valor={acPassword} etiqueta="contraseña" />
                            </div>
                          </dl>
                          {crearAccesoError && (
                            <div className="rounded p-2 text-sm text-red-600 bg-red-50 dark:bg-red-950/30 dark:text-red-300">{crearAccesoError}</div>
                          )}
                        </div>
                        <div className="px-5 py-4 border-t border-border flex flex-wrap items-center justify-end gap-2 hoja:shrink-0 pointer-coarse:gap-3">
                          {modo === 'crear' ? (
                            <>
                              <Button type="button" variant="ghost" onClick={cerrar} disabled={ocupado}>
                                Cancelar
                              </Button>
                              <Button type="button" className="gap-2" onClick={crearAccesoPrestador} disabled={ocupado}>
                                {creandoAcceso ? (<><Loader2 className="h-4 w-4 animate-spin" /> Creando usuario…</>) : (<><UserPlus className="h-4 w-4" /> Sí, crear usuario</>)}
                              </Button>
                            </>
                          ) : (
                            <>
                              {acPhone && (modo === 'existente' || !accesoCreado?.yaExistia) && (
                                <Button asChild size="sm" className="gap-2 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white">
                                  <a
                                    href={`https://api.whatsapp.com/send?phone=57${acPhone}&text=${encodeURIComponent(
                                      getWelcomeMessage({
                                        nombre: detailData?.c_name || 'Usuario',
                                        usuario: acEmail,
                                        contrasena: acPassword,
                                      })
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                    Enviar credenciales por WhatsApp
                                  </a>
                                </Button>
                              )}
                              {puedeCrearSistevot && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="gap-2"
                                  disabled={ocupado}
                                  onClick={async () => {
                                    const error = await crearSistevotPrestador();
                                    toast(error
                                      ? { variant: 'destructive', title: 'No se pudo crear el usuario en Sistevot', description: error }
                                      : { variant: 'success', title: 'Usuario creado en Sistevot', description: 'El prestador ya puede ingresar a Sistevot con su correo y documento.' });
                                  }}
                                >
                                  {sistevotCreando
                                    ? (<><Loader2 className="h-4 w-4 animate-spin" /> Creando en Sistevot…</>)
                                    : sistevotResultado?.ok === false ? 'Reintentar Sistevot' : 'Crear en Sistevot'}
                                </Button>
                              )}
                              <Button type="button" variant="outline" size="sm" onClick={cerrar} disabled={ocupado}>
                                Cerrar
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <section aria-labelledby="summary-title" className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                  <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-border bg-muted/30 movil:flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-md bg-primary/10 text-primary grid place-items-center flex-shrink-0">
                        <User className="h-4 w-4" />
                      </div>
                      <h2 id="summary-title" className="text-sm font-semibold">Información general</h2>
                    </div>
                    {!isEditingContact ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setNombreDraft(displayField(detailData?.c_name));
                          setApellidosDraft(displayField(detailData?.c_apellidos));
                          setEmailDraft(detailData?.c_email || "");
                          setPhoneDraft(detailData?.c_phone || "");
                          setIsEditingContact(true);
                          setNombreError(null);
                          setEmailError(null);
                          setPhoneError(null);
                        }}
                        className="gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        aria-label="Editar nombre, correo y teléfono"
                        title="Editar nombre, correo y teléfono"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          disabled={savingContact}
                          onClick={async () => {
                            setNombreError(null);
                            setEmailError(null);
                            setPhoneError(null);
                            const nombre = nombreDraft.replace(/\s+/g, ' ').trim();
                            const apellidos = apellidosDraft.replace(/\s+/g, ' ').trim();
                            const email = emailDraft.trim();
                            const phone = phoneDraft.trim();
                            const priorEmail = detailData?.c_email || '';
                            const priorPhone = detailData?.c_phone || '';
                            const nameChanged = nombre !== displayField(detailData?.c_name) || apellidos !== displayField(detailData?.c_apellidos);
                            const emailChanged = email !== priorEmail;
                            const phoneChanged = phone !== priorPhone;
                            const isValidEmail = !emailChanged || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
                            const phoneDigits = phone.replace(/\D/g, '');
                            const isValidPhone = !phone || (/^[\d\s()+-]+$/.test(phone) && phoneDigits.length >= 7 && phoneDigits.length <= 15);
                            if (!nombre) setNombreError('El nombre es obligatorio');
                            if (!isValidEmail) setEmailError('Correo inválido');
                            if (!isValidPhone) setPhoneError('Teléfono inválido');
                            if (!nombre || !isValidEmail || !isValidPhone) return;
                            if (!nameChanged && !emailChanged && !phoneChanged) {
                              setIsEditingContact(false);
                              return;
                            }
                            if (emailChanged && (accesoPrestador.status === 'checking' || accesoPrestador.status === 'error')) {
                              setEmailError('No se pudo verificar el usuario en Prestadores. Recarga el contacto e intenta de nuevo.');
                              return;
                            }
                            let etapa: 'datos' | 'nombre' = 'datos';
                            const avisos: string[] = [];
                            try {
                              setSavingContact(true);
                              let vinculadoAOtroUsuario = false;
                              if (emailChanged || phoneChanged) {
                                const payload = {
                                  id: detailData?.id || contactIdParam,
                                  c_id_alegra: detailData?.c_id_alegra || contactIdParam,
                                  c_rol: detailData?.c_rol || selectedRole,
                                  c_name: detailData?.c_name || '',
                                  c_apellidos: detailData?.c_apellidos || '',
                                  c_email: email,
                                  c_phone: phone,
                                  c_address: detailData?.c_address || '',
                                  c_city: detailData?.c_city || '',
                                  c_department: detailData?.c_department || '',
                                  c_nit: detailData?.c_nit || '',
                                  c_tipo_identificacion: detailData?.c_tipo_identificacion || 'NIT',
                                  c_kindofperson: detailData?.c_kindofperson || '',
                                  c_full_name: `${detailData?.c_name || ''} ${detailData?.c_apellidos || ''}`.trim(),
                                  c_fecha_nacimiento: detailData?.c_fecha_nacimiento || null,
                                  c_prestador_servicios: detailData?.c_is_service_provider ?? form.c_is_service_provider ?? false,
                                  c_latitud: detailData?.c_latitud || null,
                                  c_longitud: detailData?.c_longitud || null,
                                };
                                const res = await fetch('/api/contacts/save-alegra-contact', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify(payload),
                                });
                                if (!res.ok) {
                                  const e = await res.json().catch(() => ({}));
                                  throw new Error(e?.error || 'No fue posible guardar los cambios');
                                }
                                if (emailChanged && firebaseUid) {
                                  const fbRes = await fetch('/api/firebase/update-email', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ uid: firebaseUid, newEmail: email })
                                  });
                                  const fbJson = await fbRes.json().catch(() => ({}));
                                  if (!fbRes.ok) {
                                    await fetch('/api/contacts/save-alegra-contact', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ ...payload, c_email: priorEmail, c_phone: priorPhone })
                                    }).catch(() => { });
                                    const msg = fbJson?.error || (fbRes.status === 409 ? 'El correo ya está en uso en Firebase Auth' : 'Error al actualizar el correo en Firebase');
                                    throw new Error(msg);
                                  }
                                  vinculadoAOtroUsuario = !!fbJson?.linked;
                                }
                                const alegraId = displayField(detailData?.c_id_alegra);
                                if (alegraId) {
                                  try {
                                    const aRes = await fetch(`/api/alegra/contacts/${encodeURIComponent(alegraId)}`, {
                                      method: 'PUT',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        ...(emailChanged ? { email } : {}),
                                        ...(phoneChanged ? { phonePrimary: phone } : {}),
                                      }),
                                    });
                                    if (!aRes.ok) {
                                      const aErr = await aRes.json().catch(() => ({}));
                                      avisos.push(`No se pudo sincronizar con Alegra: ${aErr?.error || 'Error al actualizar el contacto en Alegra'}`);
                                    }
                                  } catch (e: any) {
                                    avisos.push(`No se pudo sincronizar con Alegra: ${e?.message || 'Error al actualizar el contacto en Alegra'}`);
                                  }
                                }
                                setDetailData((prev: any) => ({ ...prev, c_email: email, c_phone: phone }));
                              }
                              if (nameChanged) {
                                etapa = 'nombre';
                                const targetId = String(detailData?.id || contactIdParam);
                                const nRes = await fetchPanel(`/api/contacts/${encodeURIComponent(targetId)}/nombre`, {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ c_name: nombre, c_apellidos: apellidos }),
                                });
                                const nJson = await jsonOError(nRes, 'No fue posible guardar el nombre');
                                avisos.push(...(Array.isArray(nJson?.avisos) ? nJson.avisos : []));
                                setDetailData((prev: any) => ({
                                  ...prev,
                                  c_name: nJson.c_name,
                                  c_apellidos: nJson.c_apellidos,
                                  c_full_name: nJson.c_full_name,
                                }));
                                fetchContacts();
                              }
                              setIsEditingContact(false);
                              toast({
                                variant: avisos.length ? 'info' : 'success',
                                title: 'Contacto actualizado',
                                description: avisos.length
                                  ? `Se guardó en la app, pero: ${avisos.join(' ')}`
                                  : displayField(detailData?.c_id_alegra)
                                    ? 'Los datos se actualizaron en la app y en Alegra.'
                                    : 'Los datos del contacto se actualizaron correctamente.',
                              });
                              if (emailChanged && (vinculadoAOtroUsuario || !firebaseUid)) {
                                const targetId = detailData?.id || contactIdParam;
                                if (targetId) openDetail(String(targetId));
                              }
                            } catch (e: any) {
                              const setError = etapa === 'nombre' ? setNombreError : emailChanged ? setEmailError : setPhoneError;
                              setError(e?.message || 'Error al guardar');
                              toast({
                                variant: 'destructive',
                                title: etapa === 'nombre' ? 'No se pudo cambiar el nombre' : 'No se pudo actualizar el contacto',
                                description: etapa === 'nombre' && (emailChanged || phoneChanged)
                                  ? `El correo y el teléfono sí quedaron guardados. ${e?.message || 'Intenta nuevamente.'}`
                                  : e?.message || 'Intenta nuevamente.',
                              });
                            } finally {
                              setSavingContact(false);
                            }
                          }}
                          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          aria-label="Guardar nombre, correo y teléfono"
                        >
                          {savingContact ? 'Guardando...' : 'Guardar'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setIsEditingContact(false);
                            setNombreDraft('');
                            setApellidosDraft('');
                            setEmailDraft('');
                            setPhoneDraft('');
                            setNombreError(null);
                            setEmailError(null);
                            setPhoneError(null);
                          }}
                          aria-label="Cancelar edición de nombre, correo y teléfono"
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                    {skillsModalOpen && (
                      <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 hoja:p-0">
                        <div className="absolute inset-0 bg-black/40" onClick={() => setSkillsModalOpen(false)} />
                        <div className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-card shadow-lg hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
                          <div className="px-5 py-4 border-b border-border flex items-center justify-between hoja:shrink-0 hoja:py-2">
                            <h4 className="text-sm font-semibold">Editar habilidades</h4>
                            <button
                              onClick={() => setSkillsModalOpen(false)}
                              className="text-sm text-muted-foreground hover:text-foreground area-tactil hoja:h-11 hoja:w-11 hoja:inline-flex hoja:items-center hoja:justify-center hoja:text-base"
                              aria-label="Cerrar"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="p-5 space-y-4 hoja:flex-1 hoja:min-h-0 hoja:overflow-y-auto">
                            <p className="text-xs text-muted-foreground">Selecciona las habilidades que aplica para este contacto.</p>
                            {skillsModalError && (
                              <div className="text-red-600 p-2 bg-red-50 rounded text-sm">{skillsModalError}</div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {habilidadesMap.map(({ key, label }) => (
                                <label key={key} className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 cursor-pointer hover:bg-muted/50">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4"
                                    checked={!!skillsDraft[key]}
                                    onChange={(e) => setSkillsDraft((p) => ({ ...p, [key]: e.target.checked }))}
                                  />
                                  <span className="text-sm text-foreground">{label}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                          <div className="px-5 py-4 border-t border-border flex items-center justify-end gap-2 hoja:shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => setSkillsModalOpen(false)}
                              disabled={skillsSaving}
                            >
                              Cancelar
                            </Button>
                            <Button
                              type="button"
                              onClick={async () => {
                                if (!detailData?.id && !contactIdParam) return;
                                setSkillsModalError(null);
                                setSkillsSaving(true);
                                try {
                                  const toSN = (v: any) => (v ? 'si' : 'no');
                                  const targetId = detailData?.id || contactIdParam;
                                  const exists = (skills?.length ?? 0) > 0;
                                  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

                                  const payload: any = {};
                                  for (const { key } of habilidadesMap) {
                                    payload[key] = toSN(!!skillsDraft[key]);
                                  }
                                  if (exists) {
                                    payload.modifiedBy = 'admin';
                                    payload.dateModified = now;
                                  } else {
                                    payload.id = targetId;
                                    payload.createdBy = 'admin';
                                    payload.modifiedBy = 'admin';
                                    payload.dateCreated = now;
                                    payload.dateModified = now;
                                  }

                                  const url = exists ? `/api/habilidades/${targetId}` : '/api/habilidades';
                                  const method = exists ? 'PUT' : 'POST';

                                  const res = await fetch(url, {
                                    method,
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify(payload),
                                  });
                                  if (!res.ok) {
                                    let msg = 'Error guardando habilidades';
                                    try { const j = await res.json(); msg = j?.message || j?.error || msg; } catch { }
                                    throw new Error(msg);
                                  }
                                  const rebuiltRow: any = { raw: { ...skillsDraft } };
                                  setSkills([rebuiltRow]);
                                  setSkillsModalOpen(false);
                                  toast({
                                    variant: 'success',
                                    title: 'Habilidades actualizadas',
                                    description: 'Los cambios se guardaron correctamente.',
                                  });
                                } catch (e: any) {
                                  setSkillsModalError(e?.message || 'No fue posible guardar');
                                  toast({
                                    variant: 'destructive',
                                    title: 'Error al guardar habilidades',
                                    description: e?.message || 'Intenta nuevamente.',
                                  });
                                } finally {
                                  setSkillsSaving(false);
                                }
                              }}
                              disabled={skillsSaving}
                            >
                              {skillsSaving ? 'Guardando...' : 'Guardar cambios'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    {caracterizacionModalOpen && (
                      <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center px-4 hoja:p-0">
                        <div className="absolute inset-0 bg-black/40" onClick={() => setCaracterizacionModalOpen(false)} />
                        <div className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-card shadow-lg hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
                          <div className="px-5 py-4 border-b border-border flex items-center justify-between hoja:shrink-0 hoja:py-2">
                            <h4 className="text-sm font-semibold">Editar caracterización</h4>
                            <button
                              onClick={() => setCaracterizacionModalOpen(false)}
                              className="text-sm text-muted-foreground hover:text-foreground area-tactil hoja:h-11 hoja:w-11 hoja:inline-flex hoja:items-center hoja:justify-center hoja:text-base"
                              aria-label="Cerrar"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="p-5 space-y-4 hoja:flex-1 hoja:min-h-0 hoja:overflow-y-auto">
                            <p className="text-xs text-muted-foreground">Selecciona las características que aplica para este contacto.</p>
                            {caracterizacionModalError && (
                              <div className="text-red-600 p-2 bg-red-50 rounded text-sm">{caracterizacionModalError}</div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {caracterizacionMap.map(({ key, label }) => (
                                <label key={key} className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 cursor-pointer hover:bg-muted/50">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4"
                                    checked={!!caracterizacionDraft[key]}
                                    onChange={(e) => setCaracterizacionDraft((p) => ({ ...p, [key]: e.target.checked }))}
                                  />
                                  <span className="text-sm text-foreground">{label}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                          <div className="px-5 py-4 border-t border-border flex items-center justify-end gap-2 hoja:shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => setCaracterizacionModalOpen(false)}
                              disabled={caracterizacionSaving}
                            >
                              Cancelar
                            </Button>
                            <Button
                              type="button"
                              onClick={async () => {
                                if (!detailData?.id && !contactIdParam) return;
                                setCaracterizacionModalError(null);
                                setCaracterizacionSaving(true);
                                try {
                                  const toSN = (v: any) => (v ? 'si' : 'no');
                                  const targetId = detailData?.id || contactIdParam;
                                  const exists = (caracterizacion?.length ?? 0) > 0;
                                  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

                                  const payload: any = {};
                                  for (const { key } of caracterizacionMap) {
                                    payload[key] = toSN(!!caracterizacionDraft[key]);
                                  }
                                  if (exists) {
                                    payload.modifiedBy = 'admin';
                                    payload.dateModified = now;
                                  } else {
                                    payload.id = targetId;
                                    payload.createdBy = 'admin';
                                    payload.modifiedBy = 'admin';
                                    payload.dateCreated = now;
                                    payload.dateModified = now;
                                  }

                                  const url = exists ? `/api/caracterizacion/${targetId}` : '/api/caracterizacion';
                                  const method = exists ? 'PUT' : 'POST';

                                  const res = await fetch(url, {
                                    method,
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify(payload),
                                  });
                                  if (!res.ok) {
                                    let msg = 'Error guardando caracterización';
                                    try { const j = await res.json(); msg = j?.message || j?.error || msg; } catch { }
                                    throw new Error(msg);
                                  }
                                  try {
                                    setCaracterizacionError(null);
                                    const caracterizacionRes = await fetch(`/api/contacts/${targetId}/caracterizacion`);
                                    const caracterizacionJson = await caracterizacionRes.json().catch(() => ({}));
                                    if (!caracterizacionRes.ok) {
                                      throw new Error(caracterizacionJson?.error || 'Error al cargar caracterizacion');
                                    }
                                    setCaracterizacion(Array.isArray(caracterizacionJson?.caracterizacion) ? caracterizacionJson.caracterizacion : []);
                                  } catch (reloadError: any) {
                                    console.error('Error recargando caracterización:', reloadError);
                                  }
                                  setCaracterizacionModalOpen(false);
                                  toast({
                                    variant: 'success',
                                    title: 'Caracterización actualizada',
                                    description: 'Los cambios se guardaron correctamente.',
                                  });
                                } catch (e: any) {
                                  setCaracterizacionModalError(e?.message || 'No fue posible guardar');
                                  toast({
                                    variant: 'destructive',
                                    title: 'Error al guardar caracterización',
                                    description: e?.message || 'Intenta nuevamente.',
                                  });
                                } finally {
                                  setCaracterizacionSaving(false);
                                }
                              }}
                              disabled={caracterizacionSaving}
                            >
                              {caracterizacionSaving ? 'Guardando...' : 'Guardar cambios'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="bg-card rounded-b-lg">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0 p-2">
                      <div className={`flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors ${isEditingContact ? 'sm:col-span-2' : ''}`}>
                        <User className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Nombre</dt>
                          <dd className="text-sm text-foreground mt-0.5 break-words">
                            {!isEditingContact ? (
                              _fullName
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl">
                                <input
                                  type="text"
                                  value={nombreDraft}
                                  onChange={(e) => setNombreDraft(e.target.value)}
                                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 pointer-coarse:min-h-11"
                                  placeholder="Nombres"
                                  aria-label="Editar nombres"
                                  autoComplete="off"
                                  maxLength={120}
                                  autoFocus
                                />
                                <input
                                  type="text"
                                  value={apellidosDraft}
                                  onChange={(e) => setApellidosDraft(e.target.value)}
                                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 pointer-coarse:min-h-11"
                                  placeholder="Apellidos"
                                  aria-label="Editar apellidos"
                                  autoComplete="off"
                                  maxLength={120}
                                />
                              </div>
                            )}
                            {nombreError && (
                              <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{nombreError}</span>
                            )}
                          </dd>
                        </div>
                        {!isEditingContact && <BotonCopiar valor={_fullName === '—' ? '' : _fullName} etiqueta="nombre" />}
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors">
                        <IdCard className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Documento</dt>
                          <dd className="text-sm text-foreground mt-0.5 font-mono tabular-nums">{_document || <span className="text-muted-foreground/60 font-sans">—</span>}</dd>
                        </div>
                        <BotonCopiar valor={_document} etiqueta="documento" />
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors sm:col-span-2">
                        <Mail className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Email</dt>
                          <dd className="text-sm text-foreground mt-0.5 break-all">
                            {!isEditingContact ? (
                              _email ? (
                                <a
                                  href={`mailto:${_email}`}
                                  className="hover:text-primary hover:underline underline-offset-2 lowercase"
                                >{_email}</a>
                              ) : <span className="text-muted-foreground/60">—</span>
                            ) : (
                              <input
                                type="email"
                                value={emailDraft}
                                onChange={(e) => setEmailDraft(e.target.value)}
                                className="w-full max-w-md rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 pointer-coarse:min-h-11"
                                placeholder="correo@ejemplo.com"
                                aria-label="Editar correo electrónico"
                              />
                            )}
                            {emailError && (
                              <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{emailError}</span>
                            )}
                          </dd>
                        </div>
                        {!isEditingContact && <BotonCopiar valor={_email} etiqueta="correo" />}
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors">
                        <Phone className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Teléfono</dt>
                          <dd className="text-sm text-foreground mt-0.5 tabular-nums">
                            {!isEditingContact ? (
                              _phone ? (
                                <a href={`tel:${_phone}`} className="hover:text-primary hover:underline underline-offset-2">{_phone}</a>
                              ) : <span className="text-muted-foreground/60">—</span>
                            ) : (
                              <input
                                type="tel"
                                inputMode="tel"
                                value={phoneDraft}
                                onChange={(e) => setPhoneDraft(e.target.value)}
                                className="w-full max-w-xs rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 pointer-coarse:min-h-11"
                                placeholder="3001234567"
                                aria-label="Editar teléfono"
                                autoComplete="tel"
                              />
                            )}
                            {phoneError && (
                              <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{phoneError}</span>
                            )}
                          </dd>
                        </div>
                        {!isEditingContact && <BotonCopiar valor={_phone} etiqueta="teléfono" />}
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors">
                        <Home className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Dirección</dt>
                          <dd className="text-sm text-foreground mt-0.5 break-words">{displayField(detailData?.c_address) || <span className="text-muted-foreground/60">—</span>}</dd>
                        </div>
                        <BotonCopiar valor={detailData?.c_address} etiqueta="dirección" />
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors">
                        <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Ciudad</dt>
                          <dd className="text-sm text-foreground mt-0.5 break-words">{_city || <span className="text-muted-foreground/60">—</span>}</dd>
                        </div>
                        <BotonCopiar valor={_city} etiqueta="ciudad" />
                      </div>
                      <div className="flex items-start gap-3 rounded-lg px-3 py-2.5 min-w-0 hover:bg-muted/40 transition-colors">
                        <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <dt className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Departamento</dt>
                          <dd className="text-sm text-foreground mt-0.5 break-words">{_dept || <span className="text-muted-foreground/60">—</span>}</dd>
                        </div>
                        <BotonCopiar valor={_dept} etiqueta="departamento" />
                      </div>
                    </dl>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between gap-3 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-7 w-7 rounded-md bg-primary/10 text-primary grid place-items-center flex-shrink-0">
                          <UserCheck className="h-4 w-4" />
                        </div>
                        <h3 className="text-sm font-semibold text-foreground">Rol operativo</h3>
                      </div>
                      <span className="text-xs text-muted-foreground">Solo uno a la vez</span>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Rol operativo del contacto"
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                    >
                      {([null, ...ROLES_OPERATIVOS] as Array<RolOperativo | null>).map((opcion) => {
                        const isNone = opcion === null;
                        const conf = isNone ? null : ROL_OPERATIVO_UI[opcion];
                        const Icon = conf ? conf.Icon : CircleSlash;
                        const label = isNone ? 'Sin rol' : opcion;
                        const descripcion = conf ? conf.descripcion : 'No pertenece a ningún grupo';
                        const selected = _rolOperativo === opcion;
                        const saving = savingRole === (opcion ?? 'none');
                        return (
                          <button
                            key={label as string}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={savingRole !== null}
                            onClick={() => updateRolOperativo(opcion)}
                            className={`relative text-left rounded-xl border p-4 shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60 ${
                              selected
                                ? (conf ? conf.activo : 'border-foreground/30 ring-2 ring-foreground/15 bg-muted/50')
                                : 'border-border bg-card hover:border-foreground/20 hover:bg-muted/40 hover:-translate-y-0.5'
                            }`}
                          >
                            <span className="absolute top-3 right-3">
                              {saving ? (
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                              ) : selected ? (
                                <span className={`h-5 w-5 rounded-full grid place-items-center text-white ${conf ? conf.punto : 'bg-foreground/60'}`}>
                                  <Check className="h-3 w-3" />
                                </span>
                              ) : (
                                <span className="block h-5 w-5 rounded-full border border-border" />
                              )}
                            </span>
                            <span className={`mb-3 h-10 w-10 rounded-xl ring-1 flex items-center justify-center ${conf ? conf.chip : 'bg-muted text-muted-foreground ring-border'}`}>
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="block text-sm font-medium text-foreground">{label}</span>
                            <span className="block text-xs text-muted-foreground mt-0.5">{descripcion}</span>
                          </button>
                        );
                      })}
                    </div>
                    {roleError && (
                      <div className="rounded p-2 text-sm text-red-600 bg-red-50 dark:bg-red-950/30 dark:text-red-300">{roleError}</div>
                    )}
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between gap-3 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                       
                        <h3 className="text-sm font-semibold text-foreground">Habilidades</h3>
                        {(habilidadesLabels?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                            {habilidadesLabels.length}
                          </span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSkillsModalOpen(true)}
                        className="gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        Editar
                      </Button>
                    </div>
                    {skillsError && (
                      <div className="text-red-600 p-2 bg-red-50 rounded text-sm">{skillsError}</div>
                    )}
                    {skills.length > 0 && ((habilidadesLabels as string[])?.length > 0) ? (
                      (() => {
                        const items = (habilidadesLabels as string[])
                          .slice()
                          .sort((a, b) => a.localeCompare(b));

                        const getIconConf = (label: string) => {
                          const l = label.toLowerCase();
                          if (l.includes('asistencia')) return { Icon: CalendarCheck, ring: 'ring-emerald-400/30', bg: 'bg-emerald-500/10', fg: 'text-emerald-700 dark:text-emerald-200' };
                          if (l.includes('acta')) return { Icon: FileText, ring: 'ring-blue-400/30', bg: 'bg-blue-500/10', fg: 'text-blue-700 dark:text-blue-200' };
                          if (l.includes('asamblea')) return { Icon: Monitor, ring: 'ring-indigo-400/30', bg: 'bg-indigo-500/10', fg: 'text-indigo-700 dark:text-indigo-200' };
                          if (l.includes('conex')) return { Icon: Link2, ring: 'ring-cyan-400/30', bg: 'bg-cyan-500/10', fg: 'text-cyan-700 dark:text-cyan-200' };
                          if (l.includes('sonid') || l.includes('operario')) return { Icon: Volume2, ring: 'ring-amber-400/30', bg: 'bg-amber-500/10', fg: 'text-amber-700 dark:text-amber-200' };
                          if (l.includes('conductor')) return { Icon: Car, ring: 'ring-orange-400/30', bg: 'bg-orange-500/10', fg: 'text-orange-700 dark:text-orange-200' };
                          if (l.includes('cia')) return { Icon: Landmark, ring: 'ring-green-400/30', bg: 'bg-green-500/10', fg: 'text-green-700 dark:text-green-200' };
                          if (l.includes('soporte')) return { Icon: LifeBuoy, ring: 'ring-rose-400/30', bg: 'bg-rose-500/10', fg: 'text-rose-700 dark:text-rose-200' };
                          return { Icon: Sparkles, ring: 'ring-slate-400/30', bg: 'bg-slate-500/10', fg: 'text-slate-700 dark:text-slate-200' };
                        };

                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {items.map((label, idx) => {
                              const { Icon, ring, bg, fg } = getIconConf(label);
                              return (
                                <div
                                  key={`${label}-${idx}`}
                                  className="group rounded-xl border border-border bg-card p-5 shadow-sm transition hover:shadow-md hover:-translate-y-0.5"
                                >
                                  <div className="flex flex-col items-center text-center">
                                    <div className={`mb-3 h-12 w-12 rounded-xl ${bg} ${fg} ring-1 ${ring} flex items-center justify-center`}>
                                      <Icon className="h-6 w-6" />
                                    </div>
                                    <div className="text-sm font-medium text-foreground">{label}</div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                        <div className="mx-auto h-10 w-10 rounded-full bg-muted grid place-items-center text-muted-foreground mb-2">
                          <Sparkles className="h-4 w-4" />
                        </div>
                        <p className="text-sm text-muted-foreground">Este contacto aún no tiene habilidades registradas.</p>
                        <button
                          type="button"
                          onClick={() => setSkillsModalOpen(true)}
                          className="mt-2 text-xs text-primary hover:underline cursor-pointer area-tactil"
                        >
                          Agregar habilidades
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 px-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-md bg-pink-500/15 text-pink-700 dark:text-pink-300 grid place-items-center flex-shrink-0">
                        <Gift className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">Caracterización</h3>
                      {(caracterizacionLabels?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                          {caracterizacionLabels.length}
                        </span>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCaracterizacionModalOpen(true)}
                      className="gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                  </div>
                  {caracterizacionError && (
                    <div className="text-red-600 p-2 bg-red-50 rounded text-sm">{caracterizacionError}</div>
                  )}
                  {caracterizacion.length > 0 && ((caracterizacionLabels as string[])?.length > 0) ? (
                    (() => {
                      const items = (caracterizacionLabels as string[])
                        .slice()
                        .sort((a, b) => a.localeCompare(b));

                      const getIconConf = (label: string) => {
                        const l = label.toLowerCase();
                        if (l.includes('moto')) return { Icon: Car, ring: 'ring-blue-400/30', bg: 'bg-blue-500/10', fg: 'text-blue-700 dark:text-blue-200' };
                        if (l.includes('coronita')) return { Icon: Crown, ring: 'ring-yellow-400/30', bg: 'bg-yellow-500/10', fg: 'text-yellow-700 dark:text-yellow-200' };
                        if (l.includes('modulos')) return { Icon: Home, ring: 'ring-green-400/30', bg: 'bg-green-500/10', fg: 'text-green-700 dark:text-green-200' };
                        if (l.includes('persona nueva')) return { Icon: UserPlus, ring: 'ring-pink-400/30', bg: 'bg-pink-500/10', fg: 'text-pink-700 dark:text-pink-200' };
                        if (l.includes('reseller')) return { Icon: Users, ring: 'ring-purple-400/30', bg: 'bg-purple-500/10', fg: 'text-purple-700 dark:text-purple-200' };
                        if (l.includes('bolso')) return { Icon: ShoppingBag, ring: 'ring-amber-400/30', bg: 'bg-amber-500/10', fg: 'text-amber-700 dark:text-amber-200' };
                        if (l.includes('grabación') || l.includes('grabacion')) return { Icon: Video, ring: 'ring-red-400/30', bg: 'bg-red-500/10', fg: 'text-red-700 dark:text-red-200' };
                        return { Icon: Sparkles, ring: 'ring-slate-400/30', bg: 'bg-slate-500/10', fg: 'text-slate-700 dark:text-slate-200' };
                      };

                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {items.map((label, idx) => {
                            const { Icon, ring, bg, fg } = getIconConf(label);
                            return (
                              <div
                                key={`${label}-${idx}`}
                                className="group rounded-xl border border-border bg-card p-5 shadow-sm transition hover:shadow-md hover:-translate-y-0.5"
                              >
                                <div className="flex flex-col items-center text-center">
                                  <div className={`mb-3 h-12 w-12 rounded-xl ${bg} ${fg} ring-1 ${ring} flex items-center justify-center`}>
                                    <Icon className="h-6 w-6" />
                                  </div>
                                  <div className="text-sm font-medium text-foreground">{label}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                      <div className="mx-auto h-10 w-10 rounded-full bg-muted grid place-items-center text-muted-foreground mb-2">
                        <Gift className="h-4 w-4" />
                      </div>
                      <p className="text-sm text-muted-foreground">Este contacto aún no tiene caracterización registrada.</p>
                      <button
                        type="button"
                        onClick={() => setCaracterizacionModalOpen(true)}
                        className="mt-2 text-xs text-primary hover:underline cursor-pointer area-tactil"
                      >
                        Agregar caracterización
                      </button>
                    </div>
                  )}
                </div>

                {(detailData?.id || contactIdParam) && (
                  <DisciplinarioDeContacto contactId={String(detailData?.id || contactIdParam)} />
                )}

                <section aria-labelledby="medical-title" className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                  <header className="px-5 py-4 flex items-center justify-between gap-3 border-b border-border bg-muted/30 movil:flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 grid place-items-center flex-shrink-0">
                        <HeartPulse className="h-4 w-4" />
                      </div>
                      <h2 id="medical-title" className="text-sm font-semibold">Información médica y contacto de emergencia</h2>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="cursor-pointer"
                      onClick={() => setOpenMedicalSection(v => !v)}
                      aria-expanded={openMedicalSection}
                      aria-controls="medical-content"
                    >
                      {openMedicalSection ? 'Ocultar' : 'Mostrar'}
                    </Button>
                  </header>
                  {openMedicalSection && (
                    <div id="medical-content" className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                      <article aria-labelledby="medical-info-title" className="rounded-lg border border-border bg-card p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Stethoscope className="h-5 w-5 text-foreground" aria-hidden="true" />
                          <h3 id="medical-info-title" className="text-sm font-medium text-foreground">Información médica</h3>
                        </div>
                        <dl className="space-y-3">
                          {medicalInfo?.medicalCondition && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Condición médica</dt>
                              <dd className="mt-1 text-sm text-foreground flex items-start gap-1">
                                <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30">
                                  {medicalInfo.medicalCondition}
                                </span>
                                <BotonCopiar valor={medicalInfo.medicalCondition} etiqueta="condición médica" />
                              </dd>
                            </div>
                          )}
                          {medicalInfo?.allergies && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Alergias</dt>
                              <dd className="mt-1 text-sm text-foreground flex items-start gap-1">
                                <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs ring-1 ring-inset bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-400/15 dark:text-rose-200 dark:ring-rose-400/30">
                                  {medicalInfo.allergies}
                                </span>
                                <BotonCopiar valor={medicalInfo.allergies} etiqueta="alergias" />
                              </dd>
                            </div>
                          )}
                          {medicalInfo?.medications && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Medicación</dt>
                              <dd className="mt-1 text-sm text-foreground flex items-start gap-1">
                                <span className="min-w-0 break-words">{medicalInfo.medications}</span>
                                <BotonCopiar valor={medicalInfo.medications} etiqueta="medicación" />
                              </dd>
                            </div>
                          )}
                          {!medicalInfo && (
                            <div className="rounded border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Sin información médica registrada</div>
                          )}
                        </dl>
                      </article>

                      <article aria-labelledby="emergency-contact-title" className="rounded-lg border border-border bg-card p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Phone className="h-5 w-5 text-foreground" aria-hidden="true" />
                          <h3 id="emergency-contact-title" className="text-sm font-medium text-foreground">Contacto de emergencia</h3>
                        </div>
                        {medicalInfo?.name || medicalInfo?.phone || medicalInfo?.relationship ? (
                          <dl className="grid grid-cols-1 gap-3">
                            {medicalInfo?.name && (
                              <div className="min-w-0">
                                <dt className="text-xs text-muted-foreground">Nombre completo</dt>
                                <dd className="mt-1 text-sm text-foreground flex items-center gap-1 min-w-0">
                                  <span className="truncate">{medicalInfo.name}</span>
                                  <BotonCopiar valor={medicalInfo.name} etiqueta="nombre del contacto de emergencia" />
                                </dd>
                              </div>
                            )}
                            {medicalInfo?.phone && (
                              <div className="min-w-0">
                                <dt className="text-xs text-muted-foreground">Teléfono</dt>
                                <dd className="mt-1 text-sm text-foreground flex items-center gap-1 min-w-0">
                                  <span className="truncate">{medicalInfo.phone}</span>
                                  <BotonCopiar valor={medicalInfo.phone} etiqueta="teléfono de emergencia" />
                                </dd>
                              </div>
                            )}
                            {medicalInfo?.relationship && (
                              <div className="min-w-0">
                                <dt className="text-xs text-muted-foreground">Parentesco</dt>
                                <dd className="mt-1 text-sm text-foreground flex items-center gap-1 min-w-0">
                                  <span className="truncate">{medicalInfo.relationship}</span>
                                  <BotonCopiar valor={medicalInfo.relationship} etiqueta="parentesco" />
                                </dd>
                              </div>
                            )}
                          </dl>
                        ) : (
                          <div className="rounded border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Sin contacto de emergencia registrado</div>
                        )}
                      </article>
                    </div>
                  )}
                </section>
              </div>

              <aside className="space-y-6">
                {(detailData?.id || contactIdParam) && (
                  <DotacionDeContacto
                    contactId={String(detailData?.id || contactIdParam)}
                    onAbrir={(dotacionId) => {
                      setDotacionAAbrir(dotacionId);
                      setLista('dotacion');
                      closeDetail();
                    }}
                  />
                )}
                <section aria-labelledby="docs-title" className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                  <header className="px-5 py-4 flex items-center justify-between gap-3 border-b border-border bg-muted/30 movil:flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-7 w-7 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 grid place-items-center flex-shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <h2 id="docs-title" className="text-sm font-semibold">Documentos</h2>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="cursor-pointer"
                      onClick={() => setOpenDocsSection(v => !v)}
                      aria-expanded={openDocsSection}
                      aria-controls="docs-content"
                    >
                      {openDocsSection ? 'Ocultar' : 'Mostrar'}
                    </Button>
                  </header>
                  {openDocsSection && (
                    <div id="docs-content" className="p-5 space-y-4">
                      {(() => {
                        const docsConfig: Array<{
                          key: string;
                          title: string;
                          description: string;
                          match: string[];
                          Icon: any;
                          accent: string;
                        }> = [
                            { key: 'bancario', title: 'Bancario', description: 'Estados de cuenta o certificados bancarios', match: ['bancario', 'banco'], Icon: Banknote, accent: 'bg-blue-500/15 text-blue-700 dark:text-blue-200 ring-blue-400/30' },
                            { key: 'contrato', title: 'Contrato', description: 'Contratos laborales o acuerdos', match: ['contrato'], Icon: FileText, accent: 'bg-purple-500/15 text-purple-700 dark:text-purple-200 ring-purple-400/30' },
                            { key: 'curriculum', title: 'Currículum', description: 'Hoja de vida y soportes académicos', match: ['cv', 'curriculum', 'hoja'], Icon: GraduationCap, accent: 'bg-green-500/15 text-green-700 dark:text-green-200 ring-green-400/30' },
                            { key: 'eps', title: 'EPS', description: 'Certificados de afiliación en salud', match: ['eps', 'salud'], Icon: HeartPulse, accent: 'bg-rose-500/15 text-rose-700 dark:text-rose-200 ring-rose-400/30' },
                            { key: 'nit', title: 'NIT', description: 'Documento NIT o identificación tributaria', match: ['nit'], Icon: IdCard, accent: 'bg-amber-500/15 text-amber-700 dark:text-amber-200 ring-amber-400/30' },
                            { key: 'pension', title: 'Pensión', description: 'Certificados de afiliación', match: ['pension', 'pensiones'], Icon: ShieldCheck, accent: 'bg-slate-500/15 text-slate-700 dark:text-slate-200 ring-slate-400/30' },
                            { key: 'rut', title: 'RUT', description: 'Registro Único Tributario', match: ['rut'], Icon: Landmark, accent: 'bg-stone-500/15 text-stone-700 dark:text-stone-200 ring-stone-400/30' },
                            { key: 'tratamiento', title: 'Tratamiento Datos', description: 'Autorización de datos personales', match: ['tratamiento', 'habeas'], Icon: Shield, accent: 'bg-pink-500/15 text-pink-700 dark:text-pink-200 ring-pink-400/30' },
                          ];
                        const normalized = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
                        const items = docsConfig.map(cfg => {
                          const found = detailDocs.find(d => {
                            const n = normalized(d.name);
                            return cfg.match.some(m => n.includes(normalized(m)));
                          });
                          return { cfg, found };
                        });
                        return (
                          <div className="grid grid-cols-1 gap-3">
                            {items.map(({ cfg, found }) => (
                              <div key={cfg.key} className="rounded-lg border border-border bg-card p-4 transition-shadow hover:shadow-sm">
                                <div className="flex items-start gap-3">
                                  <div className={`h-10 w-10 rounded-md flex items-center justify-center ring-1 ${cfg.accent}`}>
                                    <cfg.Icon className="h-5 w-5" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <h3 className="text-sm font-medium text-foreground truncate">{cfg.title}</h3>
                                      <span className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] ring-1 ${found ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-200 ring-emerald-400/30' : 'bg-amber-500/10 text-amber-600 dark:text-amber-200 ring-amber-400/30'}`}>
                                        {found ? 'Activo' : 'Pendiente'}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{cfg.description}</p>
                                    <div className="mt-3">
                                      {found ? (
                                        <a
                                          href={found.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          aria-label={`Abrir documento ${cfg.title}`}
                                          className="inline-flex items-center gap-1 text-primary hover:underline focus-visible:outline-none pointer-coarse:min-h-11 focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
                                        >
                                          <FileIcon className="h-4 w-4" />
                                          <span className="text-sm">Ver documento</span>
                                          <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                                        </a>
                                      ) : (
                                        <span className="text-xs text-muted-foreground">No cargado</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </section>


              </aside>
            </div>
          )}
        </div>
      </div>
    );
  }

  const enDotacion = lista === 'dotacion';
  const enRangos = lista === 'rangos';
  const enContratos = lista === 'contratos';
  const selectorBotones = (
    <div className="inline-flex rounded-lg border border-border bg-card p-0.5 movil:flex" role="group" aria-label="Secciones de Contactos Prestadores">
      {([
        { id: 'directorio', etiqueta: 'Directorio', Icono: Users, activa: !enDotacion && !enRangos && !enContratos },
        { id: 'dotacion', etiqueta: 'Dotación', Icono: Shirt, activa: enDotacion },
        { id: 'rangos', etiqueta: 'Rangos', Icono: Medal, activa: enRangos },
        { id: 'contratos', etiqueta: 'Contratos', Icono: FileSignature, activa: enContratos },
      ] as const).map(({ id, etiqueta, Icono, activa }) => (
        <button
          key={id}
          type="button"
          onClick={() => setLista(id)}
          aria-pressed={activa}
          className={`cursor-pointer inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 area-tactil movil:flex-1 movil:justify-center movil-lg:pointer-coarse:min-h-11 ${activa
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:text-foreground'}`}
        >
          <Icono className="h-4 w-4 movil:hidden" />
          {etiqueta}
        </button>
      ))}
    </div>
  );
  // Va en el header del dashboard; si el espacio no existe, queda arriba del contenido como antes
  const selectorSeccion = slotSelector ? createPortal(selectorBotones, slotSelector) : selectorBotones;

  if (enContratos) {
    return (
      <div className="space-y-4">
        {selectorSeccion}
        <ContratosPrestadores />
      </div>
    );
  }

  if (enRangos) {
    return (
      <div className="space-y-4">
        {selectorSeccion}
        <Rangos onAbrirContacto={abrirContacto} />
      </div>
    );
  }

  if (enDotacion) {
    return (
      <div className="space-y-4">
        {selectorSeccion}
        <Dotacion onAbrirContacto={abrirContacto} abrir={dotacionAAbrir} alAbrir={() => setDotacionAAbrir(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className={`transition-[margin] duration-300 ease-out movil:mr-0 ${sidebarOpen ? 'mr-[90vw] sm:mr-[420px]' : ''}`}>
        {slotSelector ? selectorSeccion : <div className="mb-4">{selectorSeccion}</div>}
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`flex-shrink-0 h-8 w-8 rounded-lg grid place-items-center ${showTrash
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-primary/10 text-primary'}`}>
                {showTrash ? <Recycle className="h-4 w-4" /> : <Users className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold leading-tight">
                    {showTrash ? 'Papelera de reciclaje' : 'Directorio de prestadores'}
                  </h2>
                  {sTotal != null && (
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                      {sTotal.toLocaleString('es-CO')}
                    </span>
                  )}
                </div>
                {showTrash && (
                  <p className="text-xs text-muted-foreground">Contactos eliminados. Puedes eliminarlos definitivamente desde aquí.</p>
                )}
              </div>
            </div>
            <div className="order-last ml-auto flex items-center gap-2">
              <Button
                variant="ghost"
                className={`cursor-pointer flex items-center gap-2 rounded-full px-3 py-2 text-sm transition-colors shadow-sm border
                  ${showTrash
                    ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200 dark:hover:bg-green-900/60'
                    : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground dark:bg-background/60'}
                `}
                onClick={() => setLista(showTrash ? 'directorio' : 'papelera')}
                aria-pressed={showTrash}
              >
                <Recycle className="h-4 w-4" />
                {showTrash ? 'Ver activos' : 'Papelera'}
              </Button>
              {!showTrash && (
                <Button className="cursor-pointer gap-2" onClick={() => setSidebarOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  Agregar contacto
                </Button>
              )}
            </div>

            <div className="flex-1 min-w-[16rem] flex flex-col sm:flex-row sm:items-center gap-3 movil:min-w-0 movil:basis-full" role="search">
            <div className="relative w-full sm:max-w-[28rem]">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              />
              <input
                ref={searchInputRef}
                type="search"
                inputMode="search"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                placeholder={showTrash
                  ? 'Buscar en papelera por NIT, nombre, email, teléfono, ciudad…'
                  : 'Buscar por ID, NIT, nombre, apellido, email, teléfono, ciudad…'}
                value={sSearch}
                onChange={handleSearchChange}
                onKeyDown={(e) => { if (e.key === 'Escape' && sSearch) { e.preventDefault(); clearSearch(); } }}
                aria-label="Buscar contactos"
                className="w-full border rounded-md bg-background pl-9 pr-20 py-2 text-sm shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary/40 pointer-coarse:min-h-11"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {sLoading && sSearch ? (
                  <Loader2 aria-hidden className="h-4 w-4 text-muted-foreground animate-spin" />
                ) : sSearch ? (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Limpiar búsqueda"
                    className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground hover:bg-accent area-tactil"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground select-none">
                    /
                  </kbd>
                )}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
              {sSearch?.trim() && sTotal != null ? (
                <span>
                  <span className="tabular-nums font-medium text-foreground">{sTotal.toLocaleString('es-CO')}</span>{' '}
                  resultado{sTotal === 1 ? '' : 's'} para{' '}
                  <span className="font-medium text-foreground">&ldquo;{sSearch.trim()}&rdquo;</span>
                </span>
              ) : null}
            </div>
            </div>
          </div>

          {successMsg && (
            <div className="mx-6 mt-4 text-sm rounded-md border border-green-200 bg-green-50 text-green-700 px-3 py-2 dark:border-green-900/50 dark:bg-green-950/40 dark:text-green-200 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="overflow-x-auto movil-md:px-3 movil-md:pt-3">
            <Table className="tabla-tarjetas">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Contacto</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium">NIT</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Email</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Teléfono</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-muted-foreground font-medium text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sLoading ? (
                  Array.from({ length: Math.min(sLimit || 10, 8) }).map((_, i) => (
                    <TableRow key={`sk-${i}`} className="animate-pulse">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-muted" />
                          <div className="space-y-2 flex-1 min-w-0">
                            <div className="h-3 w-48 max-w-full bg-muted rounded" />
                            <div className="h-2.5 w-28 bg-muted/60 rounded" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><div className="h-3 w-20 bg-muted rounded" /></TableCell>
                      <TableCell><div className="h-3 w-52 max-w-full bg-muted rounded" /></TableCell>
                      <TableCell><div className="h-3 w-24 bg-muted rounded" /></TableCell>
                      <TableCell><div className="h-8 w-8 bg-muted rounded-md ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : sError ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 movil-md:justify-center!">
                      <div className="inline-flex flex-col items-center gap-2 text-red-600 dark:text-red-400">
                        <Shield className="h-6 w-6" />
                        <div className="text-sm">{sError}</div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredContacts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-16 movil-md:justify-center!">
                      {sSearch?.trim() ? (
                        <div className="flex flex-col items-center gap-3 text-muted-foreground">
                          <div className="h-12 w-12 rounded-full bg-muted grid place-items-center">
                            <Search className="h-5 w-5" aria-hidden />
                          </div>
                          <div className="space-y-1">
                            <div className="text-sm text-foreground font-medium">
                              Sin resultados para &ldquo;{sSearch.trim()}&rdquo;
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Prueba con otros términos o verifica la ortografía.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={clearSearch}
                            className="cursor-pointer mt-1 inline-flex items-center gap-1.5 text-sm rounded-md border border-border px-3 py-1.5 hover:bg-accent hover:text-accent-foreground"
                          >
                            <X className="h-3.5 w-3.5" />
                            Limpiar búsqueda
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-3 text-muted-foreground">
                          <div className="h-12 w-12 rounded-full bg-muted grid place-items-center">
                            <Inbox className="h-5 w-5" />
                          </div>
                          <div className="text-sm">
                            {showTrash ? 'La papelera está vacía' : 'Aún no hay contactos registrados'}
                          </div>
                          {!showTrash && (
                            <Button size="sm" className="cursor-pointer gap-2 mt-1" onClick={() => setSidebarOpen(true)}>
                              <UserPlus className="h-4 w-4" />
                              Agregar primer contacto
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredContacts.map((c) => {
                    const seed = String(c.id || c.c_nit || c.c_name || '');
                    const location = [c.c_city, c.c_department].filter(Boolean).join(', ');
                    return (
                      <TableRow
                        key={seed}
                        className="group cursor-pointer hover:bg-accent/50 dark:hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset active:bg-accent transition-colors"
                        onClick={() => c.id && abrirContacto(String(c.id))}
                        tabIndex={0}
                        role="button"
                        aria-label={`Ver detalles de ${c.c_name || 'contacto'} (${c.id ?? c.c_nit})`}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && c.id) {
                            e.preventDefault();
                            abrirContacto(String(c.id));
                          }
                        }}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`flex-shrink-0 h-9 w-9 rounded-full grid place-items-center text-xs font-semibold text-white select-none ${avatarColor(seed)}`}>
                              {getInitials(c.c_name)}
                            </div>
                            <div className="min-w-0 pointer-coarse:space-y-5">
                              <div className="flex items-center gap-1 min-w-0">
                                <div className="font-medium text-foreground truncate max-w-[24rem]" title={c.c_name}>
                                  {highlightMatch(c.c_name || '—', sSearch)}
                                </div>
                                <BotonCopiar valor={c.c_name} etiqueta="nombre" alPasar />
                              </div>
                              {location && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                                  <MapPin className="h-3 w-3 flex-shrink-0" aria-hidden />
                                  <span className="truncate max-w-[22rem]">
                                    {highlightMatch(location, sSearch)}
                                  </span>
                                  <BotonCopiar valor={location} etiqueta="ubicación" alPasar />
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell data-label="NIT" className="font-mono text-xs tabular-nums whitespace-nowrap text-muted-foreground movil-md:pointer-coarse:min-h-11 movil-md:pointer-coarse:items-center!">
                          {c.c_nit ? (
                            <span className="inline-flex items-center gap-1">
                              {highlightMatch(c.c_nit, sSearch)}
                              <BotonCopiar valor={c.c_nit} etiqueta="NIT" alPasar />
                            </span>
                          ) : <span className="text-muted-foreground/60">—</span>}
                        </TableCell>
                        <TableCell data-label="Email" className="movil-md:pointer-coarse:min-h-11 movil-md:pointer-coarse:items-center!">
                          {c.c_email ? (
                            <span className="inline-flex items-center gap-1 max-w-full movil-md:min-w-0">
                              <a
                                href={`mailto:${c.c_email}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary hover:underline underline-offset-2 min-w-0"
                                title={c.c_email}
                              >
                                <Mail className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" aria-hidden />
                                <span className="truncate max-w-[18rem] lowercase">{highlightMatch(c.c_email, sSearch)}</span>
                              </a>
                              <BotonCopiar valor={c.c_email} etiqueta="correo" alPasar />
                            </span>
                          ) : <span className="text-muted-foreground/60 text-sm">—</span>}
                        </TableCell>
                        <TableCell data-label="Teléfono" className="movil-md:pointer-coarse:min-h-11 movil-md:pointer-coarse:items-center!">
                          {c.c_phone ? (
                            <span className="inline-flex items-center gap-1">
                              <a
                                href={`tel:${c.c_phone}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary hover:underline underline-offset-2 whitespace-nowrap"
                                title={`Llamar a ${c.c_phone}`}
                              >
                                <Phone className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" aria-hidden />
                                <span className="tabular-nums">{highlightMatch(c.c_phone, sSearch)}</span>
                              </a>
                              <BotonCopiar valor={c.c_phone} etiqueta="teléfono" alPasar />
                            </span>
                          ) : <span className="text-muted-foreground/60 text-sm">—</span>}
                        </TableCell>
                        <TableCell className="text-right movil-md:justify-end!">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!c.id) {
                                alert("No se encontró un ID válido del contacto en Alegra.");
                                return;
                              }
                              if (showTrash) handlePermanentDelete(String(c.id), c.c_name);
                              else handleDelete(String(c.id), c.c_name);
                            }}
                            className="cursor-pointer h-8 w-8 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            type="button"
                            aria-label={showTrash ? 'Eliminar definitivamente' : 'Enviar a papelera'}
                            title={showTrash ? 'Eliminar definitivamente' : 'Enviar a papelera'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="px-6 py-3 border-t border-border flex flex-wrap items-center justify-between gap-3 bg-muted/20 movil:px-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <label htmlFor="rows-per-page" className="whitespace-nowrap">Filas por página</label>
              <select
                id="rows-per-page"
                value={sLimit}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  if (Number.isFinite(n) && n > 0) sSetLimit(n);
                }}
                className="cursor-pointer rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 pointer-coarse:min-h-11"
                aria-label="Filas por página"
              >
                {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="text-sm text-muted-foreground tabular-nums">
              {filteredContacts.length > 0 && sTotal != null
                ? <>Mostrando <span className="font-medium text-foreground">{startIndex}–{endIndex}</span> de {sTotal.toLocaleString('es-CO')}</>
                : filteredContacts.length > 0
                  ? <>Mostrando {startIndex}–{endIndex}</>
                  : <>Sin registros</>}
            </div>
            <div className="flex items-center gap-1 pointer-coarse:gap-3 movil:w-full movil:flex-wrap movil:justify-center">
              {sTotal != null && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(1)}
                  disabled={sPage === 1}
                  className="cursor-pointer h-8 w-8 p-0"
                  aria-label="Primera página"
                  title="Primera página"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(sPage - 1)}
                disabled={sPage === 1}
                className="cursor-pointer h-8 w-8 p-0"
                aria-label="Página anterior"
                title="Anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 text-sm text-muted-foreground tabular-nums min-w-[6rem] text-center movil:order-first movil:basis-full">
                {pageCount != null ? <>Página <span className="font-medium text-foreground">{sPage}</span> de {pageCount}</> : <>Página {sPage}</>}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(sPage + 1)}
                disabled={sTotal != null ? pageCount !== null && sPage === pageCount : !sHasMore}
                className="cursor-pointer h-8 w-8 p-0"
                aria-label="Página siguiente"
                title="Siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              {sTotal != null && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pageCount || 1)}
                  disabled={pageCount !== null && sPage === pageCount}
                  className="cursor-pointer h-8 w-8 p-0"
                  aria-label="Última página"
                  title="Última página"
                >
                  <ChevronsRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center hoja:p-0">
          <div className="absolute inset-0 bg-black/40" onClick={() => setConfirmTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-xl hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col hoja:overflow-y-auto">
            <h4 className="text-lg font-semibold mb-2">Confirmar eliminación</h4>
            <p className="text-sm text-muted-foreground mb-4">
              ¿Deseas eliminar el contacto{confirmTarget.name ? ` "${confirmTarget.name}"` : ''}? Esta acción lo enviara a la Papelera de Reciclaje.
            </p>
            <div className="flex justify-end gap-2 hoja:mt-auto hoja:flex-wrap">
              <Button className="cursor-pointer" variant="outline" onClick={() => setConfirmTarget(null)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700 text-white cursor-pointer" onClick={confirmDeletion}>Eliminar</Button>
            </div>
          </div>
        </div>
      )}

      {confirmPermanent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center hoja:p-0">
          <div className="absolute inset-0 bg-black/40" onClick={() => setConfirmPermanent(null)} />
          <div className="relative z-10 w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-xl hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col hoja:overflow-y-auto">
            <h4 className="text-lg font-semibold mb-2">Eliminar definitivamente</h4>
            <p className="text-sm text-muted-foreground mb-4">
              ¿Deseas eliminar definitivamente el contacto{confirmPermanent.name ? ` "${confirmPermanent.name}"` : ''}? Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2 hoja:mt-auto hoja:flex-wrap">
              <Button className="cursor-pointer" variant="outline" onClick={() => setConfirmPermanent(null)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700 text-white cursor-pointer" onClick={confirmPermanentDeletion}>Eliminar definitivamente</Button>
            </div>
          </div>
        </div>
      )}

      {sidebarOpen && (
        <>
          <aside
            className="fixed right-0 top-0 h-full w-full sm:w-[520px] max-w-[95vw] movil:max-w-none bg-background border-l border-border z-50 shadow-2xl overflow-y-auto will-change-transform transition-transform duration-300 ease-out animate-[slide-in-left_0.25s_ease-out]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-contact-title"
          >
            {(() => {
              const completed = (form.c_firstName ? 1 : 0)
                + (form.c_lastName ? 1 : 0)
                + (form.c_document ? 1 : 0)
                + (form.c_email ? 1 : 0)
                + (form.c_address ? 1 : 0)
                + (((form as any).c_department) ? 1 : 0)
                + (form.c_city ? 1 : 0);
              const total = 7;
              const pct = Math.round((completed / total) * 100);
              return (
                <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 border-b border-border">
                  <div className="px-6 py-4 flex items-start justify-between gap-3 movil:px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary grid place-items-center flex-shrink-0 ring-1 ring-primary/10 shadow-sm">
                        <UserPlus className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 id="new-contact-title" className="text-base font-semibold leading-tight">
                          {createdId ? 'Contacto creado' : 'Nuevo contacto'}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                          {createdId ? `ID Alegra ${createdId}` : 'Completa los datos del prestador'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(false)}
                      aria-label="Cerrar"
                      className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors area-tactil"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {!createdId && (
                    <div className="px-6 pb-3 flex items-center gap-3 movil:px-4">
                      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums whitespace-nowrap">
                        {completed} de {total} · {pct}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 movil:px-4">
              <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center gap-2">
                  <div className="h-7 w-7 rounded-md bg-primary/10 text-primary grid place-items-center flex-shrink-0">
                    <IdCard className="h-4 w-4" />
                  </div>
                  <h4 className="text-sm font-semibold">Información personal</h4>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="c_firstName" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
                    <input
                      id="c_firstName"
                      type="text"
                      name="c_firstName"
                      value={form.c_firstName || ''}
                      onChange={handleChange}
                      required
                      placeholder="Ej: Luisa"
                      autoComplete="given-name"
                      className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs transition-colors placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                      disabled={formLocked}
                      readOnly={formLocked}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_lastName" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Apellidos <span className="text-red-500">*</span></label>
                    <input
                      id="c_lastName"
                      type="text"
                      name="c_lastName"
                      value={form.c_lastName || ''}
                      onChange={handleChange}
                      required
                      placeholder="Ej: Fernanda Lozano"
                      autoComplete="family-name"
                      className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs transition-colors placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                      disabled={formLocked}
                      readOnly={formLocked}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_document" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Documento <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <IdCard aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="c_document"
                        type="text"
                        name="c_document"
                        value={form.c_document || ''}
                        onChange={handleChange}
                        required
                        placeholder="Sólo números"
                        pattern="\d*"
                        inputMode="numeric"
                        autoComplete="off"
                        className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2.5 text-sm font-mono tabular-nums shadow-xs transition-colors placeholder:font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                        disabled={formLocked}
                        readOnly={formLocked}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_type" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
                    <select
                      id="c_type"
                      name="c_type"
                      value={form.c_type}
                      onChange={handleChange}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                      disabled={formLocked}
                    >
                      <option value="client">Cliente</option>
                      <option value="provider">Proveedor</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center gap-2">
                  <div className="h-7 w-7 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-300 grid place-items-center flex-shrink-0">
                    <Mail className="h-4 w-4" />
                  </div>
                  <h4 className="text-sm font-semibold">Datos de contacto</h4>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="c_phone" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Teléfono</label>
                    <div className="relative">
                      <Phone aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="c_phone"
                        type="tel"
                        name="c_phone"
                        value={form.c_phone}
                        onChange={handleChange}
                        placeholder="3001234567"
                        inputMode="tel"
                        autoComplete="tel"
                        className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2.5 text-sm tabular-nums shadow-xs transition-colors placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                        disabled={formLocked}
                        readOnly={formLocked}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_email" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Correo <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <Mail aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="c_email"
                        type="email"
                        name="c_email"
                        value={form.c_email}
                        onChange={handleChange}
                        required
                        placeholder="correo@ejemplo.com"
                        autoComplete="email"
                        className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2.5 text-sm lowercase shadow-xs transition-colors placeholder:normal-case placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                        disabled={formLocked}
                        readOnly={formLocked}
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center gap-2">
                  <div className="h-7 w-7 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 grid place-items-center flex-shrink-0">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <h4 className="text-sm font-semibold">Ubicación</h4>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="c_address" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Dirección <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <Home aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="c_address"
                        type="text"
                        name="c_address"
                        value={form.c_address}
                        onChange={handleChange}
                        required
                        placeholder="Ej: Cr 52a #44-37"
                        autoComplete="street-address"
                        className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2.5 text-sm shadow-xs transition-colors placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                        disabled={formLocked}
                        readOnly={formLocked}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_department" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Departamento <span className="text-red-500">*</span></label>
                    <select
                      id="c_department"
                      name="c_department"
                      value={(form as any).c_department || ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        setForm(prev => ({ ...prev, c_department: value, c_city: "" }));
                      }}
                      required
                      className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                      disabled={formLocked}
                    >
                      <option value="" disabled>Selecciona un departamento</option>
                      {departments.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="c_city" className="block text-[11px] uppercase tracking-wider font-medium text-muted-foreground">Ciudad / Municipio <span className="text-red-500">*</span></label>
                    <select
                      id="c_city"
                      name="c_city"
                      value={form.c_city}
                      onChange={handleChange as any}
                      required
                      className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 disabled:cursor-not-allowed pointer-coarse:min-h-11"
                      disabled={formLocked || !((form as any).c_department)}
                    >
                      <option value="" disabled>{(form as any).c_department ? "Selecciona una ciudad" : "Selecciona primero un departamento"}</option>
                      {cities.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {(() => {
                const isProvider = form.c_is_service_provider ?? true;
                return (
                  <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                    <label className={`group flex items-center justify-between gap-3 p-4 transition-colors ${formLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:bg-muted/30'}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-7 w-7 rounded-md grid place-items-center flex-shrink-0 transition-colors ${isProvider ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                          <Shield className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">Prestador de servicios</div>
                          <div className="text-xs text-muted-foreground">Habilita permisos y perfil de acceso para este contacto.</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={isProvider}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setForm((prev) => ({ ...prev, c_is_service_provider: checked }));
                          if (!checked) setCreateProfile(false);
                        }}
                        disabled={formLocked}
                        aria-label="¿Es prestador de servicios?"
                      />
                      <span
                        aria-hidden
                        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${isProvider ? 'bg-primary' : 'bg-muted'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-background shadow transition-transform ${isProvider ? 'translate-x-[1.125rem]' : 'translate-x-0.5'}`} />
                      </span>
                    </label>
                  </section>
                );
              })()}

              <input type="hidden" name="c_tipo_identificacion" value="NIT" />

              {createdId && (
                <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-violet-500/15 text-violet-600 dark:text-violet-300 grid place-items-center flex-shrink-0">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <h4 className="text-sm font-semibold">Rol del contacto</h4>
                  </div>
                  <div className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as ContactRole)}
                      className="flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:opacity-70 pointer-coarse:min-h-11"
                      disabled={isSavingRole}
                      aria-label="Rol del contacto"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Superadmin">Superadmin</option>
                      <option value="Técnico">Técnico</option>
                      <option value="Administrador">Administrador</option>
                      <option value="Invitado">Invitado</option>
                      <option value="Proyección">Proyección</option>
                    </select>
                    <Button
                      type="button"
                      onClick={handleSaveRole}
                      disabled={isSavingRole}
                      className="whitespace-nowrap cursor-pointer gap-2"
                    >
                      {isSavingRole ? (<><Loader2 className="h-4 w-4 animate-spin" /> Guardando…</>) : 'Guardar rol'}
                    </Button>
                  </div>
                </section>
              )}

              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 px-3 py-2.5 text-sm">
                  <Shield className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden />
                  <span>{formError}</span>
                </div>
              )}
              {successMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200 px-3 py-2.5 text-sm">
                  <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden />
                  <span>{successMsg}</span>
                </div>
              )}

              {!createdId ? (
                <div className="sticky bottom-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 border-t border-border -mx-6 px-6 py-4 flex items-center justify-between gap-2 movil:-mx-4 movil:px-4 movil:flex-wrap">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={clearFormInputs}
                    disabled={submitting || formLocked}
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Limpiar
                  </Button>
                  <div className="flex items-center gap-2 movil:ml-auto movil:flex-wrap movil:justify-end">
                    <Button
                      className="cursor-pointer"
                      type="button"
                      variant="outline"
                      onClick={() => setSidebarOpen(false)}
                      disabled={submitting}
                    >
                      Cancelar
                    </Button>
                    <Button className="cursor-pointer gap-2 min-w-[8rem]" type="submit" disabled={submitting}>
                      {submitting ? (<><Loader2 className="h-4 w-4 animate-spin" /> Guardando…</>) : (<><UserCheck className="h-4 w-4" /> Guardar contacto</>)}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-200 px-3 py-2.5 text-sm">
                    <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden />
                    <span>Contacto creado en Alegra con ID <span className="font-mono font-semibold">{createdId}</span></span>
                  </div>
                  {form.c_is_service_provider && (
                    <section className="rounded-xl border border-border bg-card/50 shadow-sm">
                      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Monitor className="h-4 w-4 text-muted-foreground" />
                          <h4 className="text-sm font-medium">Perfil de acceso</h4>
                        </div>
                        <label className="inline-flex items-center gap-2 text-sm pointer-coarse:min-h-11">
                          <input
                            type="checkbox"
                            checked={createProfile}
                            onChange={(e) => setCreateProfile(e.target.checked)}
                          />
                          Crear perfil
                        </label>
                      </div>
                      {createProfile && (
                        <div className="p-4 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-muted-foreground mb-1">Usuario (correo)</label>
                              <input className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm" value={form.c_email} readOnly />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-muted-foreground mb-1">Contraseña (documento)</label>
                              <input className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm" value={form.c_document} readOnly />
                            </div>
                          </div>
                          {credencialesEnviadas && (
                            <div className="mt-1 p-2 bg-green-100 text-green-700 rounded text-sm flex items-center gap-2">
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm-1.999 14.413-3.713-3.705L7.7 11.292l2.3 2.295 5.294-5.294 1.414 1.414-6.707 6.706z" /></svg>
                              Credenciales enviadas por WhatsApp
                            </div>
                          )}
                          <div className="space-y-2">
                            <div className="text-sm font-medium">Permisos</div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_registro_asistencia: !p.c_registro_asistencia }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_registro_asistencia ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <CalendarCheck className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Registro de asistencia</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_actas: !p.c_actas }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_actas ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <FileText className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Actas</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_asamblea_virtual: !p.c_asamblea_virtual }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_asamblea_virtual ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <Monitor className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Asamblea virtual</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_conexion: !p.c_conexion }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_conexion ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <Link2 className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Conexión</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_operario_sonido: !p.c_operario_sonido }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_operario_sonido ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <Volume2 className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Operario de sonido</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_conductor: !p.c_conductor }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_conductor ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <Car className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Conductor</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_soporte: !p.c_soporte }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_soporte ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <LifeBuoy className="h-4 w-4 text-primary" />
                                  <div className="text-sm">Soporte</div>
                                </div>
                              </button>
                              <button type="button" onClick={() => setForm((p) => ({ ...p, c_deco_navidad: !p.c_deco_navidad }))} className={`group relative rounded-lg border px-3 py-3 text-left transition hover:shadow-sm ${form.c_deco_navidad ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`} disabled={profileLoading}>
                                <div className="flex items-center gap-2">
                                  <Landmark className="h-4 w-4 text-primary" />
                                  <div className="text-sm">CIA</div>
                                </div>
                              </button>
                            </div>
                          </div>

                          {profileError && <div className="text-sm text-red-600">{profileError}</div>}
                          {firebaseUid ? (
                            <div className="text-sm rounded border border-green-200 bg-green-50 text-green-700 px-3 py-2">Perfil de acceso creado correctamente.</div>
                          ) : (
                            <div className="flex justify-end gap-2 hoja:mt-auto hoja:flex-wrap">
                              <Button
                                type="button"
                                disabled={profileLoading}
                                onClick={async () => {
                                  setProfileError(null);
                                  setProfileLoading(true);
                                  try {
                                    const fb = await crearUsuarioFirebase(form.c_email, form.c_document || "");
                                    if (fb.yaExistia) {
                                      setProfileError("El usuario ya existe en Firebase. No se creará nuevamente.");
                                    } else {
                                      setFirebaseUid(fb.uid);
                                    }
                                    const nameForSistevot = ((`${form.c_firstName || ""} ${form.c_lastName || ""}`.trim()) || (form.c_name || ""));
                                    await crearUsuarioSistevot({
                                      email: form.c_email,
                                      password: form.c_document || "",
                                      name: nameForSistevot,
                                    });
                                    await handleSaveRole();
                                    try {
                                      setSkillsSaving(true);
                                      const res = await fetch('/api/habilidades', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                          id: createdId,
                                          c_registro_asistencia: !!form.c_registro_asistencia,
                                          c_actas: !!form.c_actas,
                                          c_asamblea_virtual: !!form.c_asamblea_virtual,
                                          c_conexion: !!form.c_conexion,
                                          c_operario_sonido: !!form.c_operario_sonido,
                                          c_conductor: !!form.c_conductor,
                                          c_soporte: !!form.c_soporte,
                                          c_deco_navidad: !!form.c_deco_navidad,
                                        })
                                      });
                                      const js = await res.json().catch(() => ({}));
                                      if (!res.ok) throw new Error(js?.error || 'No fue posible guardar habilidades');
                                    } catch (e: any) {
                                      setSkillsModalError(e?.message || 'Error guardando habilidades');
                                    } finally {
                                      setSkillsSaving(false);
                                    }
                                    setSuccessMsg('Perfil de acceso creado y configurado');
                                  } catch (err: any) {
                                    setProfileError(err?.message || 'No fue posible crear el perfil');
                                  } finally {
                                    setProfileLoading(false);
                                  }
                                }}
                              >
                                {profileLoading ? 'Creando perfil...' : 'Crear perfil'}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  )}
                  <div className="sticky bottom-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 border-t border-border -mx-6 px-6 py-4 flex items-center justify-end gap-2 movil:-mx-4 movil:px-4 movil:flex-wrap">
                    <Button
                      className="cursor-pointer"
                      type="button"
                      variant="ghost"
                      onClick={() => setSidebarOpen(false)}
                    >
                      Cerrar
                    </Button>
                    <Button
                      className="cursor-pointer gap-2"
                      type="button"
                      variant="outline"
                      onClick={resetForNew}
                    >
                      <UserPlus className="h-4 w-4" />
                      Agregar otro
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </aside>
        </>
      )}

    </div>
  );
}