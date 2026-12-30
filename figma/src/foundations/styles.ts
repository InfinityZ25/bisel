/* The styles: seven sizes of text in three weights, how high things stand, and the faces that a plain colour can't say. */
import { depths, faces, layers, looks, type } from "../data/styles.ts";
import { count, file, find, keep, put, same, type Scheme } from "../kit/file.ts";
import { type Ctx, effects, paints } from "../kit/look.ts";
import { DARK, TEXTS, read } from "./read.ts";

type Styles = { Paint: PaintStyle; Effect: EffectStyle; Text: TextStyle };
let all: BaseStyle[] = [];
const DEFAULTS = { Paint: () => figma.createPaintStyle(), Effect: () => figma.createEffectStyle(), Text: () => figma.createTextStyle() };

function style<K extends keyof Styles>(kind: K, name: string, says: string): Styles[K] {
  const key = `styles/${kind}:${name}`;
  const id = file.known.get("styles")![key];
  let it = (all.find((one) => one.id === id) ?? all.find((one) => one.type === kind.toUpperCase() && one.name === name)) as Styles[K] | undefined;
  if (!it) {
    it = DEFAULTS[kind]() as Styles[K];
    count("styles");
  }
  put(it as BaseStyle, "name", name);
  put(it as BaseStyle, "description", says);
  keep(key, { id: it.id } as BaseNode);
  return it;
}

export async function styles() {
  // The variables they're made with.
  await read();
  await find("styles/", []);
  all = [...(await figma.getLocalPaintStylesAsync()), ...(await figma.getLocalEffectStylesAsync()), ...(await figma.getLocalTextStylesAsync())];

  for (const { name, size, line, spacing, weight, says, family, tabular } of TEXTS()) {
    const it = style("Text", name, tabular ? `${says} Figures that line up: turn on tabular numbers in this style's type settings, which a plugin can't.` : says);
    const fontName = family === "code" ? { family: file.font.code, style: file.font.codeStyle } : { family: file.font.text, style: file.font.styles[weight as 400] };
    // The letters first, or a size would be set on ones that aren't there.
    put(it, "fontName", fontName);
    put(it, "fontSize", size);
    put(it, "lineHeight", { unit: "PIXELS", value: line });
    put(it, "letterSpacing", { unit: "PERCENT", value: spacing });
    const at = name.toLowerCase().split("/")[0]!;
    if (type.some((one) => one.name === at)) {
      for (const [field, which] of [["fontSize", `size/${at}`], ["lineHeight", `line/${at}`]] as const) {
        const variable = file.numbers.get(which)?.variable;
        if (variable && it.boundVariables?.[field]?.id !== variable.id) it.setBoundVariable(field, variable);
      }
    }
  }
  if (!file.report.byHand.length) file.report.byHand.push("Open the styles called “Figures” and turn on tabular numbers, under Details in the type settings. A plugin can't");

  const schemes: Scheme[] = file.modes?.dark ? ["light"] : ["light", "dark"];
  for (const scheme of schemes) {
    const ctx: Ctx = { scheme, zoom: 1 };
    const after = scheme === "dark" ? DARK : "";
    for (const { name, key, says } of depths) {
      const it = style("Effect", `Depth${after}/${name}`, says);
      const wanted = effects(layers[key]!, ctx);
      if (!same(wanted, it.effects)) it.effects = wanted;
    }
    for (const { name, key, says } of faces) {
      const { colour, stops } = looks[key]!;
      const it = style("Paint", `Face${after}/${name}`, says);
      const gradient = paints({ linear: 180, stops: stops.map(({ at, colour: token }) => [at, token ?? stops.find((one) => one.colour)!.colour!, ...(token ? [] : [0])] as [number, string, number?]) }, ctx);
      const wanted = [...(colour ? paints(colour, ctx) : []), ...gradient];
      if (!same(wanted, it.paints)) it.paints = wanted;
    }
  }
  await read();
}
