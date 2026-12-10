"use client";

import React, { useState, useEffect, useRef, useCallback, useDeferredValue, useMemo } from "react";
import { createPortal } from "react-dom";
import { Search, ChevronDown } from "lucide-react";

const MAX_RESULTADOS_VISIBLES = 50;

interface ProductDropdownPortalProps {
  itemId: string;
  currentValue: string;
  onSelect: (producto: any) => void;
  productosServicios: any[];
  formatCurrency: (amount: string) => string;
  loading?: boolean;
}

export function ProductDropdownPortal({
  itemId,
  currentValue,
  onSelect,
  productosServicios,
  formatCurrency,
  loading = false
}: ProductDropdownPortalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const dropdownHeight = 300;
      const margin = 8;

      const spaceBelow = viewportHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;

      let top;

      if (spaceBelow < dropdownHeight && spaceAbove > dropdownHeight) {
        top = rect.top - dropdownHeight;
      } else {
        top = rect.bottom + margin;
      }

      setPosition({ top, left: rect.left, width: rect.width });
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleScroll = () => updatePosition();
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);

    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
          triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const busquedaDiferida = useDeferredValue(search);

  const { visibles, ocultos } = useMemo(() => {
    const termino = busquedaDiferida.trim().toLowerCase();
    const coincidencias = termino
      ? productosServicios.filter((producto) =>
          String(producto.nombre || "").toLowerCase().includes(termino)
        )
      : productosServicios;

    return {
      visibles: coincidencias.slice(0, MAX_RESULTADOS_VISIBLES),
      ocultos: Math.max(coincidencias.length - MAX_RESULTADOS_VISIBLES, 0),
    };
  }, [productosServicios, busquedaDiferida]);

  const handleSelect = (producto: any) => {
    onSelect(producto);
    setIsOpen(false);
    setSearch("");
  };

  const dropdownContent = isOpen ? (
    <div
      ref={dropdownRef}
      className="fixed bg-white border border-gray-200 rounded-lg shadow-xl z-[9999] overflow-hidden hoja:left-2! hoja:right-2! hoja:w-auto! hoja:landscape:top-2!"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: `${Math.max(position.width, 250)}px`,
        maxHeight: '300px'
      }}
    >
      <div className="p-2 border-b border-gray-100 bg-gray-50">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-2 py-1.5 text-sm border border-gray-200 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            onClick={(e) => e.stopPropagation()}
            autoFocus={typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches}
          />
        </div>
      </div>

      <div className="max-h-48 overflow-y-auto">
        {loading ? (
          <div className="p-3 text-sm text-gray-500 text-center">
            Cargando productos...
          </div>
        ) : visibles.length === 0 ? (
          <div className="p-3 text-sm text-gray-500 text-center">
            No se encontraron productos
          </div>
        ) : (
          <>
            {visibles.map((producto) => (
              <div
                key={producto.id}
                className="p-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors duration-150"
                onClick={() => handleSelect(producto)}
              >
                <div className="font-medium text-sm text-gray-900 truncate">{producto.nombre}</div>
                <div className="text-xs text-gray-500 truncate mt-0.5">{producto.descripcion}</div>
                <div className="text-xs text-green-600 font-medium mt-0.5">{formatCurrency(producto.precio)}</div>
              </div>
            ))}
            {ocultos > 0 && (
              <div className="p-2 text-xs text-gray-500 text-center bg-gray-50">
                y {ocultos} más — escriba para afinar la búsqueda
              </div>
            )}
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <div ref={triggerRef} className="relative w-full">
        <div
          className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-gray-50 min-h-[40px] pointer-coarse:min-h-11"
          onClick={() => setIsOpen(!isOpen)}
        >
          <span className="text-sm truncate flex-1">
            {currentValue || "Seleccionar producto/servicio..."}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {dropdownContent && createPortal(dropdownContent, document.body)}
    </>
  );
}
