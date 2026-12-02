import { getSectionColor } from "../../../lib/sectionColors";
import { pickImage } from "../../../lib/wpImage";
import type { ArticleBlock } from "../../../types/layout";

interface Props {
  article: ArticleBlock;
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

export default function SecondarySmallArticle({ article }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  const edition = snapshot.source === "edm" ? snapshot.categoryName : null;
  const formattedDate = formatEdmDate(snapshot.publishedAt);

  return (
    <article
      className="bg-white flex h-full flex-col shadow-[0_0_15px_0_rgba(0,0,0,0.10)]"
      style={{ borderTop: `3px solid ${accent}` }}
    >
      {snapshot.imageUrl && (
        <div className="w-full shrink-0 overflow-hidden h-[200px] bg-[--surface-secondary]">
          <img
            src={pickImage(snapshot, "medium", "medium_large")}
            alt={snapshot.title}
            className="h-full w-full object-cover"
          />
        </div>
      )}
      <div className="flex flex-col gap-[10px] p-[15px]">
        {(edition || formattedDate) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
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
        <h2 className="font-agrandir font-['Agrandir',sans-serif] text-[18px] font-extrabold leading-tight text-gray-900 tracking-tight">
          {snapshot.title}
        </h2>
        {(snapshot.descripcionDestacado || snapshot.excerpt) && (
          <p className="m-0 line-clamp-3 text-[15px] leading-tight">
            {snapshot.descripcionDestacado || snapshot.excerpt}
          </p>
        )}
      </div>
    </article>
  );
}