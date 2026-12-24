import type { Tone } from "../lines.js";

import { amountIn, beginnings, everThrough, gathered, networkOf, smallOnes, throughEach, type FlowLink, type Group, type Network, type Part } from "./network.js";
import { layersOf } from "./layers.js";

export type FlowNode = {
  /** What the links call it. */
  id: string;
  /** What's written beside it, when that isn't its id. */
  name?: string;
  /** What it's a part of, by name. Parts are drawn as one until somebody opens it. */
  in?: string;
  /** Which layer it's in, counted from 0. Without it, as soon as everything that flows into it has. */
  layer?: number;
  /** What goes through it is drawn in this colour all the way, from where it began to where it ends: what's lost, what's late. */
  tone?: Tone;
};

/** A Sankey as it's asked for, with its groups shut or open: what there is to draw, before anybody knows where. */
export type Model = {
  /** Every band there is now or was before. */
  network: Network;
  /** What it was made of. */
  links: readonly FlowLink[];
  earlier?: readonly FlowLink[];
  /** What goes along each now, and what went along it then, if there's a then. */
  now: Float64Array;
  then: Float64Array | null;
  /** The larger of both, which is how wide it's drawn. */
  drawn: Float64Array;
  names: string[];
  tones: (Tone | undefined)[];
  /** What can be opened, and what has been: its members by id. */
  groups: ReadonlyMap<string, readonly string[]>;
  open: readonly string[];
  /** For each place, which open group it's in, or -1. */
  clusters: Int32Array;
  kin: (id: string) => readonly string[];
  layerOf: (id: string) => number | undefined;
  /** All there is now. */
  whole: number;
  /** Of that, how much ever comes through each place. Once each, however often it comes round: that's what a share of the whole is a share of. */
  ever: Float64Array;
  /** What it was narrowed down to, one step after another, and how much of what was there before that is. */
  only: readonly { id: string; name: string; amount: number }[];
};

/** All that begins somewhere, by one set of figures. */
export const wholeOf = (network: Network, amounts: ArrayLike<number>): number => beginnings(network, amounts).reduce((sum, each) => sum + each, 0);

export const ARROW = " → ";
export const bandId = (from: string, to: string) => `${from}${ARROW}${to}`;
/** What ends at a place instead of going on is called what a band to nowhere would be. */
export const endId = (place: string) => `${place}${ARROW.trimEnd()}`;
/** What an id is about, if it's there. */
export function partOf({ network }: { network: Network }, id: string | null): Part | null {
  if (id === null) return null;
  const place = network.at.get(id);
  if (place !== undefined) return { place };
  if (id.endsWith(endId(""))) {
    const end = network.at.get(id.slice(0, -endId("").length));
    return end === undefined ? null : { end };
  }
  const [from, to] = id.split(ARROW);
  const band = to === undefined ? -1 : network.band(from, to);
  return band < 0 ? null : { band };
}
export const nameOf = (model: Pick<Model, "network" | "names">, part: Part) => ("place" in part ? model.names[part.place] : "end" in part ? endId(model.names[part.end]) : bandId(model.names[model.network.from[part.band]], model.names[model.network.to[part.band]]));

/**
 * Of some links, only what goes through one part of what they were drawn as.
 * The part may be a group, and then it's what goes through any of its members:
 * the links are the ones there were before anything was put together.
 */
function onlyThrough(links: readonly FlowLink[], model: Model, part: Part): FlowLink[] {
  const raw = networkOf(links, [], model.network);
  const home = (id: string) => (model.network.at.has(id) ? id : (model.kin(id).find((other) => model.network.at.has(other)) ?? id));
  const { ids, from, to } = model.network;
  const mine = (place: number) => raw.ids.flatMap((id, index) => (home(id) === ids[place] ? [index] : []));
  const parts: Part[] = "band" in part
    ? Array.from(raw.from.keys()).filter((band) => home(raw.ids[raw.from[band]]) === ids[from[part.band]] && home(raw.ids[raw.to[band]]) === ids[to[part.band]]).map((band) => ({ band }))
    : "end" in part ? mine(part.end).map((end) => ({ end })) : mine(part.place).map((place) => ({ place }));
  const { sum } = throughEach(raw, raw.value, parts);
  const least = Math.max(0, ...sum) * 1e-9;
  return Array.from(sum, (value, band) => ({ from: raw.ids[raw.from[band]], to: raw.ids[raw.to[band]], value })).filter(({ value }) => value > least);
}

export type ModelOptions = {
  links: readonly FlowLink[];
  before?: readonly FlowLink[];
  nodes?: readonly FlowNode[];
  /** Those that come to less than this share of the whole are drawn together. 0 for none. */
  gather: number;
  open: readonly string[];
  /** What a group of small ones is called. */
  others: (count: number) => string;
  /** Loops stay the way round they were, and small ones that were together stay together. */
  was?: Model | null;
  /** Only what goes through these, by id: of all there is through the first, of what's left through the second. */
  only?: readonly string[];
};

export function modelOf(options: ModelOptions): Model {
  if (options.only?.length) {
    // As it's drawn a step before, since that's where somebody pressed it.
    const whole = modelOf({ ...options, only: options.only.slice(0, -1) });
    const id = options.only[options.only.length - 1];
    const part = partOf(whole, id);
    if (!part) return whole;
    const step = { id, name: nameOf(whole, part), amount: amountIn(whole.network, whole.now, part) };
    const of = modelOf({ ...options, only: undefined, links: onlyThrough(whole.links, whole, part), before: whole.earlier && onlyThrough(whole.earlier, whole, part) });
    return { ...of, only: [...whole.only, step] };
  }
  const { links, before, nodes = [], gather, open, others, was } = options;
  const about = new Map(nodes.map((node) => [node.id, node]));
  const parts = new Map<string, string[]>();
  for (const node of nodes) if (node.in) parts.set(node.in, [...(parts.get(node.in) ?? []), node.id]);
  const groups = new Map<string, readonly string[]>(parts);
  const shut = [...parts].filter(([id]) => !open.includes(id)).map(([id, members]): Group => ({ id, members }));
  // Then's bands are there too, at nothing, so both have the same places.
  const both = [...links, ...(before ?? []).map((link) => ({ ...link, value: 0 }))];
  const places = nodes.flatMap((node) => (node.in && !open.includes(node.in) ? [node.in] : [node.id]));
  let mine = gathered(both, shut);
  let old = before && gathered([...before, ...links.map((link) => ({ ...link, value: 0 }))], shut);
  let network = networkOf(mine, places, was?.network);
  const inside = new Map<string, string>();
  for (const [id, members] of parts) for (const member of members) inside.set(member, id);
  if (gather > 0) {
    const larger = before ? networkOf([...links, ...before].map((link) => ({ ...link })), places) : network;
    const layer = layersOf(larger, (id) => about.get(id)?.layer);
    // Whoever has a colour, a hand's own place in the order or an open group round it isn't one of the many.
    const small = smallOnes(before ? larger : network, layer, before ? gather / 2 : gather, (id) => Boolean(about.get(id)?.tone) || inside.has(id));
    // The same ones as before while the places are the same: a figure that changes doesn't make a place come or go.
    const same = was && was.network.ids.length > 0 && small.length > 0 ? [...was.groups].filter(([id]) => !parts.has(id)).map(([id, members]) => ({ id, members: [...members] })) : [];
    const steady = same.length && same.every(({ members }) => members.every((member) => network.at.has(member))) ? same : small;
    for (const { id, members } of steady) groups.set(id, members);
    const closed = steady.filter(({ id }) => !open.includes(id));
    for (const { id, members } of steady) for (const member of members) inside.set(member, id);
    mine = gathered(mine, closed);
    old = old && gathered(old, closed);
    network = networkOf(mine, places, was?.network);
  }
  const now = network.value;
  const then = old ? Float64Array.from({ length: now.length }) : null;
  if (old && then) {
    const sums = networkOf(old);
    for (let band = 0; band < now.length; band += 1) then[band] = sums.value[sums.band(network.ids[network.from[band]], network.ids[network.to[band]])] ?? 0;
  }
  const opened = open.filter((id) => groups.has(id));
  const clusters = Int32Array.from(network.ids, (id) => opened.indexOf(inside.get(id) ?? ""));
  return {
    network, links, earlier: before, now, then, groups, clusters, open: opened, only: [],
    drawn: then ? now.map((value, band) => Math.max(value, then[band])) : now,
    names: network.ids.map((id) => about.get(id)?.name ?? (groups.has(id) && !parts.has(id) ? others(groups.get(id)!.length) : id)),
    tones: network.ids.map((id) => about.get(id)?.tone),
    kin: (id) => groups.get(id) ?? (inside.has(id) ? [inside.get(id)!] : []),
    layerOf: (id) => about.get(id)?.layer ?? about.get(groups.get(id)?.[0] ?? "")?.layer,
    whole: wholeOf(network, now),
    // Where nothing goes round, all that a place has came through it once.
    ever: network.back.includes(1) ? Float64Array.from(network.ids, (_, place) => everThrough(network, now, { place })) : network.size,
  };
}
