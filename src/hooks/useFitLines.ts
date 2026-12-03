import { useLayoutEffect, useRef, useState } from "react";

// Literal classes so Tailwind generates them (index = number of lines).
const LINE_CLAMP_CLASSES = [
  "hidden",
  "line-clamp-1",
  "line-clamp-2",
  "line-clamp-3",
  "line-clamp-4",
  "line-clamp-5",
  "line-clamp-6",
  "line-clamp-7",
  "line-clamp-8",
] as const;

const MAX_LINES = LINE_CLAMP_CLASSES.length - 1;

// Fits a text block to the free space left in a card. Put `slotRef` on a
// `flex-1 min-h-0 [contain:size]` wrapper (size containment keeps the text
// from growing the card) and `textRef` on the text inside it. Returns the
// line-clamp class: as many lines as fit, with "…" when cut; "hidden" if none.
// Only the number of lines changes, never the font size.
export function useFitLines() {
  const slotRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState(0);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    const text = textRef.current;
    if (!slot || !text) return;

    const update = () => {
      const lineHeight = parseFloat(window.getComputedStyle(text).lineHeight) || 20;
      const fit = Math.floor(slot.clientHeight / lineHeight);
      setLines(Math.max(0, Math.min(MAX_LINES, fit)));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  return { slotRef, textRef, clampClass: LINE_CLAMP_CLASSES[lines] };
}
