import { randomTheme, readThemeCode, themeCode, themeStyle, type Theme } from "@bisel/react";

/* A code is all you have to keep. This one dresses the whole app. */
export function Page({ code, children }: { code: string; children: React.ReactNode }) {
  return <html style={themeStyle(code)}>{children}</html>;
}

/* Another main colour, and everything else in proportion. */
export function repaint(code: string, hue: number) {
  const theme = readThemeCode(code);
  return theme && themeCode({ ...theme, hue });
}

/* A new one by the rules, round a colour you already have. */
export const surprise = (brand: Pick<Theme, "hue" | "chroma">) => themeCode(randomTheme(brand));
