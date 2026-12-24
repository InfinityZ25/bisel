/* The sample sites: small finished things made only of Bisel, each with its own accent, shape and data. */
export type Look = {
  hue: number;
  chroma: number;
  /** The one radius a theme changes: 999px pill, 10px soft, 5px square. */
  radius: "999px" | "10px" | "5px";
};
export type Sample = {
  slug: string;
  /** What it calls itself. */
  name: string;
  /** What it is, in two or three words. */
  kind: string;
  /** One line for the index and the page's description. */
  about: string;
  look: Look;
  /** The part of the address its picture is taken at, when it isn't the start: "#jobs". */
  picture?: string;
};

export const samples: Sample[] = [
  { slug: "workshop", name: "Holt & Kane", kind: "Joinery workshop", about: "Jobs on a board, a calendar and the records behind them.", look: { hue: 50, chroma: 0.1, radius: "999px" }, picture: "#jobs" },
  { slug: "studio", name: "Sixteen", kind: "Drum machine", about: "Sixteen steps, eight sounds and a mixing desk you can hear.", look: { hue: 32, chroma: 0.14, radius: "5px" } },
  { slug: "shop", name: "Candil", kind: "Lamp shop", about: "Build a lamp, light it by its cord, and have it sent.", look: { hue: 80, chroma: 0.09, radius: "10px" } },
  { slug: "home", name: "Nido", kind: "Smart home", about: "A flat seen from above: its lamps, blinds and heating, and the sun going round it.", look: { hue: 168, chroma: 0.08, radius: "999px" } },
  { slug: "money", name: "Tern", kind: "Bank", about: "A balance you read by hand, money you hold to send, and a card that turns over and freezes.", look: { hue: 300, chroma: 0.13, radius: "999px" } },
  { slug: "trains", name: "Meridian", kind: "Train tickets", about: "Find a train, choose a seat, and get a boarding pass.", look: { hue: 355, chroma: 0.14, radius: "10px" } },
  { slug: "inbox", name: "Postroom", kind: "Shared inbox", about: "Three people, one inbox, every key you’d expect, and an undo that puts things back where they were.", look: { hue: 235, chroma: 0.12, radius: "10px" } },
];
