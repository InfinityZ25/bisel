import { component, family, words } from "../kit/define.ts";
import { column, row, text, use } from "../kit/el.ts";

const kbd = component({
  name: "Keyboard key",
  says: "A key as it appears on the keyboard.",
  properties: { Key: words("Enter", "The letter, symbol or name on the key.") },
  draw: (_, p) => row({ h: 20, minW: 20, pad: [0, 4], justify: "center", fill: "surface-2", stroke: "line-strong", strokeCounts: true, radius: "mark", shadows: [{ y: 1, colour: "line-strong" }] }, text(p.Key, { size: "micro", weight: "control", color: "ink-3" })),
});
const key = (Key: string) => use("Keyboard key", { Key }, { name: Key });
const shortcut = (action: string, ...keys: string[]) =>
  row({ name: action, w: "fill", gap: 6 }, text(action, { w: "fill" }), ...keys.map(key));

export default family({
  slug: "kbd",
  components: [kbd],
  docs: {
    hero: { draw: () => key("K"), zoom: 9 },
    use: ["A shortcut beside the action it runs", "The key to press in a set of instructions"],
    instead: ["Use a button for an action someone can tap"],
    anatomy: { draw: () => key("Enter"), zoom: 6, parts: [{ layer: "Key", name: "Key", says: "The legend stays centred as the key grows to fit it." }] },
    measures: [{ name: "Key", draw: () => key("Enter"), notes: ["A single letter takes at least 20 pixels. The lower edge adds one pixel of shadow."] }],
    looks: () => row({ gap: 6 }, key("Ctrl"), key("K")),
    advice: [{ do: () => row({ gap: 6 }, key("Shift"), key("N")), dont: () => key("Shift + N"), why: ["Give each key its own edge.", "One long key looks like a label."] }],
    scenes: [
      { name: "A command menu", says: "The shortcuts line up on the right.", draw: () => column({ name: "Commands", w: 280, gap: 14, depth: "floating", pad: 16 }, shortcut("New job", "Shift", "N"), shortcut("Find a job", "/"), shortcut("Close", "Esc")) },
      { name: "Search results", says: "Keep the instructions beside the list they refer to.", draw: () => row({ gap: 6 }, key("↑"), key("↓"), text("to move"), key("Enter"), text("to open")) },
    ],
    access: ["Keep the action in words. A shortcut is another way to reach it.", "For a symbol, give the key a name that can be read aloud."],
    code: { react: "<Kbd>Enter</Kbd>", element: "<bisel-kbd>Enter</bisel-kbd>", native: "Use a Text label for a hardware shortcut." },
  },
});
