"use client";

import React, { useState, useRef, useEffect } from "react";
import { Camera, Pencil, Save, X, Loader2 } from "lucide-react";
import { storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { usePermissions } from "@/contexts/PermissionsContext";
import { ThemeToggle } from "@/components/theme-toggle";
import LogoutButton from "@/components/LogoutButton";

interface UserProfilePopoverProps {
  userEmail: string;
  userName: string;
  photoURL?: string | null;
}

export default function UserProfilePopover({ userEmail, userName, photoURL }: UserProfilePopoverProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(userName);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);
  const { userPermission, refreshPermissions } = usePermissions();

  useEffect(() => {
    setName(userName);
  }, [userName]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        handleClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    setEditing(false);
    setPreviewFile(null);
    setError("");
    setName(userName);
  };

  const handleSave = async () => {
    if (!userPermission?.id) return;

    try {
      setSaving(true);
      setError("");

      let newPhotoURL = photoURL || null;

      if (previewFile) {
        const fileExt = previewFile.name.split(".").pop();
        const path = `user-photos/${userEmail.toLowerCase().trim()}.${fileExt}`;
        const storageRef = ref(storage, path);
        await uploadBytes(storageRef, previewFile);
        newPhotoURL = await getDownloadURL(storageRef);
      }

      const response = await fetch("/api/permissions/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userPermission.id,
          displayName: name.trim() || null,
          photoURL: newPhotoURL,
          updatedBy: userEmail,
          targetEmail: userEmail,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Error al guardar");
      }

      await refreshPermissions();
      setPreviewFile(null);
      setEditing(false);
    } catch (err: any) {
      setError(err.message || "Error al guardar cambios");
    } finally {
      setSaving(false);
    }
  };

  const currentPhoto = previewFile ? URL.createObjectURL(previewFile) : photoURL;
  const initial = (name || userEmail)?.charAt(0).toUpperCase() || "U";

  return (
    <div className="relative" ref={popoverRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity area-tactil"
      >
        {currentPhoto ? (
          <img src={currentPhoto} alt="Perfil" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
        ) : (
          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-primary-foreground font-semibold text-xs">{initial}</span>
          </div>
        )}
        <div className="hidden md:flex flex-col min-w-0 text-left">
          <span className="text-sm font-medium text-foreground truncate max-w-[160px]">
            {userName || "Usuario"}
          </span>
          <span className="text-[11px] text-muted-foreground truncate max-w-[160px]">
            {userEmail}
          </span>
        </div>
      </button>

      {open && (
        <div className="absolute right-0 top-12 w-80 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden cajon:fixed cajon:right-2 cajon:top-[4.5rem] cajon:max-h-[calc(100dvh-5rem)] cajon:overflow-y-auto movil:left-2 movil:w-auto">
          <div className="p-5 flex flex-col items-center gap-3 bg-muted/30">
            <div className="relative group">
              {currentPhoto ? (
                <img src={currentPhoto} alt="Perfil" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
              ) : (
                <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-primary-foreground font-bold text-2xl">{initial}</span>
                </div>
              )}
              {editing && (
                <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity pointer-coarse:opacity-100">
                  <Camera className="w-6 h-6 text-white" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setPreviewFile(file);
                    }}
                  />
                </label>
              )}
            </div>

            {editing ? (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-center text-sm font-medium bg-background border border-border rounded-lg px-3 py-1.5 w-full focus:outline-none focus:ring-2 focus:ring-primary/50"
                placeholder="Tu nombre"
                autoFocus
              />
            ) : (
              <>
                <p className="text-sm font-semibold text-foreground">{userName || "Sin nombre"}</p>
                <p className="text-xs text-muted-foreground">{userEmail}</p>
              </>
            )}
          </div>

          {error && (
            <div className="mx-4 mt-3 bg-destructive/10 border border-destructive/20 rounded-lg p-2 text-xs text-destructive text-center">
              {error}
            </div>
          )}

          <div className="p-4 flex justify-center gap-2">
            {editing ? (
              <>
                <button
                  onClick={handleClose}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors cursor-pointer area-tactil"
                >
                  <X className="w-4 h-4" />
                  Cancelar
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50 area-tactil"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </>
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors cursor-pointer area-tactil"
              >
                <Pencil className="w-4 h-4" />
                Editar perfil
              </button>
            )}
          </div>

          <div className="hidden movil:block border-t border-border p-2">
            <ThemeToggle conTexto />
            <LogoutButton conTexto />
          </div>
        </div>
      )}
    </div>
  );
}
