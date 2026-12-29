/* How every run begins, whoever asked for it: the window, a test, or an agent with one piece. */
import { type Canvas, canvas, probe } from "./kit/canvas.ts";
import type { Family } from "./kit/define.ts";
import { file, left, open } from "./kit/file.ts";
import { ATTIC, type Place } from "./pages.ts";
import type { Choice } from "./said.ts";

/** Geist, or Inter where someone's list hasn't got it. Each is loaded once: Figma takes its time every time it's asked. */
async function letters() {
  const all = await figma.listAvailableFontsAsync();
  const has = (family: string, style: string) => all.some(({ fontName }) => fontName.family === family && fontName.style === style);
  const semi = ["SemiBold", "Semi Bold"].find((style) => has("Geist", style));
  if (semi && has("Geist", "Regular") && has("Geist", "Medium")) file.font.styles[600] = semi;
  else {
    file.font = { ...file.font, text: "Inter", styles: { 400: "Regular", 500: "Medium", 600: ["Semi Bold", "SemiBold"].find((style) => has("Inter", style)) ?? "Bold" } };
    left("Geist isn't in this Figma's list of fonts, so the words are in Inter. Once it's there, build again");
  }
  if (!has(file.font.code, file.font.codeStyle)) file.font.code = has("Roboto Mono", "Regular") ? "Roboto Mono" : file.font.text;
  await Promise.all([...Object.values(file.font.styles).map((style) => ({ family: file.font.text, style })), { family: file.font.code, style: file.font.codeStyle }].map((font) => figma.loadFontAsync(font)));
}

/** Opens the file for these families, and finds or makes room for what goes in it. */
export async function begin(families: Family[], places: Place[], wanted: Choice["layout"], tell: (what: string) => void = () => {}): Promise<Canvas> {
  // eslint-disable-next-line prefer-const
  let sheet: Canvas;
  open(families, { home: (family) => sheet.section(family), attic: async (node) => (await sheet.section(ATTIC.key)).appendChild(node), tell });
  figma.skipInvisibleInstanceChildren = true;
  tell("");
  await letters();
  sheet = canvas(await probe(wanted), places);
  return sheet;
}
