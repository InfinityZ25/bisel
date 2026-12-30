import { component, family, words } from "../kit/define.ts";
import { column, row, text, use } from "../kit/el.ts";

const kbd = component({
  name: "Keyboard key",
  says: "A key, as it's written on a keyboard.",
  properties: { Key: words("Enter", "What's on it.") },
  draw: (_, p) => row({ h: 20, minW: 20, pad: [0, 6], justify: "center", depth: "raised", radius: "mark" }, text(p.Key, { size: "micro", weight: "control", color: "ink-2" })),
});
const key = (Key: string) => use("Keyboard key", { Key });
export default family({
  slug: "kbd",
  components: [kbd],
  docs: {
    hero: { draw: () => key("K") },
    use: ["A shortcut, beside what it does"], instead: ["Something to press is a button"],
    anatomy: { draw: () => key("Enter"), parts: [{ layer: "Key", name: "Key", says: "What's on it." }] },
    measures: [{ name: "Key", draw: () => key("Enter") }],
    looks: () => row({ gap: 8 }, key("Ctrl"), key("K")),
    advice: [{ do: () => key("Enter"), dont: () => key("RETURN"), why: ["As it's written on the key.", "Nobody's key says that."] }],
    scenes: [{ name: "A", says: "a", draw: () => column({ w: 200, gap: 8 }, key("A"), use("Badge", { Label: "New", Tone: "Good" }), use("Badge", { Colour: "New" }), use("Badgw")) }],
    access: ["Read as a key."],
    code: { react: "<Kbd>Enter</Kbd>", element: "<bisel-kbd>Enter</bisel-kbd>", native: "<Kbd>Enter</Kbd>" },
  },
});
