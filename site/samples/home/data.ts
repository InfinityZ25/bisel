/* One family, one flat, one Thursday in October. All of it is made up. */
import { lamps, type LampId, type RoomId } from "./flat.js";

export type LampState = { level: number; /** What it goes back to when it's switched on. */ last: number; warmth: number };
/** Everything a scene remembers. */
export type Home = {
  lamps: Record<LampId, LampState>;
  /** How far down each blind is, from 0 to 100. */
  blinds: Record<RoomId, number>;
  /** The temperature each room should have. */
  wanted: Record<RoomId, number>;
  playing: boolean;
};

/** Only the lamps that are on are written down, as brightness and warmth. */
const lit = (on: Partial<Record<LampId, [number, number]>>): Record<LampId, LampState> =>
  Object.fromEntries(lamps.map(({ id }) => {
    const [level, warmth] = on[id] ?? [0, usual[id][1]];
    return [id, { level, last: level || usual[id][0], warmth }];
  })) as Record<LampId, LampState>;
const usual: Record<LampId, [number, number]> = {
  ceiling: [80, 3000], reading: [65, 2500], shelf: [50, 2700], table: [75, 2700], worktop: [80, 3800], hall: [60, 2900],
  mirror: [85, 3800], bedroom: [70, 2900], vera: [45, 2300], jonas: [45, 2300], play: [80, 3300], moon: [22, 2100], string: [70, 2400],
};
const temperatures = (living: number, bedroom: number, kitchen: number, child: number, bath: number): Record<RoomId, number> => ({ living, bedroom, kitchen, child, bath, hall: 18, balcony: 14 });
const down = (living: number, bedroom: number, kitchen: number, child: number): Record<RoomId, number> => ({ living, bedroom, kitchen, child, bath: 0, hall: 0, balcony: 0 });

export type Scene = { id: string; name: string; home: Home; /** The hour of its picture. */ minute: number; /** Made here, so it can be taken away again. */ own?: boolean };
export const scenes: Scene[] = [
  {
    id: "morning",
    name: "Morning",
    minute: 8 * 60 + 30,
    home: { lamps: lit({ worktop: [85, 4200], table: [40, 3200], mirror: [90, 4200], hall: [45, 3400] }), blinds: down(0, 15, 0, 0), wanted: temperatures(21, 19, 20.5, 21, 22.5), playing: true },
  },
  {
    id: "out",
    name: "Out",
    minute: 13 * 60,
    home: { lamps: lit({ hall: [18, 2700] }), blinds: down(45, 60, 30, 60), wanted: temperatures(17, 16, 17, 17, 18), playing: false },
  },
  {
    id: "film",
    name: "Film",
    minute: 22 * 60,
    home: { lamps: lit({ shelf: [38, 2200], reading: [18, 2100], hall: [20, 2400], moon: [22, 2100] }), blinds: down(100, 60, 50, 100), wanted: temperatures(21.5, 18.5, 19, 20, 20), playing: false },
  },
  {
    id: "night",
    name: "Night",
    minute: 23 * 60,
    home: { lamps: lit({ vera: [30, 2200], jonas: [30, 2200], moon: [22, 2100], hall: [8, 2200] }), blinds: down(100, 100, 40, 100), wanted: temperatures(18, 17.5, 18, 19, 19), playing: false },
  },
];

/** How the flat is when the page opens: a morning in the light, an evening in the dark. */
export type Opening = { now: number; home: Home; temperatures: Record<RoomId, number>; people: string[]; outside: number };
export const morning: Opening = {
  now: 9 * 60 + 40,
  home: { lamps: lit({ worktop: [85, 4200], table: [40, 3200], mirror: [70, 3800], hall: [60, 3000], shelf: [40, 2700] }), blinds: down(0, 25, 0, 0), wanted: temperatures(21, 19, 20.5, 21, 22.5), playing: true },
  temperatures: { ...temperatures(20.4, 19.2, 20.6, 20.7, 21.6), balcony: 11 },
  people: ["Vera", "Lia"],
  outside: 11,
};
export const evening: Opening = {
  now: 20 * 60 + 20,
  home: { lamps: lit({ reading: [80, 2400], shelf: [60, 2600], ceiling: [30, 2700], table: [85, 2700], worktop: [45, 3000], hall: [40, 2700], vera: [60, 2300], moon: [70, 2100], string: [80, 2400] }), blinds: down(0, 35, 0, 85), wanted: temperatures(21.5, 18.5, 20, 20.5, 21), playing: true },
  temperatures: { ...temperatures(21, 18.6, 20.4, 20.6, 20.2), balcony: 8 },
  people: ["Vera", "Jonas", "Lia"],
  outside: 8,
};
export const VISITOR = "Elsa";

/** Kilowatt hours, every two hours from midnight: what's always on, the heating, and the rest. */
const used = [0.3, 0.3, 0.4, 1.5, 1.1, 0.5, 0.8, 0.5, 0.6, 1.3, 1.2, 0.5];
export const energy = (now: number) => used.map((amount, index) => ({ label: `${String(index * 2).padStart(2, "0")}`, values: [index * 120 + 120 <= now ? amount : index * 120 < now ? Math.round(amount * ((now - index * 120) / 120) * 10) / 10 : null] }));
/** The fridge, the router and the things that never sleep. */
export const ALWAYS_ON = 86;
export const HEATING = 240;

export type Track = { title: string; by: string; seconds: number; hue: number };
export const tracks: Track[] = [
  { title: "Slow Ferry", by: "Hollis Vane", seconds: 222, hue: 210 },
  { title: "Salt on the Window", by: "The Long Afternoon", seconds: 187, hue: 32 },
  { title: "Paper Boats", by: "Mirela Osk", seconds: 254, hue: 340 },
  { title: "Kitchen Light", by: "Hollis Vane", seconds: 201, hue: 78 },
];

export const sameHome = (a: Home, b: Home) =>
  a.playing === b.playing &&
  lamps.every(({ id }) => a.lamps[id].level === b.lamps[id].level && (!a.lamps[id].level || a.lamps[id].warmth === b.lamps[id].warmth)) &&
  (Object.keys(a.blinds) as RoomId[]).every((room) => a.blinds[room] === b.blinds[room] && a.wanted[room] === b.wanted[room]);
