import { useState } from "react";
import type { MediaMode, MultimediaBlock } from "../../../types/layout";
import { useFreshInstagramBlock } from "../../../hooks/useFreshInstagramBlock";
import { MultimediaReelCard } from "./MultimediaCard";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

function instagramEmbedUrl(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const kind = match[1] === "reel" || match[1] === "reels" ? "reel" : "p";
  return `https://www.instagram.com/${kind}/${match[2]}/embed`;
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" className="fill-current" />
      {muted ? (
        <path d="m23 9-6 6M17 9l6 6" strokeLinecap="round" />
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" strokeLinecap="round" />
      )}
    </svg>
  );
}

interface Props {
  item: MultimediaBlock;
  // Region mode, same selector as video-destacado:
  //   autoplay: the reel plays by itself on the page, muted and looping.
  //   static:   the video sits still with its controls until someone hits play.
  //   image:    the Instagram section's card (thumbnail + play, opens a modal).
  mode: MediaMode;
  // Builder canvas: the slot is draggable, so the media is only a preview,
  // and a note explains when the reel can't autoplay.
  interactive?: boolean;
}

// Reel of the instagram-nota region, with the Instagram section's card look
// (9:16 media, category and title below) in every mode.
//
// Playing it on the page needs the direct video URL, which only the Behold
// feed gives, and only for the latest posts. Without it (or if it fails) the
// media is Instagram's own embed, which always works but can't autoplay.
export default function InstagramNotaReel({ item: savedItem, mode, interactive = true }: Props) {
  const item = useFreshInstagramBlock(savedItem);
  const [videoFailed, setVideoFailed] = useState(false);
  const [muted, setMuted] = useState(true);
  const embedUrl = item.url ? instagramEmbedUrl(item.url) : null;
  const hasVideo = Boolean(item.videoUrl) && !videoFailed;

  if (mode === "image" && (item.thumbnailUrl || !embedUrl)) {
    return <MultimediaReelCard item={item} />;
  }
  if (mode !== "image" && !hasVideo && !embedUrl) {
    return <MultimediaReelCard item={item} />;
  }

  const autoplay = mode === "autoplay";
  const showVideo = mode !== "image" && hasVideo;

  return (
    <div
      className={`flex h-full w-full flex-col bg-white text-left text-neutral-900 ${cardClass()}`}
      style={accentBorder("#d62976")}
    >
      <div
        className={`relative aspect-[9/16] w-full overflow-hidden bg-neutral-900 ${
          interactive ? "" : "pointer-events-none"
        }`}
      >
        {showVideo ? (
          <>
            <video
              key={mode}
              src={item.videoUrl}
              poster={item.thumbnailUrl || undefined}
              autoPlay={autoplay}
              muted={autoplay ? muted : false}
              loop={autoplay}
              controls={!autoplay}
              playsInline
              preload={autoplay ? "auto" : "metadata"}
              onError={() => setVideoFailed(true)}
              className="h-full w-full object-cover"
            />
            {autoplay && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={muted ? "Activar sonido" : "Silenciar"}
                className="absolute bottom-3 right-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
              >
                <SoundIcon muted={muted} />
              </button>
            )}
          </>
        ) : (
          <iframe
            src={embedUrl ?? undefined}
            title={item.title || "Reel de Instagram"}
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            scrolling="no"
            loading="lazy"
            className="h-full w-full border-0 bg-white"
          />
        )}
        {!interactive && !showVideo && mode !== "image" && (
          <span className="absolute inset-x-2 bottom-2 rounded bg-amber-50/95 px-2 py-1.5 text-[10.5px] font-medium leading-snug text-amber-900 shadow-sm">
            Sin autoplay: este reel ya no está entre las últimas publicaciones del feed, así que se muestra el
            reproductor de Instagram.
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5 px-3 pb-3 pt-2.5">
        <CardMeta
          color="#d62976"
          date={item.publishedAt}
          label={item.category && item.category !== "REEL" ? item.category : "Instagram"}
        />
        <a
          href={item.url || "https://www.instagram.com/prensaobrera/"}
          target="_blank"
          rel="noopener noreferrer"
          onPointerDown={(e) => e.stopPropagation()}
          className={`line-clamp-2 font-agrandir text-sm font-semibold leading-snug ${titleHover()}`}
        >
          {item.title}
        </a>
      </div>
    </div>
  );
}
