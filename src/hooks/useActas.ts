import { useState, useMemo } from 'react';
import { Acta, ActaFilters, SortConfig, PaginationConfig } from '@/types/actas';
import { actasData } from '@/lib/actas-data';

export function useActas() {
  const [filters, setFilters] = useState<ActaFilters>({
    search: '',
    estado: '',
    prestador: '',
  });
  
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'fechaAsamblea',
    direction: 'desc',
  });
  
  const [pagination, setPagination] = useState<PaginationConfig>({
    currentPage: 1,
    pageSize: 10,
    totalItems: actasData.length,
  });

  const filteredData = useMemo(() => {
    let filtered = actasData;

    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(
        acta => 
          acta.nombre.toLowerCase().includes(searchLower) ||
          acta.estado.toLowerCase().includes(searchLower) ||
          acta.cotizacion.toLowerCase().includes(searchLower)
      );
    }

    if (filters.estado) {
      filtered = filtered.filter(acta => acta.estado === filters.estado);
    }

    if (filters.prestador) {
      filtered = filtered.filter(acta => acta.prestador === filters.prestador);
    }

    return filtered;
  }, [filters]);

  const sortedData = useMemo(() => {
    const sorted = [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      if (aValue instanceof Date && bValue instanceof Date) {
        return sortConfig.direction === 'asc' 
          ? aValue.getTime() - bValue.getTime()
          : bValue.getTime() - aValue.getTime();
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortConfig.direction === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (typeof aValue === 'boolean' && typeof bValue === 'boolean') {
        return sortConfig.direction === 'asc'
          ? Number(aValue) - Number(bValue)
          : Number(bValue) - Number(aValue);
      }

      return 0;
    });

    return sorted;
  }, [filteredData, sortConfig]);

  const paginatedData = useMemo(() => {
    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = startIndex + pagination.pageSize;
    return sortedData.slice(startIndex, endIndex);
  }, [sortedData, pagination]);

  const updatePagination = (newPage: number) => {
    setPagination(prev => ({
      ...prev,
      currentPage: newPage,
      totalItems: filteredData.length,
    }));
  };

  const handleSort = (key: keyof Acta) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handleFilterChange = (newFilters: Partial<ActaFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  return {
    data: paginatedData,
    filters,
    sortConfig,
    pagination,
    totalItems: filteredData.length,
    handleSort,
    handleFilterChange,
    updatePagination,
  };
} 