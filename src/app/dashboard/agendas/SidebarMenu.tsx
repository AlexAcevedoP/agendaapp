"use client";

import React from "react";
import { Lock, Loader2, GripVertical, Pencil, Check, Search, X, Type, RotateCcw, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useMenu, idsDeEntrada, type EntradaMenu } from "@/hooks/useMenu";
import type { AvisosMenu } from "@/hooks/useAvisosMenu";
import ContadorAvisos from "@/components/ContadorAvisos";
import { ALL_MODULES } from "@/config/modules";
import { getModuleIdFromName, ClaveMenu, ModuleNames } from "@/types/permissions";
import { MAX_NOMBRE_MODULO, limpiarNombreModulo } from "@/lib/nombres-modulos";
import { CLAVES_RENOMBRABLES, clavesConNombreRepetido, nombrePorDefecto } from "@/lib/menu";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface AgendasProps {
  onModuleChange: (moduleName: string) => void;
  activeModule: string;
  avisos: AvisosMenu;
  collapsed?: boolean;
  onExpand?: () => void;
}

const normalizeText = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const FIXED_BOTTOM: ClaveMenu = 'admin-panel';

const DESCRIPCION_MODULO = new Map(ALL_MODULES.map(m => [m.name, m.desc]));

export default function Agendas({ onModuleChange, activeModule, avisos, collapsed = false, onExpand }: AgendasProps) {
  const [hoveredModule, setHoveredModule] = React.useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = React.useState<{ top: number; left: number } | null>(null);
  const [editMode, setEditMode] = React.useState(false);
  const [renameMode, setRenameMode] = React.useState(false);
  const [nameDrafts, setNameDrafts] = React.useState<ModuleNames>({});
  const [savingNames, setSavingNames] = React.useState(false);
  const [renameError, setRenameError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [animateEntrance, setAnimateEntrance] = React.useState(true);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const focusSearchOnExpand = React.useRef(false);

  React.useEffect(() => {
    if (!collapsed && focusSearchOnExpand.current) {
      focusSearchOnExpand.current = false;
      searchInputRef.current?.focus();
    }
  }, [collapsed]);

  const {
    loading: permissionsLoading,
    isActive: userIsActive,
    error: permissionsError,
    sidebarOrder,
    saveSidebarOrder,
    isAdmin,
    getNombreMenu,
    saveModuleNames,
  } = usePermissions();
  const { entradas, destinoDe } = useMenu();

  const fixedBottom = entradas.filter(e => e.clave === FIXED_BOTTOM);

  const orderedReorderable = React.useMemo(() => {
    const reorderable = entradas.filter(e => e.clave !== FIXED_BOTTOM);
    const byLabel = (a: EntradaMenu, b: EntradaMenu) => a.nombre.localeCompare(b.nombre, 'es');
    if (!sidebarOrder || sidebarOrder.length === 0) {
      return reorderable.sort(byLabel);
    }
    const indexMap = new Map<string, number>(sidebarOrder.map((id, i) => [id, i]));
    const position = (entrada: EntradaMenu) =>
      Math.min(...idsDeEntrada(entrada).map(id => indexMap.get(id) ?? Number.MAX_SAFE_INTEGER));
    return reorderable.sort((a, b) => position(a) - position(b) || byLabel(a, b));
  }, [entradas, sidebarOrder]);

  const draftNames = React.useMemo(() => {
    const names: ModuleNames = {};
    for (const clave of CLAVES_RENOMBRABLES) {
      const draft = nameDrafts[clave];
      names[clave] = draft === undefined ? getNombreMenu(clave) : limpiarNombreModulo(draft) || nombrePorDefecto(clave);
    }
    return names;
  }, [nameDrafts, getNombreMenu]);

  const repeatedNameKeys = React.useMemo(
    () => (renameMode ? clavesConNombreRepetido(draftNames) : new Set<ClaveMenu>()),
    [renameMode, draftNames]
  );

  const searchTerms = normalizeText(search).split(/\s+/).filter(Boolean);
  const isSearching = searchTerms.length > 0;
  const matchesTerms = (text: string) => {
    const haystack = normalizeText(text);
    return searchTerms.every(term => haystack.includes(term));
  };
  const moduleText = (moduleName: string) => {
    const id = getModuleIdFromName(moduleName);
    return `${id ? getNombreMenu(id) : ''} ${moduleName} ${DESCRIPCION_MODULO.get(moduleName) ?? ''}`;
  };
  const searchTarget = (entrada: EntradaMenu): string | null => {
    if (!isSearching) return destinoDe(entrada);
    if (entrada.grupo) {
      const groupText = `${entrada.nombre} ${entrada.grupo.nombre}`;
      if (matchesTerms(groupText)) return destinoDe(entrada);
      return entrada.accesibles.find(name => matchesTerms(`${groupText} ${moduleText(name)}`)) ?? null;
    }
    return matchesTerms(`${entrada.nombre} ${entrada.miembros[0]} ${entrada.desc}`) ? destinoDe(entrada) : null;
  };
  const avisosDe = (entrada: EntradaMenu) =>
    entrada.accesibles.reduce((total, nombre) => total + (avisos[nombre] ?? 0), 0);
  const visibleReorderable = orderedReorderable.filter(e => searchTarget(e) !== null);
  const visibleBottom = fixedBottom.filter(e => searchTarget(e) !== null);
  const visibleCount = visibleReorderable.length + visibleBottom.length;

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setAnimateEntrance(false);
  };

  const handleModuleClick = (entrada: EntradaMenu) => {
    if (editMode || renameMode) return;
    const target = searchTarget(entrada) ?? destinoDe(entrada);
    setSearch("");
    onModuleChange(target);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const first = [...visibleReorderable, ...visibleBottom][0];
      if (isSearching && first) {
        e.preventDefault();
        handleModuleClick(first);
        searchInputRef.current?.blur();
      }
    } else if (e.key === "Escape") {
      if (search) {
        e.preventDefault();
        setSearch("");
      } else {
        searchInputRef.current?.blur();
      }
    }
  };

  const handleToggleEditMode = () => {
    setSearch("");
    setEditMode(v => !v);
  };

  const handleStartRename = () => {
    const drafts: ModuleNames = {};
    for (const clave of CLAVES_RENOMBRABLES) {
      drafts[clave] = getNombreMenu(clave);
    }
    setSearch("");
    setEditMode(false);
    setRenameError(null);
    setNameDrafts(drafts);
    setRenameMode(true);
  };

  const handleCancelRename = () => {
    setRenameMode(false);
    setRenameError(null);
  };

  const handleSaveNames = async () => {
    if (savingNames || repeatedNameKeys.size > 0) return;
    const changes: ModuleNames = {};
    for (const [clave, draft] of Object.entries(nameDrafts) as [ClaveMenu, string][]) {
      const name = limpiarNombreModulo(draft) || nombrePorDefecto(clave);
      if (name !== getNombreMenu(clave)) changes[clave] = name;
    }
    if (Object.keys(changes).length === 0) {
      handleCancelRename();
      return;
    }
    setSavingNames(true);
    setRenameError(null);
    try {
      await saveModuleNames(changes);
      setRenameMode(false);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : "No se pudieron guardar los nombres");
    } finally {
      setSavingNames(false);
    }
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveNames();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancelRename();
    }
  };

  const renderNameInput = (clave: ClaveMenu, compact = false) => {
    const value = nameDrafts[clave] ?? "";
    const original = nombrePorDefecto(clave);
    const finalName = limpiarNombreModulo(value) || original;
    const renamed = finalName !== original;
    return (
      <div key={clave} className="min-w-0">
        <div className="flex items-center gap-1 pointer-coarse:gap-3">
          <Input
            type="text"
            value={value}
            onChange={(e) => setNameDrafts(prev => ({ ...prev, [clave]: e.target.value }))}
            onKeyDown={handleNameKeyDown}
            maxLength={MAX_NOMBRE_MODULO}
            placeholder={original}
            disabled={savingNames}
            aria-label={compact ? `Nombre de la pestaña ${original}` : `Nombre del módulo ${original}`}
            aria-invalid={repeatedNameKeys.has(clave) || undefined}
            autoComplete="off"
            className={`${compact ? 'h-7 text-xs' : 'h-8'} px-2 font-medium bg-card pointer-coarse:h-11`}
          />
          {renamed && (
            <button
              type="button"
              onClick={() => setNameDrafts(prev => ({ ...prev, [clave]: original }))}
              disabled={savingNames}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex-shrink-0 area-tactil"
              title={`Volver a "${original}"`}
              aria-label={`Volver al nombre original de ${original}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {renamed && (
          <p className="mt-1 text-xs text-muted-foreground truncate">Original: {original}</p>
        )}
      </div>
    );
  };

  const renderNameField = (entrada: EntradaMenu) => {
    if (!renameMode) return null;
    const tabs = entrada.grupo?.pestanas ? entrada.grupo.modulos : [];
    return (
      <div className="flex-1 min-w-0 space-y-2">
        {renderNameInput(entrada.clave)}
        {tabs.length > 0 && (
          <div className="space-y-1.5 border-l-2 border-border pl-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Pestañas</p>
            {tabs.map(id => renderNameInput(id, true))}
          </div>
        )}
      </div>
    );
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLElement>, moduleName: string) => {
    if (!collapsed) return;
    if (!window.matchMedia("(hover: hover)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltipPos({
      top: rect.top + rect.height / 2,
      left: rect.right + 10
    });
    setHoveredModule(moduleName);
  };

  const handleMouseLeave = () => {
    setHoveredModule(null);
    setTooltipPos(null);
  };

  const handleExpandSearch = () => {
    handleMouseLeave();
    focusSearchOnExpand.current = true;
    onExpand?.();
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const currentKeys = orderedReorderable.map(e => e.clave);
    const oldIndex = currentKeys.indexOf(active.id as ClaveMenu);
    const newIndex = currentKeys.indexOf(over.id as ClaveMenu);
    if (oldIndex < 0 || newIndex < 0) return;
    const newOrder = arrayMove(orderedReorderable, oldIndex, newIndex).flatMap(idsDeEntrada);
    saveSidebarOrder(newOrder);
  };

  if (permissionsLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <Loader2 className="w-6 h-6 text-primary animate-spin mb-2" />
        <p className="text-xs text-muted-foreground">Cargando permisos...</p>
      </div>
    );
  }

  if (!userIsActive && permissionsError) {
    return (
      <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
        <Lock className="w-6 h-6 text-destructive mx-auto mb-2" />
        <p className="text-xs text-muted-foreground">{permissionsError}</p>
      </div>
    );
  }

  const renderFixedItem = (entrada: EntradaMenu, indexForAnim: number) => {
    const IconComponent = entrada.icon;
    const isActive = entrada.miembros.includes(activeModule);
    const delay = (indexForAnim + 1) * 0.08;
    const label = entrada.nombre;
    const nameField = renderNameField(entrada);
    const editingName = renameMode && !collapsed;
    return (
      <li
        key={`fixed-${entrada.clave}`}
        className={`group relative ${renameMode ? 'cursor-default' : 'cursor-pointer'} rounded-[14px] border ${isActive ? 'border-primary/50 bg-primary/10' : 'border-border bg-card'} ${collapsed ? 'p-2.5' : 'p-3.5'} sidebar-item transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] ${renameMode ? '' : 'hover:-translate-y-[6px] hover:scale-[1.01]'}`}
        style={animateEntrance ? { animation: 'fadeInUp 0.6s ease forwards', animationDelay: `${delay}s`, opacity: 0 } : undefined}
        onClick={() => handleModuleClick(entrada)}
        onMouseEnter={(e) => handleMouseEnter(e, label)}
        onMouseLeave={handleMouseLeave}
      >
        <span className={`absolute top-0 left-0 h-full w-[4px] origin-top rounded-l-[14px] ${isActive ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'} transition-transform duration-300 ease-in-out bg-primary`} />
        <div className={`flex ${editingName ? 'items-start' : 'items-center'} ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          <div className={editingName ? "relative mt-1.5" : "relative"}>
            <IconComponent className={`w-5 h-5 ${isActive ? 'text-foreground' : 'text-muted-foreground'} transition-colors`} />
          </div>
          {!collapsed && (nameField ?? (
            <span className={`text-sm font-medium flex-1 ${isActive ? 'text-foreground' : 'text-foreground'}`}>
              {label}
            </span>
          ))}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {entradas.length > 1 && (
        collapsed ? (
          onExpand && (
            <button
              type="button"
              onClick={handleExpandSearch}
              onMouseEnter={(e) => handleMouseEnter(e, 'Buscar módulo')}
              onMouseLeave={handleMouseLeave}
              className="w-full flex justify-center p-2.5 rounded-[14px] border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer area-tactil"
              aria-label="Buscar módulo"
            >
              <Search className="w-5 h-5" />
            </button>
          )
        ) : (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              disabled={editMode || renameMode}
              placeholder={editMode ? "Termina de reorganizar para buscar" : renameMode ? "Termina de renombrar para buscar" : "Buscar módulo..."}
              aria-label="Buscar módulo"
              autoComplete="off"
              className="pl-9 pr-8 bg-card pointer-coarse:h-11 pointer-coarse:pr-11"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer area-tactil"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )
      )}

      {!collapsed && orderedReorderable.length > 1 && (
        <div className={renameMode || (isAdmin && !editMode) ? "flex justify-end gap-2" : "flex justify-end gap-2 pointer-coarse:hidden"}>
          {renameMode ? (
            <>
              <button
                type="button"
                onClick={handleCancelRename}
                disabled={savingNames}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors bg-card text-muted-foreground border-border hover:bg-muted cursor-pointer disabled:opacity-50 area-tactil"
                title="Descartar los cambios"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveNames}
                disabled={savingNames || repeatedNameKeys.size > 0}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors bg-primary text-primary-foreground border-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed area-tactil"
                title="Guardar los nombres para todos los usuarios"
              >
                {savingNames ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Guardar
              </button>
            </>
          ) : (
            <>
              {isAdmin && !editMode && (
                <button
                  type="button"
                  onClick={handleStartRename}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors bg-card text-muted-foreground border-border hover:bg-muted cursor-pointer area-tactil"
                  title="Cambiar el nombre de los módulos para todos los usuarios"
                >
                  <Type className="w-3.5 h-3.5" />
                  Renombrar
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleEditMode}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors pointer-coarse:hidden ${editMode ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:bg-muted'}`}
                title={editMode ? 'Terminar de reorganizar' : 'Reorganizar menú'}
              >
                {editMode ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Listo
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    Reorganizar
                  </>
                )}
              </button>
            </>
          )}
        </div>
      )}

      {renameMode && !collapsed && (
        <div className="space-y-2">
          <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
            <Users className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-primary" />
            <span>Los nombres que guardes los verán todos los usuarios. Los enlaces y permisos de cada módulo no cambian.</span>
          </div>
          {repeatedNameKeys.size > 0 && (
            <p className="text-xs text-destructive">Dos módulos, o dos pestañas del mismo módulo, no pueden llamarse igual.</p>
          )}
          {renameError && (
            <p className="text-xs text-destructive">{renameError}</p>
          )}
        </div>
      )}

      <ul className={`space-y-2 ${collapsed ? "px-0" : ""}`}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={visibleReorderable.map(e => e.clave)}
            strategy={verticalListSortingStrategy}
          >
            {visibleReorderable.map((entrada, index) => (
              <SortableModuleItem
                key={entrada.clave}
                entrada={entrada}
                index={index}
                activeModule={activeModule}
                avisos={avisosDe(entrada)}
                collapsed={collapsed}
                editMode={editMode}
                renaming={renameMode}
                nameField={renderNameField(entrada)}
                animate={animateEntrance}
                onClick={handleModuleClick}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              />
            ))}
          </SortableContext>
        </DndContext>

        {visibleBottom.map((e, i) => renderFixedItem(e, i + visibleReorderable.length))}
      </ul>

      {isSearching && visibleCount === 0 && (
        <p className="text-xs text-muted-foreground text-center py-4">
          No se encontraron módulos para &quot;{search.trim()}&quot;
        </p>
      )}

      {collapsed && hoveredModule && tooltipPos && (
        <PortalTooltip top={tooltipPos.top} left={tooltipPos.left}>
          {hoveredModule}
        </PortalTooltip>
      )}

      <style jsx global>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        .sidebar-item { box-shadow: 0 10px 30px rgba(0,0,0,0.06); }
        @media (hover: hover) { .sidebar-item:hover { box-shadow: 0 20px 50px rgba(0,0,0,0.12); } }
      `}</style>
    </div>
  );
}

interface SortableModuleItemProps {
  entrada: EntradaMenu;
  index: number;
  activeModule: string;
  avisos: number;
  collapsed: boolean;
  editMode: boolean;
  renaming: boolean;
  nameField: React.ReactNode;
  animate: boolean;
  onClick: (entrada: EntradaMenu) => void;
  onMouseEnter: (e: React.MouseEvent<HTMLLIElement>, name: string) => void;
  onMouseLeave: () => void;
}

function SortableModuleItem({
  entrada,
  index,
  activeModule,
  avisos,
  collapsed,
  editMode,
  renaming,
  nameField,
  animate,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: SortableModuleItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: entrada.clave, disabled: !editMode });

  const IconComponent = entrada.icon;
  const isActive = entrada.miembros.includes(activeModule);
  const label = entrada.nombre;
  const delay = (index + 1) * 0.08;
  const editingName = renaming && !collapsed;

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    animation: isDragging || !animate ? undefined : 'fadeInUp 0.6s ease forwards',
    animationDelay: animate ? `${delay}s` : undefined,
    opacity: isDragging ? 0.6 : animate ? 0 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`group relative ${editMode ? 'cursor-grab active:cursor-grabbing' : renaming ? 'cursor-default' : 'cursor-pointer'} rounded-[14px] border ${isActive ? 'border-primary/50 bg-primary/10' : 'border-border bg-card'} ${collapsed ? 'p-2.5' : 'p-3.5'} sidebar-item transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] ${editMode || renaming ? '' : 'hover:-translate-y-[6px] hover:scale-[1.01]'}`}
      onClick={() => onClick(entrada)}
      onMouseEnter={(e) => onMouseEnter(e, label)}
      onMouseLeave={onMouseLeave}
      {...(editMode ? attributes : {})}
      {...(editMode ? listeners : {})}
    >
      <span className={`absolute top-0 left-0 h-full w-[4px] origin-top rounded-l-[14px] ${isActive ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'} transition-transform duration-300 ease-in-out bg-primary`} />
      <div className={`flex ${editingName ? 'items-start' : 'items-center'} ${collapsed ? 'justify-center' : 'space-x-3'}`}>
        {editMode && !collapsed && (
          <GripVertical className="w-4 h-4 text-muted-foreground/70" />
        )}
        <div className={editingName ? "relative mt-1.5" : "relative"}>
          <IconComponent className={`w-5 h-5 ${isActive ? 'text-foreground' : 'text-muted-foreground'} transition-colors`} />
          {collapsed && <ContadorAvisos cantidad={avisos} compacto className="absolute -top-1.5 -right-1.5" />}
        </div>
        {!collapsed && (nameField ?? (
          <span className={`text-sm font-medium flex-1 ${isActive ? 'text-foreground' : 'text-foreground'}`}>
            {label}
          </span>
        ))}
        {!collapsed && !nameField && <ContadorAvisos cantidad={avisos} />}
      </div>
    </li>
  );
}

import { createPortal } from "react-dom";

function PortalTooltip({ children, top, left }: { children: React.ReactNode; top: number; left: number }) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed z-50 px-3 py-1.5 text-sm font-medium text-popover-foreground bg-popover rounded-md shadow-md border border-border animate-in fade-in zoom-in-95 duration-200"
      style={{
        top: top,
        left: left,
        transform: 'translateY(-50%)',
        pointerEvents: 'none'
      }}
    >
      {children}
    </div>,
    document.body
  );
}
