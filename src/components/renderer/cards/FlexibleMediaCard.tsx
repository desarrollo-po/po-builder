import { useRef, useState } from "react";
import type { MediaMode, MultimediaBlock } from "../../../types/layout";
import { useFreshInstagramBlock } from "../../../hooks/useFreshInstagramBlock";
import YoutubeIframe from "../YoutubeIframe";
import { formatDate, titleFontSize, useFillTitle } from "./flexibleCardShared";

interface Props {
  item: MultimediaBlock;
  // YouTube only: autoplay (muted, plays by itself), static (player waiting
  // for play) or image / absent (thumbnail; a click loads the player).
  mode?: MediaMode;
  // Builder canvas: the slot is draggable, so the media is only a preview.
  interactive?: boolean;
}

const PLATFORM = {
  youtube: { label: "YouTube", accent: "#ff0000", cta: "Ver en YouTube" },
  instagram: { label: "Instagram", accent: "#d62976", cta: "Ver en Instagram" },
} as const;

function PlatformIcon({ platform }: { platform: MultimediaBlock["platform"] }) {
  if (platform === "youtube") {
    return (
      <svg viewBox="0 0 28 20" className="h-3 w-auto shrink-0" aria-hidden="true">
        <rect width="28" height="20" rx="5" fill="#ff0000" />
        <path d="M11.2 5.6v8.8l7.6-4.4z" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="flex-ig" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#feda75" />
          <stop offset="0.35" stopColor="#fa7e1e" />
          <stop offset="0.6" stopColor="#d62976" />
          <stop offset="1" stopColor="#4f5bd5" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="url(#flex-ig)" />
      <circle cx="12" cy="12" r="4.6" fill="none" stroke="#fff" strokeWidth="2" />
      <circle cx="17.6" cy="6.4" r="1.3" fill="#fff" />
    </svg>
  );
}

function PlayBadge() {
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-1 ring-white/30 transition group-hover:scale-110 group-hover:bg-black/70">
      <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
    </span>
  );
}

// Placeholder caption the resolver uses when it couldn't read the post.
const GENERIC_CAPTION = /^ver publicaci[oó]n en @/i;

function instagramEmbedUrl(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const kind = match[1] === "reel" || match[1] === "reels" ? "reel" : "p";
  return `https://www.instagram.com/${kind}/${match[2]}/embed`;
}

// Instagram post or reel: vertical media doesn't fit the notes' landscape
// photo box, so here the media takes the whole card (at 4 columns the card is
// close to 4:5, Instagram's own shape) with the platform, title and footer
// over it on a gradient. In a wide column the post sits whole over a blurred
// copy of itself instead of being cropped. Without a picture (a post that's
// no longer in the feed) the card shows Instagram's own player, which always
// works and plays in place.
function InstagramFlexibleCard({ item, interactive }: { item: MultimediaBlock; interactive: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const date = formatDate(item.publishedAt);
  const href = item.url || "https://www.instagram.com/prensaobrera/";
  const embedUrl = item.url ? instagramEmbedUrl(item.url) : null;
  const thumb = item.thumbnailUrl || "";
  const useEmbed = !thumb && !!embedUrl;
  const canPlay = !!item.videoUrl && !videoFailed;
  const title = item.title && !GENERIC_CAPTION.test(item.title) ? item.title : "";
  const accent = PLATFORM.instagram.accent;

  const play = () => {
    if (!interactive) return;
    if (canPlay) setPlaying(true);
    else window.open(href, "_blank", "noopener,noreferrer");
  };

  if (useEmbed) {
    return (
      <article
        className="@container flex h-full w-full flex-col overflow-hidden bg-white shadow-[0_0_15px_0_rgba(0,0,0,0.10)]"
        style={{ borderTop: `3px solid ${accent}` }}
      >
        <div className={`relative aspect-[4/5] w-full flex-1 bg-white ${interactive ? "" : "pointer-events-none"}`}>
          <iframe
            src={embedUrl ?? undefined}
            title={title || "Publicación de Instagram"}
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            scrolling="no"
            loading="lazy"
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      </article>
    );
  }

  return (
    <article
      className="@container relative flex h-full w-full flex-col overflow-hidden bg-black text-white shadow-[0_0_15px_0_rgba(0,0,0,0.10)]"
      style={{ borderTop: `3px solid ${accent}` }}
    >
      <div className={`relative aspect-[4/5] w-full flex-1 @[480px]:aspect-[16/10] ${interactive ? "" : "pointer-events-none"}`}>
        {playing && item.videoUrl ? (
          <video
            src={item.videoUrl}
            poster={thumb || undefined}
            autoPlay
            controls
            playsInline
            onError={() => setVideoFailed(true)}
            className="absolute inset-0 h-full w-full bg-black object-contain"
          />
        ) : (
          <button
            type="button"
            onClick={play}
            aria-label={canPlay ? `Reproducir: ${title || "reel de Instagram"}` : "Ver en Instagram"}
            className="group absolute inset-0 block h-full w-full cursor-pointer overflow-hidden rounded-none! border-0! bg-black! p-0! text-left"
          >
            {thumb && (
              <>
                <img
                  src={thumb}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-60 blur-xl @[480px]:block"
                />
                <img
                  src={thumb}
                  alt={title || "Publicación de Instagram"}
                  className="absolute inset-0 h-full w-full object-cover object-top @[480px]:object-contain @[480px]:object-center"
                />
              </>
            )}
            {canPlay && <PlayBadge />}
          </button>
        )}

        {!playing && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/60 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-9 items-center justify-between gap-3 px-4">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white">
                <PlatformIcon platform="instagram" />
                <span className="truncate">Instagram</span>
              </span>
              {date && <span className="shrink-0 text-[11px] font-medium text-white/80">{date}</span>}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 px-4 pb-3">
              {title && (
                <h2
                  className="m-0 line-clamp-3 font-agrandir font-['Agrandir',sans-serif] font-extrabold leading-[1.15] tracking-tight text-white"
                  style={{ fontSize: "clamp(16px, 5.2cqw, 24px)" }}
                >
                  {title}
                </h2>
              )}
              <div className="flex items-center justify-between gap-3 border-t border-white/20 pt-2 text-[12.5px]">
                <span className="truncate font-semibold text-white/85">Prensa Obrera</span>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto shrink-0 font-semibold text-[#ff7ab8] hover:underline"
                >
                  {PLATFORM.instagram.cta}
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

// YouTube video or Instagram post in the code-region (Bloque flexible).
// YouTube keeps FlexibleArticleCard's geometry so it lines up with the notes
// beside it: the same media box, a top line (platform on the left, date on the
// right), the title sized the same way and a footer pinned to the bottom;
// clicking plays it in the box. Instagram has its own full-card layout (see
// InstagramFlexibleCard).
export default function FlexibleMediaCard({ item: savedItem, mode, interactive = true }: Props) {
  const freshItem = useFreshInstagramBlock(savedItem);
  if (savedItem.platform === "instagram") return <InstagramFlexibleCard item={freshItem} interactive={interactive} />;
  return <YoutubeFlexibleCard item={savedItem} mode={mode ?? "image"} interactive={interactive} />;
}

function YoutubeFlexibleCard({ item, mode, interactive }: { item: MultimediaBlock; mode: MediaMode; interactive: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  useFillTitle(cardRef, [item.title]);

  const platform = PLATFORM[item.platform];
  const isYoutube = item.platform === "youtube";
  const thumb =
    item.thumbnailUrl || (isYoutube && item.videoId ? `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg` : "");
  const date = formatDate(item.publishedAt);
  const href =
    item.url ||
    (isYoutube && item.videoId ? `https://www.youtube.com/watch?v=${item.videoId}` : "https://www.instagram.com/prensaobrera/");
  const canPlayInline = isYoutube ? !!item.videoId : !!item.videoUrl && !videoFailed;
  // Captions can be long: cap the lines so the card keeps the row's rhythm.
  const title = item.title || platform.label;

  const play = () => {
    if (!interactive) return;
    if (canPlayInline) setPlaying(true);
    else window.open(href, "_blank", "noopener,noreferrer");
  };

  return (
    <article
      ref={cardRef}
      data-fill-card=""
      className="@container flex h-full w-full flex-col overflow-hidden bg-white text-neutral-900 shadow-[0_0_15px_0_rgba(0,0,0,0.10)]"
      style={{ borderTop: `3px solid ${platform.accent}` }}
    >
      <div
        className={`relative aspect-[16/8] w-full shrink-0 overflow-hidden bg-black @[480px]:aspect-[2.6/1] ${
          interactive ? "" : "pointer-events-none"
        }`}
      >
        {isYoutube && item.videoId && (mode !== "image" || playing) ? (
          <YoutubeIframe videoId={item.videoId} autoplay={mode === "autoplay" || playing} title={title} />
        ) : playing && item.videoUrl ? (
          <video
            src={item.videoUrl}
            poster={thumb || undefined}
            autoPlay
            controls
            playsInline
            onError={() => setVideoFailed(true)}
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <button
            type="button"
            onClick={play}
            aria-label={`Reproducir: ${title}`}
            className="group relative block h-full w-full cursor-pointer overflow-hidden rounded-none! border-0! bg-black! p-0!"
          >
            {thumb && (
              <>
                {!isYoutube && (
                  <img
                    src={thumb}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl"
                  />
                )}
                <img
                  src={thumb}
                  alt={title}
                  className={`relative h-full w-full ${isYoutube ? "object-cover" : "object-contain"}`}
                />
              </>
            )}
            <PlayBadge />
          </button>
        )}
      </div>

      <div data-fill-body="" className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-3 pt-2.5 @[420px]:gap-2.5 @[420px]:px-5 @[420px]:pb-3.5">
        <div className="flex h-6 shrink-0 items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em]" style={{ color: platform.accent }}>
            <PlatformIcon platform={item.platform} />
            <span className="truncate">{platform.label}</span>
          </span>
          {date && <span className="shrink-0 text-[11px] font-medium text-neutral-500">{date}</span>}
        </div>

        <h2
          data-fill-title=""
          className={`m-0 shrink-0 font-agrandir font-['Agrandir',sans-serif] font-extrabold leading-[1.12] tracking-tight ${
            isYoutube ? "" : "line-clamp-4"
          }`}
          style={{ fontSize: `calc(var(--title-scale, 1) * ${titleFontSize(title)})` }}
        >
          {title}
        </h2>

        <div className="mt-auto flex shrink-0 items-center justify-between gap-3 border-t border-neutral-200/80 pt-2 text-[12.5px]">
          <span className="truncate font-semibold text-neutral-600">Prensa Obrera</span>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="shrink-0 font-semibold hover:underline"
            style={{ color: platform.accent }}
          >
            {platform.cta}
          </a>
        </div>
      </div>
    </article>
  );
}
