// Single place that understands YouTube URLs and builds embed URLs.
// Keep in sync with prensa-next's utils/youtube.ts.

// Accepts every URL shape editors paste: watch?v= (also with other params
// before v=), youtu.be/, embed/, shorts/, live/ (YouTube's link for live
// streams), v/ and the nocookie domain. Returns the 11-char video id.
const YOUTUBE_ID_RE =
  /(?:youtube(?:-nocookie)?\.com\/(?:(?:watch|attribution_link)\?(?:[^"'\s<>]*?&(?:amp;)?)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;

export function extractYoutubeId(text: string | null | undefined): string | null {
  if (!text) return null;
  return text.match(YOUTUBE_ID_RE)?.[1] ?? null;
}

// Embed URL for a playback mode. Autoplay requires mute (browser policy).
// No loop/playlist: on live streams that combination leaves the player black,
// and from the URL alone we can't tell a live stream from a regular video.
// jsApi: the player reports its state to the page through postMessage
// (video-principal uses it to know when the video is playing).
export function youtubeEmbedSrc(videoId: string, autoplay: boolean, jsApi = false): string {
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    playsinline: "1",
    rel: "0",
    ...(autoplay ? { mute: "1" } : {}),
    ...(jsApi ? { enablejsapi: "1" } : {}),
  });
  if (typeof window !== "undefined") {
    params.set("origin", window.location.origin);
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
}
