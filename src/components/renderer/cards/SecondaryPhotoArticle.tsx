import { getSectionColor } from "../../../lib/sectionColors";
import ArticleMedia from "./ArticleMedia";
import { titleSizeClass } from "../../../lib/fitTitle";
import { useFitLines } from "../../../hooks/useFitLines";
import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
  article: ArticleBlock;
  mediaMode?: MediaMode;
}

export default function SecondaryPhotoArticle({ article, mediaMode }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  const isEdm = snapshot.source === "edm";
  // Title size follows its length; the summary fills the card's free space.
  const { slotRef, textRef, clampClass } = useFitLines();
  const fillText = snapshot.excerpt || null;
  const titleSize = titleSizeClass(
    snapshot.title,
    [[45, "text-[34px]"], [75, "text-[30px]"], [105, "text-[27px]"]],
    "text-[24px]",
    !!(snapshot.descripcionDestacado || fillText),
  );
  return (
    <article
      className={`flex relative h-full bg-white flex-col ${cardClass(isEdm)}`}
      style={accentBorder(accent, isEdm)}
    >
      {snapshot.volanta && (
        <div className="absolute left-2 top-2 z-10 bg-neutral-700 py-1 px-2 text-white text-sm uppercase">
          {snapshot.volanta}
        </div>
      )}
      <ArticleMedia
        snapshot={snapshot}
        mediaMode={mediaMode}
        sizes={["medium_large", "large"]}
        boxClassName="w-full h-[420px] @max-[512px]:flex-[1_1_55%] overflow-hidden"
      />
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-[15px]">
        {!isEdm && <CardMeta className="mb-0.5" color={accent} date={snapshot.publishedAt} label={snapshot.categoryName} />}
        <h2 className={`${isEdm ? "edm-titulo-inter" : "font-agrandir font-['Agrandir',sans-serif]"} ${titleSize} @max-[512px]:text-[18px] @max-[512px]:font-extrabold @max-[512px]:leading-tight @max-[512px]:tracking-tight font-bold leading-tight ${titleHover(isEdm)}`}>
          {snapshot.title}
        </h2>
        {snapshot.descripcionDestacado && (
          <p className="m-0 line-clamp-2 text-[16px] leading-[1.4] text-neutral-600">
            {snapshot.descripcionDestacado}
          </p>
        )}
        {fillText && (
          <div ref={slotRef} className="min-h-0 flex-1 overflow-hidden [contain:size]">
            <p ref={textRef} className={`m-0 text-[16px] leading-[1.4] text-neutral-600 ${clampClass}`}>
              {fillText}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}