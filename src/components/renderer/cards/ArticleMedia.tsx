import type { ArticleBlock, MediaMode } from "../../../types/layout";
import { pickImage } from "../../../lib/wpImage";
import YoutubeIframe from "../YoutubeIframe";

interface Props {
  snapshot: ArticleBlock["snapshot"];
  // Effective mode for this article; "image" (or no video) shows the photo.
  mediaMode?: MediaMode;
  // WP image sizes to try, in order (see pickImage).
  sizes: string[];
  // Box for the photo: each card keeps its own dimensions here.
  boxClassName: string;
  imgClassName?: string;
}

// Media area of an article card: the article's YouTube video (autoplay muted
// or static) or its featured photo. A video always gets a 16:9 box driven by
// the card width, so it never letterboxes inside the photo's fixed-height box;
// the card's text area absorbs the difference.
export default function ArticleMedia({
  snapshot,
  mediaMode = "image",
  sizes,
  boxClassName,
  imgClassName = "h-full w-full object-cover",
}: Props) {
  const videoId = mediaMode === "image" ? null : snapshot.youtubeVideoId;

  if (videoId) {
    return (
      <div className="aspect-video w-full shrink-0 overflow-hidden bg-black">
        <YoutubeIframe videoId={videoId} autoplay={mediaMode === "autoplay"} title={snapshot.title} />
      </div>
    );
  }

  if (!snapshot.imageUrl) return null;

  return (
    <div className={boxClassName}>
      <img src={pickImage(snapshot, ...sizes)} alt={snapshot.title} className={imgClassName} />
    </div>
  );
}
