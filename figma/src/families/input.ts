import { component, family, swap, words, yes } from "../kit/define.ts";
import { type Box, type El, type TextSaid, column, ellipse, free, icon, path, rect, row, slot, spring, text, use } from "../kit/el.ts";
import { moved } from "../kit/path.ts";

const STATES = ["Rest", "Hover", "Focus", "Wrong", "Disabled", "Read only"] as const;
type State = (typeof STATES)[number];
const HEIGHTS = { Medium: "control/md", Small: "control/sm", Large: "control/lg" } as const;

/** The frame round what's typed: flat, with a line that says how it is. */
const frame = (state: State): Partial<Box> => ({
  depth: state === "Focus" ? "field-focus" : "field",
  stroke: { Rest: "line-field", Hover: "ink-3", Focus: "accent", Wrong: "bad", Disabled: "line-strong", "Read only": "line" }[state],
  ...(state === "Disabled" ? { fill: "surface-3" } : state === "Read only" ? { fill: "surface-2" } : {}),
});
const inkOf = (state: State) => (state === "Disabled" ? "ink-3" : "ink");
/** The bar where the next letter goes. */
const caret = () => rect({ name: "Caret", w: 1, h: 18, fill: "ink" });

/** What's typed, or what stands there until something is. With the caret after the one and before the other. */
const typed = (filled: boolean, state: State, value: Parameters<typeof text>[0], placeholder: Parameters<typeof text>[0]): El => {
  const how: TextSaid = { size: "field/text", color: filled ? inkOf(state) : "ink-3" };
  const said = filled ? value : placeholder;
  return state === "Focus" ? row({ name: "Words", w: "fill", clip: true }, filled ? null : caret(), text(said, how), filled ? caret() : null) : text(said, { ...how, w: "fill", lines: 1 });
};

const input = component({
  name: "Input",
  says: "One line of text, in a flat frame with an outline: typing and pressing never look alike.",
  variants: { Filled: ["No", "Yes"], Size: ["Medium", "Small", "Large"], State: STATES },
  across: ["Size"],
  variantsSay: { Filled: "Whether something's been typed. Until then the placeholder stands there, in a quieter ink.", Size: "The same three heights as a button's.", State: "Read only can be read and copied. Disabled can't be used now." },
  properties: {
    Placeholder: words("Who is it for?", "An example, or a hint worth losing. Never the label."),
    Value: words("Pilar Soto", "What's been typed."),
    "Show prefix": yes(false, "An icon before the text."),
    Prefix: swap("mail", "Which one."),
    "Show currency": yes(false, "A currency before the amount."),
    Currency: words("$", "Which one."),
    "Show suffix": yes(false, "A unit after the text."),
    Suffix: words("mm", "Which one."),
  },
  states: { prop: "State", rest: "Rest", hover: "Hover" },
  draw: ({ Filled, Size, State }, p) =>
    // What comes last stands four nearer the edge than the text does.
    row(
      { w: 240, h: HEIGHTS[Size], gap: 8, pad: [0, 10, 0, 14], ...frame(State) },
      icon(p.Prefix, { size: 16, color: "ink-3", show: p["Show prefix"] }),
      text(p.Currency, { size: "body", color: "ink-3", show: p["Show currency"] }),
      typed(Filled === "Yes", State, p.Value, p.Placeholder),
      text(p.Suffix, { size: "small", color: "ink-3", show: p["Show suffix"] }),
    ),
});

const area = component({
  name: "Text area",
  says: "Several lines. It grows with what's written, from three lines up, and then it scrolls.",
  variants: { Filled: ["No", "Yes"], State: STATES },
  across: ["Filled"],
  variantsSay: { Filled: "Whether something's been typed.", State: "The same as a line's." },
  properties: { Placeholder: words("What should whoever cuts it know?", "A hint worth losing."), Value: words("Knot on the left end: keep it.\nThe client chose this board for it.", "What's been typed.") },
  states: { prop: "State", rest: "Rest", hover: "Hover" },
  draw: ({ Filled, State }, p) => column({ w: 280, minH: 78, pad: [8, 14], ...frame(State), radius: "area" }, text(Filled === "Yes" ? p.Value : p.Placeholder, { size: "field/text", color: Filled === "Yes" ? inkOf(State) : "ink-3", w: "fill" })),
});

/** The small round button at the end of a field, 24 across. */
const small = (name: string, ...inner: El[]) => row({ name, w: 24, h: 24, justify: "center", radius: "control" }, ...inner);
const kbd = (key: string) => row({ name: "Key", h: 20, minW: 20, pad: [0, 4], justify: "center", fill: "surface-2", stroke: "line-strong", radius: "mark", shadows: [{ y: 1, colour: "line-strong" }] }, text(key, { size: "micro", color: "ink-3" }));

const search = component({
  name: "Search input",
  says: "Text that narrows what's on screen. Escape or the cross empties it.",
  variants: { Filled: ["No", "Yes"], State: ["Rest", "Hover", "Focus", "Disabled"] },
  variantsSay: { Filled: "Once there's something in it, a cross takes the key's place." },
  properties: { Placeholder: words("Search jobs", "What it looks through."), Value: words("alder", "What's been typed."), "Show shortcut": yes(true, "A key that brings the focus here from anywhere on the page."), Shortcut: words("/", "Which key.") },
  states: { prop: "State", rest: "Rest", hover: "Hover" },
  draw: ({ Filled, State }, p) =>
    row(
      { w: 230, h: "control/md", gap: 8, pad: [0, 10, 0, 14], ...frame(State) },
      icon("search", { name: "Icon", size: 16, color: "ink-3" }),
      typed(Filled === "Yes", State, p.Value, p.Placeholder),
      Filled === "Yes" ? small("Empty it", icon("x", { name: "Cross", size: 14, color: "ink-3" })) : row({ name: "Shortcut", show: p["Show shortcut"] }, keyOf(p.Shortcut)),
    ),
});
function keyOf(said: Parameters<typeof text>[0]) {
  return { ...kbd("/"), kids: [text(said, { size: "micro", color: "ink-3" })] };
}

/** The library's own eye. Closed, the upper lid lies on the lower one, and then there are lashes. */
const eye = (open: boolean) => {
  const by = 16 / 24;
  const line = (d: string, name: string) => path(moved(d, by), { name, stroke: "ink-3", strokeW: 1.167, at: [0, 0] });
  return free(
    { name: "Eye", w: 16, h: 16 },
    line(open ? "M 2.5 12 C 4.8 7.6 8.1 5.4 12 5.4 C 15.9 5.4 19.2 7.6 21.5 12" : "M 12 18.6 L 12 21.8 M 6.4 16.9 L 4.7 19.5 M 17.6 16.9 L 19.3 19.5", open ? "Upper lid" : "Lashes"),
    line("M 2.5 12 C 4.8 16.4 8.1 18.6 12 18.6 C 15.9 18.6 19.2 16.4 21.5 12", "Lower lid"),
    open ? ellipse({ name: "Iris", w: 4, h: 4, at: [6, 6], stroke: "ink-3", strokeW: 1.167, strokeAlign: "CENTER" }) : null,
  );
};

const password = component({
  name: "Password input",
  says: "Hidden until it's asked for. The eye at its end is open while it can be read.",
  variants: { Shown: ["No", "Yes"], State: ["Rest", "Hover", "Focus", "Wrong", "Disabled"] },
  variantsSay: { Shown: "A press on the eye in a prototype shows it, and hides it again." },
  properties: { Hidden: words("••••••••", "As many dots as there are letters."), Value: words("dovetail", "What it says once it's shown.") },
  states: { prop: "State", rest: "Rest", hover: "Hover" },
  presses: [
    { prop: "Shown", from: "No", to: "Yes", with: "spring-fast" },
    { prop: "Shown", from: "Yes", to: "No", with: "spring-fast" },
  ],
  draw: ({ Shown, State }, p) => row({ w: 170, h: "control/md", gap: 8, pad: [0, 6, 0, 14], ...frame(State) }, typed(true, State, Shown === "Yes" ? p.Value : p.Hidden, ""), small("Show it", eye(Shown === "Yes"))),
});

const field = component({
  name: "Field",
  says: "A label, a control, and what to know about it. Whatever's typed in or chosen from stands in one.",
  variants: { Message: ["None", "Hint", "Error"] },
  variantsSay: { Message: "A hint before, an error instead. The two never stand together." },
  properties: {
    Label: words("Client", "What it's for, in a word or two."),
    "Show optional": yes(false, "Mark the few that are, not the many that aren't."),
    Optional: words("optional", "The word for it."),
    "Show aside": yes(false, "Something at the end of the label's line: a count, a link."),
    Aside: words("12 of 80", "What it says."),
    Hint: words("On the tag tied to the timber.", "Worth reading before typing."),
    Error: words("There's no job 0199. The last one is 0142.", "What's wrong and what to do, without blaming."),
  },
  draw: ({ Message }, p) =>
    column(
      { w: 280, gap: 6 },
      row({ name: "Head", w: "fill", minH: 20, gap: 6 }, text(p.Label, { size: "small", weight: "control", color: "ink-2" }), text(p.Optional, { size: "caption", color: "ink-3", show: p["Show optional"] }), spring(), text(p.Aside, { size: "caption", color: "ink-3", show: p["Show aside"] })),
      slot("Control", { w: "fill", says: "The control itself: an input, a text area, a select." }, use("Input", { ...(Message === "Error" ? { State: "Wrong", Filled: "Yes" } : {}) }, { name: "Input", w: "fill" })),
      Message === "Hint" ? text(p.Hint, { size: "caption", color: "ink-3", w: "fill" }) : null,
      Message === "Error" ? row({ name: "What's wrong", w: "fill", gap: 6, align: "start" }, row({ name: "Mark", h: 18 }, icon("circle-exclamation-point", { name: "Icon", size: 14, color: "bad" })), text(p.Error, { size: "caption", color: "bad", w: "fill" })) : null,
    ),
});

type Props = Record<string, string | boolean>;
/** A field with a control in it, as it's used. */
const filled = (Label: string, props: Props, control: Props = {}, of = "Input") => use("Field", { Label, ...props }, { name: Label, w: "fill", fill: { Control: [use(of, control, { name: of, w: "fill" })] } });
const said = (Value: string, more: Props = {}) => ({ Filled: "Yes", Value, ...more });

/** A new job, half written, with one thing to put right. */
const form = () =>
  column(
    { name: "A new job", w: 520, depth: "card" },
    column({ name: "Head", w: "fill", pad: [20, 24, 4, 24] }, text("New job", { size: "heading" }), text("It gets its number once it's saved.", { size: "small", color: "ink-3" })),
    column(
      { name: "Fields", w: "fill", pad: [16, 24, 24, 24], gap: 16 },
      filled("What is it?", {}, said("Alder dining table")),
      row({ name: "Client and price", w: "fill", gap: 16, align: "start" }, filled("Client", {}, said("Pilar Soto")), filled("Price", {}, said("2,480.00", { "Show currency": true }))),
      filled("Size", { Message: "Error", Error: "That's 22 metres. Did you mean 2200?" }, said("22000", { State: "Wrong", "Show suffix": true })),
      filled("Note for the shop", { "Show optional": true, Message: "Hint", Hint: "Only the workshop sees this." }, said("Knot on the left end: keep it.\nThe client chose this board for it."), "Text area"),
    ),
    row({ name: "Actions", w: "fill", pad: [12, 24], gap: 8, fill: "surface-2", stroke: "line", strokeW: [1, 0, 0, 0] }, spring(), use("Button", { Label: "Cancel", Variant: "Ghost" }), use("Button", { Label: "Save job", Variant: "Primary" })),
  );

const signIn = () =>
  column(
    { name: "Signing in", w: 360, gap: 20 },
    column({ name: "Words", w: "fill", gap: 4 }, text("Good morning", { size: "display", w: "fill" }), text("The workshop opens in ten minutes.", { color: "ink-2", w: "fill" })),
    column({ name: "Fields", w: "fill", gap: 16 }, filled("Email", {}, said("ines@example.com", { "Show prefix": true })), filled("Password", { "Show aside": true, Aside: "Forgotten it?" }, { State: "Focus" }, "Password input")),
    use("Button", { Label: "Sign in", Variant: "Primary", Size: "Large" }, { name: "Sign in", w: "fill" }),
  );

const jobs = () =>
  column(
    { name: "Looking for a job", w: 520, depth: "card", pad: [16, 16, 8, 16], gap: 8 },
    use("Search input", { Filled: "Yes", Value: "alder", State: "Focus" }, { name: "Search", w: "fill" }),
    column(
      { name: "Found", w: "fill" },
      ...([["Alder dining table", "JOB-0142 · Pilar Soto", "Friday"], ["Alder shelf, three boards", "JOB-0131 · Harbour School", "Delivered"]] as const).map(([what, who, when]) =>
        row({ name: what, w: "fill", gap: 12, pad: [10, 8] }, column({ name: "Words", w: "fill" }, text([{ text: "Alder", weight: "title" }, what.slice(5)], { w: "fill" }), text(who, { size: "small", color: "ink-3", w: "fill" })), text(when, { size: "small", color: "ink-3" })),
      ),
    ),
  );

export default family({
  slug: "input",
  components: [input, field, area, search, password],
  docs: {
    hero: { draw: () => use("Field", { Label: "What is it?", Message: "None" }, { w: 250, fill: { Control: [use("Input", said("Alder dining table", { State: "Focus" }), { w: "fill" })] } }), zoom: 3.4, says: "A field that's being typed in. Its line turns to the accent, with a soft halo of three pixels." },
    use: ["Words, numbers and money that someone types", "Several lines, where there's more to say", "Narrowing what's on screen, with a key of its own"],
    instead: ["One from a list they can't know by heart is a select", "A small number that goes up and down is a stepper", "A date is a date input, that reads it as people write it", "A short code is a PIN input"],
    anatomy: {
      draw: () => use("Field", { Label: "Size", Message: "Hint", Hint: "The longest side." }, { w: 250, fill: { Control: [use("Input", said("2200", { "Show suffix": true }), { name: "Input", w: "fill" })] } }),
      zoom: 2.4,
      parts: [
        { layer: "Label", name: "Label", says: "What it's for. Always there: a placeholder goes as soon as it's needed.", side: "left" },
        { layer: "Input", name: "Outline", says: "A line of 3 to 1 against the page, inside the box, and no shadow. What's typed in is never raised.", side: "right" },
        { layer: "Value", name: "Value", says: "14 pixels, and 16 under a finger, or an iPhone zooms the page.", side: "left" },
        { layer: "Suffix", name: "Suffix", says: "A unit. The whole field is the target, so pressing it lands in the text.", side: "bottom" },
        { layer: "Hint", name: "Hint or error", says: "Worth reading before typing. An error takes its place.", side: "left" },
      ],
    },
    measures: [
      { name: "Input", draw: () => use("Input", said("2200", { "Show suffix": true }), { w: 150 }), zoom: 3, notes: ["Its line is inside the box and takes one more on each side. So one stands level with a button of the same size."] },
      { name: "Text area", draw: () => use("Text area", { Filled: "Yes" }, { w: 250 }), zoom: 1.8, notes: ["Four lines tall isn't a pill any more, so its corners are 16. It's never less than 78."] },
    ],
    looks: () => column({ name: "Fields", w: 300, gap: 16 }, filled("Client", {}, {}), filled("Job number", { Message: "Error" }, said("JOB-0199", { State: "Wrong" })), use("Search input", {}, { w: "fill" }), filled("Workshop", {}, said("North shed", { State: "Disabled" }))),
    motion: [
      { what: "The focus arrives", time: "duration-press", ease: "ease-out", how: "The line and its halo take the accent. The field stays where it is." },
      { what: "An error takes the hint's place", time: "duration-enter", ease: "ease-out", how: "One goes as the other comes, and what's under the field makes room." },
      { what: "The eye opens", time: "duration-spring-fast", ease: "spring", how: "The upper lid comes up off the lower one. The caret stays where it was." },
    ],
    advice: [
      { do: () => column({ name: "Yes", w: 260 }, filled("Job number", { Message: "Hint" }, { Placeholder: "JOB-0142" })), dont: () => column({ name: "No", w: 260 }, use("Input", { Placeholder: "Job number (on the tag)" }, { w: "fill" })), why: ["The label stays while they type.", "Gone at the first letter, and with it what the field was for."] },
      { do: () => column({ name: "Yes", w: 260 }, filled("Job number", { Message: "Error" }, said("JOB-0199", { State: "Wrong" }))), dont: () => column({ name: "No", w: 260 }, filled("Job number", { Message: "Error", Error: "Invalid value" }, said("JOB-0199", { State: "Wrong" }))), why: ["What's wrong, and what to do.", "They knew that. Which values are valid?"] },
      { do: () => row({ name: "Yes", gap: 8 }, use("Input", said("Pilar Soto"), { w: 170 }), use("Button", { Label: "Add" })), dont: () => row({ name: "No", gap: 8 }, row({ name: "Raised", w: 170, h: "control/md", pad: [0, 14], depth: "raised" }, text("Pilar Soto", { size: "field/text" })), use("Button", { Label: "Add" })), why: ["Typing is flat and pressing is raised. The same height, so they stand level.", "Which one opens a keyboard?"] },
    ],
    scenes: [
      { name: "A new job", says: "Labels over the fields, the unit and the currency inside them, and one error that says what it thinks was meant.", draw: form },
      { name: "Signing in", says: "Two fields and a button as wide as they are. The second is being typed in.", draw: signIn },
      { name: "Looking for something", says: "What was typed is picked out of what was found.", draw: jobs },
    ],
    keys: [["Tab", "Goes to the next field"], ["Esc", "Empties a search"], ["/", "Goes to the search from anywhere, where that's its key"]],
    access: ["The label is tied to the control, so pressing the one lands in the other, and it's read before it.", "A hint is read after the label. An error is said as it appears, and says so with a mark as well as a colour.", "Under a finger every field is 44 pixels tall, whatever its size here."],
    code: {
      react: '<Field label="Size" hint="The longest side.">\n  <Input inputMode="decimal" suffix="mm" />\n</Field>',
      element: '<bisel-field label="Size" hint="The longest side.">\n  <bisel-input inputmode="decimal" suffix="mm"></bisel-input>\n</bisel-field>',
      native: '<Field label="Size" hint="The longest side.">\n  <Input keyboardType="decimal-pad" suffix="mm" />\n</Field>',
    },
  },
});
