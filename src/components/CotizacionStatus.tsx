"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Clock, User } from "lucide-react";
import { useUserName } from "@/hooks/useUserName";
import { useToast } from "@/components/ui/toast";

interface CotizacionStatusProps {
  cotizacionId: string;
  currentStatus: string;
  onStatusChange: (newStatus: string, approvedBy?: string) => void;
  disabled?: boolean;
}

export function CotizacionStatus({ cotizacionId, currentStatus, onStatusChange, disabled = false }: CotizacionStatusProps) {
  const [loading, setLoading] = useState(false);
  const userName = useUserName();
  const { toast } = useToast();

  const handleStatusUpdate = async (newStatus: string) => {
    if (disabled) return;
    
    console.log("🔍 Debug userName:", userName);
    console.log("🔍 Debug newStatus:", newStatus);
    
    setLoading(true);
    try {
      const approvedByValue = (newStatus === 'approved' || newStatus === 'not_approved') ? userName : null;
      console.log("🔍 Debug approvedByValue:", approvedByValue);
      
      const response = await fetch(`/api/agendas-asesorias/cotizacion/${cotizacionId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: newStatus,
          approvedBy: approvedByValue,
          userName: userName
        }),
      });

      if (!response.ok) {
        throw new Error('Error al actualizar estado');
      }

      const result = await response.json();
      console.log("🔍 Debug API response:", result);
      console.log("🔍 Debug result.data.approvedBy:", result.data.approvedBy);

      if (result.reservasWarning) {
        toast({
          title: 'El estado se guardó, pero las reservas no',
          description: result.reservasWarning,
          variant: 'destructive',
          duration: 10000,
        });
      }

      if (Array.isArray(result.reservasAlertas) && result.reservasAlertas.length > 0) {
        toast({
          title: 'Ojo con el equipo de bodega',
          description: result.reservasAlertas.join(' '),
          variant: 'destructive',
          duration: 15000,
        });
      }

      onStatusChange(newStatus, result.data.approvedBy);
    } catch (error) {
      console.error('Error al actualizar estado:', error);
      toast({
        title: 'No se pudo actualizar el estado',
        description: 'Verifique su conexión a internet e intente de nuevo.',
        variant: 'destructive',
        duration: 6000,
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'not_approved':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'waiting':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <CheckCircle className="w-4 h-4" />;
      case 'not_approved':
        return <XCircle className="w-4 h-4" />;
      case 'waiting':
        return <Clock className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'approved':
        return 'Aprobada';
      case 'not_approved':
        return 'No Aprobada';
      case 'waiting':
        return 'En Espera';
      default:
        return status;
    }
  };

  return (
    <div className="flex items-center gap-2 movil:flex-wrap">
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${getStatusColor(currentStatus)}`}>
        {getStatusIcon(currentStatus)}
        <span className="font-medium">{getStatusText(currentStatus)}</span>
      </div>
      
      {!disabled && (
        <div className="flex gap-2 movil:flex-wrap">
          {currentStatus !== 'approved' && (
            <Button
              onClick={() => handleStatusUpdate('approved')}
              disabled={loading}
              className="bg-green-600 hover:bg-green-700 text-white"
              size="sm"
            >
              <CheckCircle className="w-4 h-4 mr-1" />
              Aprobar
            </Button>
          )}
          
          {currentStatus !== 'not_approved' && (
            <Button
              onClick={() => handleStatusUpdate('not_approved')}
              disabled={loading}
              className="bg-red-600 hover:bg-red-700 text-white"
              size="sm"
            >
              <XCircle className="w-4 h-4 mr-1" />
              No Aprobar
            </Button>
          )}
          
          {currentStatus !== 'waiting' && (
            <Button
              onClick={() => handleStatusUpdate('waiting')}
              disabled={loading}
              className="bg-yellow-600 hover:bg-yellow-700 text-white"
              size="sm"
            >
              <Clock className="w-4 h-4 mr-1" />
              Poner en Espera
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
