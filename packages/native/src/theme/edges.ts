import { Platform, type ViewStyle } from "react-native";

import { fade, over, seeThrough, toHex, type Paint } from "../lib/color";

import type { Gradient, Layer, Look, sums } from "./tokens";

/*
 * The bevel. An edge is a line, a light along the top and a shadow under it, and
 * it's all one boxShadow, as on the web. It's written as text, and so are the
 * gradients: that's what iOS, Android and a browser all read, and a browser
 * drops a list without a word. Never write one by hand in a component.
 */

const seen = (color: Paint) => color[3] > 0.002;
const visible = ({ color, x, y, blur, spread }: Layer) => seen(color) && Boolean(x || y || blur || spread);
const px = (value: number) => `${Number(value.toFixed(2))}px`;

/** The first on top. A layer that says nothing isn't sent: on a phone each of them is work. */
const shadowText = (layers: readonly Layer[]) =>
  layers
    .filter(visible)
    .map(({ inset, x, y, blur, spread, color }) => `${inset ? "inset " : ""}${px(x)} ${px(y)} ${px(blur)} ${px(spread)} ${toHex(color)}`)
    .join(", ");

/** What's clear takes the colour of the stop beside it. A browser leaves it out of the mix, and a phone would mix in its black. */
function coloured(stops: Gradient["stops"], index: number): Paint {
  const own = stops[index]![0];
  if (seen(own)) return own;
  const beside = [index + 1, index - 1, index + 2, index - 2].map((at) => stops[at]?.[0]).find((color) => color && seen(color));
  return beside ? fade(beside, 0) : own;
}
const gradientText = (gradients: readonly Gradient[]) =>
  gradients
    .filter(({ stops }) => stops.some(([color]) => seen(color)))
    .map(({ angle, stops }) => `linear-gradient(${angle}deg, ${stops.map(([, at], index) => `${toHex(coloured(stops, index))}${at === undefined ? "" : ` ${Number((at * 100).toFixed(1))}%`}`).join(", ")})`)
    .join(", ");

const android = Platform.OS === "android";
const soft = (layer: Layer) => layer.inset && layer.blur > 0;

/**
 * A blurred shadow inside something is what costs an Android most, up to 3 ms
 * for one on an old phone. There it's drawn as what it looks like: a shade that
 * rises from the lower edge, or a line that isn't blurred.
 */
const forAndroid = ({ gradients, shadows, ...look }: Look): Look => ({
  ...look,
  gradients: [...shadows.filter((layer) => soft(layer) && layer.y < 0).map(({ color }): Gradient => ({ angle: 0, stops: [[fade(color, 0.85)], [fade(color, 0), 0.26]] })), ...gradients],
  shadows: shadows.flatMap((layer) => (!soft(layer) ? [layer] : layer.y < 0 ? [] : [{ ...layer, blur: 0, color: fade(layer.color, 0.8) }])),
});

/**
 * The same edge from half of the shadows. On a phone each is a layer that's
 * drawn again whenever its view is, so the line is a real border, the shade
 * below is left to the gradient, which has it already, and of the light only
 * what's along the top is kept. In light nobody can tell; at night the rim round
 * the lower half goes, and it still reads as the same cut. It also gives an old
 * Android, which draws no shadow inside of anything, an edge.
 */
function fewer(look: Look): Look & { line?: Layer } {
  const { background, gradients, shadows } = forAndroid(look);
  const flat = shadows.filter(({ inset, x, y, blur }) => inset && !x && !y && !blur);
  const [line, rim] = flat;
  const top = shadows.find(({ inset, y, blur }) => inset && y > 0 && !blur);
  // White on white is nothing to see, and nobody would know it was drawn.
  const shows = top && !(gradients.length === 0 && toHex(over(top.color, background)) === toHex(background) && background[3] === 1);
  const lift = line && top ? (top.y - line.spread) / top.y : 1;
  return {
    background,
    gradients,
    shadows: [...(shows ? [{ ...top, x: top.x * lift, y: top.y * lift, color: rim ? over(top.color, rim.color) : top.color }] : []), ...shadows.filter(({ inset }) => !inset)],
    ...(line && { line: { ...line, color: rim ? over(line.color, rim.color) : line.color } }),
  };
}

export type Detail = "full" | "few";

/** What a depth looks like, in one style. */
function whole(look: Look, detail: Detail): ViewStyle {
  const { background, gradients, shadows, line } = detail === "few" ? fewer(look) : { ...(android ? forAndroid(look) : look), line: undefined };
  const [shadow, gradient] = [shadowText(shadows), gradientText(gradients)];
  return {
    ...(seen(background) && { backgroundColor: toHex(background) }),
    ...(gradient && { backgroundImage: gradient }),
    ...(shadow && { boxShadow: shadow }),
    ...(line && seen(line.color) && { borderWidth: line.spread, borderColor: toHex(line.color) }),
  };
}

/**
 * The same in two, for what changes colour while it's pressed: what's under, the
 * colour and the shadow it throws, and what's over, the cut and its light. The
 * new colour goes between them, so neither has to be drawn again.
 */
export type Halves = { under: ViewStyle; over: ViewStyle };
const halves = ({ background, gradients, shadows }: Look, detail: Detail): Halves => ({
  under: whole({ background, gradients: [], shadows: shadows.filter(({ inset }) => !inset) }, detail),
  over: whole({ background: [0, 0, 0, 0], gradients, shadows: shadows.filter(({ inset }) => inset) }, detail),
});

export type EdgeName = "well" | "field" | "fieldFocus" | "fieldBad" | "fieldBadFocus" | "fieldOff" | "fieldReadonly" | "card" | "cardOver" | "raised" | "primary" | "grave" | "on" | "channel" | "groove" | "grooveOver" | "fill" | "track" | "trackOn" | "floating" | "grip" | "gripInside";
/** Every depth there is, each as one style. */
export type Edges = Readonly<Record<EdgeName, ViewStyle>>;

type Named = Record<"surface" | "surface2" | "surface3" | "line" | "lineStrong" | "lineField" | "wellEdge" | "accent" | "accentEdge" | "accentSoft" | "focus" | "bad" | "groove" | "grooveShade" | "grooveRim", string>;

/** What each depth looks like. Lay one on a view and give it a corner. `lean` is how far a shadow goes aside for each point it falls, and `light` how bright what faces the light is. */
export function makeEdges(looks: ReturnType<typeof sums>["looks"], colors: Named, { width, lean, light, detail }: { width: number; lean: number; light: number; detail: Detail }): Edges {
  const drawn = (look: Look) => whole(look, detail);
  /** Its line turns with what it has to say, and while it's typed in there's a halo round it. */
  const field = (line: string, halo?: string): ViewStyle => ({ backgroundColor: colors.surface, borderWidth: width, borderColor: line, outlineWidth: 3, outlineOffset: 0, outlineStyle: "solid", outlineColor: halo ?? "transparent" });
  /** The shade an upper lip throws into what's cut, and a line round the inside of it. */
  const shade = (color: string, fall: number, blur: number) => `inset ${px(lean * fall)} ${px(fall)} ${!android ? px(blur) : "0px"} 0px ${!android ? color : seeThrough(color, 0.7)}`;
  const ring = (color: string, thick: number) => `inset 0px 0px 0px ${px(thick)} ${color}`;
  return {
    /** A recess that holds cards. Its line is a real border, or whatever it holds would cover it. */
    well: { ...drawn(looks.well), borderWidth: width, borderColor: colors.wellEdge },
    /** You type here. Flat, and never raised. */
    field: field(colors.lineField),
    fieldFocus: field(colors.focus, seeThrough(colors.focus, 0.24)),
    fieldBad: field(colors.bad),
    fieldBadFocus: field(colors.bad, seeThrough(colors.bad, 0.24)),
    fieldOff: { ...field(colors.lineStrong), backgroundColor: colors.surface3 },
    fieldReadonly: { ...field(colors.line), backgroundColor: colors.surface2 },
    /** One subject lying on the page. Not pressable by itself. */
    card: drawn(looks.card),
    /** The edge of a card again, over what it holds, when that has a colour of its own. */
    // Its line and the light along its top are the same point, so as a border it would swallow the light: a phone draws the two as they are.
    cardOver: whole({ background: [0, 0, 0, 0], gradients: [], shadows: looks.card.over ?? [] }, "full"),
    /** You press this, or it's the one of several that's selected. */
    raised: drawn(looks.raised),
    /** The same cut in the main colour. One to a view. */
    primary: drawn(looks.primary),
    /** And in red, for the button that confirms it, inside a dialog. */
    grave: drawn(looks.grave),
    /** Pressed in, and staying there: it's on. The shade falls from its upper lip, and nothing shines. */
    on: { backgroundColor: colors.accentSoft, boxShadow: `${ring(colors.accent, width)}, ${shade("#00000012", 2, 2)}` },
    /** What a selection runs in, among the others it could be: a segmented control, a set of tabs. By night it's cut below the page. As with a well, a phone draws its line as a border, so lay it on a view behind and not on what holds the rest. */
    channel: detail === "few" ? { ...drawn({ ...looks.channel, shadows: looks.channel.shadows.filter(({ blur }) => blur) }), borderWidth: 1, borderColor: colors.wellEdge } : drawn(looks.channel),
    /** What a slider runs in, and the shade of it by itself, to lay over whatever fills it. */
    groove: { backgroundColor: colors.groove },
    grooveOver: { boxShadow: `${shade(colors.grooveShade, 1, 1.5)}, ${ring(colors.grooveRim, 1)}` },
    /** What fills a groove: the main colour, lit from above. */
    fill: { backgroundColor: colors.accent, ...(light && { backgroundImage: `linear-gradient(180deg, ${toHex([1, 0, 0, Math.min(1, 0.16 * light)])}, #ffffff00)` }) },
    /** What a switch runs in, off and on. */
    track: { backgroundColor: colors.groove, boxShadow: `${shade(colors.grooveShade, 1, 2)}, ${ring(colors.lineField, 1)}` },
    trackOn: { backgroundColor: colors.accent, boxShadow: `${shade(colors.grooveShade, 1, 2)}, ${ring(colors.accentEdge, 1)}` },
    /** Temporary, and over everything: menus, dialogs. */
    floating: drawn(looks.floating),
    /** What a slider is held by. Pale by day and by night. */
    grip: drawn(looks.grip),
    /** The same in a switch. It has an edge of its own round it, so this one's is half as thick, and its shadow is soft however the rest fall. */
    gripInside: drawn({
      ...looks.grip,
      shadows: [...looks.grip.shadows.filter(({ inset }) => inset), { inset: false, x: 0, y: 0, blur: 0, spread: 0.5, color: [0, 0, 0, 0.16] }, { inset: false, x: lean, y: 1, blur: 3, spread: 0, color: [0, 0, 0, 0.26] }],
    }),
  };
}

/**
 * What a row that scrolls goes under at its end: this colour where the row stops,
 * and nothing further in. A phone has no mask to fade the row itself with. `way`
 * is where it clears to, in degrees: 90 is to the right.
 */
export const dissolve = (color: string, way: 0 | 90 | 180 | 270): ViewStyle => ({ backgroundImage: `linear-gradient(${way}deg, ${color}, ${seeThrough(color, 0)})` });

export const makeHalves = (looks: ReturnType<typeof sums>["looks"], detail: Detail) => ({ raised: halves(looks.raised, detail), primary: halves(looks.primary, detail), grave: halves(looks.grave, detail) });
