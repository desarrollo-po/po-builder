import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { MediaMode, MultimediaBlock } from "../../../types/layout";
import {
  programBlurb,
  spotlightBackground,
  titleWithoutProgram,
  type StreamingProgram,
} from "../../../lib/streamingPrograms";
import { titleSizeClass } from "../../../lib/fitTitle";
import YoutubeIframe from "../YoutubeIframe";

interface Props {
  item: MultimediaBlock;
  // Region mode, same selector as video-destacado:
  //   autoplay: plays by itself, muted (browser policy).
  //   static:   the player sits still until someone hits play.
  //   image:    the video's thumbnail; clicking it loads the player.
  mode: MediaMode;
  // Red "EN VIVO" tag: a live stream's URL looks like any other video's, so
  // the editor marks it.
  live?: boolean;
  // Show whose logo and color the side panel carries; null = plain panel.
  program?: StreamingProgram | null;
  // Builder canvas: the slot is draggable, so the player is only a preview.
  interactive?: boolean;
}

// Official horizontal YouTube logo (2017 artwork, viewBox 90x20) in the
// one-color version: button and wordmark in `color` (white on a show's
// color), the play triangle a hole showing the panel. Links to the video.
function YoutubeLogo({ href, color }: { href: string; color: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Ver en YouTube"
      className="block w-fit shrink-0 pt-1 opacity-95 transition hover:opacity-100"
    >
      <svg viewBox="0 0 90 20" className="h-[22px] w-auto" aria-hidden="true">
        <path
          d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324Z M11.4253 14.2854L18.8477 10.0004L11.4253 5.71533V14.2854Z"
          fill={color}
          fillRule="evenodd"
        />
        <path
          d="M34.6024 13.0036L31.3945 1.41846H34.1932L35.3174 6.6701C35.6043 7.96361 35.8136 9.06662 35.95 9.97913H36.0323C36.1264 9.32532 36.3381 8.22937 36.665 6.68892L37.8291 1.41846H40.6278L37.3799 13.0036V18.561H34.6001V13.0036H34.6024Z M41.4697 18.1937C40.9053 17.8127 40.5031 17.22 40.2632 16.4157C40.0257 15.6114 39.9058 14.5437 39.9058 13.2078V11.3898C39.9058 10.0422 40.0422 8.95805 40.315 8.14196C40.5878 7.32588 41.0135 6.72851 41.592 6.35457C42.1706 5.98063 42.9302 5.79248 43.871 5.79248C44.7976 5.79248 45.5384 5.98298 46.0981 6.36398C46.6555 6.74497 47.0647 7.34234 47.3234 8.15137C47.5821 8.96275 47.7115 10.0422 47.7115 11.3898V13.2078C47.7115 14.5437 47.5845 15.6161 47.3329 16.4251C47.0812 17.2365 46.672 17.8292 46.1075 18.2031C45.5431 18.5771 44.7764 18.7652 43.8098 18.7652C42.8126 18.7675 42.0342 18.5747 41.4697 18.1937ZM44.6353 16.2323C44.7905 15.8231 44.8705 15.1575 44.8705 14.2309V10.3292C44.8705 9.43077 44.7929 8.77225 44.6353 8.35833C44.4777 7.94206 44.2026 7.7351 43.8074 7.7351C43.4265 7.7351 43.156 7.94206 43.0008 8.35833C42.8432 8.77461 42.7656 9.43077 42.7656 10.3292V14.2309C42.7656 15.1575 42.8408 15.8254 42.9914 16.2323C43.1419 16.6415 43.4123 16.8461 43.8074 16.8461C44.2026 16.8461 44.4777 16.6415 44.6353 16.2323Z M56.8154 18.5634H54.6094L54.3648 17.03H54.3037C53.7039 18.1871 52.8055 18.7656 51.6061 18.7656C50.7759 18.7656 50.1621 18.4928 49.767 17.9496C49.3719 17.4039 49.1743 16.5526 49.1743 15.3955V6.03751H51.9942V15.2308C51.9942 15.7906 52.0553 16.188 52.1776 16.4256C52.2999 16.6631 52.5045 16.783 52.7914 16.783C53.036 16.783 53.2712 16.7078 53.497 16.5573C53.7228 16.4067 53.8874 16.2162 53.9979 15.9858V6.03516H56.8154V18.5634Z M64.4755 3.68758H61.6768V18.5629H58.9181V3.68758H56.1194V1.42041H64.4755V3.68758Z M71.2768 18.5634H69.0708L68.8262 17.03H68.7651C68.1654 18.1871 67.267 18.7656 66.0675 18.7656C65.2373 18.7656 64.6235 18.4928 64.2284 17.9496C63.8333 17.4039 63.6357 16.5526 63.6357 15.3955V6.03751H66.4556V15.2308C66.4556 15.7906 66.5167 16.188 66.639 16.4256C66.7613 16.6631 66.9659 16.783 67.2529 16.783C67.4974 16.783 67.7326 16.7078 67.9584 16.5573C68.1842 16.4067 68.3488 16.2162 68.4593 15.9858V6.03516H71.2768V18.5634Z M80.609 8.0387C80.4373 7.24849 80.1621 6.67699 79.7812 6.32186C79.4002 5.96674 78.8757 5.79035 78.2078 5.79035C77.6904 5.79035 77.2059 5.93616 76.7567 6.23014C76.3075 6.52412 75.9594 6.90747 75.7148 7.38489H75.6937V0.785645H72.9773V18.5608H75.3056L75.5925 17.3755H75.6537C75.8724 17.7988 76.1993 18.1304 76.6344 18.3774C77.0695 18.622 77.554 18.7443 78.0855 18.7443C79.038 18.7443 79.7412 18.3045 80.1904 17.4272C80.6396 16.5476 80.8653 15.1765 80.8653 13.3092V11.3266C80.8653 9.92722 80.7783 8.82892 80.609 8.0387ZM78.0243 13.1492C78.0243 14.0617 77.9867 14.7767 77.9114 15.2941C77.8362 15.8115 77.7115 16.1808 77.5328 16.3971C77.3564 16.6158 77.1165 16.724 76.8178 16.724C76.585 16.724 76.371 16.6699 76.1734 16.5594C75.9759 16.4512 75.816 16.2866 75.6937 16.0702V8.96062C75.7877 8.6196 75.9524 8.34209 76.1852 8.12337C76.4157 7.90465 76.6697 7.79646 76.9401 7.79646C77.2271 7.79646 77.4481 7.90935 77.6034 8.13278C77.7609 8.35855 77.8691 8.73485 77.9303 9.26636C77.9914 9.79787 78.022 10.5528 78.022 11.5335V13.1492H78.0243Z M84.8657 13.8712C84.8657 14.6755 84.8892 15.2776 84.9363 15.6798C84.9833 16.0819 85.0821 16.3736 85.2326 16.5594C85.3831 16.7428 85.6136 16.8345 85.9264 16.8345C86.3474 16.8345 86.639 16.6699 86.7942 16.343C86.9518 16.0161 87.0365 15.4705 87.0506 14.7085L89.4824 14.8519C89.4965 14.9601 89.5035 15.1106 89.5035 15.3011C89.5035 16.4582 89.186 17.3237 88.5534 17.8952C87.9208 18.4667 87.0247 18.7536 85.8676 18.7536C84.4777 18.7536 83.504 18.3185 82.9466 17.446C82.3869 16.5735 82.1094 15.2259 82.1094 13.4008V11.2136C82.1094 9.33452 82.3987 7.96105 82.9772 7.09558C83.5558 6.2301 84.5459 5.79736 85.9499 5.79736C86.9165 5.79736 87.6597 5.97375 88.1771 6.32888C88.6945 6.684 89.059 7.23433 89.2707 7.98457C89.4824 8.7348 89.5882 9.76961 89.5882 11.0913V13.2362H84.8657V13.8712ZM85.2232 7.96811C85.0797 8.14449 84.9857 8.43377 84.9363 8.83593C84.8892 9.2381 84.8657 9.84722 84.8657 10.6657V11.5641H86.9283V10.6657C86.9283 9.86133 86.9001 9.25221 86.846 8.83593C86.7919 8.41966 86.6931 8.12803 86.5496 7.95635C86.4062 7.78702 86.1851 7.7 85.8864 7.7C85.5854 7.70235 85.3643 7.79172 85.2232 7.96811Z"
          fill={color}
        />
      </svg>
    </a>
  );
}

// Desktop (the card has a fixed shape there): sizes the title and the
// description together so the panel is balanced and nothing spills out.
//   1. The title takes the largest size (up to maxPx, down to minPx) that
//      still leaves room for the description's first few lines (3, or all of
//      it when shorter): the title leads, the text never disappears.
//   2. At that size the description shows as many more lines as fit.
//   3. Whatever is left goes above the YouTube logo (it has mt-auto).
// Below 768px the card grows with its content: CSS sizes, 4 lines of text.
function useFitTitle(
  articleRef: React.RefObject<HTMLElement | null>,
  panelRef: React.RefObject<HTMLElement | null>,
  titleRef: React.RefObject<HTMLElement | null>,
  descriptionRef: React.RefObject<HTMLElement | null>,
  deps: unknown[],
  maxPx = 72,
  minPx = 20,
) {
  useEffect(() => {
    const article = articleRef.current;
    const panel = panelRef.current;
    const title = titleRef.current;
    if (!article || !panel || !title) return;

    const fit = () => {
      const description = descriptionRef.current;
      title.style.fontSize = "";
      if (description) description.style.webkitLineClamp = "";
      if (article.offsetWidth < 768) return;

      // Lines the whole description takes.
      let naturalLines = 0;
      if (description) {
        description.style.webkitLineClamp = "unset";
        const lh = parseFloat(getComputedStyle(description).lineHeight) || 20;
        naturalLines = Math.max(1, Math.round(description.scrollHeight / lh));
      }
      const setLines = (n: number) => {
        if (description)
          description.style.webkitLineClamp = String(Math.max(1, n));
      };
      const fits = () =>
        panel.scrollHeight <= panel.clientHeight + 1 &&
        title.scrollWidth <= title.clientWidth + 1;

      const minLines = Math.min(naturalLines, 3);
      setLines(minLines);
      let lo = minPx;
      let hi = maxPx;
      title.style.fontSize = `${hi}px`;
      if (fits()) lo = hi;
      else {
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2);
          title.style.fontSize = `${mid}px`;
          if (fits()) lo = mid;
          else hi = mid;
        }
      }
      title.style.fontSize = `${lo}px`;

      // Still too tall at the smallest title: give up description lines.
      let lines = minLines;
      while (lines > 1 && !fits()) setLines(--lines);
      // Room left: more description.
      while (lines < naturalLines) {
        setLines(lines + 1);
        if (!fits()) {
          setLines(lines);
          break;
        }
        lines++;
      }
      if (description && lines >= naturalLines)
        description.style.webkitLineClamp = "unset";
    };

    fit();
    const observer = new ResizeObserver(() => fit());
    observer.observe(article);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Keyframes of the "EN VIVO" tag, inline so the card carries them wherever
// it renders: the dot beats like a heart and sends out two staggered rings
// (a broadcast signal), and a soft light sweeps across the tag every few
// seconds. Everything stops for people who ask for reduced motion.
const LIVE_BADGE_CSS = `
@keyframes vp-live-beat { 0%, 100% { transform: scale(1); } 12% { transform: scale(1.3); } 24% { transform: scale(0.95); } 36% { transform: scale(1.15); } 50% { transform: scale(1); } }
@keyframes vp-live-ring { 0% { transform: scale(1); opacity: 0.75; } 80%, 100% { transform: scale(3.2); opacity: 0; } }
@keyframes vp-live-sweep { 0%, 55% { transform: translateX(-120%) skewX(-20deg); } 85%, 100% { transform: translateX(260%) skewX(-20deg); } }
.vp-live-dot { animation: vp-live-beat 1.6s ease-in-out infinite; }
.vp-live-ring { animation: vp-live-ring 1.6s cubic-bezier(0, 0, 0.2, 1) infinite; }
.vp-live-ring-late { animation-delay: 0.8s; }
.vp-live-sweep { animation: vp-live-sweep 3.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .vp-live-dot, .vp-live-ring, .vp-live-sweep { animation: none; } .vp-live-ring, .vp-live-sweep { display: none; } }
`;

function LiveBadge({ tone }: { tone: "red" | "black" | "white" }) {
  return (
    <span
      className={`relative flex shrink-0 items-center gap-2.5 overflow-hidden rounded px-3.5 py-1.5 text-[13px] font-extrabold uppercase tracking-widest shadow-lg ${
        tone === "white"
          ? "bg-white text-black shadow-black/25"
          : tone === "black"
            ? "bg-black text-white shadow-black/30"
            : "bg-[#e11d38] text-white shadow-[#e11d38]/40"
      }`}
    >
      <style>{LIVE_BADGE_CSS}</style>
      <span
        aria-hidden="true"
        className={`vp-live-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent to-transparent ${
          tone === "white" ? "via-black/10" : "via-white/35"
        }`}
      />
      <span
        aria-hidden="true"
        className="relative flex h-2.5 w-2.5 items-center justify-center"
      >
        <span className="vp-live-ring absolute h-full w-full rounded-full bg-current" />
        <span className="vp-live-ring vp-live-ring-late absolute h-full w-full rounded-full bg-current" />
        <span className="vp-live-dot relative h-2.5 w-2.5 rounded-full bg-current" />
      </span>
      <span className="relative">En vivo</span>
    </span>
  );
}

// Mini player: while the video plays, scrolling the card out of view docks it
// in a small window at the bottom right that follows the page, like YouTube's,
// so it keeps playing and can be heard; scrolling back puts it in its place.
//
// The iframe can't move in the DOM (that reloads it) and the card can't hold a
// position:fixed child (its @container is a layout containment, which traps
// fixed elements), so the player lives in <body> from the start: laid over
// the card's video box while docked in place, fixed in the corner when
// floating. The player's state comes from YouTube's postMessage API.
// Height of the mini player's top bar (drag handle and buttons), px.
const DOCK_BAR = 28;

const DOCK_CSS = `
@keyframes vp-dock-in { from { opacity: 0; transform: translateY(16px) scale(0.96); } to { opacity: 1; transform: none; } }
.vp-dock-floating { animation: vp-dock-in 0.25s ease-out; }
@media (prefers-reduced-motion: reduce) { .vp-dock-floating { animation: none; } }
@keyframes vp-dock-eq { 0%, 100% { height: 30%; } 50% { height: 100%; } }
.vp-dock-eq i { height: 60%; animation: vp-dock-eq 0.9s ease-in-out infinite; }
.vp-dock-eq i:nth-child(2) { animation-delay: -0.3s; }
.vp-dock-eq i:nth-child(3) { animation-delay: -0.6s; }
@media (prefers-reduced-motion: reduce) { .vp-dock-eq i { animation: none; } }
`;

const noopSubscribe = () => () => {};

function DockablePlayer({
  boxRef,
  videoId,
  autoplay,
  title,
  requireSound,
}: {
  boxRef: React.RefObject<HTMLDivElement | null>;
  videoId: string;
  autoplay: boolean;
  title: string;
  // Region autoplay (muted on its own): only float once the reader turns the
  // sound on. Otherwise (static, or the thumbnail clicked) playing is enough,
  // since only the reader can have started it.
  requireSound: boolean;
}) {
  // false while server-rendering (and hydrating), true in the browser.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [playing, setPlaying] = useState(false);
  const [withSound, setWithSound] = useState(false);
  const [inView, setInView] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  // Minimized: only the bar shows in the corner; the video keeps playing
  // (still there, clipped away) and comes back with the restore button or
  // when the card is back in view.
  const [minimized, setMinimized] = useState(false);
  const [dragging, setDragging] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  // Where the reader dragged the mini player (viewport px); null = corner.
  const dragPos = useRef<{ x: number; y: number } | null>(null);
  const floating =
    playing && (!requireSound || withSound) && !inView && !dismissed;

  // Player state: ask the iframe to report (the "listening" handshake) and
  // follow its messages. 1 playing, 3 buffering; anything else is stopped.
  useEffect(() => {
    if (!mounted) return;
    const shell = shellRef.current;
    let iframe: HTMLIFrameElement | null = null;
    const onMessage = (event: MessageEvent) => {
      if (!iframe || event.source !== iframe.contentWindow) return;
      let data: { event?: string; info?: unknown } | null = null;
      try {
        data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      const info = data?.info as
        | { playerState?: number; muted?: boolean; volume?: number }
        | number
        | undefined;
      const state =
        data?.event === "onStateChange"
          ? info
          : data?.event === "infoDelivery" && typeof info === "object"
            ? info?.playerState
            : undefined;
      if (typeof state === "number") setPlaying(state === 1 || state === 3);
      // Sound on = not muted with some volume (reported as infoDelivery).
      if (data?.event === "infoDelivery" && typeof info === "object" && info) {
        if (
          typeof info.muted === "boolean" ||
          typeof info.volume === "number"
        ) {
          setWithSound((prev) => {
            const muted = typeof info.muted === "boolean" ? info.muted : !prev;
            const volume = typeof info.volume === "number" ? info.volume : 100;
            return !muted && volume > 0;
          });
        }
      }
    };
    // The iframe can appear after this runs (prensa-next mounts it late).
    const attach = () => {
      const found = shell?.querySelector("iframe") ?? null;
      if (!found || found === iframe) return;
      iframe = found;
      const listen = () =>
        found.contentWindow?.postMessage(
          JSON.stringify({
            event: "listening",
            id: videoId,
            channel: "widget",
          }),
          "*",
        );
      found.addEventListener("load", listen);
      listen();
    };
    window.addEventListener("message", onMessage);
    const observer = new MutationObserver(attach);
    if (shell) observer.observe(shell, { childList: true, subtree: true });
    attach();
    return () => {
      window.removeEventListener("message", onMessage);
      observer.disconnect();
    };
  }, [mounted, videoId, autoplay]);

  // Placement, every frame (the box can shift when content above it loads):
  // over the box in page coordinates, or fixed in the corner.
  //
  // Docked, the player is cut to the part of the box actually on screen:
  // inside the window and inside every scrolling/clipping container around
  // the card (the builder's preview pane scrolls in one). Living in <body>,
  // nothing else would clip it, and it would ride over headers. That same
  // visible part says whether the card is in view (more than 35% showing);
  // coming back into view also re-arms the mini player after it was closed.
  useEffect(() => {
    if (!mounted) return;
    let frame = 0;
    let last = "";
    let lastInView = true;
    const box0 = boxRef.current;
    const clippers: HTMLElement[] = [];
    for (
      let el = box0?.parentElement ?? null;
      el && el !== document.body;
      el = el.parentElement
    ) {
      const st = getComputedStyle(el);
      if (
        /(auto|scroll|hidden|clip)/.test(
          `${st.overflow} ${st.overflowX} ${st.overflowY}`,
        )
      )
        clippers.push(el);
    }
    const tick = () => {
      const shell = shellRef.current;
      const box = boxRef.current;
      if (shell && box) {
        const r = box.getBoundingClientRect();
        let top = Math.max(r.top, 0);
        let left = Math.max(r.left, 0);
        let bottom = Math.min(r.bottom, window.innerHeight);
        let right = Math.min(r.right, window.innerWidth);
        for (const el of clippers) {
          const c = el.getBoundingClientRect();
          top = Math.max(top, c.top);
          left = Math.max(left, c.left);
          bottom = Math.min(bottom, c.bottom);
          right = Math.min(right, c.right);
        }
        const visibleArea =
          Math.max(0, bottom - top) * Math.max(0, right - left);
        const nowInView =
          r.width * r.height > 0 && visibleArea / (r.width * r.height) > 0.35;
        if (nowInView !== lastInView) {
          lastInView = nowInView;
          setInView(nowInView);
          if (nowInView) {
            setDismissed(false);
            setMinimized(false);
          }
        }
        let css: Partial<CSSStyleDeclaration>;
        if (floating) {
          const width = Math.round(
            Math.min(380, Math.max(240, window.innerWidth * 0.55)),
          );
          const height = Math.round((width * 9) / 16) + DOCK_BAR;
          // What stays on screen: everything, or just the bar when minimized
          // (the video hangs below it, clipped away, and keeps playing).
          const shown = minimized ? DOCK_BAR : height;
          const pos = dragPos.current;
          // Kept inside the window, also when it's resized.
          const x = pos
            ? Math.min(Math.max(8, pos.x), window.innerWidth - width - 8)
            : null;
          const y = pos
            ? Math.min(Math.max(8, pos.y), window.innerHeight - shown - 8)
            : null;
          css = {
            position: "fixed",
            top: y === null ? "auto" : `${y}px`,
            left: x === null ? "auto" : `${x}px`,
            right: x === null ? "16px" : "auto",
            bottom: y === null ? `${16 - (height - shown)}px` : "auto",
            width: `${width}px`,
            height: `${height}px`,
            zIndex: "60",
            visibility: "visible",
            clipPath: minimized
              ? `inset(0 0 ${height - DOCK_BAR}px 0 round 8px)`
              : "none",
          };
        } else {
          const hidden = bottom <= top || right <= left;
          css = {
            position: "absolute",
            top: `${r.top + window.scrollY}px`,
            left: `${r.left + window.scrollX}px`,
            right: "auto",
            bottom: "auto",
            width: `${r.width}px`,
            height: `${r.height}px`,
            zIndex: "1",
            visibility: hidden ? "hidden" : "visible",
            clipPath: hidden
              ? "none"
              : `inset(${Math.round(top - r.top)}px ${Math.round(r.right - right)}px ${Math.round(r.bottom - bottom)}px ${Math.round(left - r.left)}px)`,
          };
        }
        const key = JSON.stringify(css);
        if (key !== last) {
          last = key;
          Object.assign(shell.style, css);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [mounted, floating, minimized, boxRef]);

  const close = () => {
    shellRef.current
      ?.querySelector("iframe")
      ?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
        "*",
      );
    setDismissed(true);
    setMinimized(false);
  };
  const backToCard = () =>
    boxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

  // Dragging by the bar. Pointer capture keeps the moves coming even over the
  // iframe, which is also made click-through meanwhile.
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    const shell = shellRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    const bar = event.currentTarget;
    bar.setPointerCapture(event.pointerId);
    setDragging(true);
    const move = (e: PointerEvent) => {
      dragPos.current = { x: e.clientX - offsetX, y: e.clientY - offsetY };
    };
    const end = () => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", end);
      bar.removeEventListener("pointercancel", end);
      setDragging(false);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  };

  if (!mounted) return null;
  return createPortal(
    <div
      ref={shellRef}
      className={`flex flex-col overflow-hidden bg-black ${floating ? "vp-dock-floating rounded-lg shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/10" : ""}`}
      style={{ position: "absolute", top: 0, left: 0, width: 0, height: 0 }}
    >
      <style>{DOCK_CSS}</style>
      {floating && (
        <div
          onPointerDown={startDrag}
          className={`flex shrink-0 select-none items-center justify-between gap-2 bg-[#0f0f0f] pl-2.5 pr-1 text-white touch-none ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          style={{ height: DOCK_BAR }}
          title="Arrastrá para mover"
        >
          <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold text-white/80">
            <svg
              viewBox="0 0 10 16"
              className="h-3.5 w-2 shrink-0 fill-white/50"
              aria-hidden="true"
            >
              <circle cx="2" cy="2" r="1.4" />
              <circle cx="8" cy="2" r="1.4" />
              <circle cx="2" cy="8" r="1.4" />
              <circle cx="8" cy="8" r="1.4" />
              <circle cx="2" cy="14" r="1.4" />
              <circle cx="8" cy="14" r="1.4" />
            </svg>
            {minimized && (
              <span
                className="vp-dock-eq flex h-3 shrink-0 items-end gap-[2px]"
                aria-hidden="true"
              >
                <i className="w-[3px] rounded-sm bg-[#ff0033]" />
                <i className="w-[3px] rounded-sm bg-[#ff0033]" />
                <i className="w-[3px] rounded-sm bg-[#ff0033]" />
              </span>
            )}
            <span className="truncate">{title}</span>
          </span>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => setMinimized((m) => !m)}
              aria-label={
                minimized ? "Mostrar video" : "Minimizar (sigue sonando)"
              }
              title={minimized ? "Mostrar video" : "Minimizar (sigue sonando)"}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0! bg-black/70! p-0! text-white transition hover:bg-black/90!"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-none stroke-current stroke-2"
                aria-hidden="true"
              >
                {minimized ? (
                  <rect x="5" y="6" width="14" height="12" rx="1.5" />
                ) : (
                  <path d="M6 17h12" strokeLinecap="round" />
                )}
              </svg>
            </button>
            <button
              type="button"
              onClick={backToCard}
              aria-label="Volver al video"
              title="Volver al video"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0! bg-black/70! p-0! text-white transition hover:bg-black/90!"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-none stroke-current stroke-2"
                aria-hidden="true"
              >
                <path
                  d="M5 12h14M12 5l7 7-7 7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="rotate(-90 12 12)"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar"
              title="Cerrar"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0! bg-black/70! p-0! text-white transition hover:bg-black/90!"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-none stroke-current stroke-2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
      <div
        className={`min-h-0 flex-1 ${dragging ? "pointer-events-none" : ""}`}
      >
        <YoutubeIframe
          videoId={videoId}
          autoplay={autoplay}
          title={title}
          jsApi
        />
      </div>
    </div>,
    document.body,
  );
}

// String of Christmas lights hung along the top edge of the card (programs
// with decoration "christmas"), deliberately uneven like a real one: the
// wire sags by different amounts, bulbs are spaced, sized and tilted
// irregularly, and each blinks at its own pace (a few flicker). The layout is
// pseudo-random but fixed, so it's the same on every render. Purely
// decorative: no pointer events, and still for people who ask for less motion.
const XMAS_COLORS = [
  "#ff3b3b",
  "#2ee66b",
  "#ffd34d",
  "#4db8ff",
  "#ff5fd2",
  "#ff8a1f",
];
const XMAS_CSS = `
@keyframes vp-xmas-blink { 0%, 100% { opacity: 1; filter: brightness(1.35) saturate(1.15); } 50% { opacity: 0.3; filter: brightness(0.6); } }
@keyframes vp-xmas-flicker { 0%, 100% { opacity: 1; } 8% { opacity: 0.3; } 12% { opacity: 1; } 47% { opacity: 0.9; } 52% { opacity: 0.2; } 58% { opacity: 1; } 80% { opacity: 0.45; } }
.vp-xmas-bulb { animation: vp-xmas-blink var(--blink, 1.6s) ease-in-out infinite; animation-delay: var(--delay, 0s); }
.vp-xmas-flicker { animation-name: vp-xmas-flicker; animation-timing-function: steps(1, end); }
@media (prefers-reduced-motion: reduce) { .vp-xmas-bulb { animation: none; } }
`;

// Fixed pseudo-random sequence (same numbers every render, server or browser).
function xmasRandom(seed: number) {
  let h = seed;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const XMAS_LAYOUT = (() => {
  const random = xmasRandom(20261224);
  const points: { x: number; y: number }[] = [];
  let x = 0;
  while (x < 1000) {
    points.push({ x, y: 2 + random() * 14 });
    // Uneven spacing, with the odd close pair and the odd long gap.
    const roll = random();
    x +=
      roll < 0.15
        ? 14 + random() * 10
        : roll > 0.88
          ? 70 + random() * 30
          : 26 + random() * 36;
  }
  points.push({ x: 1000, y: 3 + random() * 8 });
  // Smooth wire through the hanging points, sagging between them.
  let wire = `M 0 ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const sag = Math.max(a.y, b.y) + 1 + random() * 13;
    wire += ` Q ${((a.x + b.x) / 2).toFixed(1)} ${sag.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  const bulbs = points.slice(1, -1).map((p, i) => ({
    left: p.x / 10,
    top: p.y,
    color: XMAS_COLORS[Math.floor(random() * XMAS_COLORS.length)],
    width: 6 + random() * 4,
    height: 9 + random() * 6,
    tilt: -48 + random() * 96,
    blink: 0.6 + random() * 2.6,
    delay: random() * 3.2,
    flicker: random() < 0.25,
    key: i,
  }));
  return { wire, bulbs };
})();

function ChristmasLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-9"
    >
      <style>{XMAS_CSS}</style>
      <svg
        viewBox="0 0 1000 30"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-[30px] w-full"
      >
        <path
          d={XMAS_LAYOUT.wire}
          fill="none"
          stroke="#2c4a2c"
          strokeWidth="1.3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {XMAS_LAYOUT.bulbs.map((b) => (
        <span
          key={b.key}
          className="absolute flex origin-top flex-col items-center"
          style={{
            left: `${b.left}%`,
            top: `${b.top}px`,
            transform: `translateX(-50%) rotate(${b.tilt}deg)`,
          }}
        >
          <span className="h-[4px] w-[5px] rounded-[1px] bg-[#3a3a3a]" />
          <span
            className={`vp-xmas-bulb block rounded-full ${b.flicker ? "vp-xmas-flicker" : ""}`}
            style={
              {
                width: `${b.width}px`,
                height: `${b.height}px`,
                backgroundColor: b.color,
                boxShadow: `0 0 7px 3px ${b.color}, 0 0 18px 6px ${b.color}77`,
                "--blink": `${b.blink.toFixed(2)}s`,
                "--delay": `${b.delay.toFixed(2)}s`,
              } as React.CSSProperties
            }
          />
        </span>
      ))}
    </div>
  );
}

function VideoThumbnail({
  item,
  onPlay,
}: {
  item: MultimediaBlock;
  onPlay: () => void;
}) {
  const [fallback, setFallback] = useState(false);
  const src = `https://i.ytimg.com/vi/${item.videoId}/${fallback ? "hqdefault" : "maxresdefault"}.jpg`;
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`Reproducir: ${item.title}`}
      className="group absolute inset-0 h-full w-full cursor-pointer rounded-none! border-0! bg-transparent! p-0!"
    >
      <img
        src={src}
        alt=""
        onError={() => setFallback(true)}
        // Missing maxres comes back as a 120px placeholder, not an error.
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth <= 120) setFallback(true);
        }}
        className="h-full w-full object-cover"
      />
      <span className="absolute inset-0 flex items-center justify-center bg-black/15 transition group-hover:bg-black/30">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#9C0015] text-white shadow-lg transition-transform group-hover:scale-110">
          <svg
            viewBox="0 0 24 24"
            className="h-7 w-7 translate-x-0.5 fill-current"
            aria-hidden="true"
          >
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </span>
    </button>
  );
}

// The video-principal region, laid out like NotaPrincipal: the YouTube video
// (live or uploaded) on the left 53% and, beside it, a panel with the show's
// logo on its color, the video title and its description.
export default function VideoPrincipal({
  item,
  mode,
  live = false,
  program = null,
  interactive = true,
}: Props) {
  const [started, setStarted] = useState(false);
  const videoBoxRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const title = titleWithoutProgram(item.title, program);
  // YouTube description; for a show's video with only boilerplate there, a
  // line about the show (tagline and schedule).
  const description =
    item.description || (program ? programBlurb(program) : "");
  useFitTitle(articleRef, panelRef, titleRef, descriptionRef, [
    title,
    description,
    program?.id,
    live,
  ]);
  // White text on a show's color; dark on the plain panel or a light show.
  const onDark = !!program && !program.light;
  if (!item.videoId) return null;

  const showThumbnail = mode === "image" && (!started || !interactive);
  const titleSize = titleSizeClass(
    title,
    [
      [45, "text-[24px] @[768px]:text-[34px] @[960px]:text-[38px]"],
      [75, "text-[22px] @[768px]:text-[30px] @[960px]:text-[34px]"],
      [105, "text-[21px] @[768px]:text-[27px] @[960px]:text-[30px]"],
    ],
    "text-[20px] @[768px]:text-[24px] @[960px]:text-[27px]",
    !!description,
  );

  return (
    // The wrapper is the container the card's @[768px] classes measure: an
    // element can't query its own size, so without it they followed whatever
    // container sat outside (the builder slot) and the card came out half-built.
    <div ref={articleRef} className="@container w-full">
      {/* Mismo marco que el resto de las tarjetas de la home (cardSkin): esquinas
          redondeadas y borde fino. El fondo crema y el título bordó al pasar el
          cursor solo aplican al panel liso; los programas tienen su propio fondo. */}
      <article
        className={`relative flex w-full flex-col overflow-hidden rounded-lg border border-solid border-neutral-200 @[768px]:aspect-[3.35/1] @[768px]:flex-row ${
          program ? "" : "group bg-white transition-colors duration-200 hover:border-neutral-300 hover:bg-fondo-nota-1/60"
        }`}
      >
        {program?.decoration === "christmas" && <ChristmasLights />}
        <div
          ref={videoBoxRef}
          className={`relative aspect-video w-full shrink-0 overflow-hidden bg-black @[768px]:aspect-auto @[768px]:w-[53%] ${
            interactive ? "" : "pointer-events-none"
          }`}
        >
          {showThumbnail ? (
            <VideoThumbnail item={item} onPlay={() => setStarted(true)} />
          ) : interactive ? (
            // On the page the player sits in <body> over this box, so it can
            // float as a mini player (see DockablePlayer).
            <DockablePlayer
              boxRef={videoBoxRef}
              requireSound={mode === "autoplay" && !started}
              videoId={item.videoId}
              autoplay={mode === "autoplay" || started}
              title={item.title || "Video principal"}
            />
          ) : (
            <YoutubeIframe
              videoId={item.videoId}
              autoplay={mode === "autoplay" || started}
              title={item.title || "Video principal"}
            />
          )}
        </div>

        <div
          ref={panelRef}
          style={
            program
              ? {
                  background: spotlightBackground(program, item.videoId ?? ""),
                  textShadow: program.spotlights
                    ? "0 1px 10px rgba(0,0,0,.35)"
                    : undefined,
                }
              : undefined
          }
          className={`flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden px-4 py-4 @[768px]:px-6 @[768px]:py-5 ${
            program?.decoration === "christmas" ? "pt-10 @[768px]:pt-10" : ""
          } ${
            onDark ? "text-white" : "text-neutral-900"
          }`}
        >
          {(program || live) && (
            <div
              className={`mb-1 flex shrink-0 items-center justify-between gap-3 border-b pb-2.5 @[960px]:mb-1.5 @[960px]:pb-3.5 ${
                onDark ? "border-white/20" : "border-black/10"
              }`}
            >
              {program ? (
                <div className="flex min-w-0 items-center gap-3 @[960px]:gap-4">
                  <img
                    src={program.logo}
                    style={
                      program.darkLogo
                        ? { filter: "brightness(0)", opacity: 0.85 }
                        : undefined
                    }
                    alt={program.name}
                    className="h-[47px] w-auto max-w-[200px] shrink-0 @[960px]:h-[67px] @[960px]:max-w-[260px]"
                  />
                  {program.logoLabel && (
                    <span className="border-l-2 border-[#c8102e] py-0.5 pl-3 text-[14px] font-black uppercase leading-[1.1] tracking-[0.08em] text-[#c8102e] @[960px]:pl-4 @[960px]:text-[18px]">
                      {program.logoLabel}
                    </span>
                  )}
                </div>
              ) : (
                <span />
              )}
              {live && <LiveBadge tone={program?.liveBadge ?? "red"} />}
            </div>
          )}
          {/* Title and text, centered in the room the header and the YouTube
              logo leave, so a title that can't grow by a whole line doesn't
              leave all the spare space below. */}
          <div className="flex shrink-0 flex-col gap-2.5 @[768px]:my-auto">
            {title && (
              <h2
                ref={titleRef}
                className={`font-agrandir font-['Agrandir',sans-serif] m-0 shrink-0 ${titleSize} font-extrabold leading-[1.08] tracking-tight ${
                  program ? "" : "transition-colors duration-200 group-hover:text-bordoprensa"
                }`}
              >
                {title}
              </h2>
            )}
            {description && (
              <p
                ref={descriptionRef}
                className={`m-0 line-clamp-4 shrink-0 text-[14.5px] leading-snug @[960px]:text-[15.5px] ${
                  onDark ? "text-white/85" : "text-neutral-600"
                }`}
              >
                {description}
              </p>
            )}
          </div>
          <YoutubeLogo
            href={item.url || `https://www.youtube.com/watch?v=${item.videoId}`}
            color={onDark ? "#fff" : "#282828"}
          />
        </div>
      </article>
    </div>
  );
}
