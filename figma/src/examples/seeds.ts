import { pair } from "../examples.ts";
import { column, ellipse, free, icon, path, rect, row, spring, text, use } from "../kit/el.ts";

const packets = [
  { crop: "Beetroot", variety: "Plum Lantern", seeds: 75, pence: 320, colour: "purple" },
  { crop: "Carrot", variety: "Little Torch", seeds: 180, pence: 285, colour: "orange" },
  { crop: "Tomato", variety: "June Marble", seeds: 20, pence: 415, colour: "red" },
] as const;
type Packet = (typeof packets)[number];
const postage = 180;
const total = packets.reduce((sum, packet) => sum + packet.pence, 0);
const price = (pence: number) => `£${(pence / 100).toFixed(2)}`;

/** Each packet is a small, editable block print. The paper shows through the cuts. */
function packet({ crop, colour }: Packet) {
  const paper = `tag-${colour}`;
  const ink = `${paper}-ink`;
  const plant = "tag-green-ink";
  const art = crop === "Tomato"
    ? [
        ellipse({ name: "Fruit", at: [11, 25], w: 42, h: 36, fill: ink }),
        path("M 16 22 L 29 26 L 33 15 L 36 26 L 49 23 L 38 31 L 42 39 L 32 33 L 23 38 L 27 30 Z", { name: "Calyx", fill: plant }),
        path("M 16 43 Q 16 51 24 55", { name: "Light", stroke: paper, strokeW: 2 }),
      ]
    : [
        path("M 32 32 Q 12 31 12 17 Q 26 16 32 32 M 32 32 Q 20 17 33 10 Q 40 18 32 32 M 32 32 Q 37 15 51 16 Q 47 30 32 32 Z", { name: "Leaves", fill: plant }),
        crop === "Carrot"
          ? path("M 31 64 Q 17 43 19 35 C 20 28 44 27 45 35 Q 46 45 31 64 Z", { name: "Carrot", fill: ink })
          : path("M 31 64 C 32 54 14 55 14 40 C 14 28 27 29 32 31 C 40 27 50 31 50 40 C 50 55 36 54 31 64 Z", { name: "Beetroot", fill: ink }),
        path("M 18 38 L 28 38 M 39 42 L 47 42 M 21 46 L 30 46 M 35 50 L 40 50", { name: "Cuts", stroke: paper, strokeW: 2 }),
      ];
  return free(
    { name: `${crop} packet`, w: 64, h: 76, radius: "mark", fill: paper, clip: true },
    rect({ name: "Fold", w: 64, h: 6, fill: ink, opacity: 14 }),
    ...art,
    rect({ name: "Seal", w: 64, h: 6, at: [0, 70], fill: ink, opacity: 14 }),
  );
}

const item = (entry: Packet) =>
  row(
    { name: entry.crop, w: "fill", gap: 16 },
    packet(entry),
    column(
      { name: "Variety", w: "fill", gap: 2 },
      text(entry.variety, { weight: "title" }),
      text(entry.crop, { color: "ink-2" }),
      text(`${entry.seeds} seeds`, { size: "caption", color: "ink-3" }),
    ),
    text(price(entry.pence), { figures: true }),
  );

const summary = () =>
  column(
    { name: "Order summary", w: 376, depth: "card", pad: 24, gap: 20 },
    row({ name: "Basket", w: "fill" }, text("Your seeds", { size: "heading" }), spring(), use("Text link", { Label: "Edit basket" })),
    packets.map(item),
    rect({ name: "Below the packets", w: "fill", h: 1, fill: "line" }),
    column(
      { name: "Breakdown", w: "fill" },
      use("Fact", { Name: "Three packets", Value: price(total), Place: "First" }, { name: "Subtotal", w: "fill" }),
      use("Fact", { Name: "Postage", Value: price(postage), Place: "Last" }, { name: "Postage", w: "fill" }),
    ),
    row({ name: "Amount due", w: "fill" }, text("Total", { size: "title" }), spring(), text(price(total + postage), { size: "heading", figures: true })),
  );

const field = (Label: string, Value: string, error?: string) =>
  use("Field", { Label, ...(error ? { Message: "Error", Error: error } : {}) }, {
    name: Label, w: "fill",
    fill: { Control: [use("Input", { Filled: "Yes", Value, State: error ? "Wrong" : "Rest" }, { name: "Entry", w: "fill" })] },
  });

const address = () =>
  column(
    { name: "Delivery details", w: "fill", gap: 20 },
    text("Delivery", { size: "display" }),
    use("Radio group", { Label: "How would you like your seeds?", Items: "Two", Selected: "First" }, {
      name: "Delivery method", w: "fill",
      within: {
        "Option 1": { Label: `By post, ${price(postage)}`, Description: "Arrives in two to three working days." },
        "Option 2": { Label: "Collect for free", Description: "Ready from noon tomorrow at our nursery." },
      },
    }),
    column(
      { name: "Address", w: "fill", gap: 14 },
      field("Full name", "Orla Vennick"),
      field("House and street", "11 Mossbell Row"),
      row(
        { name: "Town and postcode", w: "fill", gap: 16, align: "start" },
        field("Town", "Wrenbury Fell"),
        field("Postcode", "WB4", "Add the last three characters."),
      ),
    ),
    use("Checkbox", { Label: "Save this address for next time", "Show description": false }, { name: "Keep address", w: "fill" }),
    use("Button", { Variant: "Primary", Label: "Continue to payment", Size: "Large" }, { name: "Payment", w: "fill" }),
  );

const screen = () =>
  column(
    { pad: [32, 48, 48, 48], gap: 32, fill: "canvas", radius: "well", stroke: "line-strong" },
    row(
      { name: "Shop", w: "fill", gap: 8, stroke: "line", strokeW: [0, 0, 1, 0], pad: [0, 0, 24, 0] },
      icon("sprout", { size: 24, color: "ink-2" }),
      text("Sowbell Seed House", { size: "heading" }),
      spring(),
      icon("lock", { size: 14, strong: true, color: "ink-3" }),
      text("Secure checkout", { size: "small", color: "ink-2" }),
    ),
    row({ name: "Checkout", w: "fill", align: "start", gap: 48 }, address(), summary()),
  );

export default pair({
  key: "seeds",
  name: "Three packets of seeds",
  says: "A shop checkout with one detail left to put right.",
  lesson: "The postcode field owns the message. Set its Message to None and its Input to Rest to see how the form closes up.",
  needs: ["button", "card", "checkbox", "input", "radio-group"],
  width: 960,
  screen,
});
