import { Fragment, useEffect, useRef, useState } from "react";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { useLayoutStore } from "../../store/layoutStore";
import { useTapPlaceStore } from "../../store/tapPlaceStore";
import { applySourceToSlot } from "../../hooks/useDragHandlers";
import { edmArticles } from "../../sources/edm-articles";
import {
  fetchLatestYoutubeVideos,
  fetchLatestInstagramReels,
  resolveInstagramPostFromUrl,
  fetchYoutubeVideoDetails,
} from "../../sources/multimedia-feed";
import { STREAMING_PROGRAMS, detectStreamingProgram, resolveStreamingProgram } from "../../lib/streamingPrograms";
import {
  TEMPLATE_SPECS,
  TEMPLATE_MOBILE_BREAKPOINT,
  slotAccepts,
  codeColumnWidthsFor,
  resolveMediaMode,
  regionHasArticleVideo,
  countArticleVideos,
  slotHasArticleVideo,
  blockMediaMode,
  resolveReelSide,
  resolveInstagramFormat,
  instagramNotaSlots,
  type ArticleBlock,
  type BannerBlock,
  type CodeBlock,
  type Block,
  type MediaMode,
  type MultimediaBlock,
  type InstagramNotaFormat,
  type Region,
  type ReelSide,
  type StreamingProgramId,
  type SlotVariant,
} from "../../types/layout";
import InstagramNotaLayout, { InstagramNotaArticle } from "../renderer/InstagramNotaLayout";
import logoEdm from "../../assets/logo-edm.svg";
import YoutubeIframe from "../renderer/YoutubeIframe";
import { extractYoutubeId } from "../../lib/youtube";
import { CardDensityProvider } from "../renderer/cards/CardDensity";
import {
  MainLeftArticle,
  MainRightArticle,
  InstagramNotaReel,
  VideoPrincipal,
  FlexibleArticleCard,
  FlexibleMediaCard,
  MultimediaReelCard,
  NotaEDM,
  NotaEDMVertical,
  NotaPrincipal,
  SecondaryPhotoArticle,
  SecondarySmallArticle,
  SecondaryTextArticle,
} from "../renderer/cards";

interface Props {
  region: Region;
}

const GRID_MOBILE_CLASSES: Record<number, string> = {
  512: "@max-[512px]:grid-cols-1! @max-[512px]:[grid-template-rows:none]! @max-[512px]:[grid-template-areas:none]!",
  736: "@max-[736px]:grid-cols-1! @max-[736px]:[grid-template-rows:none]! @max-[736px]:[grid-template-areas:none]!",
  700: "@max-[700px]:grid-cols-1! @max-[700px]:[grid-template-rows:none]! @max-[700px]:[grid-template-areas:none]!",
  900: "@max-[900px]:grid-cols-1! @max-[900px]:[grid-template-rows:none]! @max-[900px]:[grid-template-areas:none]!",
};
const DEFAULT_GRID_MOBILE_CLASSES = "@max-md:grid-cols-1! @max-md:[grid-template-rows:none]! @max-md:[grid-template-areas:none]!";

const SLOT_MOBILE_CLASSES: Record<number, string> = {
  512: "@max-[512px]:[grid-area:auto]!",
  736: "@max-[736px]:[grid-area:auto]!",
  700: "@max-[700px]:[grid-area:auto]!",
  900: "@max-[900px]:[grid-area:auto]!",
};
const DEFAULT_SLOT_MOBILE_CLASSES = "@max-md:[grid-area:auto]!";

function extractInstagramShortcode(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

function getSnapshotImageUrl(snapshot: ArticleBlock["snapshot"]): string {
  const snap = snapshot as Record<string, unknown>;
  const candidates = [
    snap.imageUrl,
    snap.thumbnailUrl,
    snap.image,
    snap.cover,
    snap.coverUrl,
  ];
  for (const val of candidates) {
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

function getSnapshotEdition(snapshot: ArticleBlock["snapshot"]): string {
  const snap = snapshot as Record<string, unknown>;
  const raw =
    snap.edition ??
    snap.edicion ??
    snap.editionLabel ??
    snap.edicionLabel ??
    snap.issue ??
    snap.editionNumber ??
    snap.numero;

  if (typeof raw === "number" && Number.isFinite(raw)) {
    return `EDM Digital #${raw}`;
  }
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim();
    return /^\d+$/.test(trimmed) ? `EDM Digital #${trimmed}` : trimmed;
  }
  return "";
}

function formatDateDdMmYyyy(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getUTCDate()).padStart(2, "0");
    const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
    const year = parsed.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }
  return trimmed;
}

function getSnapshotDate(snapshot: ArticleBlock["snapshot"]): string {
  const snap = snapshot as Record<string, unknown>;
  const raw =
    snap.date ??
    snap.fecha ??
    snap.publishedAt ??
    snap.createdAt;

  if (typeof raw === "string" && raw.trim()) {
    return formatDateDdMmYyyy(raw);
  }
  return "";
}

function EdmHomogenizedCard({
  article,
  compact = false,
  equalHeight = false,
}: {
  article: ArticleBlock;
  compact?: boolean;
  equalHeight?: boolean;
}) {
  const snap = article.snapshot as {
    title?: string;
    author?: string;
    authors?: string[];
  };
  const title = snap.title ?? "";
  const author =
    snap.author ??
    (Array.isArray(snap.authors) ? snap.authors.join(", ") : "");
  const imageUrl = getSnapshotImageUrl(article.snapshot);
  const edition = getSnapshotEdition(article.snapshot);
  const date = getSnapshotDate(article.snapshot);

  return (
    <div className="flex h-full w-full flex-col justify-start overflow-hidden bg-[#191919] text-white">
      {imageUrl && (
        <div
          className={
            equalHeight
              ? "max-h-[210px] w-full shrink-0 overflow-hidden sm:max-h-[235px]"
              : "min-h-0 flex-1 overflow-hidden"
          }
        >
          <img
            src={imageUrl}
            alt={title || "Nota EDM"}
            className={
              equalHeight
                ? "h-full max-h-[210px] w-full object-cover sm:max-h-[235px]"
                : "h-full w-full object-cover"
            }
          />
        </div>
      )}
      <div
        className={`flex flex-1 flex-col justify-start ${
          equalHeight ? "px-4 pt-3 pb-4" : "px-4 pt-3 pb-5"
        }`}
      >
        {(edition || date) && (
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            {edition && (
              <span className="edm-meta-cascadia rounded-full bg-[#3a1614] px-2 py-0.5 text-[10.5px] tracking-wide text-[#ff6b57]">
                {edition}
              </span>
            )}
            {date && (
              <span className="edm-date-inter rounded-full border border-neutral-700 bg-[#222225] px-2.5 py-0.5 text-[11px] tracking-tight text-neutral-100">
                {date}
              </span>
            )}
          </div>
        )}
        <h3
          className={`edm-title-oswald ${
            compact || equalHeight
              ? "text-xl leading-snug sm:text-2xl"
              : "text-2xl leading-tight sm:text-[28px]"
          } tracking-tight text-white`}
        >
          {title}
        </h3>
        {author && (
          <span
            className={`edm-meta-cascadia ${
              equalHeight || compact ? "mt-2" : "mt-3"
            } block text-[13px] uppercase tracking-wider text-red-500`}
          >
            {author}
          </span>
        )}
      </div>
    </div>
  );
}

export default function RegionTemplate({ region }: Props) {
  const setRegionVideoSide = useLayoutStore((s) => s.setRegionVideoSide);
  if (region.template === "cuadricula") {
    return <CuadriculaTemplate region={region} />;
  }
  if (region.template === "mas-notas-edm") {
    return <MasNotasEdmTemplate region={region} />;
  }
  if (region.template === "edm-horizontal") {
    return <EdmHorizontalTemplate region={region} />;
  }
  if (region.template === "edm-carrusel") {
    return <EdmCarruselTemplate region={region} />;
  }
  if (region.template === "code-region") {
    return <CodeRegionTemplate region={region} />;
  }
  if (region.template === "multimedia-youtube") {
    return <YoutubeCarouselTemplate region={region} />;
  }
  if (region.template === "multimedia-reels") {
    return <InstagramReelsTemplate region={region} />;
  }
  if (region.template === "instagram-nota") {
    return <InstagramNotaTemplate region={region} />;
  }
  if (region.template === "video-principal") {
    return <VideoPrincipalTemplate region={region} />;
  }

  const spec = TEMPLATE_SPECS[region.template];
  const breakpoint = TEMPLATE_MOBILE_BREAKPOINT[region.template];
  const gridClasses = breakpoint ? GRID_MOBILE_CLASSES[breakpoint] : DEFAULT_GRID_MOBILE_CLASSES;
  const slotClasses = breakpoint ? SLOT_MOBILE_CLASSES[breakpoint] : DEFAULT_SLOT_MOBILE_CLASSES;

  const isVideoDestacado = region.template === "video-destacado";
  const videoRight = isVideoDestacado && region.videoSide === "right";
  const showMediaControls = isVideoDestacado || regionHasArticleVideo(region);
  const mediaMode = resolveMediaMode(region);
  const autoplay = region.autoplay ?? true;

  return (
    <div>
      {showMediaControls && (
        <MediaModeControls
          region={region}
          label={isVideoDestacado ? "Modo del video principal:" : "Todas las notas con video:"}
          showImageOption={!isVideoDestacado}
        />
      )}
      {isVideoDestacado && (
        <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border border-surface-inset bg-white px-3 py-1.5 text-xs">
          <OptionGroup
            label="Video a la:"
            value={videoRight ? "right" : "left"}
            options={[
              { value: "left", label: "Izquierda" },
              { value: "right", label: "Derecha" },
            ]}
            onChange={(v) => setRegionVideoSide(region.id, v as ReelSide)}
          />
        </div>
      )}
      <div
        className={`grid min-h-[120px] gap-2.5 ${gridClasses}`}
        style={{
          // video-destacado with the video on the right: columns and areas mirrored.
          gridTemplateColumns: videoRight ? "1fr 1.4fr" : spec.gridTemplateColumns,
          gridTemplateRows: spec.gridTemplateRows,
          gridTemplateAreas: videoRight ? `"companion video-main"` : spec.gridTemplateAreas,
        }}
      >
        {spec.slots.map((slot, slotIndex) => (
          <SlotCell
            key={slotIndex}
            regionId={region.id}
            slotIndex={slotIndex}
            variant={slot.variant}
            gridArea={slot.gridArea}
            block={region.blocks[slotIndex]}
            gridAreaResetClass={slotClasses}
            autoplay={autoplay}
            // video-destacado's region mode is the main video's; its note
            // starts on the photo and has its own selector.
            mediaMode={slot.variant === "video-destacado-secondary" ? undefined : mediaMode}
          />
        ))}
      </div>
    </div>
  );
}

function InstagramReelsTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS["multimedia-reels"];
  const clearSlot = useLayoutStore((s) => s.clearSlot);

  const handleClearAll = () => {
    spec.slots.forEach((_, idx) => {
      clearSlot(region.id, idx);
    });
  };

  return (
    <div>
      <AutoMultimediaBar region={region} onClearAll={handleClearAll} />
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-extrabold uppercase tracking-wider text-neutral-900">
          Instagram · @prensaobrera
        </h2>
        <a
          href="https://www.instagram.com/prensaobrera/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[#9C0015] hover:underline"
        >
          Ver más en Instagram →
        </a>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {spec.slots.map((slot, slotIndex) => (
          <SlotCell
            key={slotIndex}
            regionId={region.id}
            slotIndex={slotIndex}
            variant={slot.variant}
            gridArea=""
            block={region.blocks[slotIndex] ?? null}
            gridAreaResetClass=""
          />
        ))}
      </div>
    </div>
  );
}

// The program picker lists shows alphabetically (STREAMING_PROGRAMS keeps its
// own order, which decides title detection).
const PROGRAMS_BY_NAME = [...STREAMING_PROGRAMS].sort((a, b) =>
  a.name.localeCompare(b.name, "es", { sensitivity: "base", numeric: true }),
);

function VideoPrincipalTemplate({ region }: { region: Region }) {
  const setRegionLiveBadge = useLayoutStore((s) => s.setRegionLiveBadge);
  const setRegionProgram = useLayoutStore((s) => s.setRegionProgram);
  const setSlotBlock = useLayoutStore((s) => s.setSlotBlock);
  const live = region.liveBadge ?? false;
  const video = region.blocks[0]?.type === "multimedia" ? region.blocks[0] : null;
  const detected = detectStreamingProgram(video?.title);
  const editVideo = (patch: Partial<MultimediaBlock>) => {
    if (video) setSlotBlock(region.id, 0, { ...video, ...patch });
  };

  // Videos placed before descriptions were fetched have none: fetch it once.
  // "" marks "looked, nothing usable", so it isn't fetched again.
  const missingId = video && video.description === undefined ? video.videoId : undefined;
  useEffect(() => {
    if (!missingId) return;
    let cancelled = false;
    void fetchYoutubeVideoDetails(missingId).then(({ description }) => {
      if (cancelled) return;
      const current = useLayoutStore.getState().layout?.layout.find((r) => r.id === region.id)?.blocks[0];
      if (current?.type === "multimedia" && current.videoId === missingId && current.description === undefined) {
        setSlotBlock(region.id, 0, { ...current, description: description ?? "" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [missingId, region.id, setSlotBlock]);

  return (
    <div>
      <MediaModeControls region={region} label="Modo del video:" showImageOption imageLabel="Miniatura" />
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border border-surface-inset bg-white px-3 py-1.5 text-xs">
        <label className="flex items-center gap-1.5">
          <span className="font-semibold text-text-secondary">Programa:</span>
          <select
            value={region.program ?? "auto"}
            onChange={(e) => {
              const v = e.target.value;
              setRegionProgram(region.id, v === "auto" ? undefined : (v as StreamingProgramId | "none"));
            }}
            className="rounded border border-surface-inset bg-white px-1.5 py-1 text-[11px] font-semibold text-text-primary"
          >
            <option value="auto">Automático{detected ? ` (${detected.name})` : " (por el título)"}</option>
            <option value="none">Ninguno</option>
            {PROGRAMS_BY_NAME.map((p) => (
              <option key={p.id} value={p.id}>
                {/* Builder-only flourish for the year-end special. */}
                {p.id === "especial-fin-de-ano" ? `${p.name} \u{1F389}\u{1F385}` : p.name}
              </option>
            ))}
          </select>
        </label>
        <OptionGroup
          label="Etiqueta EN VIVO:"
          value={live ? "on" : "off"}
          options={[
            { value: "off", label: "No" },
            { value: "on", label: "Sí" },
          ]}
          onChange={(v) => setRegionLiveBadge(region.id, v === "on")}
        />
        {!video && <span className="text-text-tertiary">Pegá el link del video o del vivo (youtube.com/live/…).</span>}
      </div>
      <SlotCell
        regionId={region.id}
        slotIndex={0}
        variant="video-principal"
        gridArea=""
        block={region.blocks[0] ?? null}
        gridAreaResetClass=""
        mediaMode={resolveMediaMode(region)}
      />
      {video && (
        <div className="mt-2 flex flex-col gap-1.5 rounded-md border border-surface-inset bg-white px-3 py-2 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-text-secondary">Título (de YouTube, editable)</span>
            <input
              value={video.title}
              onChange={(e) => editVideo({ title: e.target.value })}
              className="rounded border border-surface-inset px-2 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-text-secondary">Descripción (de YouTube, editable)</span>
            <textarea
              value={video.description ?? ""}
              onChange={(e) => editVideo({ description: e.target.value })}
              rows={3}
              placeholder="YouTube no trae descripción (o solo el texto de 'Bancá a Prensa Obrera'): escribila acá. Si es de un programa, se muestra su lema y horario."
              className="resize-y rounded border border-surface-inset px-2 py-1 text-xs text-text-primary outline-none focus:border-accent-primary"
            />
          </label>
        </div>
      )}
    </div>
  );
}

function InstagramNotaTemplate({ region }: { region: Region }) {
  const setRegionInstagramNota = useLayoutStore((s) => s.setRegionInstagramNota);
  const reelSide = resolveReelSide(region);
  const format = resolveInstagramFormat(region);
  const { reels, notas } = instagramNotaSlots(region);
  const cell = (slotIndex: number, fullSize: boolean) => (
    <SlotCell
      regionId={region.id}
      slotIndex={slotIndex}
      variant={TEMPLATE_SPECS["instagram-nota"].slots[slotIndex].variant}
      gridArea=""
      block={region.blocks[slotIndex] ?? null}
      gridAreaResetClass=""
      fullSize={fullSize}
      mediaMode={resolveMediaMode(region)}
    />
  );

  return (
    <div>
      <MediaModeControls region={region} label="Videos (reels y notas con video):" showImageOption imageLabel="Foto (miniatura)" />
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-surface-inset bg-white px-3 py-1.5 text-xs">
        <OptionGroup
          label="Formato:"
          value={format}
          options={INSTAGRAM_FORMAT_OPTIONS}
          onChange={(instagramFormat) => setRegionInstagramNota(region.id, { instagramFormat })}
        />
        <OptionGroup
          label="Reels a la:"
          value={reelSide}
          options={REEL_SIDE_OPTIONS}
          onChange={(side) => setRegionInstagramNota(region.id, { reelSide: side })}
        />
      </div>
      <InstagramNotaLayout
        reelSide={reelSide}
        reels={reels.map((i) => cell(i, false))}
        notas={notas.map((i) => cell(i, true))}
      />
    </div>
  );
}

function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="font-semibold text-text-secondary">{label}</span>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-semibold transition ${
            value === opt.value
              ? "bg-[#9C0015] text-white"
              : "bg-surface-base text-text-secondary hover:bg-surface-accent"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const INSTAGRAM_FORMAT_OPTIONS: { value: InstagramNotaFormat; label: string }[] = [
  { value: "1-1", label: "1 reel + 1 nota" },
  { value: "1-2", label: "1 reel + 2 notas" },
  { value: "2-1", label: "2 reels + 1 nota" },
];

const REEL_SIDE_OPTIONS: { value: ReelSide; label: string }[] = [
  { value: "left", label: "Izquierda" },
  { value: "right", label: "Derecha" },
];

// Region-level video mode. Applies to every article in the region that has a
// YouTube video (and to the primary video in video-destacado).
function MediaModeControls({
  region,
  label,
  showImageOption = false,
  imageLabel = "Foto del artículo",
}: {
  region: Region;
  label: string;
  showImageOption?: boolean;
  imageLabel?: string;
}) {
  const setRegionMediaMode = useLayoutStore((s) => s.setRegionMediaMode);
  const currentMode = resolveMediaMode(region);
  const hasOverrides = region.blocks.some((b) => b?.type === "article" && !!b.mediaMode);

  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-surface-inset bg-white px-3 py-1.5 text-xs">
      <span className="font-semibold text-text-secondary">
        {label}
        {hasOverrides && (
          <span className="ml-1.5 font-normal text-text-tertiary">
            (algunas notas tienen modo propio; elegir acá las iguala a todas)
          </span>
        )}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setRegionMediaMode(region.id, "autoplay")}
          className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-semibold transition ${
            currentMode === "autoplay"
              ? "bg-[#9C0015] text-white"
              : "bg-surface-base text-text-secondary hover:bg-surface-accent"
          }`}
        >
          Autoplay (mute)
        </button>
        <button
          type="button"
          onClick={() => setRegionMediaMode(region.id, "static")}
          className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-semibold transition ${
            currentMode === "static"
              ? "bg-[#9C0015] text-white"
              : "bg-surface-base text-text-secondary hover:bg-surface-accent"
          }`}
        >
          Estático (sin autoplay)
        </button>
        {showImageOption && (
          <button
            type="button"
            onClick={() => setRegionMediaMode(region.id, "image")}
            className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-semibold transition ${
              currentMode === "image"
                ? "bg-[#9C0015] text-white"
                : "bg-surface-base text-text-secondary hover:bg-surface-accent"
            }`}
          >
            {imageLabel}
          </button>
        )}
      </div>
    </div>
  );
}

const SLOT_MODE_OPTIONS: { mode: MediaMode; label: string; title: string }[] = [
  { mode: "autoplay", label: "Auto", title: "Video con autoplay (mute)" },
  { mode: "static", label: "Estático", title: "Video sin autoplay" },
  { mode: "image", label: "Foto", title: "Foto del artículo" },
];

// Per-article override of the region's video mode, overlaid on the slot.
function SlotMediaModeControl({
  regionId,
  slotIndex,
  current,
  overridden,
  imageLabel,
}: {
  regionId: string;
  slotIndex: number;
  current: MediaMode;
  overridden: boolean;
  // Name of the "image" option ("Miniatura" for a YouTube video).
  imageLabel?: string;
}) {
  const setSlotMediaMode = useLayoutStore((s) => s.setSlotMediaMode);

  return (
    <div
      className="absolute left-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-md bg-white/95 p-0.5 shadow-md ring-1 ring-black/10"
      title={overridden ? "Modo propio de esta nota" : "Sigue el modo de la región"}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {SLOT_MODE_OPTIONS.map(({ mode, label, title }) => (
        <button
          key={mode}
          type="button"
          title={title}
          onClick={() => setSlotMediaMode(regionId, slotIndex, mode)}
          className={`cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
            current === mode
              ? overridden
                ? "bg-[#9C0015] text-white"
                : "bg-neutral-700 text-white"
              : "text-text-secondary hover:bg-surface-accent"
          }`}
        >
          {mode === "image" && imageLabel ? imageLabel : label}
        </button>
      ))}
    </div>
  );
}

function YoutubeCarouselTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS["multimedia-youtube"];
  const clearSlot = useLayoutStore((s) => s.clearSlot);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: "prev" | "next") => {
    if (!scrollRef.current) return;
    const offset = direction === "next" ? 560 : -560;
    scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleClearAll = () => {
    spec.slots.forEach((_, idx) => {
      clearSlot(region.id, idx);
    });
  };

  return (
    <div>
      <AutoMultimediaBar region={region} />

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
          Carrusel de 10 videos (arrastrá para mover, quitá con × o pegá un link en slots vacíos)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClearAll}
            className="cursor-pointer rounded-md bg-gradient-to-b from-[#d9162e] to-[#9C0015] px-3 py-1 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(217,22,46,0.55)] ring-1 ring-white/30 transition hover:brightness-125 hover:shadow-[0_0_18px_rgba(239,35,60,0.85)] active:scale-95"
          >
            Vaciar todos
          </button>
          <button
            type="button"
            onClick={() => handleScroll("prev")}
            aria-label="Anterior"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#e11d38] to-[#9C0015] text-base font-extrabold text-white shadow-[0_0_12px_rgba(225,29,56,0.6)] ring-1 ring-white/35 transition hover:scale-105 hover:brightness-125 hover:shadow-[0_0_18px_rgba(244,63,94,0.9)] active:scale-95"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => handleScroll("next")}
            aria-label="Siguiente"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#e11d38] to-[#9C0015] text-base font-extrabold text-white shadow-[0_0_12px_rgba(225,29,56,0.6)] ring-1 ring-white/35 transition hover:scale-105 hover:brightness-125 hover:shadow-[0_0_18px_rgba(244,63,94,0.9)] active:scale-95"
          >
            ›
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2"
      >
        {spec.slots.map((slot, slotIndex) => (
          <div
            key={slotIndex}
            className="w-[275px] shrink-0 snap-start"
          >
            <SlotCell
              regionId={region.id}
              slotIndex={slotIndex}
              variant={slot.variant}
              gridArea=""
              block={region.blocks[slotIndex] ?? null}
              gridAreaResetClass=""
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function AutoMultimediaBar({
  region,
  onClearAll,
}: {
  region: Region;
  onClearAll?: () => void;
}) {
  const setSlotBlock = useLayoutStore((s) => s.setSlotBlock);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const didAutoSyncRef = useRef(false);

  const isYoutube = region.template === "multimedia-youtube";
  const isEmpty = region.blocks.every((b) => b === null);

  const syncNow = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = isYoutube
        ? await fetchLatestYoutubeVideos(10)
        : await fetchLatestInstagramReels(5);

      if (items.length === 0) {
        setError(
          isYoutube
            ? "No se encontraron videos recientes en el canal."
            : "No se encontraron publicaciones recientes en Instagram.",
        );
        return;
      }

      items.forEach((block, index) => {
        setSlotBlock(region.id, index, block);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al sincronizar");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isEmpty && !didAutoSyncRef.current) {
      didAutoSyncRef.current = true;
      syncNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClearClick = () => {
    didAutoSyncRef.current = true;
    onClearAll?.();
  };

  return (
    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-surface-inset bg-white px-3 py-2 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-text-primary">
          {isYoutube ? "YouTube (@PrensaObreraCom)" : "Instagram (@prensaobrera)"}
        </span>
        {error && <span className="text-amber-700">{error}</span>}
      </div>
      <div className="flex items-center gap-2">
        {onClearAll && (
          <button
            type="button"
            onClick={handleClearClick}
            className="cursor-pointer rounded border border-surface-inset bg-surface-base px-2.5 py-1 text-[11px] font-semibold text-text-secondary transition hover:bg-surface-accent"
          >
            Vaciar todos
          </button>
        )}
        <button
          type="button"
          onClick={syncNow}
          disabled={loading}
          className="cursor-pointer rounded bg-[#9C0015] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "Sincronizando..." : "↻ Traer últimos automáticamente"}
        </button>
      </div>
    </div>
  );
}

function CuadriculaTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS.cuadricula;
  const articleSlots = spec.slots.slice(0, 4);
  const bannerSlots = spec.slots.slice(4, 6);
  const mediaMode = resolveMediaMode(region);

  // Mirrors CuadriculaRender: banners split the article grid's height into
  // two equal rows. [contain:size] stops the banner image from driving row
  // height, so both banners always match.
  return (
    <div>
      {regionHasArticleVideo(region) && (
        <MediaModeControls region={region} label="Todas las notas con video:" showImageOption />
      )}
      <div className="flex min-h-[120px] flex-col gap-2.5 @[512px]:flex-row @[512px]:items-stretch">
        <div className="grid flex-2 grid-cols-2 grid-rows-[1fr_1fr] gap-2.5 @max-[512px]:grid-cols-1!">
          {articleSlots.map((slot, i) => (
            <SlotCell key={i} regionId={region.id} slotIndex={i} variant={slot.variant} gridArea="" block={region.blocks[i]} mediaMode={mediaMode} />
          ))}
        </div>

        <div className="grid flex-1 grid-rows-[1fr_1fr] gap-2.5">
          {bannerSlots.map((slot, i) => (
            <div key={i} className="h-[200px] min-h-0 overflow-hidden @[512px]:h-auto @[512px]:min-h-[140px] @[512px]:[contain:size]">
              <SlotCell regionId={region.id} slotIndex={4 + i} variant={slot.variant} gridArea="" block={region.blocks[4 + i]} fullSize />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MasNotasEdmTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS["mas-notas-edm"];
  const leftSlots = spec.slots.slice(0, 9);
  const rightSlots = spec.slots.slice(9);
  const setSlotBlock = useLayoutStore((s) => s.setSlotBlock);
  const clearSlot = useLayoutStore((s) => s.clearSlot);
  const [loadingAuto, setLoadingAuto] = useState(false);
  const didAutoFillRef = useRef<string | null>(null);

  const fillAutoEdm = async (signal?: AbortSignal) => {
    setLoadingAuto(true);
    try {
      const res = await edmArticles.fetchPage("", null, rightSlots.length, signal);
      res.items.slice(0, rightSlots.length).forEach((item, i) => {
        setSlotBlock(region.id, 9 + i, {
          type: "article",
          articleId: item.id,
          snapshot: item.snapshot,
        });
      });
    } catch {
      // Ignora abort o error de red puntual
    } finally {
      setLoadingAuto(false);
    }
  };

  useEffect(() => {
    const allRightEmpty = rightSlots.every((_, i) => !region.blocks[9 + i]);
    if (allRightEmpty && didAutoFillRef.current !== region.id) {
      didAutoFillRef.current = region.id;
      const controller = new AbortController();
      fillAutoEdm(controller.signal);
      return () => controller.abort();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region.id]);

  const handleClearRight = () => {
    rightSlots.forEach((_, i) => clearSlot(region.id, 9 + i));
  };

  return (
    <>
    {regionHasArticleVideo(region) && (
      <MediaModeControls region={region} label="Todas las notas con video:" showImageOption />
    )}
    <div className="flex min-h-[120px] flex-col gap-2.5 @[736px]:flex-row @[736px]:items-stretch">
      <CardDensityProvider value="compact">
      <div
        className="grid flex-3 gap-2.5 @max-[736px]:grid-cols-1!"
        style={{ gridTemplateColumns: "1fr 1fr 1fr" }}
      >
        {leftSlots.map((slot, i) => (
          <SlotCell
            key={i}
            regionId={region.id}
            slotIndex={i}
            variant={slot.variant}
            gridArea=""
            block={region.blocks[i] ?? null}
            mediaMode={resolveMediaMode(region)}
          />
        ))}
      </div>
      </CardDensityProvider>

      <div className="flex flex-[1.3] flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#19191d] via-[#131316] to-[#0d0d10] p-4 shadow-[0_16px_40px_-10px_rgba(0,0,0,0.65)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <img src={logoEdm} alt="En defensa del marxismo" className="h-5 w-auto" />
            <span className="border-l border-white/15 pl-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#e23b1a]">
              [ÚLTIMOS ARTÍCULOS]
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleClearRight}
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/80 hover:bg-white/15"
            >
              Vaciar
            </button>
            <button
              type="button"
              onClick={() => fillAutoEdm()}
              disabled={loadingAuto}
              className="cursor-pointer rounded-full border border-white/15 bg-[#e23b1a] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {loadingAuto ? "..." : `↻ Traer Últimas ${rightSlots.length}`}
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-2">
          {rightSlots.map((slot, i) => {
            const slotIndex = 9 + i;
            return (
              <div key={slotIndex} className="relative flex-1">
                <SlotCell
                  regionId={region.id}
                  slotIndex={slotIndex}
                  variant={slot.variant}
                  gridArea=""
                  block={region.blocks[slotIndex] ?? null}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
    </>
  );
}

function EdmHorizontalTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS["edm-horizontal"];

  return (
    <div className="bg-red-600 p-3">
      <div className="mb-2">
        <img src={logoEdm} alt="EDM" className="h-7 w-auto brightness-0 invert" />
      </div>
      <div className="grid gap-2.5 @max-[1100px]:grid-cols-1!" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
        {spec.slots.map((slot, i) => (
          <SlotCell
            key={i}
            regionId={region.id}
            slotIndex={i}
            variant={slot.variant}
            gridArea=""
            block={region.blocks[i]}
          />
        ))}
      </div>
    </div>
  );
}

function EdmCarruselTemplate({ region }: { region: Region }) {
  const spec = TEMPLATE_SPECS["edm-carrusel"];
  const carouselRef = useRef<HTMLDivElement>(null);
  const setSlotBlock = useLayoutStore((s) => s.setSlotBlock);
  const clearSlot = useLayoutStore((s) => s.clearSlot);
  const [loadingAuto, setLoadingAuto] = useState(false);
  const didAutoFillRef = useRef<string | null>(null);

  const totalSlots = spec.slots.length;

  const fillAutoEdm = async (signal?: AbortSignal) => {
    setLoadingAuto(true);
    try {
      const res = await edmArticles.fetchPage("", null, totalSlots, signal);
      res.items.slice(0, totalSlots).forEach((item, i) => {
        setSlotBlock(region.id, i, {
          type: "article",
          articleId: item.id,
          snapshot: item.snapshot,
        });
      });
    } catch {
      // Ignora abort o error de red puntual
    } finally {
      setLoadingAuto(false);
    }
  };

  useEffect(() => {
    const allEmpty = spec.slots.every((_, i) => !region.blocks[i]);
    if (allEmpty && didAutoFillRef.current !== region.id) {
      didAutoFillRef.current = region.id;
      const controller = new AbortController();
      fillAutoEdm(controller.signal);
      return () => controller.abort();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region.id]);

  const handleClearAll = () => {
    spec.slots.forEach((_, i) => clearSlot(region.id, i));
  };

  const scrollLeft = () => {
    carouselRef.current?.scrollBy({ left: -260, behavior: "smooth" });
  };

  const scrollRight = () => {
    carouselRef.current?.scrollBy({ left: 260, behavior: "smooth" });
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#19191d] via-[#131316] to-[#0d0d10] p-4 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3">
          <img src={logoEdm} alt="EDM" className="h-6 w-auto" />
          <span className="border-l border-white/15 pl-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[#e23b1a]">
            [ÚLTIMOS ARTÍCULOS]
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/75">
            {totalSlots} notas (editable)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClearAll}
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 hover:bg-white/15"
          >
            Vaciar
          </button>
          <button
            type="button"
            onClick={() => fillAutoEdm()}
            disabled={loadingAuto}
            className="cursor-pointer rounded-full border border-white/15 bg-[#e23b1a] px-3 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {loadingAuto ? "Cargando..." : `↻ Traer Últimas ${totalSlots}`}
          </button>
          <button
            type="button"
            onClick={scrollLeft}
            aria-label="Anterior"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#e23b1a] text-sm font-bold text-white"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={scrollRight}
            aria-label="Siguiente"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#e23b1a] text-sm font-bold text-white"
          >
            ›
          </button>
        </div>
      </div>

      <div
        ref={carouselRef}
        className="edm-carousel-scroll flex gap-3 overflow-x-auto pb-3 scroll-smooth"
      >
        {spec.slots.map((slot, i) => (
          <div key={i} className="relative min-w-[235px] max-w-[250px] shrink-0">
            <SlotCell
              regionId={region.id}
              slotIndex={i}
              variant={slot.variant}
              gridArea=""
              block={region.blocks[i] ?? null}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function CodeRegionTemplate({ region }: { region: Region }) {
  const setCodeColumns = useLayoutStore((s) => s.setCodeColumns);
  const removeCodeColumn = useLayoutStore((s) => s.removeCodeColumn);
  const setCodeColumnWidths = useLayoutStore((s) => s.setCodeColumnWidths);
  const columns = region.codeColumns ?? 1;
  const weights = codeColumnWidthsFor(region);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const gapTotal = (columns - 1) * 10;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCodeColumns(region.id, columns - 1)}
          disabled={columns <= 1}
          title="Quitar columna"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-surface-inset bg-white text-sm font-semibold text-text-secondary disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <span className="w-5 text-center text-[12px] font-semibold text-text-primary">
          {columns}
        </span>
        <button
          type="button"
          onClick={() => setCodeColumns(region.id, columns + 1)}
          disabled={columns >= 4}
          title="Agregar columna"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-surface-inset bg-white text-sm font-semibold text-text-secondary disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>

      <div data-fill-group="" className="flex min-h-[120px] items-stretch">
        {Array.from({ length: columns }, (_, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <CodeColumnResizeHandle
                weights={weights}
                index={i - 1}
                onResize={(next) => setCodeColumnWidths(region.id, next)}
              />
            )}
            <div
              className="flex flex-col"
              style={{ width: `calc((100% - ${gapTotal}px) * ${weights[i] / totalWeight})` }}
            >
              <SlotCell
                regionId={region.id}
                slotIndex={i}
                variant="code"
                gridArea=""
                block={region.blocks[i] ?? null}
                fullSize
                onRemoveColumn={columns > 1 ? () => removeCodeColumn(region.id, i) : undefined}
              />
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function CodeColumnResizeHandle({
  weights,
  index,
  onResize,
}: {
  weights: number[];
  index: number;
  onResize: (next: number[]) => void;
}) {
  const drag = useRef({ active: false, startX: 0, startWeights: weights, availablePx: 0 });

  return (
    <div
      className="group flex w-[10px] shrink-0 cursor-col-resize items-center justify-center"
      title="Arrastrar para redimensionar"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const container = (e.currentTarget.parentElement as HTMLElement) ?? e.currentTarget;
        const availablePx = container.getBoundingClientRect().width - (weights.length - 1) * 10;
        drag.current = { active: true, startX: e.clientX, startWeights: weights, availablePx };
        (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current.active) return;
        const { startX, startWeights, availablePx } = drag.current;
        const total = startWeights.reduce((a, b) => a + b, 0);
        const minWeight = total * 0.15;
        const deltaWeight = ((e.clientX - startX) / availablePx) * total;
        const a = startWeights[index] + deltaWeight;
        const b = startWeights[index + 1] - deltaWeight;
        if (a < minWeight || b < minWeight) return;
        const next = [...startWeights];
        next[index] = a;
        next[index + 1] = b;
        onResize(next);
      }}
      onPointerUp={(e) => {
        drag.current.active = false;
        (e.target as Element).releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={(e) => {
        drag.current.active = false;
        (e.target as Element).releasePointerCapture(e.pointerId);
      }}
    >
      <div className="h-8 w-[3px] rounded-full bg-surface-inset transition group-hover:bg-accent-primary" />
    </div>
  );
}

interface SlotCellProps {
  regionId: string;
  slotIndex: number;
  variant: SlotVariant;
  gridArea: string;
  block: Block | null;
  fullSize?: boolean;
  onRemoveColumn?: () => void;
  gridAreaResetClass?: string;
  autoplay?: boolean;
  mediaMode?: MediaMode;
}

function SlotCell({
  regionId,
  slotIndex,
  variant,
  gridArea,
  block,
  fullSize,
  onRemoveColumn,
  gridAreaResetClass = DEFAULT_SLOT_MOBILE_CLASSES,
  autoplay = true,
  mediaMode,
}: SlotCellProps) {
  const layout = useLayoutStore((s) => s.layout);
  const setSlotBlock = useLayoutStore((s) => s.setSlotBlock);
  const updateBannerImageMobile = useLayoutStore((s) => s.updateBannerImageMobile);
  const [isCreating, setIsCreating] = useState(false);
  const [bannerPreview, setBannerPreview] = useState<"desktop" | "mobile">("desktop");
  const { active } = useDndContext();
  const isBannerMobileTarget = block?.type === "banner" && bannerPreview === "mobile";
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${regionId}:${slotIndex}`,
    data: { kind: "slot", regionId, slotIndex, targetMobileImage: isBannerMobileTarget },
  });

  const isArmedTarget = useTapPlaceStore(
    (s) => !!s.armed && slotAccepts(variant, s.armed.type),
  );

  const isDraggingSomething = !!active;
  const activeData = active?.data.current;
  const isSourceOfActiveSlot =
    activeData?.kind === "slot-article" &&
    activeData.regionId === regionId &&
    activeData.slotIndex === slotIndex;

  const isDropTarget = isOver && !isSourceOfActiveSlot;
  const looksEmpty = !block || (isBannerMobileTarget && block.type === "banner" && !block.imageUrlMobile);
  const isEdmDarkCard = variant === "nota-edm" || variant === "nota-edm-vertical";
  const isFilledReelCard = !!block && (variant === "multimedia-reel" || variant === "instagram-nota-reel");

  const stateClass = isDropTarget || isArmedTarget
    ? `${isEdmDarkCard ? "rounded-xl" : ""} border-2 border-accent-primary bg-accent-light ring-2 ring-accent-primary/40`
    : looksEmpty
      ? isEdmDarkCard
        ? "rounded-xl border-2 border-dashed border-neutral-600 bg-white/[0.03]"
        : "border-2 border-dashed border-surface-inset bg-surface-base"
      : isFilledReelCard
        ? "border-0 bg-transparent"
        : isEdmDarkCard
          ? "rounded-xl border border-neutral-700 bg-[#19191d]"
          : "border border-surface-inset";

  const sizeClass = fullSize ? "h-full w-full" : minHeightClassFor(variant);

  const handleTapPlace = () => {
    const { armed, disarm } = useTapPlaceStore.getState();
    if (!armed || !layout) return;
    if (!slotAccepts(variant, armed.type)) return;
    applySourceToSlot(
      layout,
      { setSlotBlock, updateBannerImageMobile },
      { regionId, slotIndex, targetMobileImage: isBannerMobileTarget },
      armed.data,
    );
    disarm();
  };

  const canQuickAddYoutube =
    !block &&
    (variant === "video-destacado-primary" ||
      variant === "video-destacado-secondary" ||
      variant === "multimedia-youtube" ||
      variant === "video-principal");

  const canQuickAddInstagram = !block && (variant === "multimedia-reel" || variant === "instagram-nota-reel");

  // Per-article video mode: only offered when the region has 2+ articles with
  // a playable video; with a single one the region selector is enough.
  const region = layout?.layout.find((r) => r.id === regionId);
  // Video + nota and the Bloque flexible offer it for any note with a video
  // (their region selector, if any, is for something else).
  const perNoteRegion = region?.template === "video-destacado" || region?.template === "code-region";
  // YouTube videos in the Bloque flexible get it too (thumbnail by default).
  const isFlexibleYoutube =
    region?.template === "code-region" && block?.type === "multimedia" && block.platform === "youtube" && !!block.videoId;
  const showSlotMediaControls =
    !!region &&
    (isFlexibleYoutube ||
      ((perNoteRegion || countArticleVideos(region) >= 2) && slotHasArticleVideo(region, slotIndex)));
  const slotMediaMode = blockMediaMode(block, mediaMode);

  return (
    <div
      ref={setNodeRef}
      onClick={handleTapPlace}
      className={`relative overflow-hidden transition ${gridAreaResetClass} ${stateClass} ${sizeClass} ${isSourceOfActiveSlot ? "opacity-40" : "opacity-100"
        }`}
      style={{ gridArea: gridArea || undefined }}
    >
      {block ? (
        <SlotBlock
          regionId={regionId}
          slotIndex={slotIndex}
          variant={variant}
          block={block}
          bannerPreview={bannerPreview}
          onBannerPreviewChange={setBannerPreview}
          autoplay={autoplay}
          mediaMode={slotMediaMode}
        />
      ) : (
        <EmptySlotHint variant={variant} active={isDraggingSomething} isOver={isOver} />
      )}
      {showSlotMediaControls && (
        <SlotMediaModeControl
          regionId={regionId}
          slotIndex={slotIndex}
          current={slotMediaMode ?? "image"}
          overridden={(block?.type === "article" || block?.type === "multimedia") && !!block.mediaMode}
          imageLabel={isFlexibleYoutube ? "Miniatura" : undefined}
        />
      )}
      {canQuickAddYoutube && (
        <YoutubeQuickInput
          allowNoteHint={variant === "video-destacado-secondary"}
          onAddVideo={({ videoId, url, title, publishedAt }) => {
            const video: MultimediaBlock = {
              type: "multimedia",
              platform: "youtube",
              url,
              videoId,
              title,
              publishedAt,
              category: "YOUTUBE",
              thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
            };
            setSlotBlock(regionId, slotIndex, video);
          }}
        />
      )}
      {canQuickAddInstagram && (
        <InstagramQuickInput
          onAddPost={(post) => setSlotBlock(regionId, slotIndex, post)}
        />
      )}
      {!block && variant === "code" && (
        <SocialLinkQuickInput onAdd={(media) => setSlotBlock(regionId, slotIndex, media)} />
      )}
      {!block && variant === "code" && (
        <div className="absolute right-1.5 top-1.5 z-[2] flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCreating(true);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            title="Agregar contenido"
            className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-surface-inset bg-white/90 p-0 text-lg leading-none text-text-secondary"
          >
            +
          </button>
          {onRemoveColumn && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveColumn();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              title="Eliminar columna"
              className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-surface-inset bg-white/90 p-0 text-lg leading-none text-text-secondary"
            >
              ×
            </button>
          )}
        </div>
      )}
      {isCreating && (
        <CodeEditModal
          title="Agregar contenido"
          initialHtml=""
          onSave={(html) => setSlotBlock(regionId, slotIndex, { type: "code", html })}
          onClose={() => setIsCreating(false)}
        />
      )}
    </div>
  );
}

// Bloque flexible: one field for a YouTube video or an Instagram post; the
// link says which (same resolution as the YouTube and Instagram inputs).
function SocialLinkQuickInput({ onAdd }: { onAdd: (media: MultimediaBlock) => void }) {
  const [url, setUrl] = useState("");
  const [err, setErr] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanUrl = url.trim();
    const videoId = extractYoutubeId(cleanUrl);
    const shortcode = videoId ? null : extractInstagramShortcode(cleanUrl);
    if (!videoId && !shortcode) {
      setErr(true);
      return;
    }
    setErr(false);
    setLoading(true);
    try {
      if (videoId) {
        let title = "Video de Prensa Obrera";
        try {
          const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
          const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`);
          if (res.ok) title = ((await res.json()) as { title?: string }).title?.trim() || title;
        } catch {
          // título por defecto
        }
        onAdd({
          type: "multimedia",
          platform: "youtube",
          url: cleanUrl,
          videoId,
          title,
          publishedAt: new Date().toISOString(),
          category: "YOUTUBE",
          thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        });
      } else if (shortcode) {
        onAdd(await resolveInstagramPostFromUrl(cleanUrl, shortcode));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-x-2 bottom-2 z-[2] flex flex-col gap-1.5 rounded-md border border-surface-inset bg-white/95 p-2 shadow-xs"
    >
      <span className="text-[10.5px] font-semibold text-text-secondary">
        {err ? "Link inválido: tiene que ser de YouTube o Instagram" : "O pegá un link de YouTube o Instagram:"}
      </span>
      <div className="flex gap-1">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="youtube.com/watch?v=… o instagram.com/reel/…"
          className={`min-w-0 flex-1 rounded border px-2 py-1 text-xs outline-none ${
            err ? "border-red-500" : "border-surface-inset focus:border-accent-primary"
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-[#9C0015] px-2.5 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "..." : "Cargar"}
        </button>
      </div>
    </form>
  );
}

function InstagramQuickInput({
  onAddPost,
}: {
  onAddPost: (post: MultimediaBlock) => void;
}) {
  const [url, setUrl] = useState("");
  const [err, setErr] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanUrl = url.trim();
    const shortcode = extractInstagramShortcode(cleanUrl);
    if (!shortcode) {
      setErr(true);
      return;
    }

    setErr(false);
    setLoading(true);
    try {
      const post = await resolveInstagramPostFromUrl(cleanUrl, shortcode);
      onAddPost(post);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-x-2 bottom-2 z-[2] flex flex-col gap-1.5 rounded-md border border-surface-inset bg-white/95 p-2 shadow-xs"
    >
      <span className="text-[10.5px] font-semibold text-text-secondary">
        {err ? "Link de Instagram inválido:" : "Pegá un link de Instagram:"}
      </span>
      <div className="flex flex-col gap-1">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.instagram.com/reel/..."
          className={`min-w-0 w-full rounded border px-2 py-1 text-xs outline-none ${
            err ? "border-red-500" : "border-surface-inset focus:border-accent-primary"
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full cursor-pointer rounded bg-[#9C0015] px-2.5 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "Cargando..." : "Cargar"}
        </button>
      </div>
    </form>
  );
}

function YoutubeQuickInput({
  allowNoteHint,
  onAddVideo,
}: {
  allowNoteHint: boolean;
  onAddVideo: (video: { videoId: string; url: string; title: string; publishedAt: string }) => void;
}) {
  const [url, setUrl] = useState("");
  const [err, setErr] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanUrl = url.trim();
    const id = extractYoutubeId(cleanUrl);
    if (!id) {
      setErr(true);
      return;
    }

    setErr(false);
    setLoading(true);

    let title = "Video destacado Prensa Obrera";
    try {
      const watchUrl = `https://www.youtube.com/watch?v=${id}`;
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      );
      if (res.ok) {
        const data = (await res.json()) as { title?: string };
        if (data.title?.trim()) {
          title = data.title.trim();
        }
      }
    } catch {
      // Mantiene el título por defecto si falla la consulta oEmbed
    } finally {
      setLoading(false);
    }

    onAddVideo({
      videoId: id,
      url: cleanUrl,
      title,
      publishedAt: new Date().toISOString(),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-x-2.5 bottom-2.5 z-[2] flex flex-col gap-1.5 rounded-md border border-surface-inset bg-white/95 p-2 shadow-xs"
    >
      <span className="text-[10.5px] font-semibold text-text-secondary">
        {allowNoteHint
          ? "Arrastrá una nota o pegá un link de YouTube:"
          : "Pegá un link de YouTube:"}
      </span>
      <div className="flex gap-1">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          className={`min-w-0 flex-1 rounded border px-2 py-1 text-xs outline-none ${
            err ? "border-red-500" : "border-surface-inset focus:border-accent-primary"
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-[#9C0015] px-2.5 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "..." : "Cargar"}
        </button>
      </div>
    </form>
  );
}

function minHeightClassFor(variant: SlotVariant): string {
  switch (variant) {
    case "nota-principal":
      return "min-h-[220px]";
    case "main-left":
      return "min-h-[160px]";
    case "main-right":
      return "min-h-[120px]";
    case "secondary-photo":
      return "min-h-[260px]";
    case "secondary-small":
      return "min-h-[200px]";
    case "secondary-text":
      return "min-h-[180px]";
    case "nota-edm":
      return "min-h-[90px]";
    case "nota-edm-vertical":
      return "min-h-[160px]";
    case "banner":
      return "min-h-[120px]";
    case "code":
      return "min-h-[200px]";
    case "multimedia-reel":
      return "min-h-[260px]";
    case "multimedia-youtube":
      return "min-h-[220px]";
    case "video-destacado-primary":
    case "video-destacado-secondary":
      return "min-h-[220px]";
    case "instagram-nota-reel":
      return "min-h-[480px]";
    case "instagram-nota-article":
      return "min-h-[220px]";
    case "video-principal":
      return "min-h-[320px]";
  }
}

function EmptySlotHint({
  variant,
  active,
  isOver,
}: {
  variant: SlotVariant;
  active: boolean;
  isOver: boolean;
}) {
  return (
    <div
      className={`flex h-full flex-col items-center justify-center gap-1 p-3 pb-20 text-center text-xs ${isOver ? "font-semibold text-accent-primary" : "font-medium text-text-tertiary"
        }`}
    >
      <span>{emptyHintForVariant(variant, active)}</span>
      <span className="text-[10px] opacity-80">{variantLabel(variant)}</span>
    </div>
  );
}

function variantLabel(variant: SlotVariant): string {
  switch (variant) {
    case "nota-principal":
      return "Hero";
    case "main-left":
      return "Principal grande";
    case "main-right":
      return "Principal chica";
    case "secondary-photo":
      return "Secundaria con foto";
    case "secondary-small":
      return "Secundaria chica";
    case "secondary-text":
      return "Sin foto";
    case "nota-edm":
      return "Nota EDM";
    case "nota-edm-vertical":
      return "Nota EDM (horizontal)";
    case "banner":
      return "Banner";
    case "code":
      return "Nota, video, banner o código";
    case "multimedia-reel":
      return "Instagram";
    case "multimedia-youtube":
      return "Video YouTube";
    case "video-destacado-primary":
      return "Video principal";
    case "video-destacado-secondary":
      return "Nota o segundo video";
    case "instagram-nota-reel":
      return "Reel de Instagram";
    case "instagram-nota-article":
      return "Nota";
    case "video-principal":
      return "Video principal de YouTube";
  }
}

function emptyHintForVariant(variant: SlotVariant, isDragging: boolean): string {
  if (!isDragging) return "Slot vacío";
  if (variant === "code") return "Soltar nota, banner, video o código aquí";
  if (variant === "video-destacado-secondary") return "Soltar nota o video aquí";
  if (variant === "instagram-nota-reel") return "Soltar reel de Instagram aquí";
  if (variant === "video-principal") return "Soltar video de YouTube aquí";
  if (
    variant === "multimedia-reel" ||
    variant === "multimedia-youtube" ||
    variant === "video-destacado-primary"
  ) {
    return "Soltar video aquí";
  }
  return variant === "banner" ? "Soltar banner o código aquí" : "Soltar nota aquí";
}

interface SlotBlockProps {
  regionId: string;
  slotIndex: number;
  variant: SlotVariant;
  block: Block;
  bannerPreview: "desktop" | "mobile";
  onBannerPreviewChange: (mode: "desktop" | "mobile") => void;
  autoplay?: boolean;
  mediaMode?: MediaMode;
}

function SlotBlock({
  regionId,
  slotIndex,
  variant,
  block,
  bannerPreview,
  onBannerPreviewChange,
  autoplay = true,
  mediaMode,
}: SlotBlockProps) {
  const clearSlot = useLayoutStore((s) => s.clearSlot);
  // instagram-nota with two notes: they sit side by side, so compact titles.
  const twoNotas = useLayoutStore((s) => {
    const r = s.layout?.layout.find((x) => x.id === regionId);
    return r?.template === "instagram-nota" && resolveInstagramFormat(r) === "1-2";
  });
  const slotRegion = useLayoutStore((s) => s.layout?.layout.find((x) => x.id === regionId));
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `slot-article:${regionId}:${slotIndex}`,
    data: { kind: "slot-article", regionId, slotIndex },
  });

  const isFeaturedYoutube =
    block.type === "multimedia" &&
    block.platform !== "instagram" &&
    (variant === "video-destacado-primary" || variant === "video-destacado-secondary");

  const resolvedMode: MediaMode =
    mediaMode ?? (autoplay === false ? "static" : "autoplay");
  const isAutoplay = resolvedMode === "autoplay";

  return (
    <div
      ref={setNodeRef}
      className={`flex h-full cursor-grab flex-col ${isDragging ? "opacity-0" : "opacity-100"}`}
      {...attributes}
      {...listeners}
    >
      {block.type === "article" ? (
        <SlotArticleBody
          variant={variant}
          article={block}
          autoplay={autoplay}
          mediaMode={mediaMode}
          largeTitle={!twoNotas}
        />
      ) : block.type === "banner" ? (
        <SlotBannerBody
          regionId={regionId}
          slotIndex={slotIndex}
          banner={block}
          preview={bannerPreview}
          onPreviewChange={onBannerPreviewChange}
        />
      ) : block.type === "multimedia" ? (
        variant === "video-principal" ? (
          <VideoPrincipal
            item={block}
            mode={resolvedMode}
            live={slotRegion?.liveBadge ?? false}
            program={slotRegion ? resolveStreamingProgram(slotRegion, block.title) : null}
            interactive={false}
          />
        ) : variant === "instagram-nota-reel" ? (
          <InstagramNotaReel item={block} mode={resolvedMode} interactive={false} />
        ) : variant === "code" ? (
          <FlexibleMediaCard item={block} mode={mediaMode} interactive={false} />
        ) : variant === "multimedia-reel" || block.platform === "instagram" ? (
          <MultimediaReelCard item={block} />
        ) : isFeaturedYoutube && block.videoId ? (
          <div className="relative aspect-video w-full overflow-hidden bg-black">
            <YoutubeIframe videoId={block.videoId} autoplay={isAutoplay} title={block.title || "Video destacado"} />
          </div>
        ) : (
          <div className="flex h-full flex-col bg-surface-accent">
            {block.thumbnailUrl ? (
              <img
                src={block.thumbnailUrl}
                alt={block.title}
                className={
                  isFeaturedYoutube
                    ? "aspect-video w-full object-cover"
                    : "h-32 w-full object-cover"
                }
              />
            ) : (
              <div
                className={
                  isFeaturedYoutube
                    ? "flex aspect-video w-full items-center justify-center bg-neutral-800 text-xs text-white/70"
                    : "flex h-32 w-full items-center justify-center bg-neutral-800 text-xs text-white/70"
                }
              >
                Sin miniatura
              </div>
            )}
            <div className="flex flex-1 flex-col justify-between p-2.5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-accent-primary">
                  YouTube{block.category ? ` · ${block.category}` : ""}
                </span>
                <p className="mt-1 line-clamp-2 text-xs font-semibold text-text-primary">
                  {block.title}
                </p>
                {block.publishedAt && (
                  <span className="mt-1 block text-[10px] text-text-tertiary">
                    {new Date(block.publishedAt).toLocaleDateString("es-AR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      ) : (
        <SlotCodeBody regionId={regionId} slotIndex={slotIndex} code={block} />
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          clearSlot(regionId, slotIndex);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        title={
          block.type === "banner"
            ? "Quitar banner"
            : block.type === "code"
              ? "Quitar código"
              : block.type === "multimedia"
                ? "Quitar multimedia"
                : "Quitar nota"
        }
        className="absolute right-1.5 top-1.5 z-[2] flex h-[26px] w-[26px] items-center justify-center rounded-md border border-surface-inset bg-white/90 p-0 text-lg leading-none text-text-secondary"
      >
        ×
      </button>
    </div>
  );
}

function IconMonitor() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <line x1="8" x2="16" y1="21" y2="21" />
      <line x1="12" x2="12" y1="17" y2="21" />
    </svg>
  );
}

function IconSmartphone() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}

function SlotBannerBody({
  regionId,
  slotIndex,
  banner,
  preview,
  onPreviewChange,
}: {
  regionId: string;
  slotIndex: number;
  banner: BannerBlock;
  preview: "desktop" | "mobile";
  onPreviewChange: (mode: "desktop" | "mobile") => void;
}) {
  const updateBannerLinkUrl = useLayoutStore((s) => s.updateBannerLinkUrl);
  const updateBannerImageMobile = useLayoutStore((s) => s.updateBannerImageMobile);
  const linkInvalid = !banner.linkUrl.trim();
  const showMobileEmpty = preview === "mobile" && !banner.imageUrlMobile;

  return (
    <div className="flex h-full flex-col">
      <div
        className="min-h-[60px] w-full flex-auto overflow-hidden bg-surface-accent"
        onPointerDown={preview === "mobile" ? (e) => e.stopPropagation() : undefined}
      >
        {showMobileEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-[10.5px] font-medium text-text-tertiary">
            <span>Arrastrá una imagen desde la columna izquierda</span>
          </div>
        ) : (
          <img
            src={preview === "mobile" ? banner.imageUrlMobile : banner.imageUrl}
            alt={banner.altText}
            className="block h-full w-full object-cover"
          />
        )}
      </div>
      <div
        className="flex flex-col gap-1.5 border-t border-surface-inset bg-surface-base px-2.5 py-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Vista del banner"
            className="flex overflow-hidden rounded-sm gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={preview === "desktop"}
              onClick={() => onPreviewChange("desktop")}
              title="Ver versión desktop"
              className={`flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.5px] transition-colors ${preview === "desktop" ? "bg-accent-primary text-white" : "bg-white text-text-secondary hover:bg-surface-base"}`}
            >
              <IconMonitor />
              Desktop
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={preview === "mobile"}
              onClick={() => onPreviewChange("mobile")}
              title="Ver versión mobile"
              className={`flex items-center gap-1 border-l border-text-muted px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.5px] transition-colors ${preview === "mobile" ? "bg-accent-primary text-white" : "bg-white text-text-secondary hover:bg-surface-base"}`}
            >
              <IconSmartphone />
              Mobile
            </button>
          </div>
          {preview === "mobile" && banner.imageUrlMobile && (
            <button
              type="button"
              onClick={() => updateBannerImageMobile(regionId, slotIndex, null)}
              className="text-[10.5px] text-text-tertiary underline"
            >
              Quitar versión mobile
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.5px] ${linkInvalid ? "text-amber-700" : "text-text-secondary"
              }`}
          >
            URL
          </span>
          <input
            type="url"
            value={banner.linkUrl}
            onChange={(e) => updateBannerLinkUrl(regionId, slotIndex, e.target.value)}
            placeholder="https://…"
            className={`min-w-0 flex-1 rounded-sm bg-white px-2 py-[5px] text-xs text-text-primary outline-none ${linkInvalid ? "border border-amber-500" : "border border-text-muted"
              }`}
          />
        </div>
      </div>
    </div>
  );
}

function SlotCodeBody({
  regionId,
  slotIndex,
  code,
}: {
  regionId: string;
  slotIndex: number;
  code: CodeBlock;
}) {
  const updateCodeHtml = useLayoutStore((s) => s.updateCodeHtml);
  const [isEditing, setIsEditing] = useState(false);

  return (
    <>
      <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-surface-accent p-3 text-center">
        <span className="font-mono text-base leading-none text-text-tertiary">{"</>"}</span>
        <p className="line-clamp-3 break-all text-[10.5px] text-text-tertiary">
          {code.html.trim() || "Sin contenido"}
        </p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsEditing(true);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        title="Editar código"
        className="absolute right-8 top-1.5 z-[2] flex h-[26px] w-[26px] items-center justify-center border border-surface-inset bg-white/90 p-0 text-lg leading-none text-text-secondary"
      >
        ✎
      </button>
      {isEditing && (
        <CodeEditModal
          title="Editar código"
          initialHtml={code.html}
          onSave={(html) => updateCodeHtml(regionId, slotIndex, html)}
          onClose={() => setIsEditing(false)}
        />
      )}
    </>
  );
}

function CodeEditModal({
  title,
  initialHtml,
  onSave,
  onClose,
}: {
  title: string;
  initialHtml: string;
  onSave: (html: string) => void;
  onClose: () => void;
}) {
  const [html, setHtml] = useState(initialHtml);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-[min(560px,92vw)] flex-col gap-3.5 rounded-xl border border-surface-inset bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-[16px] font-semibold text-text-primary">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar"
            className="border-none bg-transparent px-1 text-3xl leading-0 text-text-tertiary hover:text-text-primary"
          >
            ×
          </button>
        </div>

        <textarea
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          rows={8}
          className="w-full resize-y rounded-lg border border-border-strong bg-white p-3 font-mono text-xs text-text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-surface-inset bg-white px-4 py-[7px] text-[13px] font-medium text-text-secondary hover:bg-surface-base"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(html);
              onClose();
            }}
            className="rounded-md border-none bg-success px-4 py-[7px] text-[13px] font-semibold text-white hover:brightness-110"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function SlotArticleBody({
  variant,
  article,
  autoplay = true,
  mediaMode,
  largeTitle = true,
}: {
  variant: SlotVariant;
  article: ArticleBlock;
  autoplay?: boolean;
  mediaMode?: MediaMode;
  largeTitle?: boolean;
}) {
  switch (variant) {
    case "nota-principal":
      return (
        <NotaPrincipal
          article={article}
          autoplay={autoplay}
          mediaMode={mediaMode}
        />
      );
    case "main-left":
      return <MainLeftArticle article={article} mediaMode={mediaMode} />;
    case "main-right":
      return <MainRightArticle article={article} mediaMode={mediaMode} />;
    case "secondary-photo":
      return <SecondaryPhotoArticle article={article} mediaMode={mediaMode} />;
    case "secondary-small":
      return <SecondarySmallArticle article={article} mediaMode={mediaMode} />;
    case "secondary-text":
      return <SecondaryTextArticle article={article} />;
    case "nota-edm":
      return <NotaEDM article={article} />;
    case "nota-edm-vertical":
      return <NotaEDMVertical article={article} />;
    case "video-destacado-secondary": {
      if (article.snapshot.source === "edm") {
        return <EdmHomogenizedCard article={article} />;
      }
      return <MainLeftArticle article={article} compact mediaMode={mediaMode} />;
    }
    case "instagram-nota-article":
      return <InstagramNotaArticle article={article} large={largeTitle} mediaMode={mediaMode} />;
    case "banner":
    case "multimedia-reel":
    case "multimedia-youtube":
    case "video-destacado-primary":
    case "instagram-nota-reel":
    case "video-principal":
      return null;
    case "code":
      return <FlexibleArticleCard article={article} mediaMode={mediaMode} />;
  }
}