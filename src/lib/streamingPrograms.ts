import type { Region, StreamingProgramId } from "../types/layout";

// Streaming shows for the video-principal region: white logo (same files as
// the Suscribite landing) on the show's color. Keep in sync with prensa-next's utils/streamingPrograms.ts.
export interface StreamingProgram {
  id: StreamingProgramId;
  name: string;
  logo: string;
  color: string;
  // Lowercase, accent-free words that identify the show in a video title.
  keywords: string[];
  // Tagline printed on the logo, and the schedule from the Suscribite page.
  tagline?: string;
  schedule: string;
  // Spotlights: soft colored glows over the flat color, at spots picked per
  // video (see spotlightBackground).
  spotlights?: string[];
  // "EN VIVO" tag color when the red one would vanish on the show's color.
  liveBadge?: "black" | "white";
  // Light background: dark text and YouTube logo.
  light?: boolean;
  // Show logo is white and needs darkening on a light background (Editoriales).
  darkLogo?: boolean;
  // Seasonal trim on the card: a string of blinking Christmas lights.
  decoration?: "christmas";
  // Text beside the logo (e.g. "ESPECIAL FIN DE AÑO").
  logoLabel?: string;
}

const LOGOS = "/programas";

export const STREAMING_PROGRAMS: StreamingProgram[] = [
  { id: "hagamos-olas", name: "Hagamos Olas", logo: `${LOGOS}/hagamos-olas.svg`, color: "#0B4F2E", keywords: ["hagamos olas"], tagline: "Géneros, feminismos y clase", schedule: "Viernes quincenal, 15:30 hs, en vivo" },
  { id: "14-toneladas", name: "14 Toneladas", logo: `${LOGOS}/14-toneladas.svg`, color: "#E5401C", keywords: ["14 toneladas", "catorce toneladas"], schedule: "Todos los lunes, 11 hs, en vivo", liveBadge: "black" },
  { id: "fenomeno-mundial", name: "Fenómeno Mundial", logo: `${LOGOS}/fenomeno-mundial.svg`, color: "#F28A1A", keywords: ["fenomeno mundial"], schedule: "Martes quincenal, 18:30 hs, en vivo" },
  { id: "historia-otra-clase", name: "Historia de Otra Clase", logo: `${LOGOS}/hoc.svg`, color: "#0b0f15", keywords: ["historia de otra clase", "otra clase", "hoc"], spotlights: ["rgba(47, 159, 214, 0.5)", "rgba(209, 0, 122, 0.42)", "rgba(47, 159, 214, 0.3)"], schedule: "Programa mensual del canal de Prensa Obrera" },
  { id: "ey-digamos-todo", name: "Ey! Digamos Todo", logo: `${LOGOS}/ey-digamos-todo.svg`, color: "#FF6A00", keywords: ["digamos todo"], tagline: "Noticiero de prensa y gremio por gremio", schedule: "Martes quincenal, 18 hs" },
  { id: "desde-el-aula", name: "Desde el Aula", logo: `${LOGOS}/desde-el-aula.svg`, color: "#D1007A", keywords: ["desde el aula"], liveBadge: "white", schedule: "Programa mensual del canal de Prensa Obrera" },
  { id: "estacion-piquetera", name: "Estación Piquetera", logo: `${LOGOS}/estacion-piquetera.svg`, color: "#3A3A3A", keywords: ["estacion piquetera"], schedule: "Jueves quincenal, 18 hs, en vivo" },
  { id: "zurdos", name: "Zurdos", logo: `${LOGOS}/zurdos.svg`, color: "#8E1B26", keywords: ["zurdos"], schedule: "Todos los miércoles, 20 hs, en vivo", liveBadge: "white" },
  { id: "trosko-nomics", name: "Trosko-nomics", logo: `${LOGOS}/trosko-nomics.svg`, color: "#003C82", keywords: ["trosko nomics", "troskonomics", "trosconomics"], tagline: "Economía", schedule: "Quincenal" },
  { id: "editoriales", name: "Editoriales", logo: `${LOGOS}/editorial.svg`, color: "#E5E7EB", keywords: ["editorial", "editoriales"], schedule: "Todos los viernes", light: true, darkLogo: true },
  // Last: "prensa obrera" shows up in other titles too, so any show wins
  // (and the year-end special, more specific, before the plain one).
  { id: "especial-fin-de-ano", name: "Especial fin de año", logo: `${LOGOS}/prensa-obrera.svg`, color: "#F2F2F0", keywords: ["especial de fin de ano", "especial fin de ano"], light: true, schedule: "Especial de fin de año en vivo por el canal de Prensa Obrera", decoration: "christmas", logoLabel: "Especial fin de año ✊🏼" },
  { id: "prensa-obrera", name: "Prensa Obrera en vivo", logo: `${LOGOS}/prensa-obrera.svg`, color: "#F2F2F0", keywords: ["prensa obrera"], light: true, schedule: "En vivo por el canal de Prensa Obrera" },
];

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Show named in a video title, if any ("HOC" only as a whole word).
export function detectStreamingProgram(title: string | null | undefined): StreamingProgram | null {
  if (!title) return null;
  const text = ` ${normalize(title).replace(/[^a-z0-9]+/g, " ")} `;
  return STREAMING_PROGRAMS.find((p) => p.keywords.some((k) => text.includes(` ${k} `))) ?? null;
}

// The region's show: the editor's choice, or the one in the video title.
export function resolveStreamingProgram(region: Region, videoTitle: string | null | undefined): StreamingProgram | null {
  if (region.program === "none") return null;
  if (region.program) return STREAMING_PROGRAMS.find((p) => p.id === region.program) ?? null;
  return detectStreamingProgram(videoTitle);
}

// Video title without the show's name (" | Hagamos Olas"), which the logo
// beside it already says. Unchanged without a show or if nothing else is left.
export function titleWithoutProgram(title: string, program: StreamingProgram | null): string {
  if (!program) return title;
  const names = [normalize(program.name), ...program.keywords];
  const isShowName = (part: string) => {
    const text = normalize(part).replace(/[^a-z0-9]+/g, " ").trim();
    return names.some((n) => text === n.replace(/[^a-z0-9]+/g, " ").trim());
  };
  const parts = title.split(/\s+[|–—]\s+/);
  const kept = parts.filter((part) => !isShowName(part));
  return kept.length > 0 && kept.length < parts.length ? kept.join(" | ") : title;
}

// Short text about the show, for videos whose YouTube description is only the
// channel's boilerplate.
export function programBlurb(program: StreamingProgram): string {
  return [program.tagline, program.schedule].filter(Boolean).join(". ") + ".";
}

// Panel background of a show with spotlights: each glow at a pseudo-random spot
// seeded by the video id, so every video gets its own layout but it never
// changes between renders (server and browser agree).
export function spotlightBackground(program: StreamingProgram, seed: string): string {
  if (!program.spotlights?.length) return program.color;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const random = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const glows = program.spotlights.map((color) => {
    const x = Math.round(5 + random() * 90);
    const y = Math.round(5 + random() * 90);
    const size = Math.round(38 + random() * 30);
    return `radial-gradient(circle at ${x}% ${y}%, ${color} 0%, transparent ${size}%)`;
  });
  return [...glows, program.color].join(", ");
}
