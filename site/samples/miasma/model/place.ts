/* Sallow Quay: a town on an island that isn't anywhere, in the fortnight of its lantern festival. Fourteen wards, 180 places to eat and drink, and who brings them what. */
import type { AtlasArea } from "@bisel/react";

import { parishes } from "../../../demos/data/land.js";
import { seeded } from "../../../demos/data/random.js";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
/** Midnight before the first day, a Monday. */
export const START = Date.UTC(2026, 8, 7);
export const DAYS = 21;
/** It's six in the evening on the twelfth day, a Friday. */
export const NOW = START + 11 * DAY + 18 * HOUR;
export const dayOf = (at: number) => Math.floor((at - START) / DAY);

type Part = "harbour" | "middle" | "fell";
type Ward = { name: string; x: number; y: number; people: number; part: Part };
export const wards: Ward[] = ([
  ["Saltgate", 470, 470, 6_900, "harbour"], ["Quayhead", 590, 455, 5_800, "harbour"], ["Netloft", 375, 520, 5_100, "harbour"], ["Old Basin", 520, 570, 4_700, "harbour"],
  ["Tern Hill", 690, 350, 6_200, "middle"], ["Kirk Rise", 420, 370, 5_600, "middle"], ["Middle Row", 545, 345, 6_100, "middle"], ["Paddock", 290, 420, 4_300, "middle"], ["Almshouse", 700, 520, 3_900, "middle"],
  ["High Tarn", 470, 235, 2_700, "fell"], ["Crofts", 320, 285, 2_600, "fell"], ["Windrigg", 620, 215, 2_300, "fell"], ["Fell End", 385, 135, 1_500, "fell"], ["Gannet Point", 180, 330, 2_100, "fell"],
] as const).map(([name, x, y, people, part]) => ({ name, x, y, people, part }));
export const residents = wards.map(({ people }) => people);
export const everybody = residents.reduce((sum, each) => sum + each, 0);
const SEA = [[385, 10], [250, 100], [540, 90], [170, 200], [740, 130], [820, 270], [60, 300], [150, 460], [830, 430], [250, 560], [830, 580], [370, 660], [520, 690], [660, 650]] as const;
export const land: AtlasArea[] = parishes(wards.map(({ x, y }) => [x, y] as const), SEA, 11).map((outline, ward) => ({ id: wards[ward].name, name: wards[ward].name, outline }));

export const KINDS = ["Drink stalls", "Food stalls", "Taverns", "Cafés", "Bakeries", "Halls and schools", "Water"];
export const [DRINK, FOOD, TAVERN, CAFE, BAKERY, HALL, WATER] = [0, 1, 2, 3, 4, 5, 6];
export type Venue = { name: string; ward: number; kind: number; x: number; y: number; /** How many come in a day of the festival. */ people: number; /** Who brings it something, and how often in a week. */ from: { supplier: number; often: number }[] };

/** Who brings what, and to which kinds of place. */
const SUPPLIERS: [name: string, what: string, to: number[], often: number, reach: number][] = [
  ["Floe Ice House", "ice", [], 2, 0], ["Windrigg Ice", "ice", [DRINK, TAVERN], 3, 16], ["Hollin Brewery", "beer", [TAVERN], 2, 19], ["Black Anchor Ales", "beer", [TAVERN, DRINK], 2, 17], ["Marrow Cider", "cider", [TAVERN, DRINK], 1, 14],
  ["Tarn Dairy", "milk", [CAFE, BAKERY], 6, 24], ["Crofts Eggs", "eggs", [BAKERY, FOOD, CAFE], 3, 26], ["Kirk Mill", "flour", [BAKERY, FOOD], 2, 27], ["Netloft Fish", "fish", [FOOD, TAVERN], 6, 28], ["Basin Oysters", "oysters", [FOOD, TAVERN], 4, 13],
  ["Paddock Greens", "vegetables", [FOOD, TAVERN, HALL], 4, 28], ["Low Orchard", "fruit", [DRINK, CAFE], 3, 24], ["Saltgate Syrups", "syrup", [DRINK, CAFE], 1, 21], ["The Lemon Boat", "lemons", [DRINK, FOOD], 1, 20], ["Fell Mutton", "meat", [FOOD, TAVERN], 3, 22],
  ["Harbour Smokehouse", "smoked fish", [FOOD, CAFE], 2, 15], ["Rook & Daughter", "coffee", [CAFE], 1, 23], ["Quay Linen", "cloths", [TAVERN, CAFE, HALL], 1, 25], ["Osier Baskets", "cups", [DRINK], 1, 18], ["Tallow Row", "oil", [FOOD], 1, 19],
  ["Gannet Salt", "salt", [FOOD, BAKERY], 1, 17], ["Bright Herring", "pickles", [TAVERN, FOOD], 1, 14], ["Middle Row Bakehouse", "bread", [CAFE, HALL, TAVERN], 6, 25], ["Almshouse Honey", "honey", [CAFE, BAKERY], 1, 12],
];
export const FLOE = 0;
export const suppliers = SUPPLIERS.map(([name, what]) => ({ name, what }));

const FIRST = ["Brass", "Drowned", "Green", "Crooked", "Lantern", "Salt", "Quiet", "Copper", "Painted", "Long", "Blind", "Silver", "Thirsty", "Rusty", "Little", "Grey", "Broken", "Golden", "Leaning", "Merry"];
const SECOND: Record<number, string[]> = {
  [DRINK]: ["Ladle", "Cup", "Barrel", "Siphon", "Jug", "Tumbler", "Spout"], [FOOD]: ["Skillet", "Griddle", "Skewer", "Pan", "Kettle", "Ember", "Spoon", "Hook"], [TAVERN]: ["Gull", "Bell", "Anchor", "Eel", "Compass", "Mast", "Cormorant"],
  [CAFE]: ["Window", "Saucer", "Table", "Chimney", "Clock", "Awning"], [BAKERY]: ["Oven", "Loaf", "Crust", "Sheaf"],
};
const HALLS: [string, string][] = [["Tern Hill School", "Tern Hill"], ["Netloft School", "Netloft"], ["Kirk Hall", "Kirk Rise"], ["Crofts School", "Crofts"], ["The Assembly", "Middle Row"], ["Seamen’s Hall", "Quayhead"], ["Almshouse Hall", "Almshouse"], ["Paddock School", "Paddock"]];
const WATERS: [string, string][] = [["The Harbour Fountain", "Saltgate"], ["Kirk Pump", "Kirk Rise"], ["Tarn Spring", "High Tarn"]];
/** The nine that Floe brings ice to: five of them round the harbour, and four that are nowhere near it. */
const ICED: [name: string, kind: number, ward: string, x: number, y: number, people: number][] = [
  ["The Lantern Ladle", DRINK, "Saltgate", 448, 452, 1_250], ["The Salt Siphon", DRINK, "Saltgate", 492, 498, 1_120], ["The Drowned Bell", TAVERN, "Quayhead", 578, 476, 760], ["The Copper Cup", DRINK, "Old Basin", 512, 548, 980], ["The Crooked Hook", FOOD, "Netloft", 388, 508, 690],
  ["The Leaning Mast", TAVERN, "Gannet Point", 172, 344, 330], ["The Quiet Tumbler", DRINK, "Windrigg", 634, 222, 290], ["The Painted Awning", CAFE, "Fell End", 392, 146, 240], ["The Grey Jug", DRINK, "Almshouse", 716, 530, 410],
];

export const venues: Venue[] = (() => {
  const random = seeded(90210);
  const all: Venue[] = [];
  const spot = (ward: number, wide: number) => {
    const turn = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * wide;
    return { x: wards[ward].x + Math.cos(turn) * far, y: wards[ward].y + Math.sin(turn) * far };
  };
  const at = (name: string) => wards.findIndex((ward) => ward.name === name);
  for (const [name, kind, ward, x, y, people] of ICED) all.push({ name, kind, ward: at(ward), x, y, people, from: [{ supplier: FLOE, often: 2 }] });
  for (const [name, ward] of WATERS) all.push({ name, kind: WATER, ward: at(ward), ...(name === "The Harbour Fountain" ? { x: 480, y: 474 } : spot(at(ward), 24)), people: name === "The Harbour Fountain" ? 9_400 : 520, from: [] });
  for (const [name, ward] of HALLS) all.push({ name, kind: HALL, ward: at(ward), ...spot(at(ward), 26), people: name.endsWith("School") ? 880 : 420, from: [] });
  // Twenty to every ward by the water, and fewer the higher up one goes.
  const taken = new Set(all.map(({ name }) => name));
  const many = { harbour: 20, middle: 12, fell: 4 };
  const share = [0.24, 0.27, 0.19, 0.17, 0.13];
  wards.forEach(({ part }, ward) => {
    for (let each = 0; each < many[part]; each += 1) {
      let [kind, left] = [0, random()];
      while (kind < 4 && left > share[kind]) left -= share[kind++];
      let name = "";
      for (let tries = 0; !name || taken.has(name); tries += 1) name = `The ${FIRST[Math.floor(random() * FIRST.length)]} ${SECOND[kind][Math.floor(random() * SECOND[kind].length)]}${tries > 40 ? " II" : ""}`;
      taken.add(name);
      const busy = { harbour: 620, middle: 300, fell: 170 }[part];
      all.push({ name, kind, ward, ...spot(ward, part === "harbour" ? 38 : 44), people: Math.round(busy * (0.35 + 1.5 * random() ** 1.8)), from: [] });
    }
  });
  const far = new Set(ICED.slice(5).map(([name]) => name));
  const used = new Map<string, number>();
  // Everybody takes from whoever brings what they need, and nobody brings to more than they can reach.
  SUPPLIERS.forEach(([, , to, often, reach], supplier) => {
    const open = all.map((venue, index) => ({ venue, index, by: random() })).filter(({ venue }) => to.includes(venue.kind)).sort((one, other) => one.by - other.by);
    let left = reach;
    for (const { venue } of open) {
      if (!left) break;
      if (venue.from.length > 3) continue;
      // The four that are far from the harbour have one thing in common, and only one.
      if (far.has(venue.name)) {
        if (used.has(SUPPLIERS[supplier][0])) continue;
        used.set(SUPPLIERS[supplier][0], 1);
      }
      venue.from.push({ supplier, often });
      left -= 1;
    }
  });
  return all;
})();
export const venueAt = new Map(venues.map(({ name }, index) => [name, index]));
export const FOUNTAIN = venueAt.get("The Harbour Fountain")!;
export const SCHOOL = venueAt.get("Tern Hill School")!;

/** Whom each place has from a ward: those who live near, and in the harbour everybody. */
export const pull = (venue: Venue, ward: number) => {
  const far = Math.hypot(wards[ward].x - venue.x, wards[ward].y - venue.y);
  return venue.people * Math.exp(-far / (wards[venue.ward].part === "harbour" ? 125 : 85));
};
