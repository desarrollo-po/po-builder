import { youtubeEmbedSrc } from "../../lib/youtube";

interface Props {
  videoId: string;
  autoplay: boolean;
  title: string;
  className?: string;
  // Let the page follow the player's state (see youtubeEmbedSrc).
  jsApi?: boolean;
}

// The one YouTube <iframe> every card/region uses, so all of them share the
// attributes that keep embeds working: referrerPolicy (YouTube rejects embeds
// without a Referer, "Error 153"), the full `allow` list, and a key that
// remounts the player when the video or mode changes instead of reusing a
// stale one. Keep in sync with prensa-next's renderer/YoutubeIframe.tsx.
export default function YoutubeIframe({
  videoId,
  autoplay,
  title,
  className = "block h-full w-full border-0",
  jsApi = false,
}: Props) {
  return (
    <iframe
      key={`${videoId}-${autoplay ? "autoplay" : "static"}`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      className={className}
      referrerPolicy="strict-origin-when-cross-origin"
      src={youtubeEmbedSrc(videoId, autoplay, jsApi)}
      title={title}
    />
  );
}
