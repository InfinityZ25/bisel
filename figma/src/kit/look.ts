/* Colours, faces, depths and numbers, from what the file has. */
import type { Dressed, Num, Paint, Shadow, Token } from "./el.ts";
import { type Scheme, file, left, missing, rgb, rgba, round } from "./file.ts";

export interface Ctx {
  scheme: Scheme;
  /** How many times its own size it's drawn. Past 1 nothing can be bound but colours. */
  zoom: number;
}

export function colour(token: Token) {
  const found = file.colours.get(token);
  if (!found) throw new Error(`There's no colour called “${token}”. They're in src/data/tokens.ts, and a family's own in its “colours”`);
  return found;
}
export const valueOf = (token: Token, { scheme }: Ctx) => colour(token).values[scheme];
export const alias = (variable: Variable): VariableAlias => ({ type: "VARIABLE_ALIAS", id: variable.id });

export function solid(token: Token, ctx: Ctx): SolidPaint {
  const { [ctx.scheme]: variable, values } = colour(token);
  // The colour that goes along is the right one: bound again to the same variable, Figma shows what it was handed.
  return figma.variables.setBoundVariableForPaint({ type: "SOLID", color: rgb(values[ctx.scheme]) }, "color", variable);
}

/** From the first stop to the last, along an angle as CSS counts it, over a box of 1 by 1. */
function along(angle: number): Transform {
  const a = ((angle - 90) * Math.PI) / 180;
  const [x, y] = [Math.cos(a), Math.sin(a)];
  const long = Math.abs(x) + Math.abs(y);
  return [
    [round(x / long, 1e6), round(y / long, 1e6), round(0.5 - (x + y) / (2 * long), 1e6)],
    [round(-y / long, 1e6), round(x / long, 1e6), round(0.5 - (x - y) / (2 * long), 1e6)],
  ];
}
/** Round the middle, from where it's told. Figma begins at the right, and CSS at the top. */
function turnedTo(angle: number): Transform {
  const a = ((angle - 90) * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [round(c, 1e6), round(s, 1e6), round(0.5 - (c + s) / 2, 1e6)],
    [round(-s, 1e6), round(c, 1e6), round(0.5 - (c - s) / 2, 1e6)],
  ];
}
const around = ({ at: [x, y], reach: [w, h] }: { at: [number, number]; reach: [number, number] }): Transform => [
  [round(0.5 / w, 1e6), 0, round(0.5 - (0.5 * x) / w, 1e6)],
  [0, round(0.5 / h, 1e6), round(0.5 - (0.5 * y) / h, 1e6)],
];

/** The paints of a style as they are, with their colours as they'd show in this light. */
function shown<T extends Paint_ | Effect>(things: readonly T[], ctx: Ctx): T[] {
  const byId = new Map([...file.colours.values()].map((one) => [one[ctx.scheme].id, one.values[ctx.scheme]]));
  const at = (bound: { color?: VariableAlias } | undefined) => (bound?.color ? byId.get(bound.color.id) : undefined);
  return things.map((thing) => {
    const bound = "boundVariables" in thing ? at(thing.boundVariables as { color?: VariableAlias }) : undefined;
    if ("gradientStops" in thing) return { ...thing, gradientStops: thing.gradientStops.map((stop) => ({ ...stop, color: at(stop.boundVariables) ?? stop.color })) };
    if (bound && "color" in thing) return { ...thing, color: "radius" in thing ? bound : rgb(bound) };
    return thing;
  });
}
type Paint_ = SolidPaint | GradientPaint | ImagePaint;

export function paints(said: Paint | Paint[], ctx: Ctx): SceneNodePaint[] {
  return (Array.isArray(said) ? said : [said]).flatMap((one): SceneNodePaint[] => {
    if (typeof one === "string") return [solid(one, ctx)];
    if ("face" in one) return shown(faceStyle(one.face, ctx).paints as Paint_[], ctx);
    if ("image" in one) return [{ type: "IMAGE", imageHash: figma.createImage(figma.base64Decode(one.image)).hash, scaleMode: "FIT" }];
    if ("hex" in one) {
      const { a, ...color } = rgba(one.hex);
      return [{ type: "SOLID", color, opacity: round(a) }];
    }
    if ("colour" in one) {
      const { a, ...color } = valueOf(one.colour, ctx);
      return [{ type: "SOLID", color, opacity: round(a * one.share) }];
    }
    const gradientStops = one.stops.map(([position, token, share]): ColorStop => {
      const color = valueOf(token, ctx);
      return share === undefined ? { position, color, boundVariables: { color: alias(colour(token)[ctx.scheme]) } } : { position, color: { ...color, a: round(color.a * share) } };
    });
    if ("angular" in one) return [{ type: "GRADIENT_ANGULAR", gradientTransform: turnedTo(one.angular), gradientStops }];
    return ["linear" in one ? { type: "GRADIENT_LINEAR", gradientTransform: along(one.linear), gradientStops } : { type: "GRADIENT_RADIAL", gradientTransform: around(one.radial), gradientStops }];
  });
}
type SceneNodePaint = Paint_;

export function faceStyle(key: string, { scheme }: Ctx) {
  const found = file.faces.get(key);
  if (!found) throw new Error(`There's no face called “${key}”. There are: ${[...file.faces.keys()].join(", ")}`);
  return found[scheme];
}
export function depthStyle(key: string, { scheme }: Ctx) {
  const found = file.effects.get(key);
  if (!found) throw new Error(`There's no depth called “${key}”. There are: ${[...file.effects.keys()].join(", ")}`);
  return found[scheme];
}

/** Shadows, the first on top as in CSS. Figma has the last one on top. */
export function effects(shadows: Shadow[], ctx: Ctx): Effect[] {
  return [...shadows].reverse().map(({ inset, x = 0, y = 0, blur = 0, spread = 0, colour: token, share }) => {
    const color = valueOf(token, ctx);
    const effect = { type: inset ? "INNER_SHADOW" : "DROP_SHADOW", color: share === undefined ? color : { ...color, a: round(color.a * share) }, offset: { x: x * ctx.zoom, y: y * ctx.zoom }, radius: blur * ctx.zoom, spread: spread * ctx.zoom, visible: true, blendMode: "NORMAL" } as DropShadowEffect;
    // Bound through figma.variables it loses its spread on the way.
    return share === undefined ? { ...effect, boundVariables: { color: alias(colour(token)[ctx.scheme]) } } : effect;
  });
}
/** A depth at another size, where its style can't go. */
export const enlarged = (key: string, ctx: Ctx): Effect[] =>
  shown(depthStyle(key, ctx).effects, ctx).map((effect) => ({ ...effect, ...("offset" in effect ? { offset: { x: effect.offset.x * ctx.zoom, y: effect.offset.y * ctx.zoom }, spread: (effect.spread ?? 0) * ctx.zoom } : {}), ...("radius" in effect ? { radius: effect.radius * ctx.zoom } : {}) }) as Effect);

/** What else a depth brings, unless it's said. The rest of its look is its style. */
const DRESS: Record<string, Dressed & { clip?: boolean }> = {
  well: { fill: "well", stroke: "well-edge", strokeW: 1, radius: "well" },
  card: { fill: "card", radius: "card" },
  raised: { fill: { face: "raised" }, radius: "control" },
  fill: { fill: { face: "fill" }, radius: "control" },
  grave: { fill: { face: "grave" }, radius: "control" },
  on: { fill: "accent-soft", radius: "control" },
  grip: { fill: { face: "grip" }, radius: "control" },
  floating: { fill: "pane", radius: "float" },
  field: { fill: "surface", stroke: "line-field", strokeW: 1, radius: "control", strokeCounts: true },
};
/** "raised-focus" is dressed as "raised" is. */
export const dressOf = (depth: string) => DRESS[depth] ?? DRESS[depth.replace(/-(focus|wrong)$/, "")] ?? {};
/** A field at rest has no shadow, so no style: only its outline. */
export const hasStyle = (depth: string) => depth !== "field";

/** A number, and the variable that has it. */
export function number(said: Num, ctx: Ctx, folder?: "space" | "icon"): { value: number; variable: Variable | null } {
  if (typeof said === "number") {
    const found = folder && ctx.zoom === 1 ? file.numbers.get(`${folder}/${said}`) : undefined;
    return { value: said * ctx.zoom, variable: found?.variable ?? null };
  }
  const found = file.numbers.get(said);
  if (!found) throw new Error(`There's no number called “${said}”. They're in src/data/tokens.ts`);
  return { value: found.value * ctx.zoom, variable: ctx.zoom === 1 ? found.variable : null };
}

export { left, missing };
