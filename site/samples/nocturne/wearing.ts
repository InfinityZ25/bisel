import { themeStyle } from "@bisel/react";
import type { CSSProperties } from "react";

import { samples } from "../../samples.js";
import { useSentTheme, useSite } from "../../theme.js";
import type { Film } from "./films.js";

const own = samples.find(({ slug }) => slug === "nocturne")!.look;
/** The house's look, or whatever it's been told to wear, in the light of one film. */
export function useLightOf({ hue, chroma }: Film): CSSProperties {
  const { theme, dress } = useSite();
  const sent = useSentTheme();
  return themeStyle({ ...(sent ?? (dress === "mine" ? theme : own)), hue, chroma, dark: 0.4 });
}
