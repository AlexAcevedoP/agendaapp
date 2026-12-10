"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Save, X, Edit2, Settings } from "lucide-react";

interface ServiciosAdicionalesProps {
  cotizacionId: string;
  servicios: {
    c_sonido_qnty?: string;
    c_acta_qnty?: string;
    c_virtual_qnty?: string;
    c_registro_qnty?: string;
    c_conductor_qnty?: string;
    c_conexion_qnty?: string;
    c_soporte_qnty?: string;
  };
  onServiciosUpdated: (updatedServicios: any) => void;
}

export default function ServiciosAdicionales({ 
  cotizacionId, 
  servicios,
  onServiciosUpdated
}: ServiciosAdicionalesProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    c_sonido_qnty: servicios.c_sonido_qnty || '0',
    c_acta_qnty: servicios.c_acta_qnty || '0',
    c_virtual_qnty: servicios.c_virtual_qnty || '0',
    c_registro_qnty: servicios.c_registro_qnty || '0',
    c_conductor_qnty: servicios.c_conductor_qnty || '0',
    c_conexion_qnty: servicios.c_conexion_qnty || '0',
    c_soporte_qnty: servicios.c_soporte_qnty || '0'
  });
  const [loading, setLoading] = useState(false);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData({
      c_sonido_qnty: servicios.c_sonido_qnty || '0',
      c_acta_qnty: servicios.c_acta_qnty || '0',
      c_virtual_qnty: servicios.c_virtual_qnty || '0',
      c_registro_qnty: servicios.c_registro_qnty || '0',
      c_conductor_qnty: servicios.c_conductor_qnty || '0',
      c_conexion_qnty: servicios.c_conexion_qnty || '0',
      c_soporte_qnty: servicios.c_soporte_qnty || '0'
    });
    setIsEditing(false);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/servicios-adicionales/${cotizacionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        onServiciosUpdated(formData);
        setIsEditing(false);
      } else {
        console.error('Error al actualizar servicios adicionales');
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (isEditing) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Settings className="w-4 h-4 text-gray-600" />
          <h4 className="font-medium">Servicios Adicionales</h4>
        </div>
        <div className="grid grid-cols-3 gap-4 movil:grid-cols-1">
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Sonido:</label>
            <input
              type="number"
              value={formData.c_sonido_qnty}
              onChange={(e) => handleInputChange('c_sonido_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Acta:</label>
            <input
              type="number"
              value={formData.c_acta_qnty}
              onChange={(e) => handleInputChange('c_acta_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Virtual:</label>
            <input
              type="number"
              value={formData.c_virtual_qnty}
              onChange={(e) => handleInputChange('c_virtual_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Registro:</label>
            <input
              type="number"
              value={formData.c_registro_qnty}
              onChange={(e) => handleInputChange('c_registro_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Conductor:</label>
            <input
              type="number"
              value={formData.c_conductor_qnty}
              onChange={(e) => handleInputChange('c_conductor_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Conexión:</label>
            <input
              type="number"
              value={formData.c_conexion_qnty}
              onChange={(e) => handleInputChange('c_conexion_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-gray-600">Soporte:</label>
            <input
              type="number"
              value={formData.c_soporte_qnty}
              onChange={(e) => handleInputChange('c_soporte_qnty', e.target.value)}
              className="w-full p-2 border rounded text-sm"
              min="0"
            />
          </div>
        </div>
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
          <Settings className="w-4 h-4 text-gray-600" />
          <h4 className="font-medium">Servicios Adicionales</h4>
        </div>
        <Button
          onClick={handleEdit}
          variant="outline"
          size="sm"
        >
          <Edit2 className="w-4 h-4 mr-2" />
          Editar servicios
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-4 movil:grid-cols-1">
        <div className="flex items-center gap-2">
          <span className="text-sm">Sonido:</span>
          <span className="font-medium">{servicios.c_sonido_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Acta:</span>
          <span className="font-medium">{servicios.c_acta_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Virtual:</span>
          <span className="font-medium">{servicios.c_virtual_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Registro:</span>
          <span className="font-medium">{servicios.c_registro_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Conductor:</span>
          <span className="font-medium">{servicios.c_conductor_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Conexión:</span>
          <span className="font-medium">{servicios.c_conexion_qnty || '0'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Soporte:</span>
          <span className="font-medium">{servicios.c_soporte_qnty || '0'}</span>
        </div>
      </div>
    </div>
  );
}
