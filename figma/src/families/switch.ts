import { component, family, words, yes } from "../kit/define.ts";
import { type El, column, free, rect, row, text, use } from "../kit/el.ts";

const STATES = ["Rest", "Pressed", "Focus", "Disabled"] as const;

/** The track and the thumb. 36 by 22 with 2 all round, so the thumb is 18 and has 14 to go. */
const track = (on: boolean, state: (typeof STATES)[number]): El => {
  // Held, it's four longer, towards where it would go.
  const long = state === "Pressed" ? 22 : 18;
  return free(
    {
      name: "Track",
      w: 36,
      h: 22,
      radius: "control",
      clip: true,
      fill: on ? "accent" : "groove",
      shadows: [
        { inset: true, y: 1, blur: 2, colour: "groove-shade" },
        { inset: true, spread: 1, colour: on ? "accent-edge" : "line-field" },
        ...(state === "Focus" ? [{ spread: 2, colour: "canvas" }, { spread: 4, colour: "focus" }] : []),
      ],
      ...(state === "Disabled" ? { opacity: "opacity/off" } : {}),
    },
    row({ name: "Thumb", w: long, h: 18, at: [on ? 34 - long : 2, 2], depth: "grip" }),
  );
};

const only = component({
  name: "Switch",
  says: "On or off, at once. There's no Save to press after it.",
  variants: { On: ["No", "Yes"], Place: ["Start", "End"], State: STATES },
  variantsSay: { On: "A press in a prototype takes the thumb across.", Place: "At the end in a list of settings, so they line up.", State: "Pointing at it changes nothing: there's nothing more to say. Pressed, the thumb is longer towards where it would go." },
  across: ["State"],
  properties: {
    Label: words("Photos for the client", "What's on or off, and not what a press would do."),
    "Show description": yes(true, "A second line."),
    Description: words("One at the end of each day.", "What it changes, if the label doesn't say."),
  },
  states: { prop: "State", rest: "Rest", pressed: "Pressed" },
  presses: [
    { prop: "On", from: "No", to: "Yes", with: "spring-fast" },
    { prop: "On", from: "Yes", to: "No", with: "spring-fast" },
  ],
  draw: ({ On, Place, State }, p) => {
    const words = column({ name: "Words", w: "fill", gap: 0, ...(State === "Disabled" ? { opacity: 60 } : {}) }, text(p.Label, { w: "fill" }), text(p.Description, { size: "caption", color: "ink-3", w: "fill", show: p["Show description"] }));
    const toggle = track(On === "Yes", State);
    return row({ w: 208, gap: Place === "End" ? 16 : 10, align: "start" }, ...(Place === "End" ? [words, toggle] : [toggle, words]));
  },
});

const setting = (Label: string, Description: string | null, props: Record<string, string> = {}) => use("Switch", { Place: "End", Label, "Show description": !!Description, ...(Description ? { Description } : {}), ...props }, { name: Label, w: "fill" });

/** Settings as they're met: three of them, one that's somebody else's to decide. */
const settings = () =>
  column(
    { name: "Settings", w: 448, depth: "card" },
    column({ name: "Head", w: "fill", pad: [16, 20, 12, 20], gap: 0 }, text("What clients see", { size: "title" }), text("It changes as you press. There's nothing to save.", { size: "small", color: "ink-3", w: "fill" })),
    column({ name: "List", w: "fill", pad: [4, 20, 20, 20], gap: 16 }, setting("Photos for the client", "One at the end of each day.", { On: "Yes" }), setting("Show prices with tax", null), setting("Let them ask for changes", "Until the first cut.", { On: "Yes" }), setting("Two-step sign in", "Your administrator decides this one.", { State: "Disabled" })),
  );

const phone = () =>
  column(
    { name: "A phone", w: 320, radius: 32, fill: "canvas", stroke: "line-strong", pad: [24, 16, 32, 16], gap: 16, clip: true },
    text("Night in the workshop", { size: "heading", w: "fill" }),
    column({ name: "Machines", w: "fill", depth: "card", pad: [16, 16], gap: 16 }, setting("Dust extraction", "Runs until nine.", { On: "Yes" }), rect({ name: "Line", w: "fill", h: 1, fill: "line" }), setting("Glue press heating", "38 degrees now.", { On: "Yes" }), rect({ name: "Line 2", w: "fill", h: 1, fill: "line" }), setting("Lights in the yard", null)),
    text("A card holds what belongs together. The switches line up at its end.", { size: "caption", color: "ink-3", w: "fill" }),
  );

export default family({
  slug: "switch",
  components: [only],
  docs: {
    hero: { draw: () => row({ gap: 14, name: "Two of them" }, track(true, "Rest")), zoom: 9, lit: true, says: "A switch at nine times its size. On, it gives a little light." },
    use: ["A setting that's on or off, and takes effect at once", "Several of them in a list, at the end of each row"],
    instead: ["A yes or no that goes with the rest of a form is a checkbox", "A filter or a mode that's still a button is a toggle button", "Something that must never happen by accident is a guarded switch"],
    anatomy: {
      draw: () => use("Switch", { On: "Yes" }),
      zoom: 2.6,
      parts: [
        { layer: "Track", name: "Track", says: "A groove with a shade under its upper lip. It takes its colour as the thumb crosses.", side: "top" },
        { layer: "Thumb", name: "Thumb", says: "What a hand takes. Always light, whatever the page." },
        { layer: "Label", name: "Label", says: "What's on or off. Pressing the words works as well.", side: "top" },
        { layer: "Description", name: "Description", says: "What it changes, if that isn't plain." },
      ],
    },
    measures: [
      { name: "The switch", draw: () => track(false, "Rest"), zoom: 7, notes: ["The thumb is 18, with 2 round it, and goes 14. Under a finger the whole row is 44 tall."] },
      { name: "With words", draw: () => use("Switch"), zoom: 2 },
    ],
    looks: () => column({ name: "Switches", w: 300, gap: 16 }, setting("Photos for the client", "One at the end of each day.", { On: "Yes" }), setting("Show prices with tax", null), setting("Two-step sign in", "Your administrator decides this one.", { State: "Disabled" })),
    motion: [
      { what: "Going across", time: "duration-spring-fast", ease: "spring", how: "The thumb goes on a spring that settles, and the track takes its colour with it, step for step." },
      { what: "Held", time: "duration-press", ease: "ease-out", how: "The thumb grows four pixels towards where it would go." },
      { what: "Taken across by hand", time: "duration-spring-fast", ease: "spring", how: "It's where the finger is. Let go on the way, it goes on to the side it was heading for." },
    ],
    advice: [
      { do: () => column({ name: "Yes", w: 300 }, setting("Show prices with tax", null, { On: "Yes" })), dont: () => column({ name: "No", w: 300 }, setting("Hide prices with tax", null)), why: ["On means there's more of something. Everyone can tell what this does.", "Off to see them? Nobody should have to work that out."] },
      { do: () => column({ name: "Yes", w: 300, gap: 16 }, setting("Email", null, { On: "Yes" }), setting("Text messages", null)), dont: () => column({ name: "No", w: 300, gap: 16 }, use("Switch", { Label: "Email: on", "Show description": false, On: "Yes" }, { name: "Email", w: "fill" }), row({ name: "Save it", w: "fill", justify: "end" }, use("Button", { Label: "Save", Size: "Small" }))), why: ["It takes effect at once.", "If it has to be saved it's a checkbox. And the switch says whether it's on: the words needn't."] },
    ],
    scenes: [
      { name: "Settings", says: "At the end of each row, where they line up. The one that's off for good says who decides it.", draw: settings },
      { name: "On a phone", says: "A few machines in one card. Each row is one large thing to press.", draw: phone },
    ],
    keys: [["Space", "Turns it on and off. Nothing moves: from the keyboard it's simply there"], ["Tab", "Goes on to the next"]],
    access: ["It says it's a switch, its name, and whether it's on.", "It's told by where the thumb is as well as by its colour.", "The words are part of it: pressing them turns it too."],
    code: {
      react: '<Switch label="Photos for the client" description="One at the end of each day."\n  end defaultChecked onCheckedChange={save} />',
      element: '<bisel-switch end checked>\n  Photos for the client\n</bisel-switch>',
      native: '<Switch label="Photos for the client" checked={photos} onCheckedChange={setPhotos} />',
    },
  },
});
