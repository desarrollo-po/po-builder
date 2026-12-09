interface Props {
  author?: string | null;
  // Spacing/padding differs per card; the look is shared.
  className?: string;
  // Top rule above the author. Only used by EDM cards, which keep their
  // original look; PO cards follow the search card (no rule, italic).
  divider?: boolean;
  // Revista EDM articles keep the previous author style.
  edm?: boolean;
}

// Author footer shared by article cards.
// PO: italic, small and gray, like the search results card of prensa-next
// (components/tarjetas/TarjetaResultadoBusqueda).
// mt-auto pins it to the bottom of a flex-col card so equal-height cards in a
// row line their authors up instead of leaving a gap underneath.
// Keep in sync with prensa-next's renderer/cards/ArticleAuthor.tsx.
export default function ArticleAuthor({ author, className = "pt-2", divider = true, edm = false }: Props) {
  if (!author) return null;
  if (edm) {
    return (
      <div
        className={`edm-autor-cascadia mt-auto flex shrink-0 items-center text-[12.5px] text-neutral-600 ${divider ? "border-t border-neutral-200/80" : ""} ${className}`}
      >
        <span>{author}</span>
      </div>
    );
  }
  return (
    <div className={`mt-auto flex shrink-0 items-center text-xs italic text-neutral-500 ${className}`}>
      <span className="truncate">{author}</span>
    </div>
  );
}
