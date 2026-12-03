interface Props {
  author?: string | null;
  // Spacing/padding differs per card; the look (rule + type) is shared.
  className?: string;
  // Top rule above the author. Off where the text sits right on top of it
  // (3 notas principales) and the line would crowd it.
  divider?: boolean;
}

// Author footer shared by article cards (same look as NotaPrincipal's).
// mt-auto pins it to the bottom of a flex-col card so equal-height cards in a
// row line their authors up instead of leaving a gap underneath.
export default function ArticleAuthor({ author, className = "pt-2", divider = true }: Props) {
  if (!author) return null;
  return (
    <div
      className={`mt-auto flex shrink-0 items-center text-[13px] font-semibold text-neutral-600 ${divider ? "border-t border-neutral-200/80" : ""} ${className}`}
    >
      <span>{author}</span>
    </div>
  );
}
