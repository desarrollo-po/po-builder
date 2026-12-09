import { getSectionColor } from "../../../lib/sectionColors";
import ArticleMedia from "./ArticleMedia";
import ArticleAuthor from "./ArticleAuthor";
import { useCardDensity } from "./CardDensity";
import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
  article: ArticleBlock;
  mediaMode?: MediaMode;
}

function formatEdmDate(isoDate?: string | null): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export default function SecondarySmallArticle({ article, mediaMode }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  const isEdm = snapshot.source === "edm";
  const edition = isEdm ? snapshot.categoryName : null;
  const formattedDate = formatEdmDate(snapshot.publishedAt);
  // Compact (Más notas EDM): smaller excerpt/chips and tighter spacing.
  // Title and author keep their size.
  const compact = useCardDensity() === "compact";

  return (
    <article
      className={`bg-white flex h-full flex-col ${cardClass(isEdm)}`}
      style={accentBorder(accent, isEdm)}
    >
      <ArticleMedia
        snapshot={snapshot}
        mediaMode={mediaMode}
        sizes={["medium", "medium_large"]}
        boxClassName="w-full shrink-0 overflow-hidden aspect-video bg-[--surface-secondary]"
      />
      {/* flex-1 + author mt-auto: the author sits at the bottom of every card
          in the row, so equal-height cards don't leave a gap under it. */}
      <div className={`flex flex-1 flex-col ${compact ? "gap-1.5 p-3" : "gap-[10px] p-[15px]"}`}>
        {!isEdm && (
          <CardMeta color={accent} date={snapshot.publishedAt} label={snapshot.volanta || snapshot.categoryName} />
        )}
        {isEdm && (edition || formattedDate) && (
          <div className={`flex flex-wrap items-center gap-1.5 font-medium ${compact ? "text-[10px]" : "text-[11px]"}`}>
            {edition && (
              <span className="rounded-full bg-[#e23b1a]/20 px-2 py-0.5 text-[#c93012]">
                {edition}
              </span>
            )}
            {formattedDate && (
              <span className="text-neutral-500">{formattedDate}</span>
            )}
          </div>
        )}
        <h2 className={`${isEdm ? "edm-titulo-inter" : "font-agrandir font-['Agrandir',sans-serif]"} text-[18px] font-extrabold leading-tight text-neutral-900 tracking-tight ${titleHover(isEdm)}`}>
          {snapshot.title}
        </h2>
        {(snapshot.descripcionDestacado || snapshot.excerpt) && (
          <p className={`m-0 leading-tight text-neutral-600 ${compact ? "line-clamp-2 text-[13px]" : "line-clamp-3 text-[15px]"}`}>
            {snapshot.descripcionDestacado || snapshot.excerpt}
          </p>
        )}
        <ArticleAuthor author={snapshot.author} edm={isEdm} />
      </div>
    </article>
  );
}