import { createContext, useContext } from "react";

// Lets a region ask the article cards inside it for a denser layout without
// threading a prop through BlockRenderer / SlotCell. Used by "Más notas EDM",
// whose 9-card grid would otherwise make the cards too tall.
export type CardDensity = "regular" | "compact";

const CardDensityContext = createContext<CardDensity>("regular");

export const CardDensityProvider = CardDensityContext.Provider;

export function useCardDensity(): CardDensity {
  return useContext(CardDensityContext);
}
