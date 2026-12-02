import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import Image from "next/image";
import logoEdm from "../assets/logo-edm.svg";
import {
  ArticleBlock,
  MediaMode,
  MultimediaBlock,
  Region,
  TEMPLATE_SPECS,
  TEMPLATE_MOBILE_BREAKPOINT,
  codeColumnWidthsFor,
} from "../types/layout";
import BlockRenderer from "./BlockRenderer";
import YoutubeCarouselSection from "./YoutubeCarouselSection";
import { InstagramReelsSection } from "../components/regiones/InstagramReelsSection";

interface Props {
  region: Region;
  isFirstRegion?: boolean;
}

const GRID_DESKTOP_CLASSES: Record<number, string> = {
  512: "sm:[grid-template-columns:var(--md-cols)] sm:[grid-template-rows:var(--md-rows)] sm:[grid-template-areas:var(--md-areas)]",
  700: "md:[grid-template-columns:var(--md-cols)] md:[grid-template-rows:var(--md-rows)] md:[grid-template-areas:var(--md-areas)]",
  736: "md:[grid-template-columns:var(--md-cols)] md:[grid-template-rows:var(--md-rows)] md:[grid-template-areas:var(--md-areas)]",
  900: "lg:[grid-template-columns:var(--md-cols)] lg:[grid-template-rows:var(--md-rows)] lg:[grid-template-areas:var(--md-areas)]",
  960: "lg:[grid-template-columns:var(--md-cols)] lg:[grid-template-rows:var(--md-rows)] lg:[grid-template-areas:var(--md-areas)]",
};

const DEFAULT_GRID_DESKTOP_CLASSES =
  "md:[grid-template-columns:var(--md-cols)] md:[grid-template-rows:var(--md-rows)] md:[grid-template-areas:var(--md-areas)]";

const SLOT_DESKTOP_CLASSES: Record<number, string> = {
  512: "sm:[grid-area:var(--slot-area)]",
  700: "md:[grid-area:var(--slot-area)]",
  736: "md:[grid-area:var(--slot-area)]",
  900: "lg:[grid-area:var(--slot-area)]",
  960: "lg:[grid-area:var(--slot-area)]",
};

const DEFAULT_SLOT_DESKTOP_CLASSES = "md:[grid-area:var(--slot-area)]";

const CODE_REGION_CLASSES: Record<number, { section: string; col: string }> = {
  1: { section: "md:flex-row md:items-stretch", col: "md:[width:var(--col-width)]" },
  2: { section: "sm:flex-row sm:items-stretch", col: "sm:[width:var(--col-width)]" },
  3: { section: "md:flex-row md:items-stretch", col: "md:[width:var(--col-width)]" },
  4: { section: "lg:flex-row lg:items-stretch", col: "lg:[width:var(--col-width)]" },
};

const CASCADIA_REGULAR_STYLE: CSSProperties = {
  fontFamily: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  fontWeight: 400,
};

function useAutoEdmBlocks(limit = 7): ArticleBlock[] {
  const [autoBlocks, setAutoBlocks] = useState<ArticleBlock[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/edm?limit=${limit}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((blocks: ArticleBlock[]) => {
        if (Array.isArray(blocks)) {
          setAutoBlocks(blocks.slice(0, limit));
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [limit]);

  return autoBlocks;
}

export default function RegionRenderer({ region, isFirstRegion = false }: Props) {
  if (region.template === "cuadricula") {
    return <CuadriculaRender region={region} isFirstRegion={isFirstRegion} />;
  }
  if (region.template === "mas-notas-edm") {
    return <MasNotasEdmRender region={region} isFirstRegion={isFirstRegion} />;
  }
  if (region.template === "edm-horizontal") {
    return <EdmHorizontalRender region={region} isFirstRegion={isFirstRegion} />;
  }
  if (region.template === "edm-carrusel") {
    return <EdmCarruselRender region={region} isFirstRegion={isFirstRegion} />;
  }
  if (region.template === "code-region") {
    return <CodeRegionRender region={region} isFirstRegion={isFirstRegion} />;
  }
  if (region.template === "multimedia-youtube") {
    return <YoutubeCarouselSection blocks={region.blocks} />;
  }
  if (region.template === "multimedia-reels") {
    const instagramBlocks = region.blocks.map((b) =>
      b && b.type === "multimedia" ? (b as MultimediaBlock) : null,
    );
    return <InstagramReelsSection blocks={instagramBlocks} />;
  }
  if (region.template === "video-destacado") {
    return <VideoDestacadoRender region={region} />;
  }

  const spec = TEMPLATE_SPECS[region.template];
  const breakpoint = TEMPLATE_MOBILE_BREAKPOINT[region.template];
  const gridClasses = breakpoint ? GRID_DESKTOP_CLASSES[breakpoint] : DEFAULT_GRID_DESKTOP_CLASSES;
  const slotClasses = breakpoint ? SLOT_DESKTOP_CLASSES[breakpoint] : DEFAULT_SLOT_DESKTOP_CLASSES;
  const mediaMode: MediaMode =
    region.mediaMode ?? (region.autoplay === false ? "static" : "autoplay");
  const autoplay = region.autoplay ?? true;

  return (
    <section
      data-region-template={region.template}
      className={`grid grid-cols-1 ${gridClasses}`}
      style={
        {
          gap: "18px",
          "--md-cols": spec.gridTemplateColumns,
          "--md-rows": spec.gridTemplateRows,
          "--md-areas": spec.gridTemplateAreas,
        } as CSSProperties
      }
    >
      {spec.slots.map((slot, slotIndex) => (
        <div
          key={slotIndex}
          className={`min-w-0 ${slotClasses}`}
          style={{ "--slot-area": slot.gridArea } as CSSProperties}
        >
          <BlockRenderer
            block={region.blocks[slotIndex] ?? null}
            variant={slot.variant}
            priority={isFirstRegion && slotIndex === 0}
            autoplay={autoplay}
            mediaMode={mediaMode}
          />
        </div>
      ))}
    </section>
  );
}

function VideoDestacadoRender({ region }: { region: Region }) {
  const leftRef = useRef<HTMLDivElement>(null);
  const [targetHeight, setTargetHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = leftRef.current;
    if (!el) return;

    const update = () => {
      if (window.innerWidth >= 768) {
        setTargetHeight(el.offsetHeight || null);
      } else {
        setTargetHeight(null);
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const rightBlock = region.blocks[1] ?? null;
  const isRightArticle = rightBlock?.type === "article";
  const isRightEdmArticle =
    rightBlock?.type === "article" && rightBlock.snapshot.source === "edm";
  const autoplay = region.autoplay ?? true;

  const rightCardLayoutClass = isRightEdmArticle
    ? "[&>div]:h-full [&>a]:h-full"
    : isRightArticle
      ? "[&>article]:flex [&>article]:h-full [&>article]:flex-col [&>article]:gap-2.5 [&_a:has(img)]:min-h-0 [&_a:has(img)]:flex-1 [&_a:has(img)]:overflow-hidden [&_img]:h-full [&_img]:max-h-none [&_img]:w-full [&_img]:object-cover"
      : "[&>div]:h-full [&>button]:flex [&>button]:h-full [&>button]:w-full [&>button]:flex-col [&>button>div:first-child]:flex [&>button>div:first-child]:w-full [&>button>div:first-child]:shrink-0 [&>button>div:first-child]:flex-row [&>button>div:first-child]:items-center [&>button>div:first-child]:justify-between [&>button>div:last-child]:min-h-0 [&>button>div:last-child]:w-full [&>button>div:last-child]:flex-1 [&_img]:h-full [&_img]:w-full [&_img]:object-cover";

  return (
    <section
      data-region-template="video-destacado"
      className="grid grid-cols-1 items-start gap-[18px] md:grid-cols-[1.4fr_1fr]"
    >
      <div ref={leftRef} className="min-w-0">
        <BlockRenderer
          block={region.blocks[0] ?? null}
          variant="video-destacado-primary"
          autoplay={autoplay}
        />
      </div>

      <div
        style={targetHeight ? { height: `${targetHeight}px` } : undefined}
        className={`min-w-0 overflow-hidden ${rightCardLayoutClass}`}
      >
        <BlockRenderer
          block={rightBlock}
          variant="video-destacado-secondary"
        />
      </div>
    </section>
  );
}

function MasNotasEdmRender({ region, isFirstRegion = false }: { region: Region; isFirstRegion?: boolean }) {
  const spec = TEMPLATE_SPECS["mas-notas-edm"];
  const leftSlots = spec.slots.slice(0, 9);
  const rightSlots = spec.slots.slice(9);
  const autoBlocks = useAutoEdmBlocks(8);

  return (
    <section
      data-region-template={region.template}
      className="flex flex-col gap-[18px] md:flex-row md:items-stretch"
    >
      <div className="grid flex-[3] grid-cols-1 gap-[18px] md:grid-cols-3">
        {leftSlots.map((slot, i) => (
          <div key={i} className="min-w-0">
            <BlockRenderer
              block={region.blocks[i] ?? null}
              variant={slot.variant}
              priority={isFirstRegion && i === 0}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-[1.3] flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#19191d] via-[#131316] to-[#0d0d10] p-4 shadow-2xl">
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2 px-1">
          <a
            href="https://revistaedm.com.ar"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-85"
          >
            <Image
              src={logoEdm}
              alt="En defensa del marxismo"
              width={99}
              height={30}
              className="h-5 w-auto"
            />
            <span aria-hidden="true" className="h-4 w-px shrink-0 bg-white/20" />
            <span
              style={CASCADIA_REGULAR_STYLE}
              className="text-[10px] font-normal uppercase tracking-[0.18em] text-[#e23b1a]"
            >
              [ÚLTIMOS ARTÍCULOS]
            </span>
          </a>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-2.5">
          {rightSlots.map((slot, i) => {
            const slotIndex = 9 + i;
            const resolvedBlock = region.blocks[slotIndex] ?? autoBlocks[i] ?? null;
            return (
              <div key={slotIndex} className="min-w-0 flex-1">
                <BlockRenderer
                  block={resolvedBlock}
                  variant={slot.variant}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function EdmHorizontalRender({ region, isFirstRegion = false }: { region: Region; isFirstRegion?: boolean }) {
  const spec = TEMPLATE_SPECS["edm-horizontal"];

  return (
    <section
      data-region-template={region.template}
      className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#19191d] via-[#131316] to-[#0d0d10] p-5 shadow-2xl"
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <a
          href="https://revistaedm.com.ar"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-3 transition-opacity hover:opacity-85"
        >
          <Image
            src={logoEdm}
            alt="En defensa del marxismo"
            width={99}
            height={30}
            className="h-[30px] w-auto"
          />
          <span aria-hidden="true" className="h-4 w-px shrink-0 bg-white/20" />
          <span
            style={CASCADIA_REGULAR_STYLE}
            className="text-xs font-normal uppercase tracking-[0.2em] text-[#e23b1a]"
          >
            [ÚLTIMOS ARTÍCULOS]
          </span>
        </a>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {spec.slots.map((slot, i) => (
          <div key={i} className="min-w-0">
            <BlockRenderer
              block={region.blocks[i] ?? null}
              variant={slot.variant}
              priority={isFirstRegion && i === 0}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function EdmCarruselRender({ region, isFirstRegion = false }: { region: Region; isFirstRegion?: boolean }) {
  const spec = TEMPLATE_SPECS["edm-carrusel"];
  const carouselRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragState = useRef({ isDown: false, startX: 0, scrollLeft: 0 });
  const autoBlocks = useAutoEdmBlocks(7);
  const resolvedBlocks = spec.slots.map(
    (_, i) => region.blocks[i] ?? autoBlocks[i] ?? null
  );

  const scrollLeftEdm = () => {
    carouselRef.current?.scrollBy({ left: -270, behavior: "smooth" });
  };

  const scrollRightEdm = () => {
    carouselRef.current?.scrollBy({ left: 270, behavior: "smooth" });
  };

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    const slider = carouselRef.current;
    if (!slider) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX - slider.offsetLeft,
      scrollLeft: slider.scrollLeft,
    };
    setIsDragging(true);
  };

  const handleMouseLeaveOrUp = () => {
    dragState.current.isDown = false;
    setIsDragging(false);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const slider = carouselRef.current;
    if (!dragState.current.isDown || !slider) return;
    e.preventDefault();
    const x = e.pageX - slider.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.5;
    slider.scrollLeft = dragState.current.scrollLeft - walk;
  };

  return (
    <section
      data-region-template={region.template}
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#19191d] via-[#131316] to-[#0d0d10] p-4 shadow-lg"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <a
          href="https://revistaedm.com.ar"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-3 transition-opacity hover:opacity-85"
        >
          <Image
            src={logoEdm}
            alt="En defensa del marxismo"
            width={99}
            height={30}
            className="h-6 w-auto"
          />
          <span aria-hidden="true" className="h-4 w-px shrink-0 bg-white/20" />
          <span
            style={CASCADIA_REGULAR_STYLE}
            className="text-[11px] font-normal uppercase tracking-[0.2em] text-[#e23b1a]"
          >
            [ÚLTIMOS ARTÍCULOS]
          </span>
        </a>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={scrollLeftEdm}
            aria-label="Anterior artículo EDM"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#e23b1a] text-sm font-bold text-white transition hover:brightness-110"
          >
            &#8249;
          </button>
          <button
            type="button"
            onClick={scrollRightEdm}
            aria-label="Siguiente artículo EDM"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#e23b1a] text-sm font-bold text-white transition hover:brightness-110"
          >
            &#8250;
          </button>
        </div>
      </div>

      <div
        ref={carouselRef}
        onMouseDown={handleMouseDown}
        onMouseLeave={handleMouseLeaveOrUp}
        onMouseUp={handleMouseLeaveOrUp}
        onMouseMove={handleMouseMove}
        className={`flex gap-3 overflow-x-auto pb-3 scroll-smooth select-none [scrollbar-color:#e23b1a_rgba(255,255,255,0.08)] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/[0.08] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#e23b1a] hover:[&::-webkit-scrollbar-thumb]:bg-[#ff4d2a] ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {spec.slots.map((slot, i) => (
          <div
            key={i}
            className="min-w-[235px] max-w-[250px] shrink-0 overflow-hidden rounded-xl border border-white/10"
          >
            <BlockRenderer
              block={resolvedBlocks[i]}
              variant={slot.variant}
              priority={isFirstRegion && i === 0}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function CodeRegionRender({ region, isFirstRegion = false }: { region: Region; isFirstRegion?: boolean }) {
  const columns = region.codeColumns ?? 1;
  const weights = codeColumnWidthsFor(region);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const gapTotal = (columns - 1) * 18;
  const classes = CODE_REGION_CLASSES[columns] ?? CODE_REGION_CLASSES[1];

  return (
    <section
      data-region-template="code-region"
      className={`flex flex-col items-stretch ${classes.section}`}
      style={{ gap: "18px" }}
    >
      {Array.from({ length: columns }, (_, i) => (
        <div
          key={i}
          className={`flex w-full min-w-0 flex-col [&>div]:flex-1 ${classes.col}`}
          style={{ "--col-width": `calc((100% - ${gapTotal}px) * ${weights[i] / totalWeight})` } as CSSProperties}
        >
          <BlockRenderer
            block={region.blocks[i] ?? null}
            variant="code"
            priority={isFirstRegion && i === 0}
          />
        </div>
      ))}
    </section>
  );
}

function CuadriculaRender({ region, isFirstRegion = false }: { region: Region; isFirstRegion?: boolean }) {
  const spec = TEMPLATE_SPECS.cuadricula;
  const heights = region.bannerHeights ?? [220, 220];
  const articleSlots = spec.slots.slice(0, 4);
  const bannerSlots = spec.slots.slice(4, 6);

  return (
    <section
      data-region-template={region.template}
      className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 md:grid-cols-[1fr_1fr_300px]"
    >
      {/* Fila 1: Tarjetas 1 y 2 + Banner 1 (proporcional en mobile, altura controlada en desktop) */}
      <div className="min-w-0">
        <BlockRenderer
          block={region.blocks[0] ?? null}
          variant={articleSlots[0].variant}
          priority={isFirstRegion}
        />
      </div>
      <div className="min-w-0">
        <BlockRenderer
          block={region.blocks[1] ?? null}
          variant={articleSlots[1].variant}
        />
      </div>
      <div
        style={{ "--banner-h": `${heights[0]}px` } as CSSProperties}
        className="min-w-0 overflow-hidden sm:col-span-2 md:col-span-1 md:h-[var(--banner-h)] md:self-start [&>*]:w-full [&_img]:h-auto [&_img]:w-full md:[&>*]:h-full md:[&_img]:h-full md:[&_img]:object-cover"
      >
        <BlockRenderer
          block={region.blocks[4] ?? null}
          variant={bannerSlots[0].variant}
        />
      </div>

      {/* Fila 2: Tarjetas 3 y 4 + Banner 2 (proporcional en mobile, alineado al borde inferior en desktop) */}
      <div className="min-w-0">
        <BlockRenderer
          block={region.blocks[2] ?? null}
          variant={articleSlots[2].variant}
        />
      </div>
      <div className="min-w-0">
        <BlockRenderer
          block={region.blocks[3] ?? null}
          variant={articleSlots[3].variant}
        />
      </div>
      <div className="min-w-0 overflow-hidden sm:col-span-2 md:col-span-1 md:h-full [&>*]:w-full [&_img]:h-auto [&_img]:w-full md:[&>*]:h-full md:[&_img]:h-full md:[&_img]:object-cover">
        <BlockRenderer
          block={region.blocks[5] ?? null}
          variant={bannerSlots[1].variant}
        />
      </div>
    </section>
  );
}