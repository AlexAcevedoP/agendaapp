"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Save, X, Edit2, Phone } from "lucide-react";
import ConsultarCarteraButton from "./ConsultarCarteraButton";

interface ClienteEditableFieldsProps {
  cliente: any;
  cotizacionId: string;
  onClienteUpdated: (updatedCliente: any) => void;
  autoTrigger?: boolean;
}

export default function ClienteEditableFields({ 
  cliente, 
  cotizacionId, 
  onClienteUpdated,
  autoTrigger = false
}: ClienteEditableFieldsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    c_NIT_cliente: cliente?.c_NIT_cliente || '',
    c_nombre_ph_empresa: cliente?.c_nombre_ph_empresa || '',
    c_direccion_ph_empresa: cliente?.c_direccion_ph_empresa || '',
    c_email_alegra: cliente?.c_email_alegra || '',
    c_nombre_admin: cliente?.c_nombre_admin || '',
    c_telefono_porteria: cliente?.c_telefono_porteria || '',
    c_telefono_admin: cliente?.c_telefono_admin || '',
    c_telefono: cliente?.c_telefono || '',
    c_is_inWallet: cliente?.c_is_inWallet || '',
    c_is_inWallet_indu: cliente?.c_is_inWallet_indu || ''
  });
  const [loading, setLoading] = useState(false);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData({
      c_NIT_cliente: cliente?.c_NIT_cliente || '',
      c_nombre_ph_empresa: cliente?.c_nombre_ph_empresa || '',
      c_direccion_ph_empresa: cliente?.c_direccion_ph_empresa || '',
      c_email_alegra: cliente?.c_email_alegra || '',
      c_nombre_admin: cliente?.c_nombre_admin || '',
      c_telefono_porteria: cliente?.c_telefono_porteria || '',
      c_telefono_admin: cliente?.c_telefono_admin || '',
      c_telefono: cliente?.c_telefono || '',
      c_is_inWallet: cliente?.c_is_inWallet || '',
      c_is_inWallet_indu: cliente?.c_is_inWallet_indu || ''
    });
    setIsEditing(false);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/cliente/${cotizacionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        const updatedCliente = { ...cliente, ...formData };
        onClienteUpdated(updatedCliente);
        setIsEditing(false);
      } else {
        console.error('Error al actualizar cliente');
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
        <div className="grid grid-cols-2 gap-4 movil:grid-cols-1">
          <div>
            <span className="text-sm text-gray-500">NIT:</span>
            <Input
              value={formData.c_NIT_cliente}
              onChange={(e) => handleInputChange('c_NIT_cliente', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">Nombre de la copropiedad o empresa:</span>
            <Input
              value={formData.c_nombre_ph_empresa}
              onChange={(e) => handleInputChange('c_nombre_ph_empresa', e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="col-span-2 movil:col-span-1">
            <span className="text-sm text-gray-500">Dirección de la copropiedad o empresa:</span>
            <Input
              value={formData.c_direccion_ph_empresa}
              onChange={(e) => handleInputChange('c_direccion_ph_empresa', e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="col-span-2 movil:col-span-1">
            <span className="text-sm text-gray-500">Correos electrónico PH/Empresa:</span>
            <Input
              type="email"
              value={formData.c_email_alegra}
              onChange={(e) => handleInputChange('c_email_alegra', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">Nombre de administrador/a:</span>
            <Input
              value={formData.c_nombre_admin}
              onChange={(e) => handleInputChange('c_nombre_admin', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">Teléfonos de portería:</span>
            <Input
              value={formData.c_telefono_porteria}
              onChange={(e) => handleInputChange('c_telefono_porteria', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">Teléfono del administrador/a:</span>
            <Input
              value={formData.c_telefono_admin}
              onChange={(e) => handleInputChange('c_telefono_admin', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">Teléfono:</span>
            <Input
              value={formData.c_telefono}
              onChange={(e) => handleInputChange('c_telefono', e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <span className="text-sm text-gray-500">¿Está en cartera?</span>
            <select
              value={formData.c_is_inWallet}
              onChange={(e) => handleInputChange('c_is_inWallet', e.target.value)}
              className="mt-1 w-full p-2 border rounded"
            >
              <option value="">Seleccionar...</option>
              <option value="Si">Si</option>
              <option value="No">No</option>
            </select>
          </div>
          <div>
            <span className="text-sm text-gray-500">¿Está en cartera Indumentaria?</span>
            <select
              value={formData.c_is_inWallet_indu}
              onChange={(e) => handleInputChange('c_is_inWallet_indu', e.target.value)}
              className="mt-1 w-full p-2 border rounded"
            >
              <option value="">Seleccionar...</option>
              <option value="Si">Si</option>
              <option value="No">No</option>
            </select>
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
      <div className="grid grid-cols-2 gap-4 movil:grid-cols-1">
        <div>
          <span className="text-sm text-gray-500">NIT:</span>
          <p className="font-medium">{cliente?.c_NIT_cliente || '-'}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Nombre de la copropiedad o empresa:</span>
          <p className="font-medium">{cliente?.c_nombre_ph_empresa || '-'}</p>
        </div>
        <div className="col-span-2 movil:col-span-1">
          <span className="text-sm text-gray-500">Dirección de la copropiedad o empresa:</span>
          <p className="font-medium">{cliente?.c_direccion_ph_empresa || '-'}</p>
        </div>
        <div className="col-span-2 movil:col-span-1">
          <span className="text-sm text-gray-500">Correos electrónico PH/Empresa:</span>
          <p className="font-medium">{cliente?.c_email_alegra || '-'}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Nombre de administrador/a:</span>
          <p className="font-medium">{cliente?.c_nombre_admin || '-'}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Teléfonos de portería:</span>
          <p className="font-medium flex items-center gap-1">
            <Phone className="w-4 h-4" />
            {cliente?.c_telefono_porteria || '-'}
          </p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Teléfono del administrador/a:</span>
          <p className="font-medium flex items-center gap-1">
            <Phone className="w-4 h-4" />
            {cliente?.c_telefono_admin || '-'}
          </p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Teléfono:</span>
          <p className="font-medium flex items-center gap-1">
            <Phone className="w-4 h-4" />
            {cliente?.c_telefono || '-'}
          </p>
        </div>
        <div>
          <span className="text-sm text-gray-500">¿Está en cartera?</span>
          <p className="font-medium">{cliente?.c_is_inWallet || '-'}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">¿Está en cartera Indumentaria?</span>
          <p className="font-medium">{cliente?.c_is_inWallet_indu || '-'}</p>
        </div>
      </div>
      <div className="flex gap-2 movil:flex-wrap">
        <Button
          onClick={handleEdit}
          variant="outline"
          size="sm"
          className="mt-2"
        >
          <Edit2 className="w-4 h-4 mr-2" />
          Editar información del cliente
        </Button>
        
        <ConsultarCarteraButton
          cliente={cliente}
          onClienteUpdated={onClienteUpdated}
          autoTrigger={autoTrigger}
          cotizacionId={cotizacionId}
        />
      </div>
    </div>
  );
}
