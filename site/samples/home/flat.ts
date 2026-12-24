/*
 * The flat, seen from above with the south at the top, so the sun goes over it
 * from left to right the way it does over the arc. One unit is a centimetre.
 */
export type RoomId = "living" | "bedroom" | "kitchen" | "hall" | "bath" | "child" | "balcony";
/** x, y, width, height. */
export type Rect = readonly [number, number, number, number];

export const WIDTH = 1120;
export const HEIGHT = 872;

export type Room = {
  id: RoomId;
  name: string;
  /** Clear floor. The hall goes round a corner, so it has two. */
  floor: Rect[];
  /** What it fills when you go into it. */
  box: Rect;
  /** Where its name is written. */
  label: readonly [number, number];
};

export const rooms: Room[] = [
  { id: "hall", name: "Hall", floor: [[442, 502, 318, 98], [442, 600, 118, 250]], box: [442, 502, 318, 348], label: [600, 533] },
  { id: "living", name: "Living room", floor: [[20, 130, 620, 360]], box: [20, 130, 620, 360], label: [44, 150] },
  { id: "bedroom", name: "Bedroom", floor: [[652, 130, 448, 360]], box: [652, 130, 448, 360], label: [724, 150] },
  { id: "kitchen", name: "Kitchen", floor: [[20, 502, 410, 348]], box: [20, 502, 410, 348], label: [44, 520] },
  { id: "child", name: "Lia’s room", floor: [[772, 502, 328, 348]], box: [772, 502, 328, 348], label: [794, 520] },
  { id: "bath", name: "Bathroom", floor: [[572, 612, 188, 238]], box: [572, 612, 188, 238], label: [588, 630] },
  { id: "balcony", name: "Balcony", floor: [[40, 8, 330, 102]], box: [40, 8, 330, 122], label: [58, 22] },
];
export const roomOf = (id: RoomId) => rooms.find((room) => room.id === id)!;

/** Where light and people go from one room to the next. */
export const openings: Rect[] = [
  [90, 490, 200, 12],
  [500, 490, 84, 12],
  [664, 490, 80, 12],
  [760, 512, 12, 78],
  [600, 600, 80, 12],
  [430, 516, 12, 80],
];

export type Side = "south" | "east" | "west" | "north";
export type Pane = { room: RoomId; side: Side; /** Along its wall, from and to. */ from: number; to: number; /** How high the glass begins and ends, in centimetres. */ sill: number; head: number };
/** South is at the top, east on the left. */
export const windows: Pane[] = [
  { room: "living", side: "south", from: 104, to: 304, sill: 4, head: 220 },
  { room: "living", side: "south", from: 420, to: 580, sill: 80, head: 220 },
  { room: "living", side: "east", from: 230, to: 370, sill: 80, head: 220 },
  { room: "bedroom", side: "south", from: 770, to: 990, sill: 80, head: 220 },
  { room: "bedroom", side: "west", from: 200, to: 330, sill: 80, head: 220 },
  { room: "kitchen", side: "east", from: 600, to: 770, sill: 95, head: 220 },
  { room: "child", side: "west", from: 590, to: 750, sill: 80, head: 220 },
  { room: "bath", side: "north", from: 634, to: 704, sill: 130, head: 200 },
];
/** The two ends of a window, on the inner face of its wall. */
export function ends({ side, from, to }: Pane): [readonly [number, number], readonly [number, number]] {
  if (side === "south") return [[from, 130], [to, 130]];
  if (side === "north") return [[from, 850], [to, 850]];
  return side === "east" ? [[20, from], [20, to]] : [[1100, from], [1100, to]];
}
/** Which way is into the room. */
export const inward: Record<Side, readonly [number, number]> = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };

/** What's left standing. They overlap where they meet, so no seam shows. */
export const walls: Rect[] = [
  [0, 110, 1120, 20], [0, 850, 1120, 22], [0, 110, 20, 762], [1100, 110, 20, 762],
  [10, 490, 80, 12], [290, 490, 210, 12], [584, 490, 80, 12], [744, 490, 366, 12],
  [640, 120, 12, 376],
  [430, 496, 12, 20], [430, 596, 12, 264],
  [560, 600, 40, 12], [680, 600, 86, 12], [560, 606, 12, 254],
  [760, 496, 12, 16], [760, 590, 12, 270],
];
export const FRONT_DOOR = { x: 460, y: 850, width: 84 };

export type LampId = "ceiling" | "reading" | "shelf" | "table" | "worktop" | "hall" | "mirror" | "bedroom" | "vera" | "jonas" | "play" | "moon" | "string";
export type Lamp = {
  id: LampId;
  room: RoomId;
  name: string;
  at: readonly [number, number];
  /** How far its light goes. */
  reach: number;
  /** A strip rather than a point: how far it runs either way. */
  strip?: readonly [number, number];
  /** At full brightness. */
  watts: number;
};
export const lamps: Lamp[] = [
  { id: "ceiling", room: "living", name: "Ceiling", at: [432, 296], reach: 470, watts: 24 },
  { id: "reading", room: "living", name: "Reading lamp", at: [62, 452], reach: 300, watts: 11 },
  { id: "shelf", room: "living", name: "Bookshelf", at: [396, 472], reach: 210, strip: [82, 0], watts: 8 },
  { id: "table", room: "kitchen", name: "Over the table", at: [206, 656], reach: 380, watts: 18 },
  { id: "worktop", room: "kitchen", name: "Worktop", at: [206, 822], reach: 190, strip: [150, 0], watts: 14 },
  { id: "hall", room: "hall", name: "Ceiling", at: [501, 706], reach: 380, watts: 12 },
  { id: "mirror", room: "bath", name: "Mirror", at: [600, 724], reach: 300, strip: [0, 24], watts: 10 },
  { id: "bedroom", room: "bedroom", name: "Ceiling", at: [900, 214], reach: 430, watts: 18 },
  { id: "vera", room: "bedroom", name: "Vera’s side", at: [800, 462], reach: 220, watts: 6 },
  { id: "jonas", room: "bedroom", name: "Jonas’s side", at: [1044, 462], reach: 220, watts: 6 },
  { id: "play", room: "child", name: "Ceiling", at: [896, 664], reach: 390, watts: 16 },
  { id: "moon", room: "child", name: "Moon", at: [806, 820], reach: 200, watts: 3 },
  { id: "string", room: "balcony", name: "String lights", at: [336, 34], reach: 150, strip: [-138, 0], watts: 9 },
];
export const lampsIn = (room: RoomId) => lamps.filter((lamp) => lamp.room === room);
