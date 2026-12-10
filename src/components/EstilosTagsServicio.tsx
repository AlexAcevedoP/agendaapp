"use client";

import { useMemo } from "react";
import { useTagsServicio } from "@/hooks/useTagsServicio";
import { cssTagsPersonalizados } from "@/lib/tags-servicio";

export default function EstilosTagsServicio() {
  const { tags } = useTagsServicio();
  const css = useMemo(() => cssTagsPersonalizados(tags), [tags]);
  return css ? <style data-tags-servicio="">{css}</style> : null;
}
