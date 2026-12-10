import {
  Cable,
  Copy,
  Headphones,
  Monitor,
  ShoppingCart,
  Video,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import type { TipoActivo } from '../types/unidades';

export const TIPO_ACTIVO_ICONS: Record<TipoActivo, LucideIcon> = {
  bafle_tripode: Volume2,
  canasta_sonido: ShoppingCart,
  pantalla_tripode: Monitor,
  videobeam: Video,
  proyeccion_doble: Copy,
  solo_grabacion: Headphones,
  tula_cables: Cable,
};
