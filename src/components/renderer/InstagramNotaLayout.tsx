import type { ReactNode } from "react";
import type { ArticleBlock, MediaMode, ReelSide } from "../../types/layout";
import { MainLeftArticle } from "./cards";

interface Props {
  reelSide: ReelSide;
  // One or two of each, as the region's format says.
  reels: ReactNode[];
  notas: ReactNode[];
}

// Grid of the instagram-nota region, shared by the page renderer and the
// builder canvas so both look the same. Desktop: the reels (fixed width, the
// Instagram section's card look) on one side and the notes filling the rest,
// stretched to the reels' height. Below 736px everything stacks: two reels
// side by side, then the notes.
export default function InstagramNotaLayout({ reelSide, reels, notas }: Props) {
  const reelGroup = (
    <div
      className={`grid min-w-0 gap-[18px] ${
        reels.length > 1
          ? "grid-cols-2 @[736px]:w-[520px]"
          : "mx-auto w-full max-w-[300px] @[736px]:w-[300px]"
      }`}
    >
      {reels.map((reel, i) => (
        <div key={i} className="min-w-0">
          {reel}
        </div>
      ))}
    </div>
  );
  const notaGroup = (
    <div className={`grid min-w-0 gap-[18px] ${notas.length > 1 ? "@[736px]:grid-cols-2" : ""}`}>
      {notas.map((nota, i) => (
        <div key={i} className="min-w-0">
          {nota}
        </div>
      ))}
    </div>
  );
  const reelRight = reelSide === "right";

  return (
    <section
      data-region-template="instagram-nota"
      data-reel-side={reelSide}
      className={`grid grid-cols-1 gap-[18px] ${
        reelRight ? "@[736px]:grid-cols-[minmax(0,1fr)_auto]" : "@[736px]:grid-cols-[auto_minmax(0,1fr)]"
      }`}
    >
      {reelRight ? (
        <>
          {notaGroup}
          {reelGroup}
        </>
      ) : (
        <>
          {reelGroup}
          {notaGroup}
        </>
      )}
    </section>
  );
}

// A note: the compact card from video-destacado (photo or its YouTube video,
// volanta, title and a summary that fills whatever height the reels leave).
// Alone it gets the big title; two side by side get the "column" scale.
// mediaMode is the region's (or the note's own) mode, like in other regions.
export function InstagramNotaArticle({
  article,
  large = true,
  mediaMode = "image",
}: {
  article: ArticleBlock;
  large?: boolean;
  mediaMode?: MediaMode;
}) {
  return <MainLeftArticle article={article} compact titleScale={large ? "large" : "column"} mediaMode={mediaMode} />;
}
