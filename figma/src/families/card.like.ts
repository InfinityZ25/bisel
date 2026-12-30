import { type El, column, text, use } from "../kit/el.ts";

const fact = (Name: string, Value: string, Place = "Middle") => use("Fact", { Name, Value, Place }, { name: Name, w: "fill" });
export const like: Record<string, () => El> = {
  basic: () => use("Card", { Footer: "Yes" }, { w: 448, fill: { Content: [column({ w: "fill" }, fact("Status", "Waiting for timber", "First"), fact("Size", "2200 × 950 mm"), fact("Promised for", "19 February"), fact("Deposit", "–", "Last"))] } }),
  nested: () =>
    use("Well", { Flow: "Row" }, { fill: { Cards: [["Cut", "Top and legs, from the two wide boards."], ["Glue", "Overnight, in the warm room."]].map(([Title, words]) => use("Card", { Title: Title!, "Show description": false, "Show action": false }, { name: Title!, w: 273, h: 118, fill: { Content: [text(words!, { color: "ink-2", w: "fill" })] } })) } }),
};
