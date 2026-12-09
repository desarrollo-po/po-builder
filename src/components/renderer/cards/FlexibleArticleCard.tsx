import { useRef } from "react";
import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { getSectionColor } from "../../../lib/sectionColors";
import { pickImage } from "../../../lib/wpImage";
import ArticleMedia from "./ArticleMedia";
import { formatDate, titleFontSize, useFillTitle } from "./flexibleCardShared";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
  article: ArticleBlock;
  mediaMode?: MediaMode;
}

// Card for articles in the code-region (Bloque flexible). PO and EDM articles
// share one geometry so a row looks even: 16:9 media, a fixed-height top line
// (section or EDM edition on the left, date on the right), the
// title as the main element, and the author pinned to the bottom. Only the
// skin changes: white with the section color on top for PO, dark with EDM red
// for the magazine.
export default function FlexibleArticleCard({ article, mediaMode }: Props) {
  const { snapshot } = article;
  const isEdm = snapshot.source === "edm";
  const accent = isEdm ? "#e23b1a" : getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  const date = formatDate(snapshot.publishedAt);
  const excerpt = snapshot.descripcionDestacado || snapshot.excerpt;
  const author = snapshot.author || (isEdm ? snapshot.volanta : null);
  const cardRef = useRef<HTMLElement>(null);
  useFillTitle(cardRef, [snapshot.title, excerpt, author]);

  return (
    <article
      ref={cardRef}
      data-fill-card=""
      className={`@container flex h-full w-full flex-col overflow-hidden ${
        isEdm ? "bg-[#191919] text-white" : `bg-white text-neutral-900 ${cardClass()}`
      }`}
      style={accentBorder(accent, isEdm)}
    >
      {isEdm ? (
        snapshot.imageUrl && (
          <div className="aspect-[16/8] w-full shrink-0 overflow-hidden bg-black @[480px]:aspect-[2.6/1]">
            <img
              src={pickImage(snapshot, "medium_large", "medium")}
              alt={snapshot.title}
              className="h-full w-full object-cover"
            />
          </div>
        )
      ) : (
        <ArticleMedia
          snapshot={snapshot}
          mediaMode={mediaMode}
          sizes={["medium_large", "medium"]}
          boxClassName="aspect-[16/8] w-full shrink-0 overflow-hidden bg-[--surface-secondary] @[480px]:aspect-[2.6/1]"
        />
      )}

      <div data-fill-body="" className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-3 pt-2.5 @[420px]:gap-2.5 @[420px]:px-5 @[420px]:pb-3.5">
        <div className="flex h-6 shrink-0 items-center justify-between gap-3">
          {isEdm ? (
            snapshot.categoryName && (
              <span className="edm-date-inter truncate rounded-full bg-[#3a1614] px-2 py-0.5 text-[10.5px] text-[#ff6b57]">
                {snapshot.categoryName}
              </span>
            )
          ) : (
            <CardMeta
              color={accent}
              date={snapshot.publishedAt}
              label={snapshot.categoryName || snapshot.volanta}
            />
          )}
          {isEdm && date && (
            <span className={`shrink-0 text-[11px] font-medium ${isEdm ? "edm-date-inter text-white/55" : "text-neutral-500"}`}>
              {date}
            </span>
          )}
        </div>

        <h2
          data-fill-title=""
          className={`m-0 shrink-0 font-extrabold leading-[1.12] tracking-tight ${
            isEdm ? "edm-titulo-inter" : `font-agrandir font-['Agrandir',sans-serif] ${titleHover()}`
          }`}
          style={{ fontSize: `calc(var(--title-scale, 1) * ${titleFontSize(snapshot.title)})` }}
        >
          {snapshot.title}
        </h2>

        {excerpt && (
          <p
            className={`m-0 line-clamp-2 text-[13.5px] leading-snug ${isEdm ? "text-white/70" : "text-neutral-600"}`}
          >
            {excerpt}
          </p>
        )}

        {author && (
          <div
            className={`mt-auto flex shrink-0 items-center justify-between gap-3 pt-2 ${
              isEdm ? "border-t border-white/10 text-[12.5px]" : "text-xs"
            }`}
          >
            <span
              className={`truncate ${
                isEdm ? "edm-meta-cascadia uppercase tracking-wider text-[#ff6b57]" : "italic text-neutral-500"
              }`}
            >
              {author}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
