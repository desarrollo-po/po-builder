import type { ArticleBlock } from "../../../types/layout";
import { getSectionColor } from "../../../lib/sectionColors";
import ArticleAuthor from "./ArticleAuthor";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

interface Props {
  article: ArticleBlock;
}

export default function SecondaryTextArticle({ article }: Props) {
  const { snapshot } = article;
  const accent = getSectionColor(snapshot.categorySlug ?? snapshot.categoryName);

  return (
    <article
      className={`bg-white flex h-full flex-col gap-2 px-[14px] pb-[12px] pt-[14px] ${cardClass()}`}
      style={accentBorder(accent)}
    >
      <CardMeta color={accent} date={snapshot.publishedAt} label={snapshot.volanta || snapshot.categoryName} />
      <h2 className={`font-agrandir font-['Agrandir',sans-serif] m-0 text-[18px] @max-md:text-[18px] @max-md:font-extrabold @max-md:leading-tight @max-md:tracking-tight font-semibold leading-tight text-[var(--text-primary)] ${titleHover()}`}>
        {snapshot.title}
      </h2>
      {snapshot.descripcionDestacado && (
        <p className="m-0 text-[15px] leading-tight text-neutral-600">
          {snapshot.descripcionDestacado}
        </p>
      )}
      <ArticleAuthor author={snapshot.author} />
    </article>
  );
}