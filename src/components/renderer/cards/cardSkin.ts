// Aspecto compartido de las tarjetas de nota de la home, tomado de la tarjeta
// de resultados del buscador de prensa-next (components/tarjetas/TarjetaResultadoBusqueda):
// esquinas redondeadas y borde gris fino en vez de sombra, el color de la
// sección arriba, una línea con sección y fecha, autor en cursiva al pie y, al
// pasar el cursor, fondo crema y título en bordó.
// Las notas de Revista EDM conservan su estilo propio (cardClass(true)).
// La línea "SECCIÓN · fecha" está en CardMeta.tsx (separada para Fast Refresh).
// Mantener en sincronía con renderer/cards/cardSkin.tsx de prensa-next.

// Contenedor: con `group` para que el título reaccione al hover de la tarjeta.
const CARD_PO =
  "group rounded-lg border border-solid border-neutral-200 overflow-hidden transition-colors duration-200 hover:bg-fondo-nota-1/60 hover:border-neutral-300";
const CARD_EDM = "shadow-[0_0_15px_0_rgba(0,0,0,0.10)]";

export function cardClass(isEdm = false): string {
  return isEdm ? CARD_EDM : CARD_PO;
}

// Grosor del borde superior con el color de la sección.
export const ACCENT_WIDTH = "4px";

export function accentBorder(color: string, isEdm = false) {
  return { borderTop: `${isEdm ? "3px" : ACCENT_WIDTH} solid ${color}` };
}

// Título: pasa a bordó cuando el cursor está sobre la tarjeta.
export function titleHover(isEdm = false): string {
  return isEdm ? "" : "transition-colors duration-200 group-hover:text-bordoprensa";
}
