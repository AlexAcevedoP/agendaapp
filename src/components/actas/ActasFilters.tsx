"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter } from "lucide-react";
import { ActaFilters } from "@/types/actas";
import { prestadores, estados } from "@/lib/actas-data";

interface ActasFiltersProps {
  filters: ActaFilters;
  onFilterChange: (filters: Partial<ActaFilters>) => void;
}

export default function ActasFilters({ filters, onFilterChange }: ActasFiltersProps) {
  return (
    <div className="space-y-4 p-4 bg-card border border-border rounded-lg">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Filter className="w-4 h-4" />
        Filtros
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Buscar por nombre, estado o cotización..."
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value })}
            className="pl-10"
          />
        </div>

        <Select value={filters.estado} onValueChange={(value) => onFilterChange({ estado: value })}>
          <SelectTrigger>
            <SelectValue placeholder="Filtrar por estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos los estados</SelectItem>
            {estados.map((estado) => (
              <SelectItem key={estado} value={estado}>
                {estado}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.prestador} onValueChange={(value) => onFilterChange({ prestador: value })}>
          <SelectTrigger>
            <SelectValue placeholder="Filtrar por prestador" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos los prestadores</SelectItem>
            {prestadores.map((prestador) => (
              <SelectItem key={prestador} value={prestador}>
                {prestador}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
} 