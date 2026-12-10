"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Edit2, User, Loader2 } from "lucide-react";

interface NombreCotizanteProps {
  cotizacionId: string;
  currentValue: string;
  onNombreCotizanteUpdated: (newValue: string) => void;
}

export default function NombreCotizante({ 
  cotizacionId, 
  currentValue,
  onNombreCotizanteUpdated
}: NombreCotizanteProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(currentValue || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setInputValue(currentValue || '');
    }
  }, [currentValue, isEditing]);

  const handleEdit = () => {
    setInputValue(currentValue || '');
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (inputValue.trim() && inputValue !== currentValue) {
      setLoading(true);
      try {
        const response = await fetch(`/api/agendas-asesorias/nombre-cotizante/${cotizacionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ c_nombre_cotizante: inputValue.trim() }),
        });

        if (response.ok) {
          onNombreCotizanteUpdated(inputValue.trim());
          setIsEditing(false);
        } else {
          console.error('Error al actualizar nombre de cotizante');
          setInputValue(currentValue || '');
        }
      } catch (error) {
        console.error('Error:', error);
        setInputValue(currentValue || '');
      } finally {
        setLoading(false);
      }
    } else {
      setIsEditing(false);
      setInputValue(currentValue || '');
    }
  };

  const handleCancel = () => {
    setInputValue(currentValue || '');
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  if (isEditing) {
    return (
      <div className="space-y-2">
        <span className="text-sm text-gray-500">Nombre de quién cotiza:</span>
        <div className="flex items-center gap-2 movil:flex-wrap">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 p-2 border rounded text-sm"
            placeholder="Ingrese el nombre de quién cotiza"
            autoFocus
            disabled={loading}
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <Button
            onClick={handleSave}
            variant="outline"
            size="sm"
            disabled={loading || !inputValue.trim()}
          >
            Guardar
          </Button>
          <Button
            onClick={handleCancel}
            variant="outline"
            size="sm"
            disabled={loading}
          >
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <span className="text-sm text-gray-500">Nombre de quién cotiza:</span>
      <div className="flex items-center gap-2">
        <p className="font-medium flex items-center gap-1">
          <User className="w-4 h-4" />
          {currentValue || '-'}
        </p>
        <Button
          onClick={handleEdit}
          variant="outline"
          size="sm"
        >
          <Edit2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
