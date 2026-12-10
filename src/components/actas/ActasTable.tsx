"use client";

import React from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Acta, SortConfig } from "@/types/actas";

interface ActasTableProps {
  data: Acta[];
  sortConfig: SortConfig;
  onSort: (key: keyof Acta) => void;
}

export default function ActasTable({ data, sortConfig, onSort }: ActasTableProps) {
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getSortIcon = (key: keyof Acta) => {
    if (sortConfig.key !== key) {
      return <ChevronsUpDown className="w-4 h-4" />;
    }
    return sortConfig.direction === 'asc' 
      ? <ChevronUp className="w-4 h-4" />
      : <ChevronDown className="w-4 h-4" />;
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'Completado':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'En Proceso':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'Pendiente':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'Cancelado':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  return (
    <div className="rounded-md border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('cotizacion')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    COTIZACIÓN
                    {getSortIcon('cotizacion')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('nombre')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    NOMBRE
                    {getSortIcon('nombre')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('fechaAsamblea')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    FECHA DE ASAMBLEA
                    {getSortIcon('fechaAsamblea')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('fechaMandaHacer')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    FECHA EN QUE SE MANDA HACER
                    {getSortIcon('fechaMandaHacer')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('duracionAudio')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    DURACIÓN DEL AUDIO
                    {getSortIcon('duracionAudio')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('prestador')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    PRESTADOR
                    {getSortIcon('prestador')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('fechaEntregaEstimada')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    FECHA DE ENTREGA ESTIMADA
                    {getSortIcon('fechaEntregaEstimada')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('fechaEntregaPrestador')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    FECHA DE ENTREGA DEL PRESTADOR
                    {getSortIcon('fechaEntregaPrestador')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('estado')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    ESTADO
                    {getSortIcon('estado')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('subidoDrive')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    SUBIDO A DRIVE
                    {getSortIcon('subidoDrive')}
                  </div>
                </Button>
              </TableHead>
              <TableHead>
                <Button
                  variant="ghost"
                  onClick={() => onSort('fechaSubidaDrive')}
                  className="h-auto p-0 font-semibold hover:bg-transparent"
                >
                  <div className="flex items-center gap-1">
                    FECHA QUE SE SUBE AL DRIVE
                    {getSortIcon('fechaSubidaDrive')}
                  </div>
                </Button>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((acta) => (
              <TableRow key={acta.id}>
                <TableCell className="font-medium">{acta.cotizacion}</TableCell>
                <TableCell className="max-w-[200px] truncate" title={acta.nombre}>
                  {acta.nombre}
                </TableCell>
                <TableCell>{formatDate(acta.fechaAsamblea)}</TableCell>
                <TableCell>{formatDate(acta.fechaMandaHacer)}</TableCell>
                <TableCell>{acta.duracionAudio}</TableCell>
                <TableCell>{acta.prestador}</TableCell>
                <TableCell>{formatDate(acta.fechaEntregaEstimada)}</TableCell>
                <TableCell>
                  {acta.fechaEntregaPrestador ? formatDate(acta.fechaEntregaPrestador) : '-'}
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getEstadoColor(acta.estado)}`}>
                    {acta.estado}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    acta.subidoDrive 
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                      : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                  }`}>
                    {acta.subidoDrive ? 'Sí' : 'No'}
                  </span>
                </TableCell>
                <TableCell>
                  {acta.fechaSubidaDrive ? formatDate(acta.fechaSubidaDrive) : '-'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
} 