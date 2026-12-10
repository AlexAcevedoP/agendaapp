"use client";

import React from "react";
import {
  Angry, Award, Banknote, Briefcase, Building2, Calendar, Camera, CircleHelp, Clock, FileText, Frown, HandHelping,
  Hash, Heart, HeartHandshake, Info, Lightbulb, ListChecks, Mail, MapPin, Megaphone, MessageSquare,
  MessageSquareWarning, MessagesSquare, PartyPopper, PenLine, Phone, Pin, ShieldAlert, Siren, Star, ThumbsDown,
  ThumbsUp, TriangleAlert, Truck, UserRound, Users, Wrench,
  type LucideIcon,
} from "lucide-react";
import { ICONO_POR_DEFECTO, esIconoPqrs, type IconoPqrs as NombreIcono } from "@/lib/pqrs/iconos";

export const COMPONENTES_ICONO: Record<NombreIcono, LucideIcon> = {
  frown: Frown,
  angry: Angry,
  "message-square-warning": MessageSquareWarning,
  lightbulb: Lightbulb,
  "party-popper": PartyPopper,
  award: Award,
  heart: Heart,
  "heart-handshake": HeartHandshake,
  star: Star,
  "thumbs-up": ThumbsUp,
  "thumbs-down": ThumbsDown,
  megaphone: Megaphone,
  "hand-helping": HandHelping,
  "shield-alert": ShieldAlert,
  "messages-square": MessagesSquare,
  "message-square": MessageSquare,
  "circle-help": CircleHelp,
  info: Info,
  "map-pin": MapPin,
  users: Users,
  "user-round": UserRound,
  "building-2": Building2,
  briefcase: Briefcase,
  "pen-line": PenLine,
  "file-text": FileText,
  "triangle-alert": TriangleAlert,
  siren: Siren,
  mail: Mail,
  phone: Phone,
  calendar: Calendar,
  clock: Clock,
  hash: Hash,
  "list-checks": ListChecks,
  truck: Truck,
  wrench: Wrench,
  banknote: Banknote,
  camera: Camera,
  pin: Pin,
};

export default function IconoPqrs({
  nombre,
  className = "h-4 w-4",
  ...props
}: { nombre: string | null | undefined; className?: string } & Omit<React.SVGProps<SVGSVGElement>, "ref">) {
  const Componente = COMPONENTES_ICONO[esIconoPqrs(nombre) ? nombre : ICONO_POR_DEFECTO];
  return <Componente className={className} aria-hidden {...props} />;
}
