import { useState } from "react";
import { createPortal } from "react-dom";
import type { MultimediaBlock } from "../../../types/layout";
import { accentBorder, cardClass, titleHover } from "./cardSkin";
import CardMeta from "./CardMeta";

function extractInstagramInfo(url: string): { kind: "reel" | "p"; shortcode: string } | null {
  const match = url.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const kind = match[1] === "reel" || match[1] === "reels" ? "reel" : "p";
  return { kind, shortcode: match[2] };
}

export function MultimediaReelCard({ item }: { item: MultimediaBlock }) {
  const [openModal, setOpenModal] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const igInfo = item.url ? extractInstagramInfo(item.url) : null;
  const showImage = Boolean(item.thumbnailUrl) && !imgFailed;
  const canPlayDirectVideo = Boolean(item.videoUrl) && !videoFailed;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (canPlayDirectVideo || igInfo) setOpenModal(true);
          else
            window.open(
              item.url || "https://www.instagram.com/prensaobrera/reels/",
              "_blank",
              "noopener,noreferrer",
            );
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={`flex h-full w-full cursor-pointer flex-col bg-white text-left text-neutral-900 ${cardClass()}`}
        style={accentBorder("#d62976")}
      >
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-neutral-900">
          {showImage ? (
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-between bg-gradient-to-b from-[#1e1e24] via-[#17171c] to-[#4a0610] p-4 text-center text-white">
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white/90">
                Instagram Reel
              </span>
              <span className="text-xs font-semibold tracking-wide text-white/75">
                @prensaobrera
              </span>
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/15 transition group-hover:bg-black/30">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white transition-transform group-hover:scale-110">
              <svg viewBox="0 0 24 24" className="h-5 w-5 translate-x-0.5 fill-current">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3 pt-2.5">
          <CardMeta
            color="#d62976"
            date={item.publishedAt}
            label={item.category && item.category !== "REEL" ? item.category : "Instagram"}
          />
          <h3 className={`m-0 line-clamp-2 font-agrandir text-sm font-semibold leading-snug ${titleHover()}`}>
            {item.title}
          </h3>
        </div>
      </button>

      {openModal &&
        (canPlayDirectVideo || igInfo) &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setOpenModal(false)}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(0, 0, 0, 0.85)",
              padding: "16px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                width: "min(400px, 92vw)",
                height: "min(710px, 85vh)",
                backgroundColor: "#000",
                borderRadius: "12px",
                overflow: "hidden",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)",
              }}
            >
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                style={{
                  position: "absolute",
                  top: "12px",
                  right: "12px",
                  zIndex: 10,
                  backgroundColor: "rgba(0, 0, 0, 0.75)",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.25)",
                  borderRadius: "9999px",
                  padding: "6px 14px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕ Cerrar
              </button>
              {canPlayDirectVideo ? (
                <video
                  src={item.videoUrl}
                  poster={item.thumbnailUrl || undefined}
                  autoPlay
                  playsInline
                  controls
                  onError={() => setVideoFailed(true)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    backgroundColor: "#000",
                    display: "block",
                  }}
                />
              ) : (
                igInfo && (
                  <iframe
                    src={`https://www.instagram.com/${igInfo.kind}/${igInfo.shortcode}/embed`}
                    title={item.title}
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                    style={{
                      width: "100%",
                      height: "100%",
                      border: "none",
                      display: "block",
                    }}
                  />
                )
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function MultimediaYoutubeCard({ item }: { item: MultimediaBlock }) {
  const [openModal, setOpenModal] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (item.videoId) setOpenModal(true);
          else window.open(item.url || "https://www.youtube.com/@PrensaObreraCom/videos", "_blank");
        }}
        style={accentBorder(item.accentColor || "#ff0000")}
        className={`relative flex h-full w-full cursor-pointer flex-col bg-white text-left text-neutral-900 ${cardClass()}`}
      >
        <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-black">
          {item.thumbnailUrl && (
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/30 transition-transform group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="h-5 w-5 translate-x-0.5 fill-current">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3 pt-2.5">
          <CardMeta
            color={item.accentColor || "#cc0000"}
            date={item.publishedAt}
            label={item.category || "YouTube"}
          />
          <h3 className={`m-0 line-clamp-3 font-agrandir text-[15px] font-semibold leading-snug ${titleHover()}`}>
            {item.title}
          </h3>
        </div>
      </button>

      {openModal &&
        item.videoId &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setOpenModal(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(0, 0, 0, 0.85)",
              padding: "16px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                width: "min(960px, 92vw)",
                height: "min(540px, 51.75vw)",
                backgroundColor: "#000",
                borderRadius: "8px",
                overflow: "hidden",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)",
              }}
            >
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                style={{
                  position: "absolute",
                  top: "12px",
                  right: "12px",
                  zIndex: 10,
                  backgroundColor: "rgba(0, 0, 0, 0.75)",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.25)",
                  borderRadius: "9999px",
                  padding: "6px 14px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕ Cerrar
              </button>
              <iframe
                src={`https://www.youtube.com/embed/${item.videoId}?autoplay=1`}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  display: "block",
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}