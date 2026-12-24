/* Where it can go. Every road, place and board here is made up. */

/** What stands beside the road. */
export type Side = "town" | "fields" | "woods" | "coast" | "pass";
export type Way = "left" | "right" | "bear left" | "bear right";
export type Leg = {
  road: string;
  /** In kilometres. */
  long: number;
  /** In km/h. */
  limit: number;
  /** On our side of the line. */
  lanes: 1 | 2;
  /** How much it winds and how much it climbs, from 0 to 1. */
  winds: number;
  climbs: number;
  side: Side;
  /** How it leaves this road, and what the board there says. The last leg has neither. */
  then?: Way;
  board?: string;
  /** Kilometres from its start, and to its end, that are under a hill. */
  tunnel?: [from: number, to: number];
  /** Kilometres from its start where another road goes over. */
  bridges?: number[];
};
export type Socket = { name: string; /** What it can give, in kW, and what it asks for each kWh. */ power: number; price: number };
export type Charger = Socket & { /** Which leg it's on, and how far along. */ leg: number; at: number };
export type Route = { id: string; name: string; about: string; seed: number; legs: Leg[]; charger: Charger; /** What there is to plug into at the end of it. */ there: Socket };
/** By the front door: slow, and cheap. */
export const ownWall: Socket = { name: "Your own wall", power: 7, price: 0.18 };

export const routes: Route[] = [
  {
    id: "pell",
    name: "Pell Harbour",
    about: "Down to the sea",
    seed: 11,
    legs: [
      { road: "Kiln Lane", long: 0.9, limit: 50, lanes: 1, winds: 0.35, climbs: 0.15, side: "town", then: "right", board: "Pell Harbour 33" },
      { road: "Orrin Road", long: 4.6, limit: 80, lanes: 1, winds: 0.8, climbs: 0.6, side: "fields", then: "bear left", board: "Lantern Way" },
      { road: "Lantern Way", long: 11.5, limit: 110, lanes: 2, winds: 0.4, climbs: 0.5, side: "woods", then: "bear right", board: "The coast", tunnel: [2.1, 2.9], bridges: [0.7, 4.3, 7.6, 10.2] },
      { road: "Saltway", long: 14.8, limit: 90, lanes: 1, winds: 0.75, climbs: 0.55, side: "coast", then: "left", board: "Harbour", bridges: [6.4] },
      { road: "Ropemaker Street", long: 1.6, limit: 40, lanes: 1, winds: 0.3, climbs: 0.2, side: "town" },
    ],
    charger: { leg: 2, at: 5.6, name: "Tamsin Cross", power: 240, price: 0.39 },
    there: { name: "Pell Harbour", power: 75, price: 0.33 },
  },
  {
    id: "marrow",
    name: "Upper Marrow",
    about: "Over the pass, and mind the goats",
    seed: 27,
    legs: [
      { road: "Kiln Lane", long: 0.7, limit: 50, lanes: 1, winds: 0.35, climbs: 0.15, side: "town", then: "left", board: "Upper Marrow 20" },
      { road: "Millbrook Road", long: 5.2, limit: 80, lanes: 1, winds: 0.7, climbs: 0.5, side: "woods", then: "right", board: "The pass" },
      { road: "Goat Pass", long: 11.4, limit: 60, lanes: 1, winds: 1, climbs: 1, side: "pass", tunnel: [6.2, 6.8], then: "bear right", board: "Marrow" },
      { road: "Chapel Rise", long: 3.1, limit: 50, lanes: 1, winds: 0.6, climbs: 0.6, side: "fields" },
    ],
    charger: { leg: 1, at: 4.1, name: "The Old Weighbridge", power: 120, price: 0.34 },
    there: { name: "Upper Marrow", power: 22, price: 0.26 },
  },
  {
    id: "nowhere",
    name: "Nowhere in particular",
    about: "Round the lanes and home again",
    seed: 5,
    legs: [
      { road: "Kiln Lane", long: 0.6, limit: 50, lanes: 1, winds: 0.35, climbs: 0.15, side: "town", then: "right", board: "Lanes" },
      { road: "Back Lane", long: 3.4, limit: 70, lanes: 1, winds: 0.95, climbs: 0.8, side: "fields", then: "right", board: "More lanes", bridges: [1.8] },
      { road: "Further Back Lane", long: 4.1, limit: 70, lanes: 1, winds: 0.9, climbs: 0.7, side: "woods", then: "right", board: "Home, by and by" },
      { road: "Kiln Lane", long: 1.2, limit: 50, lanes: 1, winds: 0.4, climbs: 0.2, side: "town" },
    ],
    charger: { leg: 1, at: 2.6, name: "The farm shop", power: 50, price: 0.29 },
    there: ownWall,
  },
];
export const routeOf = (id: string) => routes.find((route) => route.id === id) ?? routes[0];
