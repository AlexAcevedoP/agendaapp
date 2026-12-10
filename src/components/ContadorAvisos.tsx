export default function ContadorAvisos({
  cantidad,
  compacto = false,
  className = "",
}: {
  cantidad: number;
  compacto?: boolean;
  className?: string;
}) {
  if (cantidad <= 0) return null;
  return (
    <span
      className={`inline-flex flex-shrink-0 items-center justify-center rounded-full bg-red-600 text-white text-[10px] leading-none font-semibold pointer-events-none ${compacto ? "min-w-4 h-4 px-1" : "min-w-5 h-5 px-1.5"} ${className}`}
    >
      {cantidad > 99 ? "99+" : cantidad}
    </span>
  );
}
