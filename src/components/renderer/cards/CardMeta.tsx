// Línea "SECCIÓN · fecha" de las tarjetas de la home (ver cardSkin.ts).
import { formatDate } from "./flexibleCardShared";

interface MetaProps {
  // Volanta si la nota la tiene; si no, el nombre de la sección.
  label?: string | null;
  color: string;
  date?: string | null;
  className?: string;
}

// "SECCIÓN · 4/12/2026", como en la tarjeta del buscador.
export default function CardMeta({ label, color, date, className = "" }: MetaProps) {
  const fecha = formatDate(date);
  if (!label && !fecha) return null;
  return (
    <div className={`flex min-w-0 shrink-0 items-center gap-2 text-[11px] leading-none ${className}`}>
      {label ? (
        <span className="truncate font-semibold uppercase tracking-wide" style={{ color }}>
          {label}
        </span>
      ) : null}
      {label && fecha ? <span className="text-neutral-300">·</span> : null}
      {fecha ? (
        <time className="shrink-0 text-neutral-500" dateTime={date ?? undefined}>
          {fecha}
        </time>
      ) : null}
    </div>
  );
}
