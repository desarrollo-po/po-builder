export interface PageLayout {
  id: string;
  slug: string;
  title: string;
  tag_slug: string | null;
  version: number;
  layout: Region[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
  published_at?: string;
  meta_description?: string | null;
  og_image_url?: string | null;
}

export type MediaMode = "autoplay" | "static" | "image";

export type TemplateId =
  | "nota-principal"
  | "tres-notas-principales"
  | "dos-notas-secundarias"
  | "tres-notas-secundarias"
  | "cuatro-notas-secundarias"
  | "dos-notas-sin-foto"
  | "cuatro-notas-sin-foto"
  | "cuadricula"
  | "mas-notas-edm"
  | "edm-horizontal"
  | "edm-carrusel"
  | "banner"
  | "code-region"
  | "multimedia-reels"
  | "multimedia-youtube"
  | "video-destacado"
  | "instagram-nota"
  | "video-principal";

export type SlotVariant =
  | "nota-principal"
  | "main-left"
  | "main-right"
  | "secondary-photo"
  | "secondary-small"
  | "secondary-text"
  | "nota-edm"
  | "nota-edm-vertical"
  | "banner"
  | "code"
  | "multimedia-reel"
  | "multimedia-youtube"
  | "video-destacado-primary"
  | "video-destacado-secondary"
  | "instagram-nota-reel"
  | "instagram-nota-article"
  | "video-principal";

export type ReelSide = "left" | "right";
// instagram-nota formats: reels + notes.
export type InstagramNotaFormat = "1-1" | "1-2" | "2-1";
// Streaming shows whose logo and color video-principal can carry.
export type StreamingProgramId =
  | "hagamos-olas"
  | "14-toneladas"
  | "fenomeno-mundial"
  | "historia-otra-clase"
  | "ey-digamos-todo"
  | "desde-el-aula"
  | "estacion-piquetera"
  | "zurdos"
  | "trosko-nomics"
  | "editoriales"
  | "especial-fin-de-ano"
  | "prensa-obrera";

export interface SlotSpec {
  variant: SlotVariant;
  gridArea: string;
}

export interface TemplateSpec {
  label: string;
  slotsCount: number;
  gridTemplateColumns: string;
  gridTemplateRows?: string;
  gridTemplateAreas?: string;
  optionalSlots?: boolean;
  slots: SlotSpec[];
}

export interface Region {
  id: string;
  template: TemplateId;
  order: number;
  blocks: (Block | null)[];
  codeColumns?: number;
  codeColumnWidths?: number[];
  autoplay?: boolean;
  mediaMode?: MediaMode;
  // instagram-nota only: which side the reels sit on and how many reels and
  // notes it shows.
  reelSide?: ReelSide;
  instagramFormat?: InstagramNotaFormat;
  // video-principal only: show the red "EN VIVO" tag on the video, and which
  // show's logo/color the panel carries (absent = guess it from the video
  // title, "none" = plain panel).
  liveBadge?: boolean;
  program?: StreamingProgramId | "none";
  // video-destacado only: which side the video goes on (desktop; on mobile
  // the video always comes first). Absent = left.
  videoSide?: ReelSide;
}

export interface ArticleBlock {
  type: "article";
  articleId: string;
  snapshot: {
    title: string;
    excerpt: string;
    descripcion?: string;
    descripcionDestacado?: string | null;
    slug: string;
    imageUrl: string | null;
    imageSizes?: Record<string, string> | null;
    publishedAt: string;
    categoryName: string | null;
    categorySlug: string | null;
    volanta: string | null;
    author?: string | null;
    source?: "po" | "edm";
    youtubeVideoId?: string | null;
  };
  // Per-article override of the region's mediaMode (only meaningful when the
  // article has a YouTube video). Absent = follow the region.
  mediaMode?: MediaMode;
}

export interface BannerBlock {
  type: "banner";
  mediaId?: string;
  imageUrl: string;
  imageUrlMobile?: string;
  linkUrl: string;
  altText: string;
  openInNewTab: boolean;
}

export interface CodeBlock {
  type: "code";
  html: string;
}

export interface MultimediaBlock {
  type: "multimedia";
  platform: "youtube" | "instagram";
  url: string;
  videoId?: string;
  videoUrl?: string;
  title: string;
  publishedAt?: string;
  category?: string;
  thumbnailUrl?: string;
  accentColor?: string;
  // YouTube video description (video-principal shows it beside the video).
  description?: string;
  // Bloque flexible, YouTube only: this video's own mode (autoplay, static or
  // thumbnail). Absent = thumbnail.
  mediaMode?: MediaMode;
}

export type Block = ArticleBlock | BannerBlock | CodeBlock | MultimediaBlock;

export interface DragItem {
  type: "article" | "banner" | "code" | "multimedia";
  articleId?: string;
  snapshot?: ArticleBlock["snapshot"];
  bannerData?: Omit<BannerBlock, "type">;
  html?: string;
  multimediaData?: Omit<MultimediaBlock, "type">;
}

export const TEMPLATE_MOBILE_BREAKPOINT: Partial<Record<TemplateId, number>> = {
  "tres-notas-principales": 512,
  "dos-notas-secundarias": 512,
  "dos-notas-sin-foto": 512,
  cuadricula: 512,
  "tres-notas-secundarias": 736,
  "mas-notas-edm": 736,
  "video-destacado": 736,
  "instagram-nota": 736,
  "cuatro-notas-secundarias": 700,
  "cuatro-notas-sin-foto": 700,
  "multimedia-reels": 900,
  "multimedia-youtube": 900,
  "edm-horizontal": 1100,
};

export const TEMPLATE_SPECS: Record<TemplateId, TemplateSpec> = {
  "nota-principal": {
    label: "Nota principal",
    slotsCount: 1,
    gridTemplateColumns: "1fr",
    slots: [{ variant: "nota-principal", gridArea: "nota-principal" }],
    gridTemplateAreas: `"nota-principal"`,
  },
  "tres-notas-principales": {
    label: "3 notas principales",
    slotsCount: 3,
    gridTemplateColumns: "2fr 1fr",
    gridTemplateAreas: `"main top-right" "main bottom-right"`,
    slots: [
      { variant: "main-left", gridArea: "main" },
      { variant: "main-right", gridArea: "top-right" },
      { variant: "main-right", gridArea: "bottom-right" },
    ],
  },
  "dos-notas-secundarias": {
    label: "2 notas secundarias",
    slotsCount: 2,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateAreas: `"a b"`,
    slots: [
      { variant: "secondary-photo", gridArea: "a" },
      { variant: "secondary-photo", gridArea: "b" },
    ],
  },
  "tres-notas-secundarias": {
    label: "3 notas secundarias",
    slotsCount: 3,
    gridTemplateColumns: "1fr 1fr 1fr",
    gridTemplateAreas: `"a b c"`,
    slots: [
      { variant: "secondary-small", gridArea: "a" },
      { variant: "secondary-small", gridArea: "b" },
      { variant: "secondary-small", gridArea: "c" },
    ],
  },
  "cuatro-notas-secundarias": {
    label: "4 notas secundarias",
    slotsCount: 4,
    gridTemplateColumns: "1fr 1fr 1fr 1fr",
    gridTemplateAreas: `"a b c d"`,
    slots: [
      { variant: "secondary-small", gridArea: "a" },
      { variant: "secondary-small", gridArea: "b" },
      { variant: "secondary-small", gridArea: "c" },
      { variant: "secondary-small", gridArea: "d" },
    ],
  },
  "dos-notas-sin-foto": {
    label: "2 notas secundarias sin foto",
    slotsCount: 2,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateAreas: `"a b"`,
    slots: [
      { variant: "secondary-text", gridArea: "a" },
      { variant: "secondary-text", gridArea: "b" },
    ],
  },
  "cuatro-notas-sin-foto": {
    label: "4 notas sin foto",
    slotsCount: 4,
    gridTemplateColumns: "1fr 1fr 1fr 1fr",
    gridTemplateAreas: `"a b c d"`,
    slots: [
      { variant: "secondary-text", gridArea: "a" },
      { variant: "secondary-text", gridArea: "b" },
      { variant: "secondary-text", gridArea: "c" },
      { variant: "secondary-text", gridArea: "d" },
    ],
  },
  cuadricula: {
    label: "Cuadrícula",
    slotsCount: 6,
    gridTemplateColumns: "1fr 1fr 1fr",
    gridTemplateRows: "1fr 1fr",
    gridTemplateAreas: `"a1 a2 b1" "a3 a4 b2"`,
    slots: [
      { variant: "secondary-small", gridArea: "a1" },
      { variant: "secondary-small", gridArea: "a2" },
      { variant: "secondary-small", gridArea: "a3" },
      { variant: "secondary-small", gridArea: "a4" },
      { variant: "banner", gridArea: "b1" },
      { variant: "banner", gridArea: "b2" },
    ],
  },
  "edm-horizontal": {
    label: "EDM Horizontal",
    slotsCount: 5,
    optionalSlots: true,
    gridTemplateColumns: "repeat(5, 1fr)",
    gridTemplateAreas: `"a b c d e"`,
    slots: [
      { variant: "nota-edm-vertical", gridArea: "a" },
      { variant: "nota-edm-vertical", gridArea: "b" },
      { variant: "nota-edm-vertical", gridArea: "c" },
      { variant: "nota-edm-vertical", gridArea: "d" },
      { variant: "nota-edm-vertical", gridArea: "e" },
    ],
  },
  "edm-carrusel": {
    label: "Carrusel EDM (7 notas)",
    slotsCount: 7,
    optionalSlots: true,
    gridTemplateColumns: "repeat(7, 1fr)",
    gridTemplateAreas: `"a b c d e f g"`,
    slots: [
      { variant: "nota-edm-vertical", gridArea: "a" },
      { variant: "nota-edm-vertical", gridArea: "b" },
      { variant: "nota-edm-vertical", gridArea: "c" },
      { variant: "nota-edm-vertical", gridArea: "d" },
      { variant: "nota-edm-vertical", gridArea: "e" },
      { variant: "nota-edm-vertical", gridArea: "f" },
      { variant: "nota-edm-vertical", gridArea: "g" },
    ],
  },
  "mas-notas-edm": {
    label: "Más notas EDM",
    slotsCount: 16,
    optionalSlots: true,
    gridTemplateColumns: "1fr 1fr 1fr 1.3fr",
    gridTemplateRows: "repeat(7, minmax(0, 1fr))",
    gridTemplateAreas: `
      "a1 a2 a3 r1"
      "a1 a2 a3 r2"
      "a1 a2 a3 r3"
      "a4 a5 a6 r4"
      "a4 a5 a6 r5"
      "a7 a8 a9 r6"
      "a7 a8 a9 r7"
    `,
    slots: [
      { variant: "secondary-small", gridArea: "a1" },
      { variant: "secondary-small", gridArea: "a2" },
      { variant: "secondary-small", gridArea: "a3" },
      { variant: "secondary-small", gridArea: "a4" },
      { variant: "secondary-small", gridArea: "a5" },
      { variant: "secondary-small", gridArea: "a6" },
      { variant: "secondary-small", gridArea: "a7" },
      { variant: "secondary-small", gridArea: "a8" },
      { variant: "secondary-small", gridArea: "a9" },
      { variant: "nota-edm", gridArea: "r1" },
      { variant: "nota-edm", gridArea: "r2" },
      { variant: "nota-edm", gridArea: "r3" },
      { variant: "nota-edm", gridArea: "r4" },
      { variant: "nota-edm", gridArea: "r5" },
      { variant: "nota-edm", gridArea: "r6" },
      { variant: "nota-edm", gridArea: "r7" },
    ],
  },
  banner: {
    label: "Banner",
    slotsCount: 1,
    gridTemplateColumns: "1fr",
    gridTemplateAreas: `"banner"`,
    slots: [{ variant: "banner", gridArea: "banner" }],
  },
  "code-region": {
    label: "Bloque flexible: código, notas o banners (1 a 4 columnas)",
    slotsCount: 4,
    optionalSlots: true,
    gridTemplateColumns: "repeat(4, 1fr)",
    gridTemplateAreas: `"a b c d"`,
    slots: [
      { variant: "code", gridArea: "a" },
      { variant: "code", gridArea: "b" },
      { variant: "code", gridArea: "c" },
      { variant: "code", gridArea: "d" },
    ],
  },
  "multimedia-reels": {
    label: "Multimedia: Instagram Reels (5)",
    slotsCount: 5,
    optionalSlots: true,
    gridTemplateColumns: "repeat(5, 1fr)",
    gridTemplateAreas: `"r1 r2 r3 r4 r5"`,
    slots: [
      { variant: "multimedia-reel", gridArea: "r1" },
      { variant: "multimedia-reel", gridArea: "r2" },
      { variant: "multimedia-reel", gridArea: "r3" },
      { variant: "multimedia-reel", gridArea: "r4" },
      { variant: "multimedia-reel", gridArea: "r5" },
    ],
  },
  "multimedia-youtube": {
    label: "Multimedia: YouTube / Programas (10)",
    slotsCount: 10,
    optionalSlots: true,
    gridTemplateColumns: "repeat(4, 1fr)",
    gridTemplateAreas: `"y1 y2 y3 y4"`,
    slots: Array.from({ length: 10 }, (_, i) => ({
      variant: "multimedia-youtube" as const,
      gridArea: i < 4 ? `y${i + 1}` : "",
    })),
  },
  "video-destacado": {
    label: "Video + Nota o Video + Video (Autoplay)",
    slotsCount: 2,
    optionalSlots: true,
    gridTemplateColumns: "1.4fr 1fr",
    gridTemplateAreas: `"video-main companion"`,
    slots: [
      { variant: "video-destacado-primary", gridArea: "video-main" },
      { variant: "video-destacado-secondary", gridArea: "companion" },
    ],
  },
  "video-principal": {
    label: "Video principal (YouTube en vivo o subido)",
    slotsCount: 1,
    gridTemplateColumns: "1fr",
    gridTemplateAreas: `"video"`,
    slots: [{ variant: "video-principal", gridArea: "video" }],
  },
  // Slots: 0 reel, 1 note, 2 second note, 3 second reel. Which ones are used
  // depends on the region's instagramFormat (see instagramNotaSlots).
  "instagram-nota": {
    label: "Video de Instagram + Nota (1 o 2 reels, 1 o 2 notas)",
    slotsCount: 4,
    gridTemplateColumns: "1fr 2fr",
    gridTemplateAreas: `"reel nota"`,
    slots: [
      { variant: "instagram-nota-reel", gridArea: "reel" },
      { variant: "instagram-nota-article", gridArea: "nota" },
      { variant: "instagram-nota-article", gridArea: "" },
      { variant: "instagram-nota-reel", gridArea: "" },
    ],
  },
};

export function slotVariantAt(
  template: TemplateId,
  slotIndex: number,
): SlotVariant | null {
  return TEMPLATE_SPECS[template].slots[slotIndex]?.variant ?? null;
}

export function slotAcceptsBanner(variant: SlotVariant): boolean {
  return variant === "banner";
}

export function codeColumnWidthsFor(region: Region): number[] {
  const columns = region.codeColumns ?? 1;
  const stored = region.codeColumnWidths;
  return stored && stored.length === columns ? stored : Array(columns).fill(1);
}

export function slotAcceptsCode(variant: SlotVariant): boolean {
  return variant === "code";
}

// Templates whose mediaMode predates this helper: they always defaulted to
// playing the video. Every other region defaults to the article photo so
// layouts saved before the per-region selector keep rendering as before.
const VIDEO_FIRST_TEMPLATES: TemplateId[] = ["nota-principal", "video-destacado", "instagram-nota", "video-principal"];

export function resolveMediaMode(region: Region): MediaMode {
  if (region.mediaMode) return region.mediaMode;
  if (VIDEO_FIRST_TEMPLATES.includes(region.template)) {
    return region.autoplay === false ? "static" : "autoplay";
  }
  return "image";
}

// Slot variants whose card has a media area (ArticleMedia / NotaPrincipal).
// Text-only variants (secondary-text, "sin foto" regions) and EDM cards never
// show a video, so they don't get the mode selector.
const MEDIA_SLOT_VARIANTS: SlotVariant[] = [
  "nota-principal",
  "main-left",
  "main-right",
  "secondary-photo",
  "secondary-small",
  "instagram-nota-article",
  // Video + nota's note and the Bloque flexible's notes: photo by default,
  // each can switch to its video with its own selector.
  "video-destacado-secondary",
  "code",
];

// True if the article in this slot has a video its card can actually show.
export function slotHasArticleVideo(region: Region, slotIndex: number): boolean {
  const block = region.blocks[slotIndex];
  if (block?.type !== "article" || !block.snapshot.youtubeVideoId) return false;
  const variant = slotVariantAt(region.template, slotIndex);
  return !!variant && MEDIA_SLOT_VARIANTS.includes(variant);
}

export function countArticleVideos(region: Region): number {
  return region.blocks.filter((_, i) => slotHasArticleVideo(region, i)).length;
}

export function regionHasArticleVideo(region: Region): boolean {
  return countArticleVideos(region) > 0;
}

// Effective mode for one block: its own override, else the region's mode.
export function blockMediaMode(block: Block | null, regionMode: MediaMode | undefined): MediaMode | undefined {
  return ((block?.type === "article" || block?.type === "multimedia") && block.mediaMode) || regionMode;
}

export function resolveReelSide(region: Region): ReelSide {
  return region.reelSide ?? "left";
}

export function resolveInstagramFormat(region: Region): InstagramNotaFormat {
  return region.instagramFormat ?? "1-1";
}

// Slot indexes the region's format uses. Slots outside it keep their content
// (switching back brings it back) but aren't shown or required.
export function instagramNotaSlots(region: Region): { reels: number[]; notas: number[] } {
  const format = resolveInstagramFormat(region);
  return {
    reels: format === "2-1" ? [0, 3] : [0],
    notas: format === "1-2" ? [1, 2] : [1],
  };
}

// Slots that must be filled to publish.
export function requiredSlotIndexes(region: Region): number[] {
  if (region.template === "instagram-nota") {
    const { reels, notas } = instagramNotaSlots(region);
    return [...reels, ...notas];
  }
  if (TEMPLATE_SPECS[region.template].optionalSlots) return [];
  return TEMPLATE_SPECS[region.template].slots.map((_, i) => i);
}

// slotAccepts only knows the block type; the instagram-nota reel slot also
// needs the platform, so drops and swaps go through this one.
export function blockFitsSlot(variant: SlotVariant, block: Block): boolean {
  if (!slotAccepts(variant, block.type)) return false;
  if (variant === "instagram-nota-reel") {
    return block.type === "multimedia" && block.platform === "instagram";
  }
  if (variant === "video-principal") {
    return block.type === "multimedia" && block.platform === "youtube";
  }
  return true;
}

export function slotAccepts(variant: SlotVariant, blockType: Block["type"]): boolean {
  if (slotAcceptsCode(variant)) return true;
  if (variant === "instagram-nota-reel" || variant === "video-principal") return blockType === "multimedia";
  if (variant === "instagram-nota-article") return blockType === "article";
  if (variant === "video-destacado-primary") {
    return blockType === "multimedia";
  }
  if (variant === "video-destacado-secondary") {
    return blockType === "article" || blockType === "multimedia" || blockType === "code";
  }
  if (variant === "multimedia-reel" || variant === "multimedia-youtube") {
    return blockType === "multimedia";
  }
  if (slotAcceptsBanner(variant)) return blockType === "banner" || blockType === "code";
  return blockType === "article";
}