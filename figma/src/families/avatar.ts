import { component, family, words, yes } from "../kit/define.ts";
import { column, row, spring, text, use } from "../kit/el.ts";

const sizes = ["Medium", "Small", "Large"] as const;
const side = { Small: 24, Medium: 32, Large: 44, "Extra large": 80 };
const type = { Small: "micro", Medium: "micro", Large: "body", "Extra large": "display" };
const avatar = component({
  name: "Avatar",
  says: "Initials stand in for a portrait while it loads, or if there's no picture.",
  variants: { Size: [...sizes, "Extra large"] },
  variantsSay: { Size: "Small for a line, medium for a list, large for details and extra large for a profile." },
  properties: { Initials: words("IT", "Take the first letters of the first and last names.") },
  draw: ({ Size }, p) => row({ w: side[Size], h: side[Size], justify: "center", fill: "accent-soft", radius: "control", clip: true },
    text(p.Initials, { size: type[Size], weight: "title", color: "accent-ink" })),
});
const initials = ["IT", "SF", "MK", "JN"];
const group = component({
  name: "Avatar group",
  says: "Who shares a job, in the space of a few faces.",
  variants: { Size: sizes, People: ["Three", "Two", "Four", "More"] },
  variantsSay: { Size: "The overlap grows with the faces.", People: "More reserves the last place for the people out of view." },
  properties: { More: words("+5", "Everyone beyond the visible initials.") },
  draw: ({ Size, People }, p) => {
    const d = side[Size];
    const n = { Three: 3, Two: 2, Four: 4, More: 3 }[People];
    return row({ gap: -0.16 * d },
      initials.slice(0, n).map((Initials, i) =>
        row({ name: `Seat ${i + 1}`, radius: "control", ...(i ? { stroke: "canvas", strokeW: 2, strokeAlign: "OUTSIDE" } : {}) },
          use("Avatar", { Initials, Size }, { name: `Avatar ${i + 1}`, expose: true }))),
      People === "More" && row({ name: "Remaining", w: d, h: d, radius: "control", justify: "center", fill: "surface-3", stroke: "canvas", strokeW: 2, strokeAlign: "OUTSIDE" },
        text(p.More, { size: type[Size], weight: "title", color: "ink-2", figures: true })));
  },
});
const person = component({
  name: "Person",
  says: "A name that opens a little more about the person.",
  variants: { View: ["Name", "Compact", "Details"] },
  variantsSay: { View: "Details shows the open card. The compact trigger keeps its name for a screen reader." },
  properties: { Name: words("Iva Tern", "The full name."), "Show role": yes(true, "In the details card."), Role: words("Letterpress printer", "What this person does here.") },
  draw: ({ View }, p) => View === "Details"
    ? row({ depth: "floating", gap: 12, pad: 16, align: "start" }, use("Avatar", { Size: "Large" }, { expose: true }), column({ name: "Details" }, text(p.Name, { weight: "title" }), text(p.Role, { color: "ink-2", size: "small", show: p["Show role"] })))
    : row({ gap: 8, pad: [0, View === "Name" ? 6 : 0, 0, 0] }, use("Avatar", { Size: "Small" }, { expose: true }), View === "Name" && text(p.Name)),
});
const team = () => use("Avatar group", { People: "More" });
const details = () => use("Person", { View: "Details" });
const credit = (Name: string, Initials: string, role: string) => row({ name: Name, w: "fill", gap: 12 }, use("Person", { Name }, { within: { Avatar: { Size: "Small", Initials } } }), spring(), text(role, { color: "ink-3", size: "small" }));

export default family({
  slug: "avatar",
  components: [avatar, group, person],
  docs: {
    hero: { draw: team, zoom: 6, says: "Three names in view, with room for five more in the last circle." },
    use: ["The person responsible for a job", "A team that would take too much space to list in full"],
    instead: ["Write the full name where someone must tell two people apart", "Use an icon for a tool or an action"],
    anatomy: { draw: team, zoom: 4, parts: [
      { layer: "Avatar 1", name: "Portrait", says: "Each seat holds an editable avatar.", side: "top" },
      { layer: "Seat 2", name: "Separation", says: "A narrow gap keeps neighbouring faces apart." },
      { layer: "Remaining", name: "Rest", says: "How many people are missing from the row.", side: "top" },
    ] },
    measures: [{ name: "In a list", draw: () => use("Avatar"), zoom: 5 }, { name: "Overlapping", draw: team, zoom: 2.8, notes: ["Centres sit 84% of a diameter apart. Change the initials in the exposed instances."] }],
    looks: () => column({ gap: 20 }, team(), details()),
    motion: [{ what: "Looking closer", time: "duration-spring-fast", ease: "spring", how: "On hover, the faces move three pixels further apart from the middle." }],
    advice: [{ do: () => use("Person"), dont: () => use("Person", { View: "Compact" }), why: ["Name the person before assigning work.", "Initials on their own can belong to two people."] }],
    scenes: [
      { name: "Colophon", says: "A name and a role remain readable when there are no portraits.", draw: () => column({ w: 360, depth: "card", pad: 20, gap: 16 }, text("Made this issue", { size: "title" }), credit("Iva Tern", "IT", "Printing"), credit("Sen Fallow", "SF", "Binding"), credit("Miri Kett", "MK", "Illustration")) },
      { name: "Shared folder", says: "A compact group leaves the file name in view.", draw: () => row({ depth: "card", pad: 16, w: 420, gap: 16 }, column({ w: "fill" }, text("Book fair proofs", { weight: "control" }), text("8 people can edit", { size: "small", color: "ink-3" })), team()) },
    ],
    keys: [["Tab", "Focuses the person by name"], ["Escape", "Closes open details"]],
    access: ["An avatar beside the same written name can be decorative.", "A group reads as one image. Include every name in its description, even those beyond the count."],
    code: { react: '<Avatar name="Iva Tern" />', element: '<bisel-avatar name="Iva Tern"></bisel-avatar>', native: '<Avatar name="Iva Tern" />' },
  },
});
