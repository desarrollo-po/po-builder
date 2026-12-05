import type { MultimediaBlock } from "../types/layout";

const YOUTUBE_CHANNEL_ID =
  import.meta.env.VITE_PO_YOUTUBE_CHANNEL_ID || "UC0qUQ1gy_1APN2yvXpujXsQ";

const INSTAGRAM_FEED_URL =
  import.meta.env.VITE_PO_INSTAGRAM_FEED_URL ||
  "https://feeds.behold.so/ojUBrTC3rKkDIF4YmofA";

const EDITORIAL_COLORS = ["#3d4451", "#9C0015", "#2c3e50", "#5d4e42"];

export async function fetchLatestYoutubeVideos(limit = 10): Promise<MultimediaBlock[]> {
  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`;

  try {
    const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
    const res = await fetch(apiUrl);
    if (res.ok) {
      const data = await res.json();
      if (data.status === "ok" && Array.isArray(data.items) && data.items.length > 0) {
        return data.items.slice(0, limit).map(
          (item: { link?: string; title?: string; guid?: string }, idx: number) => {
            const link = item.link || "";
            const videoIdMatch = link.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
            const videoId =
              videoIdMatch?.[1] || item.guid?.replace("yt:video:", "") || "";

            return {
              type: "multimedia",
              platform: "youtube",
              url: link || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ""),
              videoId,
              title: item.title || "Video Prensa Obrera",
              category: "YOUTUBE",
              thumbnailUrl: videoId
                ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
                : "",
              accentColor: EDITORIAL_COLORS[idx % EDITORIAL_COLORS.length],
            };
          },
        );
      }
    }
  } catch {
    // Continúa al respaldo XML
  }

  const backupUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(rssUrl)}`;
  const backupRes = await fetch(backupUrl);
  if (!backupRes.ok) {
    throw new Error("No se pudieron obtener los videos de YouTube");
  }

  const backupJson = await backupRes.json();
  const xmlText: string = backupJson?.contents || "";
  if (!xmlText.includes("<entry>")) {
    throw new Error("El feed de YouTube no devolvió videos válidos");
  }

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, "application/xml");
  const entries = Array.from(xmlDoc.querySelectorAll("entry")).slice(0, limit);

  return entries.map((entry, idx) => {
    const rawId = entry.querySelector("id")?.textContent?.trim() || "";
    const videoId = rawId.replace("yt:video:", "");
    const title =
      entry.querySelector("title")?.textContent?.trim() || "Video Prensa Obrera";
    const link =
      entry.querySelector("link")?.getAttribute("href") ||
      (videoId ? `https://www.youtube.com/watch?v=${videoId}` : "");

    return {
      type: "multimedia",
      platform: "youtube",
      url: link,
      videoId,
      title,
      category: "YOUTUBE",
      thumbnailUrl: videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : "",
      accentColor: EDITORIAL_COLORS[idx % EDITORIAL_COLORS.length],
    };
  });
}

interface BeholdMediaItem {
  media_product_type?: string;
  media_type?: string;
  mediaType?: string;
  prunedCaption?: string;
  caption?: string;
  title?: string;
  permalink?: string;
  link?: string;
  thumbnail_url?: string;
  thumbnailUrl?: string;
  media_url?: string;
  mediaUrl?: string;
  image?: string;
  sizes?: {
    small?: { mediaUrl?: string };
    medium?: { mediaUrl?: string };
    large?: { mediaUrl?: string };
    full?: { mediaUrl?: string };
  };
}

function getBeholdThumbnail(m: BeholdMediaItem): string {
  return (
    m.sizes?.large?.mediaUrl ||
    m.sizes?.medium?.mediaUrl ||
    m.thumbnail_url ||
    m.thumbnailUrl ||
    m.media_url ||
    m.mediaUrl ||
    m.image ||
    ""
  );
}

function getBeholdVideoUrl(m: BeholdMediaItem): string | undefined {
  const isVideo =
    m.media_type === "VIDEO" ||
    m.mediaType === "VIDEO" ||
    m.media_product_type === "REELS";
  if (!isVideo) return undefined;
  const candidate = m.mediaUrl || m.media_url || "";
  return candidate.trim() || undefined;
}

function getBeholdTitle(m: BeholdMediaItem): string {
  const rawCaption = m.prunedCaption || m.caption || m.title || "Publicación de Prensa Obrera";
  // First line, cut at a whole word with an ellipsis (not mid-word).
  const line = rawCaption.split("\n")[0].trim();
  if (!line) return "Publicación de Prensa Obrera";
  if (line.length <= 140) return line;
  return `${line.slice(0, 140).replace(/\s+\S*$/, "").replace(/[\s,;:.-]+$/, "")}…`;
}

export async function fetchLatestInstagramReels(limit = 5): Promise<MultimediaBlock[]> {
  if (!INSTAGRAM_FEED_URL) {
    throw new Error("Falta configurar VITE_PO_INSTAGRAM_FEED_URL en .env");
  }

  const res = await fetch(INSTAGRAM_FEED_URL);
  if (!res.ok) throw new Error("No se pudieron obtener las publicaciones de Instagram");

  const payload = await res.json();
  const rawList: BeholdMediaItem[] = Array.isArray(payload.data)
    ? payload.data
    : Array.isArray(payload.posts)
      ? payload.posts
      : Array.isArray(payload)
        ? payload
        : [];

  return rawList.slice(0, limit).map((m) => ({
    type: "multimedia",
    platform: "instagram",
    url: m.permalink || m.link || "https://www.instagram.com/prensaobrera/",
    videoUrl: getBeholdVideoUrl(m),
    title: getBeholdTitle(m),
    category: "INSTAGRAM",
    thumbnailUrl: getBeholdThumbnail(m),
  }));
}

function decodeHtmlEntities(str: string): string {
  const txt = document.createElement("textarea");
  txt.innerHTML = str;
  return txt.value;
}

export async function resolveInstagramPostFromUrl(
  rawUrl: string,
  shortcode: string,
): Promise<MultimediaBlock> {
  const cleanUrl = rawUrl.trim();
  const isReel = /instagram\.com\/(?:[^/]+\/)?reels?\//i.test(cleanUrl);
  const canonicalUrl = `https://www.instagram.com/${isReel ? "reel" : "p"}/${shortcode}/`;
  let title = "";
  let thumbnailUrl = "";
  let videoUrl: string | undefined;

  if (INSTAGRAM_FEED_URL) {
    try {
      const res = await fetch(INSTAGRAM_FEED_URL);
      if (res.ok) {
        const payload = await res.json();
        const rawList: BeholdMediaItem[] = Array.isArray(payload.data)
          ? payload.data
          : Array.isArray(payload.posts)
            ? payload.posts
            : Array.isArray(payload)
              ? payload
              : [];

        const matched = rawList.find((m) => {
          const itemUrl = m.permalink || m.link || "";
          return itemUrl.includes(shortcode);
        });

        if (matched) {
          title = getBeholdTitle(matched);
          thumbnailUrl = getBeholdThumbnail(matched);
          videoUrl = getBeholdVideoUrl(matched);
        }
      }
    } catch {
      // Continúa al fallback OpenGraph
    }
  }

  if (!title || !thumbnailUrl) {
    try {
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(canonicalUrl)}`;
      const ogRes = await fetch(proxyUrl);
      if (ogRes.ok) {
        const ogJson = (await ogRes.json()) as { contents?: string };
        const html = ogJson.contents || "";

        if (!thumbnailUrl) {
          const imgMatch =
            html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
          if (imgMatch?.[1]) {
            thumbnailUrl = decodeHtmlEntities(imgMatch[1]);
          }
        }

        if (!videoUrl) {
          const vidMatch =
            html.match(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url)?["']/i);
          if (vidMatch?.[1]) {
            videoUrl = decodeHtmlEntities(vidMatch[1]);
          }
        }

        if (!title) {
          const titleMatch =
            html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
          if (titleMatch?.[1]) {
            const rawOgTitle = decodeHtmlEntities(titleMatch[1]);
            const cleaned = rawOgTitle
              .replace(/^.*?on Instagram:\s*["“]?/i, "")
              .replace(/["”]?\s*$/, "")
              .split("\n")[0]
              .trim();
            if (cleaned && !cleaned.toLowerCase().includes("instagram")) {
              title = cleaned.slice(0, 95);
            }
          }
        }
      }
    } catch {
      // Mantiene valores por defecto si Instagram bloquea la consulta
    }
  }

  return {
    type: "multimedia",
    platform: "instagram",
    url: cleanUrl,
    videoUrl,
    title: title || "Ver publicación en @prensaobrera",
    category: "INSTAGRAM",
    thumbnailUrl,
  };
}

// Lines every Prensa Obrera video repeats (support/subscribe/social calls);
// a description made only of these is treated as empty.
const BOILERPLATE_LINE =
  /banc[aá] a prensa obrera|sum[aá] tu aporte|asociate a la comunidad|suscrib|activ[aá] las notificaciones|seguinos|redes sociales|linktr\.ee|^[-–—•|\s]+$/i;

// Readable summary of a YouTube description: first paragraphs, without links,
// hashtags or "subscribe" boilerplate, cut at a sentence near maxLength.
function summarizeYoutubeDescription(raw: string, maxLength = 420): string {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/https?:\/\/\S+/g, "").replace(/(^|\s)#\S+/g, "").trim())
    .filter((l) => l && !BOILERPLATE_LINE.test(l));
  let text = lines.join(" ").replace(/\s+/g, " ").trim();
  if (text.length > maxLength) {
    const cut = text.slice(0, maxLength);
    const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
    text = stop > maxLength * 0.5 ? cut.slice(0, stop + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
  }
  return text;
}

// Title and description of a YouTube video for video-principal. Title from
// oEmbed; description from the channel feed (latest videos) or, failing that,
// from the watch page through the same proxy the Instagram resolver uses.
// Each step is best effort: missing pieces come back undefined.
export async function fetchYoutubeVideoDetails(
  videoId: string,
): Promise<{ title?: string; description?: string }> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title: string | undefined;
  let description: string | undefined;

  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`);
    if (res.ok) title = ((await res.json()) as { title?: string }).title?.trim() || undefined;
  } catch {
    // sin título
  }

  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`;
    const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`);
    if (res.ok) {
      const data = (await res.json()) as { items?: { link?: string; guid?: string; description?: string }[] };
      const item = data.items?.find((i) => i.link?.includes(videoId) || i.guid?.includes(videoId));
      if (item?.description) {
        // Keep <br> line breaks (they separate the boilerplate lines) and
        // drop the embedded player rss2json appends.
        const html = item.description.replace(/<br\s*\/?>/gi, "\n").replace(/<iframe[\s\S]*$/i, "");
        description = new DOMParser().parseFromString(html, "text/html").body.textContent || undefined;
      }
    }
  } catch {
    // sigue con la página del video
  }

  if (!description) {
    try {
      const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(watchUrl)}`);
      if (res.ok) {
        const html = ((await res.json()) as { contents?: string }).contents || "";
        const full = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
        if (full) {
          description = JSON.parse(`"${full[1]}"`) as string;
        } else {
          const og = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i);
          if (og?.[1]) description = decodeHtmlEntities(og[1]);
        }
      }
    } catch {
      // sin descripción
    }
  }

  return { title, description: description ? summarizeYoutubeDescription(description) || undefined : undefined };
}
