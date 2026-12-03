// Title font size chosen from the title's length: short titles get bigger type,
// long ones smaller, so cards fill their space instead of leaving it blank.
// Deterministic (no measuring), so it renders the same on first paint and in
// SSR. Steps are [maxChars, tailwindClasses], ascending by maxChars; classes are
// full literals at the call site so Tailwind can see them.
export type TitleSteps = readonly (readonly [number, string])[];

export function titleSizeClass(
  title: string | null | undefined,
  steps: TitleSteps,
  fallback: string,
  // No text under the title: there is more room, so go one step bigger.
  hasBody = true,
): string {
  const len = (title ?? "").trim().length;
  const sizes = [...steps.map(([, cls]) => cls), fallback];
  let index = steps.findIndex(([max]) => len <= max);
  if (index === -1) index = sizes.length - 1;
  if (!hasBody) index = Math.max(0, index - 1);
  return sizes[index];
}
