import { component, family, words, yes } from "../kit/define.ts";
import { type Box, type El, column, ellipse, rect, row, slot, spring, text, use } from "../kit/el.ts";

const about = () => text("What there is to know about it goes here.", { name: "Words", color: "ink-2", w: "fill" });
const card = component({
  name: "Card",
  says: "One subject on its own surface. If everything's a card, nothing is: group with space first.",
  variants: { Footer: ["No", "Yes"], Flush: ["No", "Yes"] },
  variantsSay: { Footer: "Fixed at the bottom, over a line.", Flush: "What it holds goes from edge to edge, for a table or a list with room of its own." },
  across: ["Footer"],
  properties: {
    Title: words("Alder dining table", "What it's about."),
    "Show description": yes(true, "A second line under the title."),
    Description: words("JOB-0142 · Pilar Soto", "What tells it from the others."),
    "Show action": yes(true, "Something at the end of the head: a small menu, a link to the rest."),
    Note: words("Quoted 3 days ago", "What the footer says."),
  },
  draw: ({ Footer, Flush }, p) =>
    column(
      { w: 320, depth: "card" },
      row(
        { name: "Head", w: "fill", gap: 12, align: "start", pad: Flush === "Yes" ? [16, 20, 14, 20] : [16, 20, 0, 20], ...(Flush === "Yes" ? { stroke: "line", strokeW: [0, 0, 1, 0] as [number, number, number, number] } : {}) },
        column({ name: "Words", w: "fill" }, text(p.Title, { size: "title", w: "fill" }), text(p.Description, { size: "small", color: "ink-3", w: "fill", show: p["Show description"] })),
        use("Icon button", { Size: "Small" }, { name: "Action", show: p["Show action"], expose: true }),
      ),
      slot("Content", { w: "fill", pad: Flush === "Yes" ? 0 : [14, 20, 20, 20], gap: 12, says: "What the card's about: facts, words, a list, a chart." }, Flush === "Yes" ? row({ name: "A row", w: "fill", pad: [14, 20] }, about()) : about()),
      Footer === "Yes"
        ? row({ name: "Footer", w: "fill", gap: 8, pad: [12, 20], fill: "surface-2", stroke: "line", strokeW: [1, 0, 0, 0] }, text(p.Note, { size: "small", color: "ink-2", w: "fill" }), use("Button", { Label: "Open", Size: "Small" }, { name: "Button", expose: true }))
        : null,
    ),
});

const well = component({
  name: "Well",
  says: "A recess that holds cards. Its corner is theirs plus the room between them, 14 and 10, so the two curves run parallel.",
  variants: { Flow: ["Column", "Row"] },
  variantsSay: { Flow: "One under the other, as on a board, or side by side." },
  properties: {},
  draw: ({ Flow }) => (Flow === "Row" ? row : column)({ depth: "well", ...(Flow === "Row" ? { align: "start" as const } : {}) }, slot("Cards", { flow: Flow === "Row" ? "row" : "column", pad: 10, gap: 10, says: "The cards." }, small("Cut", "Top and legs, from the two wide boards."), small("Glue", "Overnight, in the warm room."))),
});

const fact = component({
  name: "Fact",
  says: "A name and a value. One that's empty shows a dash, so a gap is never a mystery.",
  variants: { Layout: ["Row", "Grid"], Place: ["Middle", "First", "Last"] },
  variantsSay: { Layout: "The name beside its value, or above it for the top of a record.", Place: "Where it is among the others. The first has no room above it, and the last none under it and no line." },
  across: ["Place"],
  skip: ({ Layout, Place }) => Layout === "Grid" && Place !== "Middle",
  properties: {
    Name: words("Size", "What it is."),
    Value: words("2200 × 950 mm", "How it is, or a dash."),
  },
  draw: ({ Layout, Place }, p) =>
    Layout === "Row"
      ? row({ w: 280, gap: 24, pad: [Place === "First" ? 0 : 10, 0, Place === "Last" ? 0 : 10, 0], align: "baseline" }, text(p.Name, { size: "small", color: "ink-3" }), text(p.Value, { w: "fill", align: "end" }), Place !== "Last" && rect({ name: "Line under it", h: 1, inset: [null, 0, 0, 0], fill: "line" }))
      : column({ w: 140 }, text(p.Name, { size: "small", color: "ink-3", w: "fill" }), text(p.Value, { w: "fill" })),
});

/** The first, the last, or one between them. */
const placeIn = (list: unknown[], i: number) => (i === 0 ? "First" : i === list.length - 1 ? "Last" : "Middle");
const facts = (list: [string, string][], Layout = "Row") => list.map(([Name, Value], i) => use("Fact", { Layout, Name, Value, ...(Layout === "Row" ? { Place: placeIn(list, i) } : {}) }, { name: Name, w: "fill" }));
/** A card with only a title and a line: a step of a job. */
const small = (Title: string, words: string, said: Partial<Box> = {}) => use("Card", { Title, "Show description": false, "Show action": false }, { name: Title, w: 260, fill: { Content: [text(words, { name: "Words", color: "ink-2", w: "fill" })] }, ...(said as object) });

const job = (props: Record<string, string | boolean> = {}, w: number | "fill" = 448) =>
  use("Card", { Footer: "Yes", ...props }, { name: "The job", w, fill: { Content: [column({ name: "Facts", w: "fill" }, ...facts([["Status", "Waiting for timber"], ["Size", "2200 × 950 mm"], ["Promised for", "19 February"], ["Deposit", "–"]]))] } });

/** Someone at work, as a circle with their letters. */
const face = (letters: string, tone: string): El => row({ name: letters, w: 24, h: 24, justify: "center", radius: "control", fill: `tag-${tone}` }, text(letters, { size: "micro", weight: "title", color: `tag-${tone}-ink` }));
const step = (Title: string, words: string, who: [string, string], when: string) =>
  use("Card", { Title, "Show description": false, "Show action": false }, { name: Title, w: "fill", fill: { Content: [text(words, { name: "Words", size: "small", color: "ink-2", w: "fill" }), row({ name: "Who", w: "fill", gap: 8 }, face(...who), spring(), text(when, { size: "caption", color: "ink-3" }))] } });
const stage = (name: string, count: string, tone: string, ...cards: El[]) =>
  column({ name, w: 260, depth: "well", pad: 10, gap: 10 }, row({ name: "Head", w: "fill", gap: 8, pad: [4, 8, 2, 8] }, ellipse({ name: "Mark", w: 8, h: 8, fill: tone }), text(name, { size: "small", weight: "title" }), text(count, { size: "small", color: "ink-3" })), ...cards);

const board = () =>
  row(
    { name: "Board", gap: 12, align: "start" },
    stage("To cut", "2", "ink-3", step("Alder table", "Knot on the left end: keep it.", ["PS", "blue"], "Tomorrow"), step("Two stools", "From what's left of the ash.", ["IN", "green"], "Friday")),
    stage("Glueing", "1", "accent", step("Bookcase", "Overnight, in the warm room.", ["MA", "orange"], "Until 8:00")),
    stage("Ready", "1", "good", step("Rush chair", "Van on Thursday, with the lamp.", ["PS", "blue"], "Thursday")),
  );

const record = () =>
  column(
    { name: "A record", w: 640, gap: 24 },
    column({ name: "Head", w: "fill", gap: 16 }, text("Alder dining table", { size: "display", w: "fill" }), row({ name: "Facts", w: "fill", gap: 24 }, ...facts([["Client", "Pilar Soto"], ["Timber", "Alder, 40 mm"], ["Hours", "31 of 36"], ["Price", "$2,480.00"]], "Grid"))),
    row({ name: "Cards", w: "fill", gap: 16, align: "start" }, use("Card", { Title: "What's left", "Show description": false, "Show action": false }, { name: "What's left", w: "fill", fill: { Content: [column({ name: "Facts", w: "fill" }, ...facts([["Oil", "Two coats"], ["Feet", "Felt, 30 mm"]]))] } }), use("Card", { Title: "Delivery", Description: "Our van, two people", "Show action": false }, { name: "Delivery", w: "fill", fill: { Content: [text("We call the day before. The lift is 190 wide, so the legs go up apart.", { name: "Words", color: "ink-2", w: "fill" })] } })),
  );

export default family({
  slug: "card",
  components: [card, well, fact],
  docs: {
    hero: { draw: () => job({}, 380), zoom: 1.45, h: 620, says: "A card, half as large again. In the dark the light runs along its top." },
    use: ["One subject that's looked at, moved or opened as a whole", "A few of them in a well: a board's column, a group of panels"],
    instead: ["Parts of one subject need space between them, not a card each", "Something that's pressed as a whole is a button, or a card that's told to be", "What comes and goes over the page is a popover or a dialog"],
    anatomy: {
      draw: () => job({}, 400),
      zoom: 1.5,
      parts: [
        { layer: "Title", name: "Title", says: "What it's about, in a few words.", side: "left" },
        { layer: "Action", name: "Action", says: "A small menu, or a link to the rest.", side: "right" },
        { layer: "Facts", name: "Content", says: "Whatever it's about. A slot: put in what you need.", side: "left" },
        { layer: "Footer", name: "Footer", says: "A line apart and a shade darker. What can be done stands at its end.", side: "right" },
      ],
    },
    measures: [
      { name: "Card", draw: () => use("Card", { Title: "Cut", "Show description": false, "Show action": false }, { w: 210 }), zoom: 1.9, notes: ["The head has 16 above it and the content 14. Both keep 20 from the sides, and so does what they hold."] },
      { name: "Well", draw: () => column({ name: "Well", w: 200, depth: "well", pad: 10, gap: 10 }, rect({ name: "Card", w: "fill", h: 44, depth: "card" }), rect({ name: "Card 2", w: "fill", h: 44, depth: "card" })), zoom: 2, notes: ["24 outside is 14 inside and the 10 between them, so both curves have one centre."] },
    ],
    looks: () => job({}, 340),
    advice: [
      { do: () => column({ name: "One", w: 320, depth: "card", pad: 20, gap: 4 }, text("Pilar Soto", { size: "title" }), text("12 Harbour Lane", { color: "ink-2" }), text("Prefers a call before nine", { color: "ink-2" })), dont: () => column({ name: "Three", w: 320, gap: 8 }, ...["Pilar Soto", "12 Harbour Lane", "Prefers a call before nine"].map((words) => row({ name: words, w: "fill", depth: "card", pad: [10, 16] }, text(words)))), why: ["One subject, one card. Space does the rest.", "Three cards for one person say there are three of something."] },
      { do: () => column({ name: "In a well", w: 300, depth: "well", pad: 10, gap: 10 }, ...["Cut", "Glue"].map((words) => row({ name: words, w: "fill", depth: "card", pad: [12, 16] }, text(words, { size: "title" })))), dont: () => column({ name: "In a card", w: 300, depth: "card", pad: 10, gap: 10 }, ...["Cut", "Glue"].map((words) => row({ name: words, w: "fill", depth: "card", pad: [12, 16] }, text(words, { size: "title" })))), why: ["Cards lie in a recess, and the light says so.", "A card on a card has nothing to lie on."] },
    ],
    scenes: [
      { name: "Work on its way", says: "Three wells with what's in each. The cards take their width, and the wells are as tall as they need.", draw: board },
      { name: "The top of a record", says: "Facts in a grid stand on the page. Only what's a subject of its own gets a card.", draw: record },
    ],
    keys: [["Tab", "Goes to what can be pressed in it. A card itself is no stop"]],
    access: ["Its title is a heading, at the level the page needs, so people can go from one to the next.", "Facts are a list of names and values, and are read as pairs.", "Nothing about it is told by its edge alone: take the shadow away and it still reads."],
    code: {
      react: '<Card title="Alder dining table" description="JOB-0142 · Pilar Soto"\n  footer={<Button size="sm">Open</Button>}>\n  <Facts items={[{ label: "Size", value: "2200 × 950 mm" }]} />\n</Card>',
      element: '<bisel-card>\n  <h2 slot="title">Alder dining table</h2>\n  …\n</bisel-card>',
      native: '<Card title="Alder dining table" description="JOB-0142 · Pilar Soto">\n  <Facts items={facts} />\n</Card>',
    },
  },
});
