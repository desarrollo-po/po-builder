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
  mediaMode?: MediaMode;
}

export default function MainRightArticle({ article, mediaMode }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);
  // Title size follows its length; the summary fills the card's free space.
  const { slotRef, textRef, clampClass } = useFitLines();
  const fillText = snapshot.excerpt || null;
  const titleSize = titleSizeClass(
    snapshot.title,
    [[50, "text-[20px]"], [85, "text-[18px]"]],
    "text-[16.5px]",
    !!(snapshot.descripcionDestacado || fillText),
  );

  return (
    <article
      className={`flex h-full bg-white flex-col ${cardClass()}`}
      style={accentBorder(accent)}
    >
      <ArticleMedia
        snapshot={snapshot}
        mediaMode={mediaMode}
        sizes={["medium", "medium_large"]}
        boxClassName="h-[150px] @max-[512px]:h-auto @max-[512px]:w-full @max-[512px]:flex-[1_1] w-full flex-shrink-0 overflow-hidden bg-[var(--surface-secondary)]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-[10px] py-[15px]">
        <CardMeta
          className="mb-0.5"
          color={accent}
          date={snapshot.publishedAt}
          label={snapshot.volanta || snapshot.categoryName}
        />
        <h2 className={`font-agrandir font-['Agrandir',sans-serif] m-0 ${titleSize} @max-[512px]:text-[18px] @max-[512px]:font-extrabold @max-[512px]:leading-tight @max-[512px]:tracking-tight font-bold leading-[1.25] text-[var(--text-primary)] ${titleHover()}`}>
          {snapshot.title}
        </h2>
        {snapshot.descripcionDestacado && (
          <span className="text-[14px] font-extralight leading-[1.2] text-neutral-600">{snapshot.descripcionDestacado}</span>
        )}
        {fillText && (
          <div ref={slotRef} className="mt-1 min-h-0 flex-1 overflow-hidden [contain:size]">
            <p ref={textRef} className={`m-0 text-[14px] font-extralight leading-[1.2] text-neutral-600 ${clampClass}`}>
              {fillText}
            </p>
          </div>
        )}
        <ArticleAuthor author={snapshot.author} className="mt-2 pt-2" divider={false} />
      </div>
    </article>
  );
}