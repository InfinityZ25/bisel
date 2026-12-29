/* The sample sites: small finished things made only of Bisel, each with its own accent, shape and data. */
import type { Theme } from "@bisel/react";

export type Sample = {
  slug: string;
  /** What it calls itself. */
  name: string;
  /** What it is, in two or three words. */
  kind: string;
  /** One line for the index and the page's description. */
  about: string;
  /** What it changes from the original. */
  look: Partial<Theme>;
  /** The part of the address its picture is taken at, when it isn't the start: "#jobs". */
  picture?: string;
};

export const samples: Sample[] = [
  { slug: "workshop", name: "Holt & Kane", kind: "Joinery workshop", about: "Jobs on a board, a calendar and the records behind them.", look: { hue: 50, chroma: 0.1, shape: "pill" }, picture: "#jobs" },
  { slug: "studio", name: "Sixteen", kind: "Drum machine", about: "Sixteen steps, eight sounds and a mixing desk you can hear.", look: { hue: 32, chroma: 0.14, shape: "square" } },
  { slug: "shop", name: "Candil", kind: "Lamp shop", about: "Build a lamp, light it by its cord, and have it sent.", look: { hue: 80, chroma: 0.09, shape: "soft" } },
  { slug: "home", name: "Nido", kind: "Smart home", about: "A flat seen from above: its lamps, blinds and heating, and the sun going round it.", look: { hue: 168, chroma: 0.08, shape: "pill" } },
  { slug: "money", name: "Tern", kind: "Bank", about: "A balance you read by hand, money you hold to send, and a card that turns over and freezes.", look: { hue: 300, chroma: 0.13, shape: "pill" } },
  { slug: "trains", name: "Meridian", kind: "Train tickets", about: "Find a train, choose a seat, and get a boarding pass.", look: { hue: 355, chroma: 0.14, shape: "soft" } },
  { slug: "inbox", name: "Postroom", kind: "Shared inbox", about: "Three people, one inbox, every key you’d expect, and an undo that puts things back where they were.", look: { hue: 235, chroma: 0.12, shape: "soft" } },
  { slug: "consola", name: "Consola", kind: "Games console", about: "Every sample here as a cartridge. Say who you are, take one off the shelf, and push it in.", look: { hue: 212, chroma: 0.09, shape: "pill", round: 1.4, shine: 1.5, shadow: 1.25, cast: "deep", glow: 0.75, motion: "fluid", sun: -0.25, paper: "own" }, picture: "#shelf" },
  { slug: "volta", name: "Volta", kind: "Electric car", about: "The speed standing on the road, a pedal to hold, a stop to charge, and the same car in your pocket.", look: { hue: 128, chroma: 0.1, tint: 1.75, light: 1.25, dark: 0.5, shape: "soft", round: 1.2, sun: -0.5, glow: 0.75 }, picture: "#road" },
  { slug: "forge", name: "Forge", kind: "Weight training", about: "A bar you load by throwing plates at it, a plan that gives when you do, and iron that glows when a record falls.", look: { hue: 48, chroma: 0.14, highlight: 0, third: 0, tint: 0.5, light: 1.25, shape: "soft", round: 0.8, line: 1.2, shine: 1.5, shadow: 1.5, cast: "deep", sun: -0.5, glow: 0.5 }, picture: "#record" },
  { slug: "cumulus", name: "Cumulus", kind: "Weather", about: "A window over one of eight towns. Pull on the next two days and watch the light, the shadows and the rain arrive.", look: { hue: 255, chroma: 0.08, highlight: 160, third: 330, tint: 1.5, shape: "pill", motion: "fluid" }, picture: "#dawn" },
  { slug: "gavel", name: "Gavel", kind: "Auction house", about: "Six lots, eight rivals and one hammer. Raise your paddle with your thumb, and mind what you promised yourself.", look: { hue: 20, chroma: 0.12, highlight: 60, tint: 1.5, light: 1.5, shape: "soft", round: 0.8, line: 1.1, shine: 1.25, shadow: 1.25, cast: "long", sun: 0.75 }, picture: "#sold" },
  { slug: "nocturne", name: "Nocturne", kind: "Cinema at home", about: "Twenty-four films nobody made. Take a poster off the wall, and it opens, the lights go down, and it falls on the seats.", look: { hue: 280, chroma: 0.08, highlight: 145, tint: 0.9, light: 1.25, dark: 0.7, round: 1.1, shine: 1.25, shadow: 1.25, cast: "deep", sun: -0.25, glow: 0.5, motion: "fluid", material: "glass" }, picture: "#watch/water?at=146" },
  { slug: "apogee", name: "Apogee", kind: "Launch control", about: "Fill it, cool it, ask the room, and lift the glass. Three small rockets, a sky that goes black when it should, and then one world after another.", look: { hue: 62, chroma: 0.13, highlight: 145, third: 50, paper: "third", tint: 1.75, light: 1.4, shape: "soft", round: 0.75, line: 1.2, shine: 1.5, shadow: 1.25, cast: "long", sun: -0.6, glow: 0.4 }, picture: "#ascent" },
  { slug: "embers", name: "Embers", kind: "Card game", about: "One coal, nine nights, and a hand of cards to keep it lit. When it burns low, so does the room.", look: { hue: 44, chroma: 0.14, highlight: 200, third: 300, paper: "highlight", tint: 1.5, dark: 0.75, shape: "soft", round: 0.8, cast: "soft", sun: 0, glow: 0.4, motion: "fluid" }, picture: "#the-long-night" },
  { slug: "contango", name: "Contango", kind: "Trading desk", about: "Sixty things that don’t exist, traded all day by people who don’t either. Stop it, speed it up, or take hold of any minute again.", look: { hue: 88, chroma: 0.1, highlight: 60, tint: 0.75, light: 1.25, dark: 0.5, shape: "soft", round: 0.8, size: "compact", shine: 1.15, sun: -0.25, glow: 0.35 }, picture: "#floor" },
  { slug: "detent", name: "Detent", kind: "Working machines", about: "A watch, a gear and a ball on six legs. Take hold of them, slow them down or take them apart, and see why they work.", look: { hue: 12, chroma: 0.16, tint: 0.75, light: 1.25, shape: "soft", round: 0.9, line: 1.1, shine: 1.5, shadow: 1.25, cast: "deep", sun: -0.5, glow: 0.4 }, picture: "#watch" },
  { slug: "miasma", name: "Miasma", kind: "Outbreak desk", about: "Two thousand are ill after a festival, and there’s one order to sign. Eight charts of the same people, and each filters the others.", look: { hue: 112, chroma: 0.11, highlight: 300, third: 85, tint: 1.25, light: 1.25, shape: "soft", round: 0.9, size: "compact", shine: 1.15, cast: "soft", sun: -0.25 }, picture: "#nine" },
];

/** The first seven are small sites. Everything after them is an application, and turned up. */
export const small = samples.slice(0, 7);
export const applications = samples.slice(7);
