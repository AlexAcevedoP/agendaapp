"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CreditCard, AlertTriangle, CheckCircle, RefreshCw, X } from "lucide-react";
import axios from "axios";

interface ConsultarCarteraButtonProps {
  cliente: any;
  onClienteUpdated: (updatedCliente: any) => void;
  autoTrigger?: boolean;
  cotizacionId?: string;
}

export default function ConsultarCarteraButton({ 
  cliente, 
  onClienteUpdated,
  autoTrigger = false,
  cotizacionId
}: ConsultarCarteraButtonProps) {
  const [loading, setLoading] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [newData, setNewData] = useState<any>(null);
  const [selectedFields, setSelectedFields] = useState<Record<string, 'old' | 'new'>>({});
  const [countdown, setCountdown] = useState<number | null>(null);
  const [countdownTimer, setCountdownTimer] = useState<NodeJS.Timeout | null>(null);
  const [autoConsultationDone, setAutoConsultationDone] = useState(false);
  const [editableNewData, setEditableNewData] = useState<any>(null);

  const ALEGRA_API_TOKEN = 'Basic YXBveW9sb2dpc3RpY29waEBnbWFpbC5jb206MjI2YzFiZDk2NTM0YzczODE2ZmU=';
  const INTERNAL_API_TOKEN = 'API-6a3f07e4-87f7-489f-8a3e-fcaa037aabdd';
  const INTERNAL_API_KEY = 'ed6dcc21a11b44f0924e61c647ad6089';

  const difference = (date1: Date, date2: Date) => {
    const date1utc = Date.UTC(date1.getFullYear(), date1.getMonth(), date1.getDate());
    const date2utc = Date.UTC(date2.getFullYear(), date2.getMonth(), date2.getDate());
    const day = 1000 * 60 * 60 * 24;
    return Math.floor((date2utc - date1utc) / day);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(amount);
  };

  const cancelCountdown = () => {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      setCountdownTimer(null);
    }
    setCountdown(null);
  };

  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'warning' = 'error') => {
    const bgColor = type === 'success' ? 'bg-green-50 border-green-200' : type === 'warning' ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200';
    const textColor = type === 'success' ? 'text-green-800' : type === 'warning' ? 'text-yellow-800' : 'text-red-800';
    const iconColor = type === 'success' ? 'text-green-600' : type === 'warning' ? 'text-yellow-600' : 'text-red-600';

    const alertDiv = document.createElement('div');
    alertDiv.className = `fixed top-4 right-4 z-50 p-4 rounded-lg border ${bgColor} ${textColor} max-w-md shadow-lg movil:max-w-[min(28rem,calc(100vw_-_2rem))]`;
    alertDiv.innerHTML = `
      <div class="flex items-start gap-3">
        <div class="flex-shrink-0">
          <svg class="w-5 h-5 ${iconColor}" fill="currentColor" viewBox="0 0 20 20">
            ${type === 'success' 
              ? '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>'
              : '<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>'
            }
          </svg>
        </div>
        <div class="flex-1">
          <h4 class="font-semibold">${title}</h4>
          <p class="text-sm mt-1 whitespace-pre-line">${message}</p>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" class="flex-shrink-0 ml-2 hover:opacity-70 area-tactil">
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"></path>
          </svg>
        </button>
      </div>
    `;
    document.body.appendChild(alertDiv);

    setTimeout(() => {
      if (alertDiv.parentElement) {
        alertDiv.remove();
      }
    }, 8000);
  };

  const consultarCartera = async () => {
    if (!cliente?.c_id_alegra) {
      showAlert('Error', 'El cliente no tiene un ID de Alegra asociado', 'error');
      return;
    }

    setLoading(true);
    
    try {
      const contactResponse = await axios.get(`https://api.alegra.com/api/v1/contacts/${cliente.c_id_alegra}`, {
        headers: {
          'Authorization': ALEGRA_API_TOKEN
        }
      });

      if (contactResponse.status === 200) {
        const contactData = contactResponse.data;
        
        const alegraData = {
          c_NIT_cliente: contactData.identificationObject?.number || cliente.c_NIT_cliente,
          c_nombre_ph_empresa: contactData.name?.replace(/[^a-zA-ZÀ-ÿ-Z0-9 ]/g, '') || cliente.c_nombre_ph_empresa,
          c_email_alegra: contactData.email || cliente.c_email_alegra,
          c_telefono_porteria: String(contactData.phonePrimary || '').replace(/null|[^0-9]/g, '') || cliente.c_telefono_porteria,
          c_direccion_ph_empresa: contactData.address?.address || cliente.c_direccion_ph_empresa
        };

        let isInWallet = 'No';
        let alertMessage = '';

        try {
          const invoicesResponse = await axios.get(`https://api.alegra.com/api/v1/invoices/?status=open&client_id=${cliente.c_id_alegra}`, {
            headers: {
              'Authorization': ALEGRA_API_TOKEN
            }
          });

          if (invoicesResponse.status === 200 && invoicesResponse.data.length > 0) {
            isInWallet = 'Si';
            let alerta = "El cliente tiene las siguientes facturas pendientes:\n\n";
            
            invoicesResponse.data.forEach((invoice: any) => {
              const barcode = invoice.stamp?.barCodeContent;
              const facturaNum = barcode?.slice(8, 14) || 'N/A';
              const diasRetraso = difference(new Date(invoice.dueDate), new Date());
              alerta += `Factura: ${facturaNum} por ${formatCurrency(invoice.total)} con ${diasRetraso} días de retraso\n`;
            });

            alertMessage = alerta;
          }
        } catch (error) {
          console.warn('Error consultando facturas:', error);
        }

        let isInWalletIndu = 'No';
        try {
          const indumentariaResponse = await axios.get(
            `${window.location.origin}/api/list/debt_indumentary?sol_cot_client.id_alegra=${cliente.c_id_alegra}`,
            {
              headers: {
                'accept': 'application/json',
                'api_id': INTERNAL_API_TOKEN,
                'api_key': INTERNAL_API_KEY,
                'Content-Type': 'application/json'
              }
            }
          );

          if (indumentariaResponse.status === 200) {
            const deudas = indumentariaResponse.data.data?.filter(
              (data: any) => data.pago_recibido !== 'SI' && 
              data.estado_pedido !== 'Cancelado' && 
              data.estado_pedido !== 'Cotizacion'
            );

            if (deudas && deudas.length > 0) {
              isInWalletIndu = 'Si';
              let ids = '';
              let total = 0;
              
              deudas.forEach((val: any) => {
                ids += ' ' + val.id;
                total += Number(val.totalCotizacion);
              });

              alertMessage += (alertMessage ? '\n\n' : '') + 
                `Deuda Indumentaria: COT ${ids} por un valor de ${formatCurrency(total)}`;
            }
          }
        } catch (error) {
          console.warn('No se pudo consultar deudas de indumentaria:', error);
        }

        const completeNewData = {
          ...alegraData,
          c_is_inWallet: isInWallet,
          c_is_inWallet_indu: isInWalletIndu
        };

        const hasChanges = (Object.keys(completeNewData) as Array<keyof typeof completeNewData>).some(key => 
          completeNewData[key] !== (cliente as any)[key]
        );

        if (hasChanges) {
          setNewData(completeNewData);
          setEditableNewData(completeNewData);
          
          const autoSelection: Record<string, 'old' | 'new'> = {};
          (Object.keys(completeNewData) as Array<keyof typeof completeNewData>).forEach(key => {
            const oldValue = (cliente as any)[key];
            const newValue = completeNewData[key];
            
            if ((!oldValue || oldValue === '-' || oldValue === '') && newValue && newValue !== '-' && newValue !== '') {
              autoSelection[key] = 'new';
            }
            else if (oldValue !== newValue && newValue && newValue !== '-' && newValue !== '') {
              autoSelection[key] = 'new';
            }
            else {
              autoSelection[key] = 'old';
            }
          });
          
          setSelectedFields(autoSelection);
          setShowComparison(true);
          showAlert('Información Actualizada', 'Se encontró nueva información. Por favor, revisa los campos seleccionados.', 'warning');
        } else {
          showAlert('Sin Cambios', 'No se encontraron cambios en la información del cliente', 'success');
        }

        if (alertMessage) {
          setTimeout(() => {
            showAlert('Estado de Cartera', alertMessage, 'error');
          }, 1000);
        }
      }
    } catch (error: any) {
      console.error('Error consultando cartera:', error);
      showAlert('Error', 'No se pudo consultar la información del cliente en Alegra', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSelection = async () => {
    const finalData = { ...cliente };
    
    Object.keys(selectedFields).forEach(key => {
      if (selectedFields[key] === 'new' && editableNewData) {
        finalData[key] = editableNewData[key];
      }
    });
    
    try {
      const idToUse = cotizacionId || finalData.id || finalData.c_c_id_cot;
      
      if (!idToUse) {
        showAlert('Error', 'No se encontró el ID de cotización del cliente', 'error');
        return;
      }

      const response = await fetch(`/api/agendas-asesorias/cliente/${idToUse}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(finalData),
      });

      if (response.ok) {
        onClienteUpdated(finalData);
        setShowComparison(false);
        setNewData(null);
        setEditableNewData(null);
        setSelectedFields({});
        showAlert('Guardado', 'Se han guardado los campos seleccionados del cliente', 'success');
      } else {
        showAlert('Error', 'No se pudieron guardar los cambios en la base de datos', 'error');
      }
    } catch (error) {
      console.error('Error al guardar:', error);
      showAlert('Error', 'Ocurrió un error al intentar guardar los cambios', 'error');
    }
  };

  const renderComparisonTable = () => {
    const allFields = [
      { key: 'c_NIT_cliente', label: 'NIT' },
      { key: 'c_nombre_ph_empresa', label: 'Nombre de la copropiedad o empresa' },
      { key: 'c_direccion_ph_empresa', label: 'Dirección' },
      { key: 'c_email_alegra', label: 'Email' },
      { key: 'c_telefono_porteria', label: 'Teléfonos de portería' },
      { key: 'c_is_inWallet', label: '¿Está en cartera?' },
      { key: 'c_is_inWallet_indu', label: '¿Está en cartera Indumentaria?' }
    ];

    const fields = allFields.filter(field => {
      const oldValue = (cliente as any)[field.key] || '';
      const newValue = newData?.[field.key] || '';
      const oldIsEmpty = !oldValue || oldValue === '-' || oldValue === '';
      const newIsEmpty = !newValue || newValue === '-' || newValue === '';
      return oldValue !== newValue || oldIsEmpty || newIsEmpty;
    });

    const handleFieldSelection = (fieldKey: string, selection: 'old' | 'new') => {
      setSelectedFields(prev => ({
        ...prev,
        [fieldKey]: selection
      }));
    };

    const handleEditableFieldChange = (fieldKey: string, value: string) => {
      setEditableNewData((prev: any) => ({
        ...prev,
        [fieldKey]: value
      }));
    };

    return (
      <div className="space-y-4">
        <h4 className="font-medium text-gray-900">Selecciona qué información guardar para cada campo:</h4>
        
        <div className="border rounded-lg overflow-hidden movil-md:overflow-x-auto">
          <table className="w-full text-sm movil-md:min-w-[36rem]">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left p-2 font-medium">Campo</th>
                <th className="text-left p-2 font-medium">Información Actual</th>
                <th className="text-left p-2 font-medium">Información Nueva</th>
                <th className="text-center p-2 font-medium">Seleccionar</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => {
                const oldValue = (cliente as any)[field.key] || '-';
                const newValue = editableNewData?.[field.key] || newData?.[field.key] || '-';
                const hasChange = oldValue !== newValue;
                const currentSelection = selectedFields[field.key] || 'old';
                
                return (
                  <tr key={field.key} className={hasChange ? 'bg-yellow-50' : ''}>
                    <td className="p-2 font-medium">{field.label}</td>
                    <td className="p-2">{oldValue}</td>
                    <td className="p-2">
                      {hasChange && <span className="text-green-600 font-medium">✓ </span>}
                      {field.key === 'c_is_inWallet' || field.key === 'c_is_inWallet_indu' ? (
                        <select
                          value={newValue}
                          onChange={(e) => handleEditableFieldChange(field.key, e.target.value)}
                          className="w-full p-1 border rounded text-sm"
                        >
                          <option value="">Seleccionar...</option>
                          <option value="Si">Si</option>
                          <option value="No">No</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={newValue}
                          onChange={(e) => handleEditableFieldChange(field.key, e.target.value)}
                          className="w-full p-1 border rounded text-sm"
                        />
                      )}
                    </td>
                    <td className="p-2">
                      <div className="flex justify-center gap-2">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name={`field_${field.key}`}
                            value="old"
                            checked={currentSelection === 'old'}
                            onChange={() => handleFieldSelection(field.key, 'old')}
                            className="text-blue-600"
                          />
                          <span className="text-xs">Actual</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name={`field_${field.key}`}
                            value="new"
                            checked={currentSelection === 'new'}
                            onChange={() => handleFieldSelection(field.key, 'new')}
                            className="text-blue-600"
                          />
                          <span className="text-xs">Nuevo</span>
                        </label>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleSaveSelection}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Guardar selección
          </Button>
          <Button
            onClick={() => {
              setShowComparison(false);
              setNewData(null);
              setEditableNewData(null);
              setSelectedFields({});
              if (countdownTimer) {
                clearInterval(countdownTimer);
                setCountdownTimer(null);
              }
              setCountdown(null);
            }}
            variant="outline"
          >
            Cancelar
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {showComparison ? (
        renderComparisonTable()
      ) : (
        <div className="space-y-2">
          <Button
            onClick={consultarCartera}
            disabled={loading || !cliente?.c_id_alegra}
            variant="outline"
            size="sm"
            className="w-full"
          >
            <CreditCard className="w-4 h-4 mr-2" />
            {loading ? 'Consultando...' : 'Consultar Cartera'}
          </Button>
        </div>
      )}
    </div>
  );
}
