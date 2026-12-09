import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { getSectionColor } from "../../../lib/sectionColors";
import ArticleMedia from "./ArticleMedia";
import { titleSizeClass } from "../../../lib/fitTitle";
import { useFitLines } from "../../../hooks/useFitLines";
import ArticleAuthor from "./ArticleAuthor";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
  article: ArticleBlock;
  compact?: boolean;
  // Compact layout with a bigger title (instagram-nota: the card is as tall as
  // the reel). "large": one wide note, as big as in 3 notas principales.
  // "column": two narrow notes side by side; bigger still, so the title and
  // not the summary takes the card's height.
  titleScale?: "large" | "column";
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

export default function MainLeftArticle({ article, compact = false, titleScale, mediaMode }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  const isEdm = snapshot.source === "edm";
  const edition = isEdm ? snapshot.categoryName : null;
  const formattedDate = formatEdmDate(snapshot.publishedAt);
  // Both layouts (3 notas principales / compact in video destacado): title
  // size follows its length (never clamped) and the summary fills whatever
  // space the card has left. Compact matches the video's height, so the
  // summary is what absorbs the difference.
  const { slotRef, textRef, clampClass } = useFitLines();
  const fillText = snapshot.excerpt || null;
  const hasBody = !!(snapshot.descripcionDestacado || fillText);
  const titleSize = compact && titleScale === "column"
    ? titleSizeClass(
        snapshot.title,
        [
          [45, "text-[25px] @[736px]:text-[38px]"],
          [75, "text-[23px] @[736px]:text-[34px]"],
          [105, "text-[22px] @[736px]:text-[31px]"],
        ],
        "text-[20px] @[736px]:text-[28px]",
        hasBody,
      )
    : compact && titleScale === "large"
    ? titleSizeClass(
        snapshot.title,
        [
          [45, "text-[24px] @[736px]:text-[34px]"],
          [75, "text-[22px] @[736px]:text-[30px]"],
          [105, "text-[21px] @[736px]:text-[27px]"],
        ],
        "text-[19px] @[736px]:text-[24px]",
        hasBody,
      )
    : compact
    ? titleSizeClass(
        snapshot.title,
        [
          [45, "text-[22px] @[736px]:text-[25px]"],
          [75, "text-[20px] @[736px]:text-[23px]"],
          [105, "text-[19px] @[736px]:text-[21px]"],
        ],
        "text-[17px] @[736px]:text-[19px]",
        hasBody,
      )
    : titleSizeClass(
        snapshot.title,
        [[45, "text-[34px]"], [75, "text-[30px]"], [105, "text-[27px]"]],
        "text-[24px]",
        hasBody,
      );

  return (
    <article
      className={
        !isEdm
          ? `bg-white flex h-full flex-col justify-between ${cardClass()}`
          : compact
          ? "bg-white flex h-full flex-col justify-between rounded-sm ring-1 ring-black/5 shadow-[0_4px_18px_rgba(0,0,0,0.12)] overflow-hidden"
          : "bg-white flex h-full flex-col justify-between shadow-[0_0_15px_0_rgba(0,0,0,0.10)] overflow-hidden"
      }
      style={accentBorder(accent, isEdm)}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ArticleMedia
          snapshot={snapshot}
          mediaMode={mediaMode}
          sizes={["medium_large", "large"]}
          boxClassName={
            compact
              ? "w-full aspect-[21/9] shrink-0 overflow-hidden bg-neutral-100"
              : "w-full h-[460px] @max-[512px]:h-auto @max-[512px]:flex-[1_1_55%] overflow-hidden"
          }
          imgClassName="h-full w-full object-cover object-center"
        />
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden p-3.5">
          {!isEdm && (
            <CardMeta
              className="mb-1"
              color={accent}
              date={snapshot.publishedAt}
              label={snapshot.volanta || snapshot.categoryName}
            />
          )}
          {isEdm && (edition || formattedDate || snapshot.volanta) && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {edition && (
                <span className="rounded-full bg-[#e23b1a]/20 px-2 py-0.5 text-[11px] font-medium text-[#c93012]">
                  {edition}
                </span>
              )}
              {formattedDate && (
                <span className="text-[11px] font-medium text-neutral-500">
                  {formattedDate}
                </span>
              )}
              {snapshot.volanta && (
                <span
                  className="text-[10.5px] font-bold uppercase tracking-[0.5px]"
                  style={{ color: accent }}
                >
                  {snapshot.volanta}
                </span>
              )}
            </div>
          )}
          <h2
            className={
              compact
                ? `${isEdm ? "edm-titulo-inter" : "font-agrandir font-['Agrandir',sans-serif]"} m-0 ${titleSize} font-extrabold leading-[1.15] tracking-tight text-[var(--text-primary)] shrink-0 ${titleHover(isEdm)}`
                : `${isEdm ? "edm-titulo-inter" : "font-agrandir font-['Agrandir',sans-serif]"} m-0 ${titleSize} @max-[512px]:text-[18px] @max-[512px]:font-extrabold @max-[512px]:leading-tight @max-[512px]:tracking-tight font-extrabold leading-[1.2] text-[var(--text-primary)] ${titleHover(isEdm)}`
            }
          >
            {snapshot.title}
          </h2>
          {snapshot.descripcionDestacado && (
            <span
              className={
                compact
                  ? "text-[13.5px] font-light leading-snug text-neutral-600 line-clamp-1"
                  : "text-[16px] font-extralight leading-tight text-neutral-600 line-clamp-3"
              }
            >
              {snapshot.descripcionDestacado}
            </span>
          )}
          {fillText && (
            <div ref={slotRef} className="mt-1 min-h-0 flex-1 overflow-hidden [contain:size]">
              <p
                ref={textRef}
                className={`m-0 text-neutral-600 ${compact ? "text-[13.5px] font-light leading-snug" : "text-[16px] font-extralight leading-tight"} ${clampClass}`}
              >
                {fillText}
              </p>
            </div>
          )}
        </div>
      </div>

      <ArticleAuthor
        author={snapshot.author}
        className={isEdm ? "bg-white px-3.5 py-2" : "px-3.5 pb-3 pt-1"}
        edm={isEdm}
      />
    </article>
  );
}