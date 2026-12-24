/*
 * Where everything stands on the desk: columns, in each of them stacks one
 * over the other, and in each stack one panel or several behind it. All of it
 * is plain data, so a desk can be kept, sent and put back.
 */

export const panels = ["chart", "watch", "depth", "tape", "ticket", "held", "journal", "worth", "news", "map", "find"] as const;
export type PanelId = (typeof panels)[number];
export const titles: Record<PanelId, string> = { chart: "Chart", watch: "Watchlist", depth: "Orders", tape: "Trades", ticket: "Ticket", held: "Yours", journal: "Journal", worth: "Worth", news: "News", map: "Market", find: "Finder" };
/** The least each can be tall, in pixels and with its bar, and still be of use: eleven prices in the ladder, and a ticket that can be sent. */
export const least: Record<PanelId, number> = { chart: 250, watch: 150, depth: 310, tape: 140, ticket: 240, held: 140, journal: 160, worth: 200, news: 140, map: 190, find: 240 };

/** And the least each can be wide. */
export const leastWide: Record<PanelId, number> = { chart: 380, watch: 236, depth: 346, tape: 220, ticket: 346, held: 340, journal: 300, worth: 260, news: 200, map: 320, find: 320 };

export type Stack = { panels: PanelId[]; shown: PanelId; /** Its share of the column. */ tall: number; folded?: boolean };
export type Column = { wide: number; stacks: Stack[] };
export type Desk = Column[];

const stack = (tall: number, ...all: PanelId[]): Stack => ({ panels: all, shown: all[0], tall });
export const presets = {
  Trade: [
    { wide: 20, stacks: [stack(62, "watch", "find"), stack(38, "news")] },
    { wide: 48, stacks: [stack(65, "chart", "map"), stack(35, "held", "journal", "worth")] },
    { wide: 32, stacks: [stack(54, "depth"), stack(46, "ticket", "tape")] },
  ],
  Market: [
    { wide: 21, stacks: [stack(100, "watch")] },
    { wide: 51, stacks: [stack(50, "map", "chart"), stack(50, "find")] },
    { wide: 28, stacks: [stack(56, "news"), stack(44, "tape", "depth", "ticket")] },
  ],
  Charts: [
    { wide: 74, stacks: [stack(100, "chart")] },
    { wide: 26, stacks: [stack(46, "watch", "news"), stack(54, "ticket", "depth", "held")] },
  ],
} satisfies Record<string, Desk>;
export type Preset = keyof typeof presets;

/** The shares of a column that's `room` pixels tall, for its open stacks: as they were set, but none so low that it's of no use while another has some to spare. */
export const sharesIn = (stacks: readonly Stack[], room: number) => evenly(stacks.map(({ tall }) => tall), stacks.map(({ shown }) => least[shown]), room);
/** The same for columns beside one another. */
export const widthsIn = (desk: Desk, room: number) => evenly(desk.map(({ wide }) => wide), desk.map(({ stacks }) => Math.max(...stacks.map(({ shown }) => leastWide[shown]))), room);
function evenly(given: number[], least: number[], room: number): number[] {
  const sum = given.reduce((so, each) => so + each, 0) || 1;
  const shares = given.map((each) => each / sum);
  const needs = least.map((each) => each / Math.max(1, room));
  const all = needs.reduce((so, each) => so + each, 0);
  if (!room || all >= 1) return room ? needs.map((each) => each / all) : shares;
  const low = new Set<number>();
  for (;;) {
    const taken = [...low].reduce((so, at) => so + needs[at], 0);
    const rest = shares.reduce((so, share, at) => so + (low.has(at) ? 0 : share), 0);
    const now = shares.map((share, at) => (low.has(at) ? needs[at] : (share / rest) * (1 - taken)));
    const more = now.findIndex((share, at) => !low.has(at) && share < needs[at] - 1e-6);
    if (more < 0) return now;
    low.add(more);
  }
}

/** Which matter most when there isn't room for all of them, unless somebody has just asked for another. */
const first: PanelId[] = ["chart", "depth", "watch", "map", "held", "ticket", "news", "find", "tape", "journal", "worth"];
/**
 * Which of a column's stacks are only their bar for now, because there's no
 * room for all of them: rather one that can be used than two that can't. Those
 * that were asked for last are the last to go. It isn't kept, and in a taller
 * window they're there again.
 */
export function foldsIn(stacks: readonly Stack[], room: number, bar: number, gap: number, fore: readonly PanelId[] = []): Set<number> {
  const folds = new Set<number>();
  if (!room) return folds;
  const rank = ({ shown }: Stack) => (fore.includes(shown) ? fore.indexOf(shown) - 100 : first.indexOf(shown));
  const open = stacks.map((one, at) => ({ one, at })).filter(({ one }) => !one.folded).sort((one, other) => rank(one.one) - rank(other.one));
  const needs = () => stacks.reduce((sum, one, at) => sum + (one.folded || folds.has(at) ? bar : least[one.shown]), gap * (stacks.length - 1));
  while (open.length > 1 && needs() > room + 1) folds.add(open.pop()!.at);
  return folds;
}

/** The same desk in two columns, for a window that's too narrow for three: what was widest, and the rest beside it. */
export function slimOf(desk: Desk): Desk {
  if (desk.length < 2) return desk;
  const main = desk.reduce((best, column) => (column.wide > best.wide ? column : best));
  // Those on the right are what's traded with, and come before those on the left.
  const rest = desk.filter((column) => column !== main).reverse();
  const beside = [...rest.map(({ stacks }) => stacks[0]), ...rest.flatMap(({ stacks }) => stacks.slice(1))];
  const kept = beside.slice(0, 3);
  const both = (stacks: Stack[]) => spread(stacks, (each) => each.tall, (each, tall) => ({ ...each, tall }));
  return [{ wide: 58, stacks: both([...main.stacks, ...beside.slice(3).map((each) => ({ ...each, tall: 24 }))]) }, { wide: 42, stacks: both(kept) }];
}

export const openOn = (desk: Desk) => desk.flatMap((column) => column.stacks.flatMap((each) => each.panels));
export const isOpen = (desk: Desk, panel: PanelId) => openOn(desk).includes(panel);
const spread = <T,>(all: T[], share: (each: T) => number, set: (each: T, share: number) => T): T[] => {
  const sum = all.reduce((so, each) => so + share(each), 0) || 1;
  return all.map((each) => set(each, (share(each) * 100) / sum));
};
/** Without what's empty, and with shares that come to a hundred. */
function tidied(desk: Desk): Desk {
  const columns = desk
    .map((column) => ({ ...column, stacks: spread(column.stacks.filter((each) => each.panels.length).map((each) => (each.panels.includes(each.shown) ? each : { ...each, shown: each.panels[0] })), (each) => each.tall, (each, tall) => ({ ...each, tall })) }))
    .filter((column) => column.stacks.length);
  return spread(columns, (column) => column.wide, (column, wide) => ({ ...column, wide }));
}
const without = (desk: Desk, panel: PanelId): Desk => desk.map((column) => ({ ...column, stacks: column.stacks.map((each) => ({ ...each, panels: each.panels.filter((one) => one !== panel) })) }));

/** Where a panel can be put down: behind what's in a stack, over or under one, or in a column of its own. */
export type Spot = { column: number; stack: number; how: "into" | "above" | "below" } | { column: number; how: "before" | "after" };
export function move(desk: Desk, panel: PanelId, to: Spot): Desk {
  const target = "stack" in to ? desk[to.column]?.stacks[to.stack] : desk[to.column];
  if (!target) return desk;
  const lone = "stack" in to && (target as Stack).panels.length === 1 && (target as Stack).panels[0] === panel;
  // On itself, or in a stack where it already is.
  if (lone || ("stack" in to && to.how === "into" && (target as Stack).panels.includes(panel))) return desk;
  const next = without(desk, panel).map((column) => ({ ...column, stacks: [...column.stacks] }));
  if (!("stack" in to)) {
    const wide = Math.min(30, next[to.column].wide / 2 + 8);
    next.splice(to.column + (to.how === "after" ? 1 : 0), 0, { wide, stacks: [stack(100, panel)] });
    return tidied(next);
  }
  const { stacks } = next[to.column];
  if (to.how === "into") stacks[to.stack] = { ...stacks[to.stack], panels: [...stacks[to.stack].panels, panel], shown: panel, folded: false };
  else {
    const half = stacks[to.stack].tall / 2;
    stacks[to.stack] = { ...stacks[to.stack], tall: half };
    stacks.splice(to.stack + (to.how === "below" ? 1 : 0), 0, stack(half, panel));
  }
  return tidied(next);
}
export const close = (desk: Desk, panel: PanelId): Desk => (openOn(desk).length < 2 ? desk : tidied(without(desk, panel)));
const each = (desk: Desk, change: (stack: Stack) => Stack): Desk => desk.map((column) => ({ ...column, stacks: column.stacks.map(change) }));
/** Brings one to the front, and puts it on the desk if it isn't there: beside its own kind, or in the last column. */
export function show(desk: Desk, panel: PanelId): Desk {
  if (isOpen(desk, panel)) return each(desk, (one) => (one.panels.includes(panel) ? { ...one, shown: panel, folded: false } : one));
  const kin: PanelId[][] = [["chart", "map", "find"], ["held", "journal", "worth"], ["ticket", "tape", "depth"], ["watch", "news"]];
  const beside = kin.find((some) => some.includes(panel))!;
  for (const [column, { stacks }] of desk.entries()) for (const [at, one] of stacks.entries()) if (one.panels.some((id) => beside.includes(id))) return move(desk, panel, { column, stack: at, how: "into" });
  return move(desk, panel, { column: desk.length - 1, stack: desk[desk.length - 1].stacks.length - 1, how: "below" });
}
export const fold = (desk: Desk, panel: PanelId): Desk => each(desk, (one) => (one.panels.includes(panel) ? { ...one, folded: !one.folded } : one));
/** Moves the line between two columns, or two stacks, by so many shares. Neither gets less than `least`. */
export function pull(desk: Desk, column: number, stackAt: number | null, by: number, least = 10): Desk {
  const between = (one: number, other: number) => {
    const both = one + other;
    const first = Math.min(both - least, Math.max(least, one + by));
    return [first, both - first];
  };
  if (stackAt === null) {
    if (!desk[column + 1]) return desk;
    const [one, other] = between(desk[column].wide, desk[column + 1].wide);
    return desk.map((each, at) => (at === column ? { ...each, wide: one } : at === column + 1 ? { ...each, wide: other } : each));
  }
  const { stacks } = desk[column];
  if (!stacks[stackAt + 1]) return desk;
  const [one, other] = between(stacks[stackAt].tall, stacks[stackAt + 1].tall);
  return desk.map((each, at) => (at !== column ? each : { ...each, stacks: stacks.map((some, place) => (place === stackAt ? { ...some, tall: one } : place === stackAt + 1 ? { ...some, tall: other } : some)) }));
}

/** A desk out of what was kept. Panels that no longer exist, or are there twice, are left out. */
export function readDesk(value: unknown): Desk | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const known = (panel: unknown): panel is PanelId => panels.includes(panel as PanelId) && !seen.has(panel as string) && Boolean(seen.add(panel as string));
  const share = (each: unknown) => (typeof each === "number" && each > 0 && each < 1000 ? each : 50);
  const desk = value.map((column): Column => ({
    wide: share(column?.wide),
    stacks: (Array.isArray(column?.stacks) ? column.stacks : []).map((one: Partial<Stack>): Stack => {
      const all = (Array.isArray(one?.panels) ? one.panels : []).filter(known);
      return { panels: all, shown: all.includes(one.shown as PanelId) ? one.shown! : all[0], tall: share(one?.tall), ...(one?.folded === true && { folded: true }) };
    }),
  }));
  const made = tidied(desk);
  return made.length ? made : null;
}
