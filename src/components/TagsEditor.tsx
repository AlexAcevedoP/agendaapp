"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { X, Tag as TagIcon, Loader2, Pencil } from "lucide-react";
import { usePermissionsOpcional } from "@/contexts/PermissionsContext";
import { useTagsServicio } from "@/hooks/useTagsServicio";
import { colorTexto, normalizarCodigo } from "@/lib/tags-servicio";
import EditarTagsModal from "./EditarTagsModal";

interface TagsEditorProps {
  currentTags: string;
  cotizacionId: string;
  onTagsUpdated?: (newTags: string[]) => void;
}

export default function TagsEditor({ currentTags, cotizacionId, onTagsUpdated }: TagsEditorProps) {
  const [tags, setTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [editandoTags, setEditandoTags] = useState(false);
  const { tags: catalogo, cargado, error: errorCatalogo } = useTagsServicio();
  const puedeEditarTags = !!usePermissionsOpcional()?.hasModuleAccess("agendas-asesorias");
  const tagsActuales = useRef(tags);
  tagsActuales.current = tags;

  useEffect(() => {
    setTags((currentTags || "").split(/[,;]/).map(tag => tag.trim()).filter(tag => tag.length > 0));
  }, [currentTags]);

  const porCodigo = useMemo(() => new Map(catalogo.map(t => [normalizarCodigo(t.value), t])), [catalogo]);
  const asignados = useMemo(() => new Set(tags.map(normalizarCodigo)), [tags]);

  const addTag = (tagValue: string) => {
    if (tagValue && !asignados.has(normalizarCodigo(tagValue))) {
      saveTags([...tags, tagValue]);
    }
  };

  const removeTag = (tagToRemove: string) => {
    saveTags(tags.filter(tag => tag !== tagToRemove));
  };

  const saveTags = async (tagsToSave: string[]) => {
    const anteriores = tags;
    setTags(tagsToSave);
    setSaving(true);
    setErrorGuardar(null);
    try {
      const response = await fetch(`/api/agendas-asesorias/tags/${cotizacionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tags: tagsToSave }),
      });

      const result = await response.json();

      if (!response.ok || result.error) {
        throw new Error(result.message || 'Error saving tags');
      }
      onTagsUpdated?.(tagsToSave);
    } catch (err) {
      console.error('Error saving tags:', err);
      setTags(anteriores);
      setErrorGuardar('No se pudieron guardar los tags. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const quitarEliminado = (valor: string) => {
    const codigo = normalizarCodigo(valor);
    const quedan = tagsActuales.current.filter(tag => normalizarCodigo(tag) !== codigo);
    if (quedan.length !== tagsActuales.current.length) {
      setTags(quedan);
      onTagsUpdated?.(quedan);
    }
  };

  if (!cargado && !errorCatalogo) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Cargando tags disponibles...
      </div>
    );
  }

  const disponibles = catalogo.filter(tag => !asignados.has(normalizarCodigo(tag.value)));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <TagIcon className="w-4 h-4" />
        <h4 className="font-medium">Tags del Servicio</h4>
        {saving && (
          <span className="text-xs text-green-600 flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            Guardando...
          </span>
        )}
        {puedeEditarTags && (
          <button
            type="button"
            onClick={() => setEditandoTags(true)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
          >
            <Pencil className="w-3.5 h-3.5" />
            Editar tags
          </button>
        )}
      </div>

      {errorGuardar && <p className="text-sm text-red-600">{errorGuardar}</p>}

      <div className="space-y-2">
        <div className="text-sm text-gray-600">
          {tags.length > 0 ? 'Tags actuales:' : 'No hay tags asignados. Agrega algunos abajo:'}
        </div>
        <div className="flex flex-wrap gap-2 pointer-coarse:gap-x-3 pointer-coarse:gap-y-4">
          {tags.map((tag, index) => {
            const tagInfo = porCodigo.get(normalizarCodigo(tag));

            return (
              <span
                key={index}
                className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs font-semibold ${tagInfo ? '' : 'bg-muted text-foreground/80'}`}
                style={tagInfo ? { backgroundColor: tagInfo.color, color: colorTexto(tagInfo.color) } : undefined}
              >
                {tagInfo ? tagInfo.label : tag}
                <button
                  onClick={() => removeTag(tag)}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/15 cursor-pointer area-tactil"
                  title="Eliminar tag"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
          {tags.length === 0 && (
            <span className="text-sm text-gray-400 italic">Sin tags asignados</span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm text-gray-600">Tags disponibles:</div>
        {errorCatalogo && !cargado ? (
          <p className="text-sm text-red-600">No se pudieron cargar los tags disponibles.</p>
        ) : (
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 border rounded bg-gray-50 pointer-coarse:max-h-56">
            {disponibles.map((tag) => (
              <button
                key={tag.id}
                onClick={() => addTag(tag.value)}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs bg-white text-gray-800 border border-gray-200 rounded hover:bg-gray-100 hover:border-gray-300 transition-colors cursor-pointer pointer-coarse:min-h-11"
                title={tag.label}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
                {tag.label}
              </button>
            ))}
            {disponibles.length === 0 && (
              <span className="text-sm text-gray-400 italic">Todos los tags están asignados</span>
            )}
          </div>
        )}
      </div>

      {puedeEditarTags && (
        <EditarTagsModal
          abierto={editandoTags}
          onCerrar={() => setEditandoTags(false)}
          onEliminado={quitarEliminado}
        />
      )}
    </div>
  );
}
