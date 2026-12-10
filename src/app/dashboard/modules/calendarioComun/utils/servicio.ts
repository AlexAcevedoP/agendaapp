import { FileText, Handshake, Tag, Wrench } from "lucide-react";

export function serviceBg(serviceType?: string) {
  const s = (serviceType || '').toLowerCase();
  if (s.includes('reseller')) return 'bg-sky-200/80 dark:bg-sky-900/40';
  if (s.includes('alquiler')) return 'bg-stone-200/80 dark:bg-stone-900/40';
  if (s.includes('servicio')) return 'bg-orange-200/80 dark:bg-orange-900/40';
  return 'bg-muted';
}

export function serviceBorderClass(serviceType?: string) {
  const s = (serviceType || '').toLowerCase();
  if (s.includes('reseller')) return 'border-teal-400';
  if (s.includes('alquiler')) return 'border-stone-400';
  if (s.includes('servicio')) return 'border-orange-500';
  return 'border-foreground/20';
}

export function serviceAccentBg(serviceType?: string) {
  const s = (serviceType || '').toLowerCase();
  if (s.includes('reseller')) return 'bg-teal-400';
  if (s.includes('alquiler')) return 'bg-stone-500';
  if (s.includes('servicio')) return 'bg-orange-500';
  return 'bg-foreground/20';
}

export function serviceIcon(serviceType?: string) {
  const s = (serviceType || '').toLowerCase();
  if (s.includes('reseller')) return { Icon: Handshake, className: 'text-teal-700 dark:text-teal-300' };
  if (s.includes('alquiler')) return { Icon: FileText, className: 'text-stone-700 dark:text-stone-300' };
  if (s.includes('servicio')) return { Icon: Wrench, className: 'text-orange-700 dark:text-orange-300' };
  return { Icon: Tag, className: 'text-foreground' };
}
