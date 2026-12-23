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
];
