import { component, family, swap, words, yes } from "../kit/define.ts";
import { type El, column, free, icon, rect, row, spring, text, use } from "../kit/el.ts";

const LOOKS = {
  Secondary: { depth: "raised", hover: "raised-hover", pressed: "raised-pressed", ink: "ink" },
  Primary: { depth: "fill", hover: "fill-hover", pressed: "fill-hover", ink: "on-accent" },
  Danger: { depth: "raised", hover: "danger-hover", pressed: "danger-hover", ink: "bad" },
} as const;
const SIZES = {
  Medium: { h: "control/md", pad: 16, gap: 6, icon: 16, words: "body" },
  Small: { h: "control/sm", pad: 12, gap: 6, icon: 14, words: "small" },
  Large: { h: "control/lg", pad: 20, gap: 8, icon: 18, words: "title" },
} as const;
const STATES = ["Rest", "Hover", "Pressed", "Focus", "Disabled"] as const;
type State = (typeof STATES)[number] | "Loading";
const answers = { prop: "State", rest: "Rest", hover: "Hover", pressed: "Pressed" };
const off = (state: State) => (state === "Disabled" ? { opacity: "opacity/off" } : {});

/** A raised face in each of its states. The edge is the same in all of them. */
const raised = (look: { depth: string; hover: string; pressed: string }, state: State) => ({ depth: state === "Focus" ? `${look.depth}-focus` : look.depth, ...(state === "Hover" ? { fill: { face: look.hover } } : state === "Pressed" ? { fill: { face: look.pressed } } : {}) });
const ghost = (state: State) => ({ fill: state === "Hover" ? "surface-3" : state === "Pressed" ? "line" : null });
/** The ring stands away from a face that isn't there, so it can't be a shadow and it's a layer. */
const ring = () => rect({ name: "Focus ring", inset: -4, stroke: "focus", strokeW: "focus/width", radius: "control" });

/** A quarter of a ring that's lit, on one that isn't. The code turns it; here it's caught as it goes. */
const spinner = (size: number, ink: string): El =>
  free(
    { name: "Spinner", w: size, h: size },
    // It's a circle of 6.25 with a line of 1.75, on a square of 16.
    ...(["Ring", "Light"] as const).map((name): El => ({ kind: "shape", shape: "ellipse", name, w: size * 0.89, h: size * 0.89, at: [size * 0.055, size * 0.055], fill: ink, opacity: name === "Ring" ? 20 : 100, arc: name === "Ring" ? [0, 360, 0.754] : [-90, 0, 0.754] })),
  );
/** Two pixels narrower than what's in it, so an icon hangs nearer the edge. */
const hang = (size: number, show: ReturnType<typeof row>["show"], inner: El) => row({ name: "Hang", w: size - 2, h: size, justify: "end", ...(show === undefined ? {} : { show }) }, inner);

const button = component({
  name: "Button",
  says: "Does something. One main button in a view, for what most people came to do. The rest are secondary, or ghost where they repeat.",
  variants: { Variant: ["Secondary", "Primary", "Ghost", "Danger"], Size: ["Medium", "Small", "Large"], State: [...STATES, "Loading"] },
  variantsSay: { Variant: "How much it asks for. Danger starts something that can't be undone.", Size: "The same three heights as a field's, so they line up in a row.", State: "A prototype goes to Hover and Pressed by itself. Loading keeps the focus and ignores presses." },
  properties: {
    Label: words("Save draft", "What happens: “Delete it”, not “OK”."),
    "Show icon": yes(false, "An icon before the words."),
    Icon: swap("plus", "Which one. It hangs two pixels nearer the edge, because an icon weighs less than a word."),
  },
  states: answers,
  draw: ({ Variant, Size, State }, p) => {
    const size = SIZES[Size];
    const look = Variant === "Ghost" ? null : LOOKS[Variant];
    const ink = look ? look.ink : State === "Hover" || State === "Pressed" ? "ink" : "ink-2";
    return row(
      { h: size.h, pad: [0, size.pad], gap: size.gap, justify: "center", radius: "control", ...(look ? raised(look, State) : ghost(State)), ...off(State) },
      State === "Loading" ? hang(size.icon, undefined, spinner(size.icon, ink)) : hang(size.icon, p["Show icon"], icon(p.Icon, { size: size.icon, color: ink })),
      text(p.Label, { size: size.words, weight: "control", color: ink }),
      !look && State === "Focus" ? ring() : null,
    );
  },
});

const iconButton = component({
  name: "Icon button",
  says: "One icon, and its name for whoever can't see it. Ghost in rows and fields, secondary in headers.",
  variants: { Variant: ["Ghost", "Secondary", "Primary", "On"], Size: ["Medium", "Small", "Large"], State: STATES },
  variantsSay: { Variant: "On is one that stays down, while what it turned on is on.", Size: "As tall as a button of the same size, and as wide." },
  properties: { Icon: swap("ellipsis", "What it does, in a picture people know. If they don't, use words.") },
  states: answers,
  draw: ({ Variant, Size, State }, p) => {
    const size = SIZES[Size];
    const near = State === "Hover" || State === "Pressed";
    const ink = { Ghost: near ? "ink" : "ink-3", Secondary: near ? "ink" : "ink-2", Primary: "on-accent", On: "accent-ink" }[Variant];
    const face = Variant === "Ghost" ? ghost(State) : Variant === "On" ? { depth: State === "Focus" ? "on-focus" : "on" } : raised(LOOKS[Variant], State);
    return row({ w: size.h, h: size.h, justify: "center", radius: "control", ...face, ...off(State) }, icon(p.Icon, { size: Size === "Large" ? 20 : 16, color: ink }), Variant === "Ghost" && State === "Focus" ? ring() : null);
  },
});

const toggle = component({
  name: "Toggle button",
  says: "On or off, and still a button: a filter, a mode. For a setting that's saved, use a switch.",
  variants: { On: ["No", "Yes"], Size: ["Medium", "Small", "Large"], State: STATES },
  variantsSay: { On: "It stays down while it is. A press in a prototype turns it." },
  properties: {
    Label: words("My jobs", "What it's about, and not what a press would do."),
    "Show icon": yes(false, "An icon before the words."),
    Icon: swap("clock", "Which one."),
    "Show count": yes(false, "How many it would leave on screen, when it filters."),
    Count: words("3", "How many."),
  },
  states: answers,
  presses: [
    { prop: "On", from: "No", to: "Yes", with: "press" },
    { prop: "On", from: "Yes", to: "No", with: "press" },
  ],
  draw: ({ On, Size, State }, p) => {
    const size = SIZES[Size];
    const on = On === "Yes";
    const ink = on ? "accent-ink" : State === "Hover" || State === "Pressed" ? "ink" : "ink-2";
    return row(
      { h: size.h, pad: [0, size.pad], gap: size.gap, justify: "center", radius: "control", ...(on ? { depth: State === "Focus" ? "on-focus" : "on" } : raised(LOOKS.Secondary, State)), ...off(State) },
      hang(size.icon, p["Show icon"], icon(p.Icon, { size: size.icon, color: ink })),
      text(p.Label, { size: size.words, weight: "control", color: ink }),
      text(p.Count, { size: size.words, weight: "control", color: ink, opacity: 80, show: p["Show count"] }),
    );
  },
});

const groupButton = component({
  name: "Group button",
  says: "One button of a group. The group is what's raised, so only its face answers.",
  variants: { Place: ["First", "Middle", "Last"], State: STATES },
  variantsSay: { Place: "Where it stands. There's a line before all but the first." },
  properties: {
    "Show label": yes(true, "Words, an icon, or both."),
    Label: words("Today", "What it does."),
    "Show icon": yes(false, "An icon before the words, or alone."),
    Icon: swap("chevron-left", "Which one. One that's alone needs a name for whoever can't see it."),
  },
  states: answers,
  draw: ({ Place, State }, p) => {
    const ink = State === "Hover" || State === "Pressed" ? "ink" : "ink-2";
    const faint = State === "Disabled" ? { opacity: 50 } : {};
    return row(
      { h: "control/md", minW: 40, pad: [0, 12], gap: 6, justify: "center", fill: State === "Hover" ? "control-hover" : State === "Pressed" ? "surface-3" : null },
      Place === "First" ? null : rect({ name: "Line before", w: 1, h: 20, at: [-1, 8], fill: "line-strong" }),
      icon(p.Icon, { size: 16, color: State === "Disabled" ? "ink-3" : ink, show: p["Show icon"], ...faint }),
      text(p.Label, { weight: "control", color: State === "Disabled" ? "ink-3" : ink, show: p["Show label"], ...faint }),
      // Inside what clips, the ring goes inwards.
      State === "Focus" ? rect({ name: "Focus ring", inset: 0, stroke: "focus", strokeW: "focus/width", radius: Place === "First" ? ["control", 0, 0, "control"] : Place === "Last" ? [0, "control", "control", 0] : 0 }) : null,
    );
  },
});

const group = component({
  name: "Button group",
  says: "Buttons that act on the same thing, sharing one edge: earlier and later, zoom out and in.",
  variants: { Buttons: ["Three", "Two"] },
  variantsSay: { Buttons: "How many. For four, put another in the middle." },
  properties: {},
  draw: ({ Buttons }) =>
    row(
      { depth: "raised", radius: "control" },
      use("Group button", { Place: "First", "Show label": false, "Show icon": true, Icon: "chevron-left" }, { name: "First", expose: true }),
      Buttons === "Three" ? use("Group button", { Place: "Middle", Label: "Week 48" }, { name: "Middle", expose: true, minW: 96 }) : null,
      use("Group button", { Place: "Last", "Show label": false, "Show icon": true, Icon: "chevron-right" }, { name: "Last", expose: true }),
    ),
});

const link = component({
  name: "Text link",
  says: "A link in running text or in a row. It's underlined at rest, so colour is never the only sign.",
  variants: { State: ["Rest", "Hover", "Focus"] },
  variantsSay: { State: "Under the pointer the line takes the colour of the words." },
  properties: { Label: words("Alder table, final.pdf", "Where it goes, and never “here”.") },
  states: { prop: "State", rest: "Rest", hover: "Hover" },
  draw: ({ State }, p) => row({}, text(p.Label, { weight: "control", color: "accent-ink", underline: State === "Hover" ? "accent-ink" : "accent-muted" }), State === "Focus" ? rect({ name: "Focus ring", inset: -4, stroke: "focus", strokeW: "focus/width", radius: "mark" }) : null),
});

const plain = (Label: string, props: Record<string, string | boolean> = {}) => use("Button", { Label, ...props });
const main = (Label: string, props: Record<string, string | boolean> = {}) => plain(Label, { Variant: "Primary", ...props });

/** A quote that's nearly ready, with what can be done about it. */
const quote = () =>
  column(
    { name: "Quote", w: 560, depth: "card" },
    column({ name: "Words", w: "fill", pad: [20, 20], gap: 4 }, text("Quote for the alder table", { size: "title" }), text(["It goes to Pilar Soto as a link she can open on her phone. The drawing goes with it: ", { text: "Alder table, final.pdf", color: "accent-ink", weight: "control", underline: "accent-muted" }, "."], { color: "ink-2", w: "fill" })),
    row({ name: "Actions", w: "fill", pad: [12, 20], gap: 8, fill: "surface-2", stroke: "line", strokeW: [1, 0, 0, 0] }, plain("Delete", { Variant: "Danger" }), spring(), plain("Cancel", { Variant: "Ghost" }), plain("Save draft"), main("Send quote", { "Show icon": true, Icon: "send" })),
  );

const week = () =>
  column(
    { name: "The week", w: 760, gap: 16 },
    row({ name: "Head", w: "fill", gap: 8 }, column({ name: "Title", gap: 0 }, text("The workshop", { size: "heading" }), text("Nine jobs, three of them late", { size: "small", color: "ink-3" })), spring(), use("Button group"), main("New job", { "Show icon": true, Icon: "plus" })),
    row({ name: "Filters", w: "fill", gap: 8 }, use("Toggle button", { On: "Yes", Label: "Needs attention", "Show icon": true, "Show count": true, Count: "3" }), use("Toggle button", { Label: "My jobs" }), use("Toggle button", { Label: "Waiting for timber" }), spring(), use("Icon button", { Icon: "bell" }), use("Icon button", { Icon: "printer" }), use("Icon button")),
  );

export default family({
  slug: "button",
  components: [button, iconButton, toggle, group, groupButton, link],
  docs: {
    hero: { draw: () => main("Press me"), zoom: 5.5, lit: true, says: "A button at more than five times its size." },
    use: ["What most people came to do: one main button in a view", "What else can be done here: secondary, and ghost where it repeats", "Starting something that can't be undone: red words, and it asks before it does it"],
    instead: ["Going somewhere is a link, even when it looks like a button", "A setting that's on or off is a switch", "What must never happen by accident is a hold button", "More than three in a row is a menu"],
    anatomy: {
      draw: () => main("Send quote", { "Show icon": true, Icon: "send" }),
      zoom: 4,
      parts: [
        { layer: ".", name: "Edge", says: "A hairline cut, a light along the top and a shadow under it. What can be pressed has it, and nothing else does.", side: "top" },
        { layer: "Icon", name: "Icon", says: "Lucide's, 16 pixels beside words. It hangs two nearer the edge." },
        { layer: "Label", name: "Label", says: "What happens, in a word or two. Sentence case." },
      ],
    },
    measures: [
      { name: "Medium", draw: () => plain("Save draft", { "Show icon": true, Icon: "download" }), zoom: 3.5, notes: ["The icon stands in a box two pixels narrower than itself, so it's 14 from the edge and not 16."] },
      { name: "Small", draw: () => plain("Save draft", { Size: "Small" }), zoom: 3.5 },
      { name: "Large", draw: () => plain("Save draft", { Size: "Large" }), zoom: 3.5 },
    ],
    looks: () =>
      column({ name: "Buttons", gap: 16, align: "center" }, row({ gap: 12 }, main("Send quote"), plain("Save draft")), row({ gap: 12 }, plain("Cancel", { Variant: "Ghost" }), plain("Delete", { Variant: "Danger" }), use("Button group", { Buttons: "Two" })), row({ gap: 12 }, use("Toggle button", { On: "Yes", Label: "Needs attention", "Show count": true }), use("Icon button", { Variant: "Secondary", Icon: "bell" }), use("Icon button", { Icon: "trash" }))),
    motion: [
      { what: "A press", time: "duration-press", ease: "ease-out", how: "It sinks to .96 of its size under the finger, at once, and comes back as it's let go. Here only its face changes, so what stands beside it doesn't move." },
      { what: "Its words change", time: "duration-spring-fast", ease: "spring", how: "“Send” to “Sending…” to “Sent”: the new ones take the place of the old, a spinner takes the icon's, and the width follows." },
    ],
    advice: [
      { do: () => row({ gap: 12 }, plain("Save draft"), main("Send quote")), dont: () => row({ gap: 12 }, main("Save draft"), main("Send quote")), why: ["One main button, for what most people came to do.", "Two of them argue."] },
      { do: () => row({ gap: 12 }, plain("Keep it"), plain("Delete the job", { Variant: "Danger" })), dont: () => row({ gap: 12 }, plain("No"), plain("Yes", { Variant: "Danger" })), why: ["The words say what happens, so nobody has to read the question twice.", "“Yes” to what?"] },
      { do: () => row({ gap: 12 }, use("Icon button", { Icon: "printer" }), use("Icon button", { Icon: "trash" }), use("Icon button")), dont: () => row({ gap: 12 }, use("Icon button", { Icon: "split" }), use("Icon button", { Icon: "stamp" }), use("Icon button", { Icon: "layers" })), why: ["Icons everyone knows can stand alone. Their names are shown on hover.", "Nobody can guess these. Give them words."] },
    ],
    scenes: [
      { name: "Sending a quote", says: "The main button is at the end, where the reading stops. What can't be undone is at the other side, well away from it.", draw: quote },
      { name: "The head of a page", says: "A group for the weeks, one main button, and filters that stay down while they're on.", draw: week },
    ],
    keys: [["Enter, Space", "Presses it"], ["Tab", "Goes on to the next. A group is as many stops as it has buttons"]],
    access: ["One with only an icon has a name as well. It's read aloud, and shown on hover and on focus.", "A toggle says whether it's pressed. Its words stay the same, or it would say two things at once.", "While it's loading it keeps the focus and says it's busy.", "Under a finger every size is at least 44 pixels tall."],
    code: {
      react: '<Button variant="primary" icon={<Send aria-hidden />} onClick={send}>\n  Send quote\n</Button>',
      element: '<bisel-button variant="primary">Send quote</bisel-button>',
      native: '<Button variant="primary" onPress={send}>Send quote</Button>',
    },
  },
});
