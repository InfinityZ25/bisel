import { example } from "../examples.ts";
import { type Box, type El, column, ellipse, icon, rect, row, spring, text, use } from "../kit/el.ts";
import { mark } from "../foundations/pages.ts";

/* A joiner's workshop on a Wednesday: what's on the benches, what's late and what goes out. */

const place = (name: string, picture: string, how: { now?: boolean; count?: string } = {}) =>
  row({ name, w: "fill", h: 36, gap: 10, pad: [0, 12], ...(how.now ? { depth: "raised", radius: "item" } : {}) }, icon(picture, { size: 18, color: how.now ? "accent" : "ink-3" }), text(name, { weight: "control", color: how.now ? "ink" : "ink-2", w: "fill" }), how.count ? text(how.count, { size: "small", color: "ink-3" }) : null);

const side = (): Box =>
  column(
    { name: "Places", w: 232, h: "fill", pad: [20, 16], gap: 4, stroke: "line", strokeW: [0, 1, 0, 0] },
    row({ name: "The app", w: "fill", gap: 10, pad: [4, 8, 20, 8] }, mark(18), text("Alder & Rush", { size: "title" })),
    place("Today", "sun", { now: true }),
    place("Jobs", "hammer", { count: "9" }),
    place("Timber", "tree-pine"),
    place("Clients", "users"),
    place("Deliveries", "truck", { count: "2" }),
    column({ name: "Room", w: "fill", h: "fill" }),
    use("Switch", { Place: "End", Label: "Dust extraction", Description: "Runs until nine.", On: "Yes" }, { name: "Dust extraction", w: "fill" }),
  );

const face = (letters: string, tone: string): El => row({ name: letters, w: 28, h: 28, justify: "center", radius: "control", fill: `tag-${tone}` }, text(letters, { size: "micro", weight: "title", color: `tag-${tone}-ink` }));

/** As wide as the card leaves it, beside the names. */
const wide = 824;
/** Hours on one bench, from eight to six: each piece of work where it is in the day, and the time that's gone. */
const HOURS = 10;
const bench = (name: string, who: [string, string], work: [from: number, to: number, what: string, kind: "now" | "done" | "next"][]) => {
  
  return row(
    { name, w: "fill", h: 52, gap: 0, stroke: "line", strokeW: [1, 0, 0, 0] },
    row({ name: "Bench", w: 120, gap: 8 }, face(...who), text(name, { size: "small", weight: "control", color: "ink-2" })),
    column(
      { name: "The day", w: wide, h: 52, gap: 0 },
      ...work.map(([from, to, what, kind]) =>
        row(
          { name: what, w: ((to - from) / HOURS) * wide - 4, h: 36, at: [((from - 8) / HOURS) * wide, 8], pad: [0, 12], gap: 6, clip: true, radius: "item", ...(kind === "now" ? { depth: "fill" } : { fill: kind === "done" ? "surface-3" : "accent-soft" }) },
          kind === "done" ? icon("check", { size: 14, strong: true, color: "good" }) : null,
          text(what, { size: "small", weight: "control", color: kind === "now" ? "on-accent" : kind === "done" ? "ink-3" : "accent-ink", w: "fill", lines: 1 }),
        ),
      ),
    ),
  );
};
const day = () =>
  column(
    { name: "The benches", w: "fill", depth: "card", pad: [16, 20, 12, 20], gap: 8 },
    row({ name: "Head", w: "fill", gap: 8 }, text("On the benches", { size: "title", w: "fill" }), use("Button group", {}, { name: "Which day", within: { Middle: { Label: "Today" } } })),
    row({ name: "Hours", w: "fill", pad: [4, 0, 0, 120], gap: 0 }, ...["8", "10", "12", "14", "16"].map((hour) => text(hour, { size: "micro", color: "ink-3", w: (wide * 2) / HOURS }))),
    column(
      { name: "Rows", w: "fill" },
      bench("Bench one", ["IN", "green"], [[8, 10.5, "Two stools", "done"], [10.5, 14, "Alder table: glue the top", "now"], [15, 17.5, "Legs", "next"]]),
      bench("Bench two", ["MA", "orange"], [[8.5, 12, "Bookcase, back panel", "now"], [13, 16.5, "Rush chair, new seat", "next"]]),
      bench("The saw", ["PS", "blue"], [[8, 9.5, "Ash boards", "done"], [14, 15.5, "Oak for the school", "next"]]),
      rect({ name: "Now", w: 2, h: 156, at: [120 + (3.4 / HOURS) * wide, 0], fill: "highlight" }),
      ellipse({ name: "Now, on the line", w: 8, h: 8, at: [117 + (3.4 / HOURS) * wide, -4], fill: "highlight" }),
    ),
  );

const facts = (list: [string, string][]) => list.map(([Name, Value], i) => use("Fact", { Name, Value, Place: i === 0 ? "First" : i === list.length - 1 ? "Last" : "Middle" }, { name: Name, w: "fill" }));
const screen = (scheme: "light" | "dark") =>
  row(
    { name: scheme === "light" ? "By day" : "By night", scheme, w: 1280, h: 800, align: "start", fill: "canvas", radius: "well", clip: true, stroke: "line-strong" },
    side(),
    column(
      { name: "Today", w: "fill", h: "fill", pad: [28, 32], gap: 24 },
      row({ name: "Head", w: "fill", gap: 8 }, column({ name: "Words", gap: 0 }, text("Wednesday", { size: "display" }), text("Three pieces on the benches, one of them late", { color: "ink-3" })), spring(), use("Search input", { Placeholder: "Search jobs" }, { w: 220 }), use("Icon button", { Variant: "Secondary", Icon: "bell" }), use("Button", { Label: "New job", Variant: "Primary", "Show icon": true, Icon: "plus" })),
      row({ name: "Filters", w: "fill", gap: 8 }, use("Toggle button", { On: "Yes", Label: "Needs attention", "Show icon": true, "Show count": true, Count: "1", Size: "Small" }), use("Toggle button", { Label: "Mine", Size: "Small" }), use("Toggle button", { Label: "Waiting for timber", Size: "Small" })),
      row(
        { name: "Work", w: "fill", gap: 20, align: "start" },
        column(
          { name: "Middle", w: "fill", gap: 20 },
          day(),
          row(
            { name: "Under it", w: "fill", gap: 20, align: "start" },
            use("Card", { Title: "Going out", Description: "The van leaves at four", "Show action": false }, { name: "Going out", w: "fill", fill: { Content: [column({ name: "Facts", w: "fill" }, ...facts([["Rush chair", "Pilar Soto"], ["Lamp, repaired", "Café Tramuntana"], ["Two stools", "Harbour School"]]))] } }),
            use("Card", { Title: "Bookcase", Description: "Promised for yesterday", Footer: "Yes", Note: "Nobody has told them yet" }, { name: "Bookcase", w: "fill", fill: { Content: [text("The back panel split along the grain. A new one's in the press until noon.", { name: "Words", color: "ink-2", w: "fill" })] } }),
          ),
        ),
      ),
    ),
  );

export default example({
  key: "workshop",
  name: "A workshop's day",
  says: "A desk app for four people and three benches.",
  needs: ["button", "input", "switch", "card"],
  draw: () => column({ w: 2720, pad: 60, gap: 40, fill: "canvas" }, column({ name: "Words", gap: 6 }, text("A workshop's day", { size: "docs/title" }), text("A desk app for four people and three benches. One main button, one thing that's late, and what's happening now in full colour.", { size: "docs/lead", color: "ink-2" })), row({ name: "Both", gap: 40, align: "start" }, screen("light"), screen("dark"))),
});
