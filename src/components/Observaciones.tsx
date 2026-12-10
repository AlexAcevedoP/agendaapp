"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Save, X, Edit2, FileText } from "lucide-react";

interface ObservacionesProps {
  cotizacionId: string;
  observaciones?: string;
  onObservacionesUpdated: (updatedObservaciones: string) => void;
}

export default function Observaciones({ 
  cotizacionId, 
  observaciones = '',
  onObservacionesUpdated
}: ObservacionesProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(observaciones || '');
  const [loading, setLoading] = useState(false);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData(observaciones || '');
    setIsEditing(false);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/observaciones/${cotizacionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ c_observaciones: formData }),
      });

      if (response.ok) {
        onObservacionesUpdated(formData);
        setIsEditing(false);
      } else {
        console.error('Error al actualizar observaciones');
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (value: string) => {
    setFormData(value);
  };

  if (isEditing) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <FileText className="w-4 h-4 text-gray-600" />
          <h3 className="font-medium text-gray-900">Observaciones</h3>
        </div>
        <textarea
          value={formData}
          onChange={(e) => handleInputChange(e.target.value)}
          className="w-full p-3 border rounded-lg resize-none"
          rows={4}
          placeholder="Escribe las observaciones aquí..."
        />
        <div className="flex gap-2">
          <Button
            onClick={handleSave}
            disabled={loading}
            size="sm"
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Save className="w-4 h-4 mr-2" />
            {loading ? 'Guardando...' : 'Guardar'}
          </Button>
          <Button
            onClick={handleCancel}
            variant="outline"
            size="sm"
            disabled={loading}
          >
            <X className="w-4 h-4 mr-2" />
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between movil:flex-wrap movil:gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-gray-600" />
          <h3 className="font-medium text-gray-900">Observaciones</h3>
        </div>
        <Button
          onClick={handleEdit}
          variant="outline"
          size="sm"
        >
          <Edit2 className="w-4 h-4 mr-2" />
          Editar observaciones
        </Button>
      </div>
      <div className="p-3 bg-gray-50 rounded-lg min-h-[100px]">
        <p className="text-gray-700 whitespace-pre-wrap">
          {observaciones || 'No hay observaciones registradas'}
        </p>
      </div>
    </div>
  );
}
