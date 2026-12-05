import { useEffect } from "react";

// Shared by FlexibleArticleCard and FlexibleMediaCard (Bloque flexible) so
// notes, videos and posts in a row size their parts the same way.

export function formatDate(isoDate?: string | null): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

// Title size from its length, in container width units (cqw) so it follows
// the column: a short title in a wide column gets big, a long one in a narrow
// column stays readable. clamp keeps it between a floor and a ceiling.
export function titleFontSize(title: string): string {
  const n = title.length;
  if (n <= 45) return "clamp(19px, 6.4cqw, 28px)";
  if (n <= 75) return "clamp(18px, 5.6cqw, 25px)";
  if (n <= 110) return "clamp(17px, 5cqw, 22px)";
  return "clamp(16px, 4.6cqw, 20px)";
}

// The cards of a row are stretched to the tallest one, so the others are left
// with room under their text. This grows each title (up to 1.15x, through the
// --title-scale factor its font-size multiplies) into that room. It works on
// the whole row at once (the cards inside the same [data-fill-group]): every
// title back to 1x, each card's height read and held with max-height so a
// growing title can't stretch the row, the scale searched, then released.
// The tallest card has no room and stays at 1x, so the row keeps its height.
const scheduled = new WeakSet<Element>();

function fitGroup(group: Element) {
  const cards = Array.from(group.querySelectorAll<HTMLElement>("[data-fill-card]"));
  const parts = cards.map((card) => ({
    card,
    body: card.querySelector<HTMLElement>("[data-fill-body]"),
    title: card.querySelector<HTMLElement>("[data-fill-title]"),
  }));
  for (const { card, title } of parts) {
    card.style.maxHeight = "";
    title?.style.setProperty("--title-scale", "1");
  }
  const heights = parts.map(({ card }) => card.offsetHeight);
  parts.forEach(({ card }, i) => {
    card.style.maxHeight = `${heights[i]}px`;
  });
  for (const { body, title } of parts) {
    if (!body || !title) continue;
    const fits = (scale: number) => {
      title.style.setProperty("--title-scale", String(scale));
      return body.scrollHeight <= body.clientHeight + 1 && title.scrollWidth <= title.clientWidth + 1;
    };
    // Scale in hundredths, 1.00 to 1.15.
    let lo = 100;
    let hi = 115;
    if (fits(hi / 100)) lo = hi;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (fits(mid / 100)) lo = mid;
      else hi = mid;
    }
    title.style.setProperty("--title-scale", String(lo / 100));
  }
  for (const { card } of parts) card.style.maxHeight = "";
}

function scheduleFit(group: Element) {
  if (scheduled.has(group)) return;
  scheduled.add(group);
  requestAnimationFrame(() => {
    scheduled.delete(group);
    fitGroup(group);
  });
}

export function useFillTitle(cardRef: React.RefObject<HTMLElement | null>, deps: unknown[]) {
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const group = card.closest("[data-fill-group]") ?? card.parentElement ?? card;
    scheduleFit(group);
    // Width changes re-fit the row (height changes are the fit's own doing).
    let width = card.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (card.offsetWidth === width) return;
      width = card.offsetWidth;
      scheduleFit(group);
    });
    observer.observe(card);
    void document.fonts?.ready.then(() => scheduleFit(group));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
