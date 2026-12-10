"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Edit2, User, Loader2, Users } from "lucide-react";
import { useAreaCalendario } from "@/lib/avisos-confirmacion/vistas";
import GestionCotizadores, { URL_COTIZADORES, type Cotizador } from "./GestionCotizadores";

interface CotizadoPorProps {
  cotizacionId: string;
  currentValue: string;
  onCotizadoPorUpdated: (newValue: string, newUid: string) => void;
}

export default function CotizadoPor({
  cotizacionId,
  currentValue,
  onCotizadoPorUpdated
}: CotizadoPorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedValue, setSelectedValue] = useState(currentValue || '');
  const [users, setUsers] = useState<Cotizador[]>([]);
  const [gestionando, setGestionando] = useState(false);
  const puedeEditarLista = useAreaCalendario() === "agendas-asesorias";
  const [loading, setLoading] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [hasChanged, setHasChanged] = useState(false);

  const getNameFromUid = (uid: string) => {
    console.log('getNameFromUid llamado con:', { uid, users });
    const user = users.find(u => u.id === uid);
    const result = user ? user.c_sig_name : uid;
    console.log('getNameFromUid resultado:', result);
    return result;
  };

  useEffect(() => {
    if (users.length === 0) {
      fetchUsers();
    }
  }, []);

  useEffect(() => {
    if (isEditing && users.length === 0) {
      fetchUsers();
    }
  }, [isEditing]);

  useEffect(() => {
    console.log('useEffect sincronización:', { currentValue, isEditing });
    if (!isEditing) {
      setSelectedValue(currentValue || '');
    }
  }, [currentValue, isEditing]);

  useEffect(() => {
    if (users.length > 0 && currentValue) {
      const name = getNameFromUid(currentValue);
      console.log('Actualizando displayName con:', name);
      setDisplayName(name);
    } else if (!currentValue) {
      setDisplayName('-');
    }
  }, [users, currentValue]);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await fetch(`${URL_COTIZADORES}?todos=1`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('Error al cargar usuarios:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleEdit = () => {
    if (!hasChanged) {
      setSelectedValue(currentValue || '');
      setIsEditing(true);
      setUsers([]);
    }
  };

  const handleSelectionChange = async (selectedUid: string) => {
    setSelectedValue(selectedUid);

    if (selectedUid && selectedUid !== currentValue && cotizacionId) {
      setLoading(true);
      try {
        const response = await fetch(`/api/agendas-asesorias/cotizado-por/${encodeURIComponent(cotizacionId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ c_agendado_po: selectedUid }),
        });

        if (response.ok) {
          const result = await response.json();
          console.log('Respuesta API:', result);
          const selectedName = getNameFromUid(result.c_agendado_po);
          onCotizadoPorUpdated(selectedName, result.c_agendado_po);
          setIsEditing(false);
          setHasChanged(true);
        } else {
          console.error('Error al actualizar cotizado por - Status:', response.status);
          console.error('Response:', await response.text());
          setSelectedValue(currentValue || '');
        }
      } catch (error) {
        console.error('Error:', error);
        setSelectedValue(currentValue || '');
      } finally {
        setLoading(false);
      }
    }
  };

  if (isEditing) {
    return (
      <div className="space-y-2">
        <span className="text-sm text-gray-500">Cotizado por:</span>
        <div className="flex items-center gap-2">
          <select
            value={selectedValue}
            onChange={(e) => handleSelectionChange(e.target.value)}
            className="flex-1 p-2 border rounded text-sm"
            disabled={loadingUsers || loading}
          >
            <option value="">Seleccionar...</option>
            {users.filter((user) => user.activo || user.id === currentValue).map((user) => (
              <option key={user.id} value={user.id}>
                {user.activo ? user.c_sig_name : `${user.c_sig_name} (inactivo)`}
              </option>
            ))}
          </select>
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loadingUsers && <Loader2 className="w-4 h-4 animate-spin" />}
          {puedeEditarLista && (
            <Button
              type="button"
              onClick={() => setGestionando(true)}
              variant="outline"
              size="sm"
              disabled={loading}
              title="Agregar o quitar personas de esta lista"
              className="gap-1.5"
            >
              <Users className="w-4 h-4" />
              Editar lista
            </Button>
          )}
        </div>
        {loadingUsers && (
          <p className="text-xs text-gray-500">Cargando usuarios...</p>
        )}
        {gestionando && (
          <GestionCotizadores
            cotizadores={users}
            onCambio={fetchUsers}
            onCerrar={() => setGestionando(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <span className="text-sm text-gray-500">Cotizado por:</span>
      <div className="flex items-center gap-2">
        <p className="font-medium flex items-center gap-1">
          <User className="w-4 h-4" />
          {displayName || '-'}
        </p>
        <Button
          onClick={handleEdit}
          variant="outline"
          size="sm"
          disabled={hasChanged}
        >
          <Edit2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
