/*
 * Draws a measure again, from nothing but what's written in it. If that looks
 * like the picture that was taken, everything needed to draw it is there, and
 * whoever draws it somewhere else can go by it. It's also the shortest example
 * of how to read one.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Browser } from "@playwright/test";

import { root } from "../bench/build.ts";
import type { Box, Drawn, Gradient, Line, Measured, Shadow } from "./types.ts";

const escaped = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const shadow = ({ inset, x, y, blur, spread, color }: Shadow) => `${inset ? "inset " : ""}${x}px ${y}px ${blur}px ${spread}px ${color}`;
function gradient({ type, angle, repeats, shape, stops = [] }: Gradient) {
  if (type === "image") return shape?.includes("…") ? "none" : shape!;
  const said = stops.map(({ at, color }) => `${color} ${typeof at === "number" ? `${at}%` : at}`).join(", ");
  return `${repeats ? "repeating-" : ""}${type}-gradient(${type === "linear" ? `${angle}deg, ` : shape ? `${shape}, ` : ""}${said})`;
}
const line = (each?: Line) => (each ? `${each.width}px ${each.style ?? "solid"} ${each.color}` : "0");
const sided = (border: NonNullable<Drawn["border"]>) => ("color" in border ? { top: border, right: border, bottom: border, left: border } : border);

/** All that's painted behind it. From somewhere else, when it's seen through the letters of something smaller. */
function painted({ gradients = [], fill, box }: Drawn, from?: [number, number]) {
  const size = from && `${box[2]}px ${box[3]}px`;
  return [...gradients.map((each) => `${gradient(each)} ${from ? `${from[0]}px ${from[1]}px / ${size}` : `${each.position ?? "0 0"} / ${each.size ?? "auto"}`}${each.once ? " no-repeat" : ""}`), ...(fill ? [fill] : [])].join(",");
}
const cut = ({ clips }: Drawn) => (clips ? `overflow${clips === true ? "" : `-${clips}`}:clip;` : "");
const lettered = ({ stroke, textShadows }: Drawn) => `${stroke ? `-webkit-text-stroke:${stroke.width}px ${stroke.color};${stroke.under ? "paint-order:stroke fill;" : ""}` : ""}${textShadows ? `text-shadow:${textShadows.map(({ x, y, blur, color }) => `${x}px ${y}px ${blur}px ${color}`).join(",")};` : ""}`;

let count = 0;
/** Where it goes in what holds it, and how much smaller that is than it was: a button that's pressed has shrunk with all that's in it, and its box says the size it is now. */
function draw(node: Drawn, [left, top]: [number, number], small: [number, number] = [1, 1], through?: Drawn): string {
  const [x, y, wide, tall] = node.box;
  const own = node.svg ? [1, 1] : [node.scale ?? 1].flat().map(Math.abs);
  const now: [number, number] = [small[0] * own[0], small[1] * (own[1] ?? own[0])];
  const [width, height] = [wide / now[0], tall / now[1]];
  const at = `left:${(x + wide / 2 - left) / small[0] - width / 2}px;top:${(y + tall / 2 - top) / small[1] - height / 2}px;`;
  const [angle, skew] = [node.rotate ?? 0, node.skew ?? 0];
  const turn = [angle && `rotate(${angle}deg)`, skew && `skewX(${skew}deg)`, own.some((each) => each !== 1) && `scale(${own.join()})`].filter(Boolean).join(" ");
  const turned = turn ? `transform:${turn};` : "";
  if (node.unseen) return "";
  if (node.text !== undefined && !node.children && node.tag === "text") {
    const lines = node.lines ?? [node.text];
    const align = node.textAlign && /center|end|right/.test(node.textAlign) && lines.length > 1 ? `text-align:${node.textAlign};width:${width}px;` : "";
    return `<span style="${at}${align}white-space:pre;font:${node.weight} ${node.size}px/${node.line ? `${node.line}px` : "normal"} '${node.font}';letter-spacing:${node.spacing ?? 0}px;color:${node.color};${lettered(node)}${through ? `background:${painted(through, [through.box[0] - x, through.box[1] - y])};background-clip:text;` : ""}${node.figures ? `font-variant-numeric:${node.figures};` : ""}${node.decoration ? `text-decoration:${node.decoration.replace(/ offset (\S+)/, "")};text-underline-offset:${/ offset (\S+)/.exec(node.decoration)?.[1]};` : ""}${node.cut ? `width:${width}px;overflow:hidden;text-overflow:ellipsis;` : ""}">${lines.map(escaped).join("\n")}</span>`;
  }
  const extra = `${node.opacity === undefined ? "" : `opacity:${node.opacity};`}${node.filter && !node.filter.includes("url(") ? `filter:${node.filter};` : ""}${node.blend ? `mix-blend-mode:${node.blend};` : ""}`;
  if (node.svg) {
    const mark = `d${(count += 1)}-`;
    const drawn = node.svg.replace(/ id="/g, ` id="${mark}`).replace(/url\(#/g, `url(#${mark}`).replace(/ href="#/g, ` href="#${mark}`).replace("<svg", '<svg style="display:block;overflow:visible;width:100%;height:100%"');
    const round = node.radius === undefined ? "" : `border-radius:${[node.radius].flat().map((each) => (typeof each === "number" ? `${each}px` : each)).join(" ")};`;
    return `<div style="${at}width:${width}px;height:${height}px;${turned}${extra}${round}${cut(node)}${node.fill || node.gradients ? `background:${painted(node)};` : ""}${node.shadows ? `box-shadow:${node.shadows.map(shadow).join(",")};` : ""}${node.mask ? `mask:${node.mask};padding:${[node.pad ?? 0].flat().map((each) => `${each}px`).join(" ")};` : ""}${node.clipPath && !node.clipPath.includes("url(") ? `clip-path:${escaped(node.clipPath)};` : ""}">${drawn}</div>`;
  }
  const border = node.border && sided(node.border);
  const [across, down] = [border?.left?.width ?? 0, border?.top?.width ?? 0];
  const held = (node.children ?? []).map((each) => draw(each, [x + across * now[0], y + down * now[1]], now, node.fillsText ? node : through)).join("");
  // Turned, a box turns what it holds with it, and here what it holds has been told where it is already. So it's turned back.
  const inside = (angle || skew) && held ? `<div style="inset:0;transform:skewX(${-skew}deg) rotate(${-angle}deg)">${held}</div>` : held;
  const radius = node.radius === undefined ? "" : `border-radius:${[node.radius].flat().map((each) => (typeof each === "number" ? `${each}px` : each)).join(" ").replace(/^(\S+%?) (\S+)$/, "$1 / $2")};`;
  const look = `width:${width}px;height:${height}px;${radius}${(node.fill || node.gradients) && !node.fillsText ? `background:${painted(node)};` : ""}${border ? `border-top:${line(border.top)};border-right:${line(border.right)};border-bottom:${line(border.bottom)};border-left:${line(border.left)};` : ""}${node.outline ? `outline:${line(node.outline)};outline-offset:${node.outline.offset}px;` : ""}${node.shadows ? `box-shadow:${node.shadows.map(shadow).join(",")};` : ""}${cut(node)}${node.mask ? `mask:${node.mask};padding:${[node.pad ?? 0].flat().map((each) => `${each}px`).join(" ")};` : ""}${node.clipPath && !node.clipPath.includes("url(") ? `clip-path:${escaped(node.clipPath)};` : ""}${node.backdrop && !node.backdrop.includes("url(") ? `backdrop-filter:${node.backdrop};` : ""}`;
  const text = node.text && node.tag.startsWith("::") ? `<span style="font:${node.weight} ${node.size}px/${node.line ? `${node.line}px` : "normal"} '${node.font}';${node.line && height > node.line * 1.6 ? `width:${width}px` : "white-space:pre"};letter-spacing:${node.spacing ?? 0}px;color:${node.color};${lettered(node)}${node.fillsText ? `background:${painted(node)};background-clip:text;` : ""}">${escaped(node.text)}</span>` : "";
  return `<div style="${at}${look}${turned}${extra}">${text}${inside}</div>`;
}

const font = (name: string) => readFileSync(resolve(root, `node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`)).toString("base64");
let fonts: string | undefined;
/** What can't be drawn again: what was only ever pixels, and what was too long to write down. */
export function lost(nodes: Drawn[], found: Box[] = [], blurred = 0): Box[] {
  for (const node of nodes) {
    // What's blurred is lost as far as the blur takes it.
    const more = blurred + 2.5 * Number(/blur\(([\d.]+)px\)/.exec(node.filter ?? "")?.[1] ?? 0);
    if (node.painted || node.svgLeftOut || node.image || node.gradients?.some(({ type }) => type === "image") || [node.filter, node.mask, node.clipPath, node.backdrop].some((each) => each?.includes("url(")) || node.transform) found.push([node.box[0] - more, node.box[1] - more, node.box[2] + 2 * more, node.box[3] + 2 * more]);
    lost(node.children ?? [], found, more);
  }
  return found;
}
export async function redraw(browser: Browser, measured: Measured): Promise<Buffer> {
  fonts ??= ["geist", "geist-mono"].map((name) => `@font-face{font-family:"${name === "geist" ? "Geist" : "Geist Mono"} Variable";src:url(data:font/woff2;base64,${font(name)});font-weight:100 900}`).join("");
  const { picture, page: ground, tree, above = [], scheme } = measured;
  const page = await browser.newPage({ viewport: { width: picture.width, height: picture.height }, deviceScaleFactor: picture.scale, colorScheme: scheme });
  try {
    const scrim = above.find((each) => each.scrim)?.scrim;
    await page.setContent(`<!doctype html><style>${fonts}*{box-sizing:border-box}body{margin:0;background:${ground.fill};font-feature-settings:"ss01","cv11";-webkit-font-smoothing:antialiased}div,span{position:absolute}</style><body>${tree.map((each) => draw(each, [0, 0])).join("")}${scrim ? `<div style="inset:0;background:${scrim.fill}"></div>` : ""}${above.map((each) => draw(each, [0, 0])).join("")}`);
    await page.evaluate(() => document.fonts.ready);
    return await page.screenshot({ scale: "device" });
  } finally {
    await page.close();
  }
}
