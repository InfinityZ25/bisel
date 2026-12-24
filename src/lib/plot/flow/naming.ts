import { layersOf, type Loop, type Plan } from "./layers.js";
import type { Model } from "./model.js";
import { beside, broken, placed, stairs, type Box } from "./words.js";

/*
 * Which places of a flow have their name beside them, how much of it is said
 * and where it stands. Those at both ends have the margin to themselves. Those
 * in between stand over their bars, in room that was kept for them when it was
 * laid out. None of it needs a browser but for how wide a word is.
 */

/** A place is this thick, along the flow. */
export const BAR = 8;
/** A name is 12 pixels and its figures 11: so high in one row, in two, and one step of the stairs. */
export const ROW = 16;
export const ROWS = 30;
const STEP = 29;
/** From a name to its bar. */
const NEAR = 3;
/** No name is wider than this, whatever it says. */
const WIDEST = 190;

/** What's said of a place: how much, which share that is, and the share again when it has to say what of. */
export type Figures = { value: string; share: string; long?: string };
export type Name = {
  place: number;
  rows: 1 | 2;
  text: string;
  /** How much of its figures there's room for: none, how much, or that and the share. And how wide they may be. */
  says: 0 | 1 | 2;
  room: number;
  /** From the near edge of its bar, on along the flow. */
  along: number;
  /** Across it, from `of` its bar: 0 is where the bar begins, 1 where it ends. */
  across: number;
  of: 0 | 0.5 | 1;
  /** Which part of the words is there, as they're read. */
  align: "start" | "middle" | "end";
  wide: number;
  tall: number;
  /** The line to its bar when it has had to step away: from where to where along and across, counted the same way. */
  stem?: readonly [along: number, across: number, toAlong: number, toAcross: number];
};
export type Wide = (text: string, figure: boolean) => number;

export type NamingOptions = {
  plan: Plan;
  model: Pick<Model, "names" | "network">;
  /** It stands: the flow goes down the page. */
  upright: boolean;
  form?: Form;
  /** Room along the flow. Across it, that's the plan's. */
  length: number;
  /** The most that may ever be said of each while the same things are drawn. The words get room for that, so nothing moves when they change. */
  widest: (place: number) => Figures;
  wide: Wide;
  cut: (text: string, room: number) => string;
  /** How much each has of what's been kept. Without it, the largest go first. */
  matter?: ((place: number) => number) | null;
  /** Whether something that can be pressed stands on a place of this layer: its names begin a little further away. */
  opens?: (layer: number) => boolean;
  /** The least room before and after the flow: what there was already. */
  least?: Margins;
};
export type Margins = { before: number; after: number };

const both = (value: string, share: string) => [value, share].filter(Boolean).join(" · ");
const joined = ({ value, share }: Figures) => both(value, share);
const longest = ({ value, share, long }: Figures, wide: Wide) => Math.max(wide(both(value, share), true), long ? wide(both(value, long), true) : 0);
/** What's written after a name: as much of its figures as it has room for. */
export function saidAfter({ says, room }: Pick<Name, "says" | "room">, { value, share, long }: Figures, wide: Wide): string {
  if (!says || !value) return "";
  const ways = says === 1 ? [] : [...(long ? [both(value, long)] : []), both(value, share)];
  return ways.find((text) => wide(text, true) <= room + 0.5) ?? value;
}
const inLayer = (plan: Plan, at: number) => plan.network.ids.map((_, place) => place).filter((place) => plan.layer[place] === at);
/** How far the loops reach past the first layer or the last. */
const turning = ({ network, layer, loops, width }: Plan, end: "out" | "into", at: number) => Math.max(0, ...loops.filter((loop) => layer[(end === "out" ? network.from : network.to)[loop.band]] === at).map((loop: Loop) => loop[end] + width[loop.band] / 2));

/** How the names between the ends are written: figures beside them, or under them, or on a staircase where the layers are closer to each other than their names are wide. */
export type Form = "row" | "rows" | "stairs";
/** And how much room that takes over each. */
export const ROOM: Record<Form, number> = { row: ROW + 4, rows: ROWS + 5, stairs: 4 * (ROW + 2) + NEAR };

/** Which of them it is, before anything is laid out. All of them the same, or it reads as if some mattered more. */
export function formOf(model: Pick<Model, "names" | "network" | "layerOf">, widest: (place: number) => Figures, wide: Wide, length: number): Form {
  const layer = layersOf(model.network, model.layerOf);
  const last = Math.max(0, ...layer);
  if (last < 2) return "row";
  const each = model.names.map((name, place) => ({ at: layer[place], name: wide(name, false), figures: longest(widest(place), wide) }));
  const margin = (at: number) => Math.min(WIDEST, Math.max(0, ...each.filter((one) => one.at === at).map(({ name, figures }) => Math.max(name, figures) + 12)));
  const step = (length - margin(0) - margin(last)) / last;
  const inner = each.filter(({ at }) => at > 0 && at < last);
  if (inner.every(({ name, figures }) => name + 5 + figures <= step - 12)) return "row";
  return inner.filter(({ name }) => name + 8 > step).length > inner.length / 2 ? "stairs" : "rows";
}

/** The names in the margin beside one end, one under another. Everything in a column says the same: when a figure and its share don't fit into one row for all of them, it's the figure that stays. */
function column(at: number, { plan, model, widest, wide, cut, matter }: NamingOptions, most: number): (Pick<Name, "place" | "rows" | "text" | "says" | "room"> & { shift: number })[] {
  const { start, size } = plan;
  const places = inLayer(plan, at);
  const all = places.map((place) => {
    const name = model.names[place];
    // What has nothing of what's been kept has nothing to say either.
    const bare = Boolean(matter) && !matter!(place);
    return { ...widest(place), name, bare, text: wide(name, false), lines: wide(name, false) > most ? broken(name, (text) => wide(text, false), most) : null };
  });
  const rows = beside(places.map((place, index) => ({ at: start[place] + size[place] / 2, slack: Math.max(8, size[place] / 2 - 8), weight: matter ? matter(place) + size[place] * 1e-6 : size[place], tall: ROWS + (all[index].lines ? 15 : 0) - (all[index].bare ? 14 : 0) })), plan.height);
  const whole = places.every((_, index) => rows[index].rows !== 1 || all[index].bare || all[index].text + 5 + wide(joined(all[index]), true) <= most);
  return places.flatMap((place, index): ReturnType<typeof column> => {
    const { value, name, lines, bare, text } = all[index];
    const shift = rows[index].at - start[place] - size[place] / 2;
    if (!rows[index].rows) return [];
    if (rows[index].rows === 2) {
      const said = text <= most ? name : (lines ?? cut(name, most));
      return said ? [{ place, rows: 2, text: said, says: bare ? 0 : 2, room: most, shift }] : [];
    }
    const figure = wide(value, true);
    // An amount says more than the end of a long name does.
    const says = bare ? 0 : whole ? 2 : text + 5 + figure <= most || figure < most * 0.5 ? 1 : 0;
    const room = says === 1 ? most - 5 - figure : most;
    const said = says === 2 || text <= room ? name : cut(name, room);
    return said ? [{ place, rows: 1, text: said, says, room: most - 5 - Math.min(text, room), shift }] : [];
  });
}

/** Everything that's named, and how much room that takes before the flow and after it. */
export function namesOf(options: NamingOptions): { names: Name[]; margins: Margins } {
  const { plan, model, upright, form = "row", length, widest, wide, cut, matter, opens = () => false, least = { before: 0, after: 0 } } = options;
  const { start, size, layers } = plan;
  const last = layers - 1;
  const [before, after] = [turning(plan, "into", 0), turning(plan, "out", last)];
  if (upright) return standing(options, before, after);
  const aside = (at: number) => (opens(at) ? 5 : 0);
  const needs = (at: number, turned: number) => {
    const places = inLayer(plan, at);
    const rows = beside(places.map((place) => ({ at: start[place] + size[place] / 2, slack: Math.max(8, size[place] / 2 - 8), weight: size[place] })), plan.height);
    const each = places.map((place, index) => {
      const [name, most] = [wide(model.names[place], false), widest(place)];
      // With so many under each other there's only room for one of the figures.
      return rows[index].rows === 1 ? name + 6 + wide(places.length > 12 ? most.value : joined(most), true) : Math.max(name, longest(most, wide));
    });
    return Math.min(Math.round(length * 0.27), WIDEST, Math.ceil(Math.max(0, ...each)) + aside(at) + 12) + turned;
  };
  const margins = { before: last > 0 ? Math.max(least.before, needs(0, before)) : 0, after: Math.max(least.after, needs(last, after)) };
  const names = (last ? [0, last] : [0]).flatMap((at) => {
    const outside = at === 0 && last > 0;
    const turned = outside ? before : after;
    const room = (outside ? margins.before : margins.after) - turned - aside(at) - 9;
    return column(at, options, room).map(({ shift, ...said }): Name => {
      const lines = said.text.split("\n");
      const text = Math.max(...lines.map((line) => wide(line, false)));
      const most = widest(said.place);
      const figures = said.says ? Math.min(said.room, said.says === 1 ? wide(most.value, true) : longest(most, wide)) : 0;
      const tall = said.rows === 1 ? ROW : lines.length * ROW + (figures ? 14 : 0);
      return { ...said, along: outside ? -8 - turned - aside(at) : BAR + 7 + turned + aside(at), across: shift - tall / 2 - 1, of: 0.5, align: outside ? "end" : "start", wide: said.rows === 2 ? Math.max(text, figures) : text + (figures ? 5 + figures : 0), tall };
    });
  });
  if (last < 2) return { names, margins };

  /* Over the bars in between, where there's room. */
  const step = (Math.max(margins.before, length - margins.after - BAR) - margins.before) / last;
  const near = (place: number) => margins.before + plan.layer[place] * step;
  const boxOf = (place: number, name: Pick<Name, "along" | "across" | "of" | "align" | "wide" | "tall">): Box => {
    const left = near(place) + name.along - (name.align === "end" ? name.wide : name.align === "middle" ? name.wide / 2 : 0);
    const top = start[place] + name.of * size[place] + name.across;
    return { left, right: left + name.wide, top, bottom: top + name.tall };
  };
  const inner = model.names.map((_, place) => place).filter((place) => plan.layer[place] > 0 && plan.layer[place] < last && (plan.over[place] > 0 || (matter?.(place) ?? 0) > 0));
  inner.sort((one, other) => plan.layer[one] - plan.layer[other] || start[one] - start[other]);
  const tight = form === "stairs";
  type Way = { box: Box; stem?: Box; name: Name };
  /** `least` says no more than its name. */
  const waysOf = (place: number, least = false): Way[] => {
    const name = model.names[place];
    const most = widest(place);
    const lines = wide(name, false) > WIDEST ? cut(name, WIDEST) : name;
    const text = wide(lines, false);
    const [all, plain, value] = [longest(most, wide), wide(joined(most), true), wide(most.value, true)];
    const only = { rows: 1 as const, says: 0 as const, room: 0, wide: text, tall: ROW };
    const amount = { rows: 1 as const, says: 1 as const, room: value, wide: text + 5 + value, tall: ROW };
    const forms = least ? [only] : tight ? [amount] : [
      form === "rows" ? { rows: 2 as const, says: 2 as const, room: all, wide: Math.max(text, all), tall: ROWS } : { rows: 1 as const, says: 2 as const, room: all, wide: text + 5 + all, tall: ROW },
      { rows: 1 as const, says: 2 as const, room: plain, wide: text + 5 + plain, tall: ROW },
      amount,
      only,
    ];
    return forms.flatMap((form) => {
      const put = (along: number, across: number, of: Name["of"], align: Name["align"], stem?: Name["stem"]): Way => {
        const said: Name = { place, text: lines, along, across, of, align, stem, ...form };
        const [x, y] = [near(place), start[place] + of * size[place]];
        return { box: boxOf(place, said), name: said, stem: stem && { left: x + stem[0] - 1, right: x + stem[2] + 1, top: y + Math.min(stem[1], stem[3]), bottom: y + Math.max(stem[1], stem[3]) } };
      };
      const sides = [[BAR / 2, "middle"], [0, "start"], [BAR, "end"]] as const;
      /** Over its bar or under it, so many steps away. From the second on there's a line to it. */
      const over = (lane: number, [along, align]: (typeof sides)[number]) => {
        const across = -NEAR - form.tall - lane * (form.tall + 2);
        return put(along, across, 0, align, lane ? [along, across + form.tall, along, -1] : undefined);
      };
      const under = (lane: number, [along, align]: (typeof sides)[number]) => {
        const across = NEAR + lane * (form.tall + 2);
        return put(along, across, 1, align, lane ? [along, 1, along, across] : undefined);
      };
      // Stairs all hang from the same side: from the other one only where that has no room.
      if (tight) return sides.slice(1).flatMap((side) => [...[0, 1, 2, 3, 4].map((lane) => over(lane, side)), ...[0, 1, 2, 3, 4].map((lane) => under(lane, side))]);
      return [
        ...[0, 1, 2, 3].flatMap((lane) => sides.map((side) => over(lane, side))),
        ...sides.map((side) => under(0, side)),
        ...(matter ? [put(BAR + 5, -form.tall / 2 - 1, 0.5, "start")] : []),
      ];
    });
  };
  const bars = model.names.map((_, place): Box => ({ left: near(place), right: near(place) + BAR, top: start[place], bottom: start[place] + size[place] }));
  const taken = [...bars, ...names.map((name) => boxOf(name.place, name))];
  const put = (least: boolean) => placed(inner.map((place) => ({ weight: matter ? matter(place) + size[place] * 1e-6 : size[place], ways: waysOf(place, least) })), taken, { left: 0, right: length, top: -4, bottom: plan.height + 4 });
  let found = put(false);
  // On the stairs either all of them have their figures or none has. Better everybody's name than some with a figure.
  if (tight && !found.every(Boolean)) {
    const short = put(true);
    if (short.filter(Boolean).length > found.filter(Boolean).length) found = short;
  }
  return { names: [...names, ...found.flatMap((way) => (way ? [way.name] : []))], margins };
}

/** Of a flow that goes down the page: under the row at the end and over the one at the beginning on a staircase, and in between beside each where there's room for all of that row. */
function standing({ plan, model, widest, wide, matter, least = { before: 0, after: 0 } }: NamingOptions, before: number, after: number): { names: Name[]; margins: Margins } {
  const { start, size, layers, height, ways, width, network, layer } = plan;
  const last = layers - 1;
  const rows = Array.from({ length: layers }, (_, at) => inLayer(plan, at));
  // What has nothing of what's been kept still goes by how large it is, among themselves.
  const [most, largest] = [Math.max(1e-12, ...model.names.map((_, place) => matter?.(place) ?? 0)), Math.max(1e-12, ...size)];
  const weights = (place: number) => (matter ? matter(place) / most + 0.5 * Math.sqrt(size[place] / largest) : size[place]);
  const steps = (row: readonly number[], lanes: number, room: (place: number) => number) => stairs(row.map((place) => ({ from: start[place], to: start[place] + size[place], width: room(place), weight: weights(place) })), height, lanes);
  const roomFor = (long: boolean) => (place: number) => Math.ceil(Math.max(wide(model.names[place], false), long ? longest(widest(place), wide) : wide(joined(widest(place)), true))) + 1;
  // With room for the longest that may be said of each, unless that leaves more of them without a name.
  const [all, room] = [true, false].map((long) => {
    const room = roomFor(long);
    return [rows.map((row, at) => steps(row, at === 0 || at === last ? 3 : 2, room)), room] as const;
  }).reduce((one, other) => (other[0].flat().filter(Boolean).length > one[0].flat().filter(Boolean).length ? other : one));
  const deep = (at: number) => Math.max(0, ...all[at].map((step) => (step ? step.lane + 1 : 0)));
  const margins = { before: Math.max(least.before, deep(0) * STEP + 4 + before), after: Math.max(least.after, deep(last) * STEP + 6 + after) };
  // What passes a layer on its way to a further one is in the way as well.
  const passing = rows.map((_, at) => ways.flatMap((spots, band) => (layer[network.from[band]] < at && layer[network.to[band]] > at ? [{ from: spots[at - layer[network.from[band]] - 1] - width[band] / 2, to: spots[at - layer[network.from[band]] - 1] + width[band] / 2 }] : [])));
  const names = rows.flatMap((row, at): Name[] => {
    const said = (place: number) => ({ place, rows: 2 as const, text: model.names[place], says: 2 as const, room: room(place), tall: STEP });
    if (at > 0 && at < last) {
      const others = [...row.map((place) => ({ from: start[place], to: start[place] + size[place] })), ...passing[at]];
      const free = row.every((place) => {
        const end = start[place] + size[place];
        return end + 7 + room(place) <= height && others.every(({ from, to }) => to <= end || from >= end + 11 + room(place));
      });
      if (free) return row.map((place) => ({ ...said(place), along: (BAR - STEP) / 2 - 1, across: 7, of: 1, align: "start", wide: room(place) }));
    }
    return row.flatMap((place, index): Name[] => {
      const step = all[at][index];
      if (!step) return [];
      const along = at === 0 && last > 0 ? -4 - before - (step.lane + 1) * STEP : BAR + 4 + (at === last ? after : 0) + step.lane * STEP;
      const [middle, stem] = [start[place] + size[place] / 2, step.stem - start[place] - size[place] / 2];
      return [{ ...said(place), along, across: (step.before ? step.to : step.from) - middle, of: 0.5, align: step.before ? "end" : "start", wide: step.to - step.from, stem: step.lane ? (along < 0 ? [along + STEP - 1, stem, 0, stem] : [BAR, stem, along, stem]) : undefined }];
    });
  });
  return { names, margins };
}

/** Where a name's box is by now, from its bar: along the flow and across it, as it's drawn before the paper is turned. */
export function boxOfName({ along, across, of, align, wide, tall }: Name, upright: boolean, bar: { along: number; start: number; size: number }): Box {
  const [x, y] = upright ? [bar.start + of * bar.size + across, bar.along + along] : [bar.along + along, bar.start + of * bar.size + across];
  const left = x - (align === "end" ? wide : align === "middle" ? wide / 2 : 0);
  return { left, right: left + wide, top: y, bottom: y + tall };
}

export type EndNote = { place: number; /** Which of its ways of saying it had room. */ way: number; /** From the far edge of its bar, on along the flow, and across from where the bar begins. */ along: number; across: number; align: "start" | "end"; wide: number; tall: number };
/** What's written where something goes no further, and how far it fades out: as far as its words go. `ways` are its words, the fullest first. */
export function endNotes(plan: Plan, upright: boolean, all: readonly { place: number; tall: number; ways: readonly string[] }[], taken: readonly Box[], near: (place: number) => number, wide: Wide, length: number): EndNote[] {
  const paper = upright ? { left: 0, right: plan.height, top: 0, bottom: length } : { left: 0, right: length, top: 0, bottom: plan.height + 6 };
  const found = placed(all.map(({ place, tall, ways }) => {
    const across = plan.gaps[place];
    const from = plan.start[place] + across;
    return {
      weight: tall,
      ways: ways.flatMap((text, way) => {
        const size = wide(text, true);
        const put = (along: number, down: number, align: "start" | "end") => {
          const [x, y] = upright ? [plan.start[place] + down, near(place) + BAR + along] : [near(place) + BAR + along, plan.start[place] + down];
          const left = align === "end" ? x - size : x;
          return { box: { left, right: left + size, top: y, bottom: y + 14 }, note: { place, way, along, across: down, align, wide: size, tall: 14 } };
        };
        // Over what's fading, or hanging from its upper edge when that's lower than the words.
        if (!upright) return [put(6, across + Math.max(0, (tall - 14) / 2), "start")];
        return [2, 17, 32, 46].flatMap((along) => [put(along, from + size > plan.height ? across + tall : across, from + size > plan.height ? "end" : "start"), put(along, across + tall, "end")]);
      }),
    };
  }), taken, paper);
  return found.flatMap((way) => (way ? [way.note] : []));
}
