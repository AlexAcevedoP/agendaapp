"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { X, Phone, Mail, MapPin, Building2, Calendar, DollarSign, Users, Clock, FileText, User, Settings, Edit2, Maximize2, Minimize2, Search, ChevronDown, Trash2, CheckCircle, XCircle, Eye } from "lucide-react";
import TagsEditor from "./TagsEditor";
import ClienteEditableFields from "./ClienteEditableFields";
import Observaciones from "./Observaciones";
import ServiciosAdicionales from "./ServiciosAdicionales";
import EquiposRequeridos from "./EquiposRequeridos";
import CotizadoPor from "./CotizadoPor";
import NombreCotizante from './NombreCotizante';
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";
import { ProductDropdownPortal } from "./ProductDropdownPortal";
import { CotizacionStatus } from "./CotizacionStatus";
import { useToast } from "@/components/ui/toast";
import { useUserName } from "@/hooks/useUserName";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import ItemHistorial from "./ItemHistorial";
import { servicioDeItem } from "@/lib/equipos-por-item";

interface DetallesCotizacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  cotizacionId: string | null;
  onStatusChange?: () => void;
}

interface ClienteData {
  dateCreated: string;
  dateModified: string;
  createdBy: string;
  createdByName: string;
  modifiedBy: string;
  modifiedByName: string;
  c_telefono_porteria: string;
  c_direccion_ph_empresa: string;
  c_telefono_admin: string;
  c_nombre_ph_empresa: string;
  c_nombre_admin: string;
  c_NIT_cliente: string;
  c_email_alegra: string;
  c_id_alegra: string;
  c_is_inWallet: string;
  c_advance_status: string;
  c_client_type: string;
  c_informes_correo: string;
  c_is_inWallet_indu: string;
  c_c_id_cot: string;
}

interface ServicioData {
  id: string;
  dateCreated: string;
  dateModified: string;
  createdBy: string;
  createdByName: string;
  modifiedBy: string;
  modifiedByName: string;
  c_total_final: string;
  c_barrio_sector: string;
  c_cantidad_participantes: string;
  c_municipio: string;
  c_descuento: string;
  c_direccion_lugar_del_servicio: string;
  c_alquiler_indumentaria: string;
  c_telefono_cotizante: string;
  c_correo_cotizante: string;
  c_canal_pedido: string;
  c_cargo_cotizante: string;
  c__otro: string;
  c_crear: string;
  c_fecha_entrega_indumentaria: string;
  c_fecha_segunda_convocatoria: string;
  c_eleccion_servicio: string;
  c_iva: string;
  c_field16: string;
  c_subtotal: string;
  c_agendado_po: string;
  c_fecha_primera_convocatoria: string;
  c_nombre_cotizante: string;
  c_virtual: string;
  c_conexoin: string;
  c_acta: string;
  c_conductor: string;
  c_sonido: string;
  c_registro: string;
  c_sonido_qnty: string;
  c_virtual_qnty: string;
  c_registro_qnty: string;
  c_acta_qnty: string;
  c_conductor_qnty: string;
  c_conexion_qnty: string;
  c_field34: string;
  c_soporte_qnty: string;
  c_Descargar: string;
  c_page6_key: string;
  c_page2_key: string;
  c_page8_key: string;
  c_page7_key: string;
  c_page3_key: string;
  c_page4_key: string;
  c_page5_key: string;
  c_page1_key: string;
  c_field35: string;
  c_field36: string;
  c_iva2: string;
  c_field15: string;
  c_tercerizacion_facturable: string;
  c_elementos_proveedor: string;
  c_proveedor: string;
  c_operarios_agendados: string;
  c_url_sala: string;
  c_field41: string;
  c_totalCotizacion: string;
  c_indumentaria: string;
  c_requiere_indumentaria: string;
  c_notas_prereserva: string;
  c_cantidad: string;
  c_id_cot1: string;
  c_hora_finalizacion_asamblea: string;
  c_service_tags: string;
  c_correo_envia_informes: string;
  c_correo_envia_factura: string;
  c_requiere_envio_informes: string;
  c_field49: string;
  c_field50: string;
  c_cotizacion: string;
  c_real_user_service: string;
  c_cot_status: string;
  c_approved_By: string;
}

interface CotizacionData {
  id: string;
  dateCreated: string;
  dateModified: string;
  createdBy: string;
  createdByName: string;
  modifiedBy: string;
  modifiedByName: string;
  c_id_cot: string;
  c_cot_status: string;
  c_color: string;
  c_url_sala: string;
  c_sol_db: string;
  c_approved_By: string;
}

interface PlantillaItem {
  id: string;
  dateCreated: string;
  dateModified: string;
  createdBy: string;
  createdByName: string;
  modifiedBy: string;
  modifiedByName: string;
  c_nombre_dp: string;
  c_descripcion: string;
  c_precio: string;
  c_total: string;
  c_impuesto: string;
  c_fk: string;
  c_descuento: string;
  c_name: string;
  c_cantidad: string;
  c_descuento_val: string;
  c_val_iva: string;
  c_id_alegra: string;
  c_ppp: string;
  c_ts: string;
  c_subtotal: string;
}

interface DetallesData {
  cliente: ClienteData | null;
  servicio: ServicioData | null;
  cotizacion: CotizacionData | null;
}

const SECCIONES_DETALLE = ["detalles", "items"];

export default function DetallesCotizacionModal({ isOpen, onClose, cotizacionId, onStatusChange }: DetallesCotizacionModalProps) {
  const { toast } = useToast();
  const currentUserName = useUserName();
  const getCurrentUserEmail = () => {
    const perm = (window as any).__userPermission;
    const user = (window as any).__currentUser;
    return perm?.email || user?.email || 'admin';
  };
  const [data, setData] = useState<DetallesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [observaciones, setObservaciones] = useState<string>('');
  const [editingCantidad, setEditingCantidad] = useState(false);
  const [editingDireccion, setEditingDireccion] = useState(false);
  const [editingTipoServicio, setEditingTipoServicio] = useState(false);
  const [editingPrimeraConvocatoria, setEditingPrimeraConvocatoria] = useState(false);
  const [editingSegundaConvocatoria, setEditingSegundaConvocatoria] = useState(false);
  const [editingCorreoInformes, setEditingCorreoInformes] = useState(false);
  const [editingCorreoFactura, setEditingCorreoFactura] = useState(false);
  const [editingEnvioInformes, setEditingEnvioInformes] = useState(false);
  const [activeTab, setActiveTab] = usePestanaUrl("seccionDetalle", SECCIONES_DETALLE, "detalles");
  const [plantillaItems, setPlantillaItems] = useState<PlantillaItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsListos, setItemsListos] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [productosServicios, setProductosServicios] = useState<any[]>([]);
  const [loadingProductos, setLoadingProductos] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingFields, setEditingFields] = useState<Record<string, Record<string, boolean>>>({});
  const [tempValues, setTempValues] = useState<Record<string, Record<string, string>>>({});
  const [confirmationWaOpen, setConfirmationWaOpen] = useState(false);
  const [confirmationWaCopied, setConfirmationWaCopied] = useState(false);
  const [savingItems, setSavingItems] = useState<Set<string>>(new Set());
  const [addingItem, setAddingItem] = useState(false);

  const isBusy = savingItems.size > 0 || addingItem;

  const mouseDownTargetRef = useRef<EventTarget | null>(null);

  const modalContentRef = useRef<HTMLDivElement>(null);

  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    if (!isBusy) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isBusy]);

  useEffect(() => {
    if (isOpen && cotizacionId) {
      fetchDetalles();
      fetchPlantillaItems();
      fetchProductosServicios();
    }
    if (!isOpen || !cotizacionId) {
      setPlantillaItems([]);
      setItemsListos(false);
      setActiveTab("detalles");
      setEditingFields({});
      setTempValues({});
      setDropdownOpen(null);
      setSearchTerm("");
    }
  }, [isOpen, cotizacionId]);

  useEffect(() => {
    if (activeTab === 'items' && cotizacionId && plantillaItems.length === 0) {
      fetchPlantillaItems();
    }
    if (activeTab === 'items' && productosServicios.length === 0) {
      fetchProductosServicios();
    }
  }, [activeTab, cotizacionId]);

  const fetchProductosServicios = async () => {
    setLoadingProductos(true);
    try {
      const response = await fetch('/api/productos-servicios');
      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar productos/servicios:', result.message);
        setProductosServicios([]);
      } else {
        const productosFormateados = result.data.map((item: any) => ({
          id: item.id,
          nombre: item.c_nombre || item.nombre,
          descripcion: item.c_descripcion || item.descripcion,
          precio: item.c_precio || item.precio,
          impuesto: item.c_impuesto || item.impuesto
        }));
        setProductosServicios(productosFormateados);
      }
    } catch (error) {
      console.error('Error al cargar productos/servicios:', error);
      setProductosServicios([]);
    } finally {
      setLoadingProductos(false);
    }
  };

  const fetchPlantillaItems = async () => {
    if (!cotizacionId) return;

    setLoadingItems(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/plantilla/${cotizacionId}`);
      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar items:', result.message);
      } else {
        setPlantillaItems(result.data || []);
        setItemsListos(true);
      }
    } catch (error) {} finally {
      setLoadingItems(false);
    }
  };

  const itemsFirmaEquipos = useMemo(
    () =>
      plantillaItems
        .filter((item) => servicioDeItem(item))
        .map((item) => `${item.c_nombre_dp || ''}:${item.c_name || ''}:${item.c_cantidad || 1}`)
        .sort()
        .join('|'),
    [plantillaItems]
  );

  const fetchDetalles = async () => {
    if (!cotizacionId) return;

    console.log("🔄 Recargando detalles de la cotización:", cotizacionId);
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/agendas-asesorias/detalles/${cotizacionId}`);
      const result = await response.json();

      console.log("📋 Datos recibidos de la API:", result);

      if (result.error) {
        setError(result.message || "Error al cargar los detalles");
      } else {
        console.log("✅ Datos actualizados - Estado:", result.cotizacion?.c_cot_status);
        console.log("✅ Datos actualizados - Aprobado por:", result.cotizacion?.c_approved_By);
        console.log("✅ Estructura completa de datos:", {
          tieneCliente: !!result.cliente,
          tieneServicio: !!result.servicio,
          tieneCotizacion: !!result.cotizacion,
          camposCotizacion: result.cotizacion ? Object.keys(result.cotizacion) : []
        });
        setData(result);
        try {
          const obsResponse = await fetch(`/api/agendas-asesorias/observaciones/${cotizacionId}`);
          const obsResult = await obsResponse.json();
          if (!obsResult.error) {
            setObservaciones(obsResult.observaciones || '');
          }
        } catch (obsError) {
          console.warn('No se pudieron cargar las observaciones:', obsError);
          setObservaciones('');
        }
      }
    } catch (err) {
      setError("Error de conexión al servidor");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateString;
    }
  };

  const handleTagsUpdated = (newTags: string[]) => {
    if (data && data.servicio) {
      const updatedData = {
        ...data,
        servicio: {
          ...data.servicio,
          c_service_tags: newTags.join(';')
        }
      };
      setData(updatedData);
    }
  };

  const handleObservacionesUpdated = (newObservaciones: string) => {
    setObservaciones(newObservaciones);
  };

  const handleServiciosUpdated = (updatedServicios: any) => {
    if (data && data.servicio) {
      const updatedData = {
        ...data,
        servicio: {
          ...data.servicio,
          ...updatedServicios
        }
      };
      setData(updatedData);
    }
  };

  const handleCotizadoPorUpdated = (newName: string, newUid: string) => {
    console.log('handleCotizadoPorUpdated llamado con:', { newName, newUid });
    if (data && data.servicio) {
      const updatedData = {
        ...data,
        servicio: {
          ...data.servicio,
          createdByName: newName,
          c_agendado_po: newUid
        }
      };
      console.log('Actualizando data con:', updatedData.servicio);
      setData(updatedData);
    }
  };

  const handleNombreCotizanteUpdated = (newNombre: string) => {
    if (data && data.servicio) {
      const updatedData = {
        ...data,
        servicio: {
          ...data.servicio,
          c_nombre_cotizante: newNombre
        }
      };
      setData(updatedData);
    }
  };

  const handleClienteUpdated = (updatedCliente: any) => {
    if (data) {
      const updatedData = {
        ...data,
        cliente: updatedCliente
      };
      setData(updatedData);
    }
  };

  const handleSaveCantidad = async (newValue: string) => {
    setEditingCantidad(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_cantidad_participantes) {
      try {
        const response = await fetch(`/api/agendas-asesorias/cantidad-participantes/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_cantidad_participantes: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_cantidad_participantes: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar cantidad de participantes');
        }
      } catch (error) {
        console.error('Error al guardar cantidad de participantes:', error);
      }
    }
  };

  const handleSaveDireccion = async (newValue: string) => {
    setEditingDireccion(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_direccion_lugar_del_servicio) {
      try {
        const response = await fetch(`/api/agendas-asesorias/direccion-servicio/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_direccion_lugar_del_servicio: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_direccion_lugar_del_servicio: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar dirección del servicio');
        }
      } catch (error) {
        console.error('Error al guardar dirección del servicio:', error);
      }
    }
  };

  const handleSaveTipoServicio = async (newValue: string) => {
    setEditingTipoServicio(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_eleccion_servicio) {
      try {
        const response = await fetch(`/api/agendas-asesorias/eleccion-servicio/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_eleccion_servicio: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_eleccion_servicio: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar elección de servicio');
        }
      } catch (error) {
        console.error('Error al guardar elección de servicio:', error);
      }
    }
  };

  const handleSavePrimeraConvocatoria = async (newDate: Date | null, closeAfterSave: boolean = false) => {
    if (!cotizacionId || !data?.servicio || !newDate) return;

    const dateString = formatDateToString(newDate);

    if (dateString !== data.servicio.c_fecha_primera_convocatoria) {
      try {
        const response = await fetch(`/api/agendas-asesorias/primera-convocatoria/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_fecha_primera_convocatoria: dateString
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_fecha_primera_convocatoria: dateString
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar primera convocatoria');
        }
      } catch (error) {
        console.error('Error al guardar primera convocatoria:', error);
      }
    }

    if (closeAfterSave) {
      setEditingPrimeraConvocatoria(false);
    }
  };

  const handleSaveSegundaConvocatoria = async (newDate: Date | null, closeAfterSave: boolean = false) => {
    if (!cotizacionId || !data?.servicio || !newDate) return;

    const dateString = formatDateToString(newDate);

    if (dateString !== data.servicio.c_fecha_segunda_convocatoria) {
      try {
        const response = await fetch(`/api/agendas-asesorias/segunda-convocatoria/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_fecha_segunda_convocatoria: dateString
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_fecha_segunda_convocatoria: dateString
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar segunda convocatoria');
        }
      } catch (error) {
        console.error('Error al guardar segunda convocatoria:', error);
      }
    }

    if (closeAfterSave) {
      setEditingSegundaConvocatoria(false);
    }
  };

  const handleSaveCorreoInformes = async (newValue: string) => {
    setEditingCorreoInformes(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_correo_envia_informes) {
      try {
        const response = await fetch(`/api/agendas-asesorias/correo-informes/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_correo_envia_informes: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_correo_envia_informes: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar correo de informes');
        }
      } catch (error) {
        console.error('Error al guardar correo de informes:', error);
      }
    }
  };

  const handleSaveCorreoFactura = async (newValue: string) => {
    setEditingCorreoFactura(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_correo_envia_factura) {
      try {
        const response = await fetch(`/api/agendas-asesorias/correo-factura/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_correo_envia_factura: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_correo_envia_factura: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar correo de factura');
        }
      } catch (error) {
        console.error('Error al guardar correo de factura:', error);
      }
    }
  };

  const handleSaveEnvioInformes = async (newValue: string) => {
    setEditingEnvioInformes(false);

    if (!cotizacionId || !data?.servicio) return;

    if (newValue !== data.servicio.c_requiere_envio_informes) {
      try {
        const response = await fetch(`/api/agendas-asesorias/envio-informes/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            c_requiere_envio_informes: newValue
          }),
        });

        if (response.ok) {
          const updatedData = {
            ...data,
            servicio: {
              ...data.servicio,
              c_requiere_envio_informes: newValue
            }
          };
          setData(updatedData);
        } else {
          console.error('Error al actualizar envío de informes');
        }
      } catch (error) {
        console.error('Error al guardar envío de informes:', error);
      }
    }
  };

  const handleProductoSelect = async (itemId: string, producto: any) => {
    setSavingItems(prev => new Set(prev).add(itemId));
    toast({ title: 'Guardando producto...', variant: 'info', duration: 2000 });
    try {
      const cantidad = 1;
      const precio = parseFloat(producto.precio) || 0;
      const descuento = 0;
      const impuesto = parseFloat(producto.impuesto) || 0;

      const subtotal = cantidad * precio;
      const valorDescuento = subtotal * descuento;
      const totalConDescuento = subtotal - valorDescuento;
      const valorIVA = totalConDescuento * impuesto;
      const totalFinal = totalConDescuento + valorIVA;

      setPlantillaItems(prev => prev.map(item => {
        if (item.id === itemId) {
          return {
            ...item,
            c_name: producto.nombre,
            c_nombre_dp: producto.id,
            c_descripcion: producto.descripcion,
            c_precio: producto.precio,
            c_impuesto: impuesto.toString(),
            c_cantidad: cantidad.toString(),
            c_descuento: descuento.toString(),
            c_subtotal: subtotal.toString(),
            c_descuento_val: valorDescuento.toString(),
            c_val_iva: valorIVA.toString(),
            c_total: totalFinal.toString()
          };
        }
        return item;
      }));

      if (itemId.startsWith('temp-')) {
        await saveNewItem({
          ...plantillaItems.find(item => item.id === itemId)!,
          c_name: producto.nombre,
          c_nombre_dp: producto.id,
          c_descripcion: producto.descripcion,
          c_precio: producto.precio,
          c_impuesto: impuesto.toString(),
          c_cantidad: cantidad.toString(),
          c_descuento: descuento.toString(),
          c_subtotal: subtotal.toString(),
          c_descuento_val: valorDescuento.toString(),
          c_val_iva: valorIVA.toString(),
          c_total: totalFinal.toString()
        });
      } else {
        const fieldsToUpdate: Record<string, string> = {
          c_name: producto.nombre,
          c_nombre_dp: producto.id,
          c_descripcion: producto.descripcion,
          c_precio: producto.precio,
          c_impuesto: impuesto.toString(),
          c_cantidad: cantidad.toString(),
          c_descuento: descuento.toString(),
          c_subtotal: subtotal.toString(),
          c_descuento_val: valorDescuento.toString(),
          c_val_iva: valorIVA.toString(),
          c_total: totalFinal.toString()
        };

        const response = await fetch(`/api/agendas-asesorias/plantilla/${itemId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...fieldsToUpdate, modifiedBy: getCurrentUserEmail(), modifiedByName: currentUserName }),
        });

        if (!response.ok) {
          throw new Error('Error al actualizar el item');
        }

        await fetchPlantillaItems();
        toast({ title: 'Producto actualizado', variant: 'success' });
      }
    } catch (error) {
      console.error('Error al seleccionar producto:', error);
      await fetchPlantillaItems();
      toast({ title: 'Error al seleccionar el producto', description: 'Verifique su conexión a internet.', variant: 'destructive', duration: 5000 });
    } finally {
      setSavingItems(prev => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const startEditing = (itemId: string, field: string, currentValue: string) => {
    setEditingFields(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: true }
    }));
    setTempValues(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: currentValue }
    }));
  };

  const cancelEditing = (itemId: string, field: string) => {
    setEditingFields(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: false }
    }));
    setTempValues(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: '' }
    }));
  };

  const saveField = async (itemId: string, field: string, value: string, skipRefetch: boolean = false) => {
    setSavingItems(prev => new Set(prev).add(itemId));
    toast({ title: 'Guardando cambio...', variant: 'info', duration: 1500 });
    try {
      let processedValue = value;
      if (field === 'descuento' || field === 'impuesto') {
        processedValue = (parseFloat(value) / 100).toString();
      }

      const response = await fetch(`/api/agendas-asesorias/plantilla/${itemId}/field`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          field: `c_${field}`,
          value: processedValue,
          modifiedBy: getCurrentUserEmail(),
          modifiedByName: currentUserName
        }),
      });

      if (!response.ok) {
        throw new Error('Error al guardar el campo');
      }

      if (['cantidad', 'precio', 'descuento', 'impuesto'].includes(field)) {
        const currentItem = plantillaItems.find(item => item.id === itemId);
        if (currentItem) {
          const updatedItem = { ...currentItem, [`c_${field}`]: processedValue };
          const cantidad = parseFloat(updatedItem.c_cantidad) || 1;
          const precio = parseFloat(updatedItem.c_precio) || 0;
          const descuento = parseFloat(updatedItem.c_descuento) || 0;
          const impuesto = parseFloat(updatedItem.c_impuesto) || 0;

          const subtotal = cantidad * precio;
          const valorDescuento = subtotal * descuento;
          const totalConDescuento = subtotal - valorDescuento;
          const valorIVA = totalConDescuento * impuesto;
          const totalFinal = totalConDescuento + valorIVA;

          await saveCalculatedFields(itemId, {
            subtotal: subtotal.toString(),
            descuento_val: valorDescuento.toString(),
            val_iva: valorIVA.toString(),
            total: totalFinal.toString()
          });
        }
      }

      setEditingFields(prev => ({
        ...prev,
        [itemId]: { ...prev[itemId], [field]: false }
      }));

      setTempValues(prev => ({
        ...prev,
        [itemId]: { ...prev[itemId], [field]: '' }
      }));

      if (!skipRefetch) {
        await fetchPlantillaItems();
      }

      toast({ title: 'Cambio guardado', variant: 'success', duration: 1500 });

    } catch (error) {
      console.error('Error al guardar campo:', error);
      await fetchPlantillaItems();
      toast({ title: 'Error al guardar el campo', description: 'Verifique su conexión a internet.', variant: 'destructive', duration: 5000 });
    } finally {
      setSavingItems(prev => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const saveNewItem = async (item: PlantillaItem) => {
    setSavingItems(prev => new Set(prev).add(item.id));
    toast({ title: 'Guardando item...', variant: 'info', duration: 2000 });
    try {
      const response = await fetch('/api/agendas-asesorias/plantilla', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          c_fk: cotizacionId,
          c_nombre_dp: item.c_nombre_dp,
          c_descripcion: item.c_descripcion,
          c_precio: item.c_precio,
          c_total: item.c_total,
          c_impuesto: item.c_impuesto,
          c_descuento: item.c_descuento,
          c_name: item.c_name,
          c_cantidad: item.c_cantidad,
          c_descuento_val: item.c_descuento_val,
          c_val_iva: item.c_val_iva,
          c_subtotal: item.c_subtotal,
          createdBy: getCurrentUserEmail(),
          createdByName: currentUserName
        }),
      });

      if (!response.ok) {
        throw new Error('Error al guardar el item');
      }

      const result = await response.json();
      if (!result.success || !result.data?.id) {
        throw new Error('Respuesta inválida del servidor');
      }

      await fetchPlantillaItems();
      toast({ title: 'Item agregado correctamente', variant: 'success' });

      return result.data.id;
    } catch (error) {
      console.error('Error al guardar nuevo item:', error);
      await fetchPlantillaItems();
      toast({ title: 'Error al guardar el item', description: 'Verifique su conexión a internet.', variant: 'destructive', duration: 5000 });
      return null;
    } finally {
      setSavingItems(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const saveCalculatedFields = async (itemId: string, calculatedValues: any) => {
    try {
      const promises = Object.entries(calculatedValues).map(([field, value]) =>
        fetch(`/api/agendas-asesorias/plantilla/${itemId}/field`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            field: `c_${field}`,
            value: value,
            modifiedBy: getCurrentUserEmail(),
            modifiedByName: currentUserName
          }),
        })
      );

      await Promise.all(promises);
    } catch (error) {
      console.error('Error al guardar campos calculados:', error);
    }
  };

  const deleteItem = async (itemId: string) => {
    if (!confirm('¿Está seguro de que desea eliminar este item?')) {
      return;
    }

    const prevItems = [...plantillaItems];
    setPlantillaItems(prev => prev.filter(item => item.id !== itemId));
    toast({ title: 'Eliminando item...', variant: 'info', duration: 2000 });

    try {
      const delParams = new URLSearchParams({ modifiedBy: getCurrentUserEmail(), modifiedByName: currentUserName });
      const response = await fetch(`/api/agendas-asesorias/plantilla/${itemId}?${delParams}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Error al eliminar el item');
      }

      await fetchPlantillaItems();
      toast({ title: 'Item eliminado correctamente', variant: 'success' });
    } catch (error) {
      setPlantillaItems(prevItems);
      toast({ title: 'Error al eliminar el item', description: 'Verifique su conexión a internet.', variant: 'destructive', duration: 5000 });
    }
  };

  const calcularTotalesTabla = () => {
    return plantillaItems.reduce((acc, item) => {
      const cantidad = parseFloat(item.c_cantidad) || 0;
      const precio = parseFloat(item.c_precio) || 0;
      const descuento = parseFloat(item.c_descuento) || 0;
      const impuesto = parseFloat(item.c_impuesto) || 0;

      const subtotal = cantidad * precio;
      const valorDescuento = subtotal * descuento;
      const totalConDescuento = subtotal - valorDescuento;
      const valorIVA = totalConDescuento * impuesto;
      const totalFinalItem = totalConDescuento + valorIVA;

      return {
        totalFinal: acc.totalFinal + totalFinalItem,
        subtotalTotal: acc.subtotalTotal + subtotal,
        descuentoTotal: acc.descuentoTotal + valorDescuento,
        ivaTotal: acc.ivaTotal + valorIVA
      };
    }, {
      totalFinal: 0,
      subtotalTotal: 0,
      descuentoTotal: 0,
      ivaTotal: 0
    });
  };

  const updateTotalesServicio = async (totales: { subtotal: string, iva: string, descuento: string, totalFinal: string }) => {
    if (!cotizacionId) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/totales-servicio/${cotizacionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(totales),
      });

      if (!response.ok) {
        throw new Error('Error al actualizar los totales del servicio');
      }

      const result = await response.json();
      console.log('✅ Totales del servicio actualizados en BD:', result.data);

    } catch (error) {
      console.error('Error al actualizar totales del servicio:', error);
    }
  };

  useEffect(() => {
    const currentData = dataRef.current;

    if (plantillaItems.length > 0 && cotizacionId && currentData?.servicio) {
      const totales = calcularTotalesTabla();
      const totalFinal = totales.totalFinal.toString();

      const service = currentData.servicio;
      const hasChanges =
        Math.abs((parseFloat(service.c_total_final) || 0) - totales.totalFinal) > 0.01 ||
        Math.abs((parseFloat(service.c_subtotal) || 0) - totales.subtotalTotal) > 0.01 ||
        Math.abs((parseFloat(service.c_iva) || 0) - totales.ivaTotal) > 0.01 ||
        Math.abs((parseFloat(service.c_descuento) || 0) - totales.descuentoTotal) > 0.01;

      if (hasChanges) {
        console.log('📊 Actualizando totales en BD (hay cambios detectados):', totales);

        setData(prev => {
          if (!prev || !prev.servicio) return prev;
          return {
            ...prev,
            servicio: {
              ...prev.servicio,
              c_total_final: totalFinal,
              c_subtotal: totales.subtotalTotal.toString(),
              c_iva: totales.ivaTotal.toString(),
              c_descuento: totales.descuentoTotal.toString()
            }
          };
        });

        updateTotalesServicio({
          subtotal: totales.subtotalTotal.toString(),
          iva: totales.ivaTotal.toString(),
          descuento: totales.descuentoTotal.toString(),
          totalFinal: totalFinal
        });
      }
    }
  }, [plantillaItems, cotizacionId, !!data?.servicio]);

  const formatCurrency = (amount: string) => {
    if (!amount) return '-';
    const num = parseFloat(amount);
    if (isNaN(num)) return amount;
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(num);
  };

  const parseDateFromString = (dateString: string) => {
    if (!dateString) return null;
    try {
      const cleanString = dateString.trim().toLowerCase();
      const match = cleanString.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)/);

      if (match) {
        const [, day, month, year, hour, minute, period] = match;
        let hour24 = parseInt(hour);

        if (period === 'pm' && hour24 !== 12) {
          hour24 += 12;
        } else if (period === 'am' && hour24 === 12) {
          hour24 = 0;
        }

        return new Date(
          parseInt(year),
          parseInt(month) - 1,
          parseInt(day),
          hour24,
          parseInt(minute)
        );
      }
    } catch (error) {
      console.error('Error parsing date:', error);
    }
    return null;
  };

  const formatDateToString = (date: Date) => {
    if (!date) return '';
    try {
      const day = format(date, 'dd-MM-yyyy');
      const time = format(date, 'hh:mm a');
      return `${day} ${time}`;
    } catch (error) {
      console.error('Error formatting date:', error);
      return '';
    }
  };

  const buildConfirmationMessage = () => {
    if (!data) return '';

    const formatShortDateStr = (dateStr: string) => {
      const d = parseDateFromString(dateStr);
      if (!d) return dateStr || '—';
      const parts = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d);
      const get = (type: string) => parts.find(p => p.type === type)?.value || '';
      const weekday = get('weekday');
      const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
      return `${capitalizedWeekday}, ${get('day')} de ${get('month')} del ${get('year')}`;
    };

    const formatTimeStr = (dateStr: string) => {
      const d = parseDateFromString(dateStr);
      if (!d) return '—';
      let h = d.getHours();
      const mins = String(d.getMinutes()).padStart(2, '0');
      const ap = h >= 12 ? 'p. m.' : 'a. m.';
      h = h % 12; if (h === 0) h = 12;
      return `${h}:${mins} ${ap}`;
    };

    const unidad = data.cliente?.c_nombre_ph_empresa || '—';
    const fechaText = data.servicio?.c_fecha_primera_convocatoria ? formatShortDateStr(data.servicio.c_fecha_primera_convocatoria) : '—';
    const horaText = data.servicio?.c_fecha_primera_convocatoria ? formatTimeStr(data.servicio.c_fecha_primera_convocatoria) : '—';
    const getValidId = (val: any) => {
      const s = String(val || '').trim();
      return (s && s !== '0') ? s : null;
    };
    const cotId = getValidId(data.servicio?.c_id_cot1) || getValidId(data.cotizacion?.c_id_cot) || getValidId(cotizacionId) || '—';
    const direccion = data.servicio?.c_direccion_lugar_del_servicio || '—';

    const servicios = plantillaItems
      .map(it => `📋 ${it.c_name || it.c_nombre_dp || 'Servicio'}`)
      .join('\n');

    const personal: string[] = [];
    const rolesMapping: Record<string, string> = {
      c_registro_qnty: 'registro',
      c_sonido_qnty: 'sonido',
      c_acta_qnty: 'acta',
      c_conductor_qnty: 'conductor',
      c_conexion_qnty: 'conexión',
      c_soporte_qnty: 'soporte',
      c_virtual_qnty: 'virtual'
    };

    if (data.servicio) {
      Object.entries(rolesMapping).forEach(([field, label]) => {
        const qnty = parseInt((data.servicio as any)[field] || '0');
        if (qnty > 0) {
          const suffix = qnty === 1 ? 'operario' : 'operarios';
          personal.push(`${qnty} ${suffix} de ${label}`);
        }
      });
    }

    const personalLines = personal.length > 0 ? personal.join('\n') : '—';

    return (
      `📌 *Confirmación de Agenda*\n` +
      `Cotización: *${cotId}*\n\n` +
      `📅 Fecha: *${fechaText}*\n` +
      `🕘 Hora: *${horaText}*\n\n` +
      `🏢 Copropiedad: *${unidad}*\n` +
      `📍 Dirección: *${direccion}*\n\n` +
      `✅ *Servicios contratados:*\n\n` +
      `${servicios}\n\n` +
      `👥 *Personal asignado:*\n\n` +
      `${personalLines}\n`
    );
  };

  if (!isOpen) return null;

  const handleSafeClose = () => {
    if (isBusy) {
      toast({ title: 'Hay cambios guardándose', description: 'Espere a que terminen antes de cerrar.', variant: 'info', duration: 3000 });
      return;
    }
    onClose();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    mouseDownTargetRef.current = e.target;
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && mouseDownTargetRef.current === e.currentTarget) {
      handleSafeClose();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 ${isFullScreen ? 'p-0' : ''} hoja:p-0`}
      onMouseDown={handleMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={modalContentRef}
        className={`bg-white rounded-lg ${isFullScreen ? 'w-full h-full max-h-full rounded-none' : 'max-w-4xl w-full max-h-[90vh]'} overflow-y-auto min-h-[400px] shadow-2xl hoja:h-dvh hoja:max-h-none hoja:min-h-0 hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0`}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between hoja:z-10 movil-md:flex-wrap movil-md:gap-x-2 movil-md:gap-y-3 movil-md:px-4 movil-md:py-3">
          <h2 className="text-2xl font-semibold text-gray-900 movil-md:order-1 movil-md:basis-[calc(100%_-_3.25rem)] movil-md:min-w-0 movil-md:text-lg">
            Detalles de Cotización {cotizacionId}
          </h2>
          <div className="flex items-center gap-2 movil-md:contents">
            <Button
              onClick={() => { setConfirmationWaOpen(true); setConfirmationWaCopied(false); }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 movil-md:order-3"
              size="sm"
            >
              <CheckCircle className="w-4 h-4" />
              Confirmación WhatsApp
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsFullScreen(!isFullScreen)}
              title={isFullScreen ? "Salir de pantalla completa" : "Pantalla completa"}
              className="hoja:hidden"
            >
              {isFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSafeClose}
              className={`hover:bg-red-50 hover:text-red-600 transition-colors ${isBusy ? 'opacity-50 cursor-not-allowed' : ''} movil-md:order-2 movil-md:h-11 movil-md:w-11 movil-md:px-0`}
              title={isBusy ? "Espere a que se guarden los cambios" : "Cerrar modal"}
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-6 movil-md:p-4">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2">Cargando detalles...</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {data && !loading && !error && (
            <Tabs
              value={activeTab}
              onValueChange={(val) => {
                console.log('🔄 Cambiando pestaña a:', val);
                setActiveTab(val);
              }}
              className="space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="detalles">Detalles</TabsTrigger>
                <TabsTrigger value="items">Items Cotización</TabsTrigger>
              </TabsList>

              <TabsContent value="detalles" className="space-y-6">
                {data.cotizacion && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 w-full justify-between movil:flex-wrap movil:text-lg">
                        <span className="flex items-center gap-2">
                          <FileText className="w-5 h-5" />
                          Información de Cotización
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (cotizacionId) {
                              try {
                                sessionStorage.setItem('vistaPrevia_' + cotizacionId, JSON.stringify({
                                  cotizacionId,
                                  plantillaItems,
                                  observaciones,
                                  data,
                                }));
                              } catch {}
                              window.open(`/dashboard/vista-previa?cotizacionId=${encodeURIComponent(cotizacionId)}`, '_blank');
                            }
                          }}
                          className="text-orange-600 border-orange-300 hover:bg-orange-50"
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Vista Previa
                        </Button>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between movil:flex-wrap movil:gap-2">
                          <h3 className="text-lg font-semibold text-gray-900">Estado de la Cotización</h3>
                          <CotizacionStatus
                            cotizacionId={cotizacionId || ''}
                            currentStatus={data?.cotizacion?.c_cot_status || ''}
                            onStatusChange={(newStatus, approvedBy) => {
                              if (data) {
                                setData(prev => prev ? {
                                  ...prev,
                                  cotizacion: prev.cotizacion ? {
                                    ...prev.cotizacion,
                                    c_cot_status: newStatus,
                                    c_approved_By: approvedBy || ''
                                  } : null
                                } : null);

                                if (onStatusChange) {
                                  onStatusChange();
                                }

                                setTimeout(() => {
                                  fetchDetalles();
                                }, 500);
                              }
                            }}
                          />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <span className="text-sm text-gray-500">ID Cotización:</span>
                            <p className="font-medium">{data.cotizacion.c_id_cot}</p>
                          </div>
                          <div>
                            <span className="text-sm text-gray-500">Aprobado por:</span>
                            <p className="font-medium">
                              {data.cotizacion?.c_approved_By || '-'}
                            </p>
                          </div>

                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 movil:text-lg">
                      <Building2 className="w-5 h-5" />
                      Información del Cliente
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.cliente ? (
                      <ClienteEditableFields
                        cliente={data.cliente}
                        cotizacionId={cotizacionId || ''}
                        onClienteUpdated={handleClienteUpdated}
                        autoTrigger={true}
                      />
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p className="text-sm">No hay información del cliente disponible</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {data.servicio && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 movil:text-lg">
                        <Settings className="w-5 h-5" />
                        Información del Servicio
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 movil:grid-cols-1">
                        <div>
                          <span className="text-sm text-gray-500">Tipo de Servicio:</span>
                          {editingTipoServicio ? (
                            <div className="flex items-center gap-2 mt-1">
                              <select
                                defaultValue={data.servicio.c_eleccion_servicio || 'servicio'}
                                onChange={(e) => handleSaveTipoServicio(e.target.value)}
                                onBlur={(e) => handleSaveTipoServicio(e.target.value)}
                                className="flex-1 p-2 border rounded text-sm bg-white"
                                autoFocus
                              >
                                <option value="servicio">Servicio</option>
                                <option value="alquiler">Alquiler</option>
                                <option value="reseller">Reseller</option>
                              </select>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium capitalize">
                                {data.servicio.c_eleccion_servicio || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingTipoServicio(true)}
                                variant="outline"
                                size="sm"
                                className="h-7 w-7 p-0"
                              >
                                <Edit2 className="w-3 h-3" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Cantidad Estimada de Participantes:</span>
                          {editingCantidad ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4" />
                                <input
                                  type="number"
                                  defaultValue={data.servicio?.c_cantidad_participantes || ''}
                                  ref={(input) => {
                                    if (input) {
                                      input.focus();
                                      input.select();
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleSaveCantidad(e.currentTarget.value);
                                    } else if (e.key === 'Escape') {
                                      setEditingCantidad(false);
                                    }
                                  }}
                                  onBlur={(e) => handleSaveCantidad(e.target.value)}
                                  className="flex-1 p-2 border rounded text-sm"
                                  placeholder="0"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <Users className="w-4 h-4" />
                                {data.servicio?.c_cantidad_participantes || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingCantidad(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div className="col-span-2 movil:col-span-1">
                          <span className="text-sm text-gray-500">Dirección del Servicio:</span>
                          {editingDireccion ? (
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4" />
                              <input
                                type="text"
                                defaultValue={data.servicio.c_direccion_lugar_del_servicio || ''}
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleSaveDireccion(e.currentTarget.value);
                                  }
                                  if (e.key === 'Escape') {
                                    setEditingDireccion(false);
                                  }
                                }}
                                onBlur={(e) => handleSaveDireccion(e.target.value)}
                                className="flex-1 p-2 border rounded text-sm"
                                placeholder="Dirección del servicio"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <MapPin className="w-4 h-4" />
                                {data.servicio.c_direccion_lugar_del_servicio || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingDireccion(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Primera Convocatoria:</span>
                          {editingPrimeraConvocatoria ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 movil:hidden" />
                                <DatePicker
                                  selected={parseDateFromString(data.servicio?.c_fecha_primera_convocatoria || '')}
                                  onChange={(date: Date | null) => handleSavePrimeraConvocatoria(date, false)}
                                  showTimeSelect
                                  timeFormat="h:mm aa"
                                  timeIntervals={60}
                                  dateFormat="dd-MM-yyyy h:mm aa"
                                  className="flex-1 p-2 border rounded text-sm"
                                  placeholderText="DD-MM-YYYY HH:mm am/pm"
                                  monthsShown={1}
                                  shouldCloseOnSelect={false}
                                  inline
                                  showTimeInput
                                  timeInputLabel="Hora:"
                                  customTimeInput={
                                    <div className="flex items-center gap-2 p-2 border-t movil:flex-wrap">
                                      <span className="text-sm">Hora:</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="12"
                                        placeholder="09"
                                        className="w-16 p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_primera_convocatoria || '') || new Date();
                                          const hour = parseInt(e.target.value) || 0;
                                          const newDate = new Date(current);
                                          newDate.setHours(
                                            hour >= 1 && hour <= 12 ?
                                              (hour === 12 ? 12 : hour + (newDate.getHours() >= 12 ? 12 : 0)) :
                                              newDate.getHours()
                                          );
                                          handleSavePrimeraConvocatoria(newDate, false);
                                        }}
                                      />
                                      <span className="text-sm">:</span>
                                      <input
                                        type="number"
                                        min="0"
                                        max="59"
                                        placeholder="00"
                                        className="w-16 p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_primera_convocatoria || '') || new Date();
                                          const minute = parseInt(e.target.value) || 0;
                                          const newDate = new Date(current);
                                          newDate.setMinutes(minute);
                                          handleSavePrimeraConvocatoria(newDate, false);
                                        }}
                                      />
                                      <select
                                        className="p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_primera_convocatoria || '') || new Date();
                                          const isPM = e.target.value === 'PM';
                                          const newDate = new Date(current);
                                          const currentHour = newDate.getHours();
                                          if (isPM && currentHour < 12) {
                                            newDate.setHours(currentHour + 12);
                                          } else if (!isPM && currentHour >= 12) {
                                            newDate.setHours(currentHour - 12);
                                          }
                                          handleSavePrimeraConvocatoria(newDate, false);
                                        }}
                                      >
                                        <option value="AM">AM</option>
                                        <option value="PM">PM</option>
                                      </select>
                                    </div>
                                  }
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingPrimeraConvocatoria(false)}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => setEditingPrimeraConvocatoria(false)}
                                >
                                  Listo
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                {data.servicio?.c_fecha_primera_convocatoria || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingPrimeraConvocatoria(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Segunda Convocatoria:</span>
                          {editingSegundaConvocatoria ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 movil:hidden" />
                                <DatePicker
                                  selected={parseDateFromString(data.servicio?.c_fecha_segunda_convocatoria || '')}
                                  onChange={(date: Date | null) => handleSaveSegundaConvocatoria(date, false)}
                                  showTimeSelect
                                  timeFormat="h:mm aa"
                                  timeIntervals={60}
                                  dateFormat="dd-MM-yyyy h:mm aa"
                                  className="flex-1 p-2 border rounded text-sm"
                                  placeholderText="DD-MM-YYYY HH:mm am/pm"
                                  monthsShown={1}
                                  shouldCloseOnSelect={false}
                                  inline
                                  showTimeInput
                                  timeInputLabel="Hora:"
                                  customTimeInput={
                                    <div className="flex items-center gap-2 p-2 border-t movil:flex-wrap">
                                      <span className="text-sm">Hora:</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="12"
                                        placeholder="09"
                                        className="w-16 p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_segunda_convocatoria || '') || new Date();
                                          const hour = parseInt(e.target.value) || 0;
                                          const newDate = new Date(current);
                                          newDate.setHours(
                                            hour >= 1 && hour <= 12 ?
                                              (hour === 12 ? 12 : hour + (newDate.getHours() >= 12 ? 12 : 0)) :
                                              newDate.getHours()
                                          );
                                          handleSaveSegundaConvocatoria(newDate, false);
                                        }}
                                      />
                                      <span className="text-sm">:</span>
                                      <input
                                        type="number"
                                        min="0"
                                        max="59"
                                        placeholder="00"
                                        className="w-16 p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_segunda_convocatoria || '') || new Date();
                                          const minute = parseInt(e.target.value) || 0;
                                          const newDate = new Date(current);
                                          newDate.setMinutes(minute);
                                          handleSaveSegundaConvocatoria(newDate, false);
                                        }}
                                      />
                                      <select
                                        className="p-1 border rounded text-sm"
                                        onChange={(e) => {
                                          const current = parseDateFromString(data.servicio?.c_fecha_segunda_convocatoria || '') || new Date();
                                          const isPM = e.target.value === 'PM';
                                          const newDate = new Date(current);
                                          const currentHour = newDate.getHours();
                                          if (isPM && currentHour < 12) {
                                            newDate.setHours(currentHour + 12);
                                          } else if (!isPM && currentHour >= 12) {
                                            newDate.setHours(currentHour - 12);
                                          }
                                          handleSaveSegundaConvocatoria(newDate, false);
                                        }}
                                      >
                                        <option value="AM">AM</option>
                                        <option value="PM">PM</option>
                                      </select>
                                    </div>
                                  }
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingSegundaConvocatoria(false)}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => setEditingSegundaConvocatoria(false)}
                                >
                                  Listo
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                {data.servicio?.c_fecha_segunda_convocatoria || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingSegundaConvocatoria(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <CotizadoPor
                            cotizacionId={cotizacionId || ''}
                            currentValue={data.servicio.c_agendado_po || ''}
                            onCotizadoPorUpdated={handleCotizadoPorUpdated}
                          />
                        </div>
                        <NombreCotizante
                          cotizacionId={cotizacionId || ''}
                          currentValue={data.servicio.c_nombre_cotizante || ''}
                          onNombreCotizanteUpdated={handleNombreCotizanteUpdated}
                        />
                        <div>
                          <span className="text-sm text-gray-500">Correo al que se debe enviar informes:</span>
                          {editingCorreoInformes ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Mail className="w-4 h-4" />
                                <input
                                  type="email"
                                  defaultValue={data.servicio?.c_correo_envia_informes || ''}
                                  ref={(input) => {
                                    if (input) {
                                      input.focus();
                                      input.select();
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleSaveCorreoInformes(e.currentTarget.value);
                                    } else if (e.key === 'Escape') {
                                      setEditingCorreoInformes(false);
                                    }
                                  }}
                                  onBlur={(e) => handleSaveCorreoInformes(e.target.value)}
                                  className="flex-1 p-2 border rounded text-sm"
                                  placeholder="correo@ejemplo.com"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <Mail className="w-4 h-4" />
                                {data.servicio?.c_correo_envia_informes || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingCorreoInformes(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Correo al que se debe enviar factura:</span>
                          {editingCorreoFactura ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Mail className="w-4 h-4" />
                                <input
                                  type="email"
                                  defaultValue={data.servicio?.c_correo_envia_factura || ''}
                                  ref={(input) => {
                                    if (input) {
                                      input.focus();
                                      input.select();
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleSaveCorreoFactura(e.currentTarget.value);
                                    } else if (e.key === 'Escape') {
                                      setEditingCorreoFactura(false);
                                    }
                                  }}
                                  onBlur={(e) => handleSaveCorreoFactura(e.target.value)}
                                  className="flex-1 p-2 border rounded text-sm"
                                  placeholder="correo@ejemplo.com"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium flex items-center gap-1">
                                <Mail className="w-4 h-4" />
                                {data.servicio?.c_correo_envia_factura || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingCorreoFactura(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">¿Enviar informes sin pago?</span>
                          {editingEnvioInformes ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <select
                                  defaultValue={data.servicio?.c_requiere_envio_informes || ''}
                                  onChange={(e) => handleSaveEnvioInformes(e.target.value)}
                                  className="flex-1 p-2 border rounded text-sm"
                                >
                                  <option value="">Seleccionar...</option>
                                  <option value="SI">Sí</option>
                                  <option value="NO">No</option>
                                </select>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <p className="font-medium">
                                {data.servicio?.c_requiere_envio_informes || '-'}
                              </p>
                              <Button
                                onClick={() => setEditingEnvioInformes(true)}
                                variant="outline"
                                size="sm"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-sm text-gray-500">Total Final:</span>
                          <p className="font-medium flex items-center gap-1">
                            <DollarSign className="w-4 h-4" />
                            {formatCurrency(data.servicio.c_total_final)}
                          </p>
                        </div>
                      </div>

                      <div className="border-t pt-4">
                        <ServiciosAdicionales
                          cotizacionId={cotizacionId || ''}
                          servicios={{
                            c_sonido_qnty: data.servicio.c_sonido_qnty,
                            c_acta_qnty: data.servicio.c_acta_qnty,
                            c_virtual_qnty: data.servicio.c_virtual_qnty,
                            c_registro_qnty: data.servicio.c_registro_qnty,
                            c_conductor_qnty: data.servicio.c_conductor_qnty,
                            c_conexion_qnty: data.servicio.c_conexion_qnty,
                            c_soporte_qnty: data.servicio.c_soporte_qnty
                          }}
                          onServiciosUpdated={handleServiciosUpdated}
                        />
                      </div>

                      <div className="border-t pt-4">
                        <EquiposRequeridos
                          cotizacionId={cotizacionId || ''}
                          fechaPrimeraConvocatoria={data.servicio.c_fecha_primera_convocatoria}
                          fechaSegundaConvocatoria={data.servicio.c_fecha_segunda_convocatoria}
                          estadoCotizacion={data.cotizacion?.c_cot_status || null}
                          itemsFirma={itemsFirmaEquipos}
                          itemsListos={itemsListos}
                        />
                      </div>

                      <div className="border-t pt-4">
                        <TagsEditor
                          currentTags={data.servicio.c_service_tags || ''}
                          cotizacionId={cotizacionId || ''}
                          onTagsUpdated={handleTagsUpdated}
                        />
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Observaciones
                  cotizacionId={cotizacionId || ''}
                  observaciones={observaciones}
                  onObservacionesUpdated={handleObservacionesUpdated}
                />
              </TabsContent>

              <TabsContent value="items" className="space-y-4">
                <div className="flex justify-between items-center">
                  <div className="text-sm text-gray-600">
                    {plantillaItems.length} {plantillaItems.length === 1 ? 'item' : 'items'}
                  </div>
                  <Button
                    disabled={addingItem}
                    onClick={async () => {
                      setAddingItem(true);
                      const newItem: PlantillaItem = {
                        id: `temp-${Date.now()}`,
                        dateCreated: new Date().toISOString(),
                        dateModified: new Date().toISOString(),
                        createdBy: 'admin',
                        createdByName: 'Admin',
                        modifiedBy: 'admin',
                        modifiedByName: 'Admin',
                        c_nombre_dp: '',
                        c_descripcion: '',
                        c_precio: '0',
                        c_total: '0',
                        c_impuesto: '0',
                        c_fk: cotizacionId || '',
                        c_descuento: '0',
                        c_name: '',
                        c_cantidad: '1',
                        c_descuento_val: '0',
                        c_val_iva: '0',
                        c_id_alegra: '',
                        c_ppp: '',
                        c_ts: '',
                        c_subtotal: '0'
                      };
                      setPlantillaItems(prev => [...prev, newItem]);
                      await saveNewItem(newItem);
                      setAddingItem(false);
                    }}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {addingItem ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Guardando...
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4 mr-2" />
                        Agregar Item
                      </>
                    )}
                  </Button>
                </div>
                <div className="border rounded-lg overflow-hidden shadow-sm">
                  <Table>
                    <TableHeader className="bg-gray-100">
                      <TableRow>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4">Nombre</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-center">Descuento</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-right">Precio</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-center">Impuesto</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4">Descripción</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-center">Cantidad</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-right">Subtotal</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-right">Val. Descuento</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-right">Valor IVA</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-right">Total</TableHead>
                        <TableHead className="font-semibold text-gray-700 py-3 px-4 text-center">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loadingItems ? (
                        <TableRow>
                          <TableCell colSpan={11} className="text-center py-8">
                            <div className="flex items-center justify-center">
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                              Cargando items...
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        plantillaItems.map((item) => {
                          const isSaving = savingItems.has(item.id) || item.id.startsWith('temp-');
                          const cantidad = parseFloat(item.c_cantidad) || 1;
                          const precio = parseFloat(item.c_precio) || 0;
                          const descuento = parseFloat(item.c_descuento) || 0;
                          const impuesto = parseFloat(item.c_impuesto) || 0;

                          const subtotal = cantidad * precio;
                          const valorDescuento = subtotal * descuento;
                          const totalConDescuento = subtotal - valorDescuento;
                          const valorIVA = totalConDescuento * impuesto;
                          const totalFinalItem = totalConDescuento + valorIVA;

                          return (
                            <TableRow key={item.id} className={`hover:bg-gray-50 border-b ${isSaving ? 'opacity-50 pointer-events-none' : ''}`}>
                              <TableCell className="font-medium align-top py-4 px-4 max-w-xs">
                                <ProductDropdownPortal
                                  itemId={item.id}
                                  currentValue={item.c_name || item.c_nombre_dp || ''}
                                  onSelect={(producto: any) => handleProductoSelect(item.id, producto)}
                                  productosServicios={productosServicios}
                                  formatCurrency={formatCurrency}
                                />
                              </TableCell>
                              <TableCell className="align-top py-4 px-4 text-center">
                                {editingFields[item.id]?.descuento ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      defaultValue={tempValues[item.id]?.descuento || (parseFloat(item.c_descuento || '0') * 100).toFixed(1)}
                                      ref={(input) => {
                                        if (input) {
                                          input.focus();
                                          input.select();
                                        }
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          saveField(item.id, 'descuento', e.currentTarget.value);
                                        } else if (e.key === 'Escape') {
                                          cancelEditing(item.id, 'descuento');
                                        }
                                      }}
                                      onBlur={(e) => saveField(item.id, 'descuento', e.target.value)}
                                      className="w-16 p-1 border rounded text-sm text-center"
                                      min="0"
                                      max="100"
                                      step="0.1"
                                    />
                                    <span className="text-xs">%</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <span>{(parseFloat(item.c_descuento || '0') * 100).toFixed(1)}%</span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => startEditing(item.id, 'descuento', (parseFloat(item.c_descuento || '0') * 100).toString())}
                                      className="h-6 w-6 p-0"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="align-top py-4 px-4 text-right font-medium">
                                {editingFields[item.id]?.precio ? (
                                  <input
                                    type="number"
                                    defaultValue={item.c_precio || '0'}
                                    ref={(input) => {
                                      if (input) {
                                        input.focus();
                                        input.select();
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        saveField(item.id, 'precio', e.currentTarget.value);
                                      } else if (e.key === 'Escape') {
                                        cancelEditing(item.id, 'precio');
                                      }
                                    }}
                                    onBlur={(e) => saveField(item.id, 'precio', e.target.value)}
                                    className="w-24 p-1 border rounded text-sm text-right"
                                    min="0"
                                    step="1"
                                  />
                                ) : (
                                  <div className="flex items-center justify-end gap-1">
                                    <span>{formatCurrency(item.c_precio)}</span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => startEditing(item.id, 'precio', item.c_precio || '0')}
                                      className="h-6 w-6 p-0"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="align-top py-4 px-4 text-center">
                                {editingFields[item.id]?.impuesto ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      defaultValue={tempValues[item.id]?.impuesto || (parseFloat(item.c_impuesto || '0') * 100).toFixed(1)}
                                      ref={(input) => {
                                        if (input) {
                                          input.focus();
                                          input.select();
                                        }
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          saveField(item.id, 'impuesto', e.currentTarget.value);
                                        } else if (e.key === 'Escape') {
                                          cancelEditing(item.id, 'impuesto');
                                        }
                                      }}
                                      onBlur={(e) => saveField(item.id, 'impuesto', e.target.value)}
                                      className="w-16 p-1 border rounded text-sm text-center"
                                      min="0"
                                      max="100"
                                      step="0.1"
                                    />
                                    <span className="text-xs">%</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <span>{(parseFloat(item.c_impuesto || '0') * 100).toFixed(1)}%</span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => startEditing(item.id, 'impuesto', (parseFloat(item.c_impuesto || '0') * 100).toString())}
                                      className="h-6 w-6 p-0"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="max-w-md align-top py-4 px-4">
                                {editingFields[item.id]?.descripcion ? (
                                  <textarea
                                    defaultValue={item.c_descripcion || ''}
                                    ref={(el) => {
                                      if (el) {
                                        el.focus();
                                        el.select();
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') {
                                        cancelEditing(item.id, 'descripcion');
                                      }
                                    }}
                                    onBlur={(e) => saveField(item.id, 'descripcion', e.target.value)}
                                    className="w-full min-h-[80px] p-2 border rounded text-sm leading-relaxed resize-y"
                                    placeholder="Descripción para esta cotización"
                                  />
                                ) : (
                                  <div className="flex items-start justify-between gap-1">
                                    <div className="whitespace-pre-wrap break-words text-sm leading-relaxed flex-1">
                                      {item.c_descripcion || '-'}
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => startEditing(item.id, 'descripcion', item.c_descripcion || '')}
                                      className="h-6 w-6 p-0 flex-shrink-0"
                                      title="Editar descripción"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="align-top py-4 px-4 text-center">
                                {editingFields[item.id]?.cantidad ? (
                                  <input
                                    type="number"
                                    defaultValue={item.c_cantidad || '1'}
                                    ref={(input) => {
                                      if (input) {
                                        input.focus();
                                        input.select();
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        saveField(item.id, 'cantidad', e.currentTarget.value);
                                      } else if (e.key === 'Escape') {
                                        cancelEditing(item.id, 'cantidad');
                                      }
                                    }}
                                    onBlur={(e) => saveField(item.id, 'cantidad', e.target.value)}
                                    className="w-16 p-1 border rounded text-sm text-center"
                                    min="1"
                                    step="1"
                                  />
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <span>{item.c_cantidad || '1'}</span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => startEditing(item.id, 'cantidad', item.c_cantidad || '1')}
                                      className="h-6 w-6 p-0"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="align-top py-4 px-4 text-right">{formatCurrency(subtotal.toString())}</TableCell>
                              <TableCell className="align-top py-4 px-4 text-right text-orange-600">{formatCurrency(valorDescuento.toString())}</TableCell>
                              <TableCell className="align-top py-4 px-4 text-right text-blue-600">{formatCurrency(valorIVA.toString())}</TableCell>
                              <TableCell className="font-medium align-top py-4 px-4 text-right text-green-600">{formatCurrency(totalFinalItem.toString())}</TableCell>
                              <TableCell className="align-top py-4 px-4">
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-center gap-1 pointer-coarse:gap-3">
                                    <ItemHistorial itemId={item.id} itemName={item.c_name || item.c_nombre_dp || 'Item'} />
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => deleteItem(item.id)}
                                      className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                      title="Eliminar item"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                  {item.modifiedByName && !/admin/i.test(item.modifiedByName) && (
                                    <span className="text-[10px] text-gray-400 leading-tight text-center" title={`Modificado por ${item.modifiedByName}`}>
                                      {item.modifiedByName}
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}

                      {plantillaItems.length > 0 && (
                        <TableRow className="bg-gray-100 font-semibold">
                          <TableCell colSpan={4} className="text-right py-3 px-4">
                            <span className="text-gray-700">TOTALES:</span>
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 text-gray-700">
                            {formatCurrency(calcularTotalesTabla().subtotalTotal.toString())}
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 text-orange-600">
                            {formatCurrency(calcularTotalesTabla().descuentoTotal.toString())}
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 text-blue-600">
                            {formatCurrency(calcularTotalesTabla().ivaTotal.toString())}
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 text-green-600 text-lg">
                            {formatCurrency(calcularTotalesTabla().totalFinal.toString())}
                          </TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

            </Tabs>
          )}

          {confirmationWaOpen && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70" onClick={() => setConfirmationWaOpen(false)} />
              <div className="relative w-full max-w-2xl bg-white text-gray-900 border rounded-xl shadow-2xl p-5 m-4 hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto movil-md:px-4">
                <div className="flex items-center justify-between mb-3 border-b pb-3">
                  <h4 className="text-lg font-semibold inline-flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-600" /> Confirmación de Agenda
                  </h4>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmationWaOpen(false)} className="hoja:h-11 hoja:w-11 hoja:px-0">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="space-y-4">
                  <textarea
                    readOnly
                    value={buildConfirmationMessage()}
                    className="w-full min-h-[350px] p-4 border border-gray-200 rounded-lg bg-gray-50 text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none movil:p-3"
                  />
                  <div className="flex items-center justify-between gap-3 pt-2 movil:flex-wrap">
                    <Button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(buildConfirmationMessage());
                          setConfirmationWaCopied(true);
                          setTimeout(() => setConfirmationWaCopied(false), 2000);
                        } catch (err) {
                          console.error('Error al copiar:', err);
                        }
                      }}
                      className="bg-emerald-600 text-white hover:bg-emerald-700 flex-1 h-10"
                    >
                      {confirmationWaCopied ? (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4 mr-2" />
                          Copiar mensaje
                        </>
                      )}
                    </Button>
                    <a
                      href={(() => {
                        const msg = encodeURIComponent(buildConfirmationMessage());
                        const phone = data?.cliente?.c_telefono_admin || '';
                        const cleanPhone = phone.replace(/\D/g, '');
                        return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${msg}`;
                      })()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 h-10 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 flex-1 transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                      Abrir en WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

