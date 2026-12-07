import { useQuery } from "@tanstack/react-query";
import { fetchLatestInstagramReels } from "../sources/multimedia-feed";
import type { MultimediaBlock } from "../types/layout";

function shortcodeOf(url: string): string | null {
  return url.match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/)?.[1] ?? null;
}

// The reel with the signed URLs (videoUrl, thumbnailUrl) of its post in the
// current Behold feed: saved ones expire, and a reel pasted while it wasn't in
// the feed may have none. Unchanged if the post isn't in the feed (it only
// carries the latest posts). Mirrors prensa-next's useFreshInstagramBlock.
export function useFreshInstagramBlock(block: MultimediaBlock): MultimediaBlock {
  const { data: posts } = useQuery({
    queryKey: ["instagram-feed"],
    queryFn: () => fetchLatestInstagramReels(50),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const code = block.url ? shortcodeOf(block.url) : null;
  const fresh = code ? posts?.find((p) => shortcodeOf(p.url) === code) : undefined;
  if (!fresh) return block;
  return {
    ...block,
    videoUrl: fresh.videoUrl || block.videoUrl,
    thumbnailUrl: fresh.thumbnailUrl || block.thumbnailUrl,
  };
}
