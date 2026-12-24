/* The railway: its towns, its timetable, its fares and its people. Every place and everyone here is made up. */

export type LineId = "coast" | "fell" | "ferry";
export type TownId = "averil" | "sallow" | "lanthorn" | "tarn" | "merrow" | "pell" | "orrin" | "fellgate" | "vell" | "corrow";
export type Town = { id: TownId; name: string; about: string; line: LineId; km: number };

export const towns: Town[] = [
  { id: "averil", name: "Port Averil", about: "Harbour city, where the line starts", line: "coast", km: 0 },
  { id: "sallow", name: "Sallow Quay", about: "Fishing boats and a Friday market", line: "coast", km: 31 },
  { id: "lanthorn", name: "Lanthorn", about: "The lighthouse on the point", line: "coast", km: 68 },
  { id: "tarn", name: "Tarn Cross", about: "Change here for the mountains", line: "coast", km: 104 },
  { id: "merrow", name: "Merrow Sands", about: "Nine kilometres of beach", line: "coast", km: 141 },
  { id: "pell", name: "Pell Harbour", about: "Change here for the ferry", line: "coast", km: 183 },
  { id: "orrin", name: "Cape Orrin", about: "The last headland", line: "coast", km: 232 },
  { id: "fellgate", name: "Fellgate", about: "Slate village under the pass", line: "fell", km: 27 },
  { id: "vell", name: "High Vell", about: "The highest station, at 1,140 m", line: "fell", km: 49 },
  { id: "corrow", name: "Isle of Corrow", about: "Forty minutes by boat", line: "ferry", km: 18 },
];
export const town = (id: TownId) => towns.find((each) => each.id === id)!;
/** Between the harbour and the island there's only the boat. */
export const byBoat = (from: TownId, to: TownId) => [from, to].every((id) => id === "pell" || id === "corrow");
export const many = (count: number, boats: boolean) => `${count} ${boats ? "boat" : "train"}${count === 1 ? "" : "s"}`;
/** Where a side line leaves the coast. */
export const hub: Record<Exclude<LineId, "coast">, TownId> = { fell: "tarn", ferry: "pell" };

/* ---- The timetable, in minutes ---- */

type Pattern = [TownId, arrives: number, leaves: number][];
export type Call = { town: TownId; arrives: number; leaves: number };
export type Service = { id: string; line: LineId; name: string; fast: boolean; calls: Call[] };

const at = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
const shoreEast: Pattern = [["averil", 0, 0], ["sallow", 27, 29], ["lanthorn", 58, 60], ["tarn", 91, 96], ["merrow", 126, 128], ["pell", 162, 166], ["orrin", 208, 208]];
const shoreWest: Pattern = [["orrin", 0, 0], ["pell", 42, 46], ["merrow", 80, 82], ["tarn", 112, 117], ["lanthorn", 148, 150], ["sallow", 179, 181], ["averil", 208, 208]];
const headEast: Pattern = [["averil", 0, 0], ["tarn", 64, 67], ["pell", 114, 117], ["orrin", 147, 147]];
const headWest: Pattern = [["orrin", 0, 0], ["pell", 30, 33], ["tarn", 80, 83], ["averil", 147, 147]];
const fellUp: Pattern = [["tarn", 0, 0], ["fellgate", 31, 33], ["vell", 64, 64]];
const fellDown: Pattern = [["vell", 0, 0], ["fellgate", 28, 30], ["tarn", 57, 57]];
const out: Pattern = [["pell", 0, 0], ["corrow", 40, 40]];
const back: Pattern = [["corrow", 0, 0], ["pell", 40, 40]];

const run = (line: LineId, name: string, first: number, pattern: Pattern, times: string): Service[] =>
  times.split(" ").map((time, index) => ({
    id: String(first + index * 2),
    line,
    name,
    fast: name === "Headland",
    calls: pattern.map(([id, arrives, leaves]) => ({ town: id, arrives: at(time) + arrives, leaves: at(time) + leaves })),
  }));

export const services: Service[] = [
  ...run("coast", "Shoreline", 201, shoreEast, "06:05 09:05 12:05 15:05 18:05"),
  ...run("coast", "Shoreline", 202, shoreWest, "05:50 08:50 11:50 14:50 17:50"),
  ...run("coast", "Headland", 101, headEast, "07:40 10:30 13:45 16:50 19:40"),
  ...run("coast", "Headland", 102, headWest, "07:10 10:15 13:30 16:20 19:25"),
  ...run("fell", "Fell railcar", 301, fellUp, "07:55 08:58 10:55 11:48 13:55 15:02 16:55 18:06 19:55"),
  ...run("fell", "Fell railcar", 302, fellDown, "06:20 07:25 09:25 10:20 12:20 13:20 15:15 16:25 18:20 19:30"),
  ...run("ferry", "Corrow ferry", 1, out, "07:10 09:50 12:40 15:55 19:00"),
  ...run("ferry", "Corrow ferry", 2, back, "08:05 10:50 13:45 17:00 20:00"),
];

export type Leg = { service: Service; calls: Call[] };
export type Journey = { id: string; from: TownId; to: TownId; leaves: number; arrives: number; legs: Leg[] };

/** Room to walk across to the other platform, or down to the boat. */
const CHANGE = 6;

/** The towns where someone gets on, changes and gets off. */
function route(from: TownId, to: TownId): TownId[] {
  const [a, b] = [town(from).line, town(to).line];
  if (a === b) return [from, to];
  const places = [from];
  if (a !== "coast") places.push(hub[a]);
  if (b !== "coast") places.push(hub[b]);
  places.push(to);
  return places.filter((place, index) => place !== places[index - 1]);
}

const ride = (service: Service, from: TownId, to: TownId): Leg | null => {
  const [on, off] = [from, to].map((id) => service.calls.findIndex((call) => call.town === id));
  return on === -1 || off <= on ? null : { service, calls: service.calls.slice(on, off + 1) };
};

const found = new Map<string, Journey[]>();
/** Every way from one town to another in a day, by when it leaves. */
export function journeys(from: TownId, to: TownId): Journey[] {
  const key = `${from} ${to}`;
  const known = found.get(key);
  if (known) return known;
  const places = route(from, to);
  const all: Journey[] = [];
  for (const service of services) {
    const first = ride(service, places[0], places[1]);
    if (!first) continue;
    const legs = [first];
    for (let index = 1; index < places.length - 1; index += 1) {
      const ready = legs[index - 1].calls.at(-1)!.arrives + CHANGE;
      const next = services
        .map((each) => ride(each, places[index], places[index + 1]))
        .filter((leg): leg is Leg => leg !== null && leg.calls[0].leaves >= ready)
        .sort((a, b) => a.calls.at(-1)!.arrives - b.calls.at(-1)!.arrives)[0];
      if (!next) break;
      legs.push(next);
    }
    if (legs.length < places.length - 1) continue;
    all.push({ id: legs.map((leg) => leg.service.id).join("-"), from, to, leaves: first.calls[0].leaves, arrives: legs.at(-1)!.calls.at(-1)!.arrives, legs });
  }
  // Leaving earlier to arrive no sooner is no use to anybody.
  const best = all.filter((one) => !all.some((other) => other !== one && other.leaves >= one.leaves && other.arrives <= one.arrives)).sort((a, b) => a.leaves - b.leaves);
  found.set(key, best);
  return best;
}
export const lasts = (journey: Journey) => journey.arrives - journey.leaves;
/** The leg with numbered seats. On the railcar and the boat people sit where they like. */
export const seated = (journey: Journey) => journey.legs.find((leg) => leg.service.line === "coast") ?? null;
/** East is 1: the sea is on the right. */
export const heading = (leg: Leg): 1 | -1 => (town(leg.calls[0].town).km < town(leg.calls.at(-1)!.town).km ? 1 : -1);

/* ---- The day, and the clock ---- */

/** A Tuesday. The railway's clock stands still, so the page is the same whenever it's read. */
export const now = { date: "2027-05-11", minute: at("14:38") };
export const lastDay = "2027-08-31";
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
export const daysTo = (iso: string) => day(iso) - day(now.date);
export const shift = (iso: string, by: number) => new Date((day(iso) + by) * 86_400_000).toISOString().slice(0, 10);

export const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(Math.floor(minute % 60)).padStart(2, "0")}`;
export const span = (minutes: number) => {
  const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  return hours ? (rest ? `${hours} h ${rest} min` : `${hours} h`) : `${rest} min`;
};
export const money = (amount: number) => `$${amount.toLocaleString("en-US")}`;

/** A number from 0 to 1 that is always the same for the same words. */
export function chance(text: string) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 2246822519);
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
}

/* ---- Fares, in whole dollars ---- */

const perKm = { coast: 0.17, fell: 0.25, ferry: 0 };
const byWeekday = [1.16, 1, 0.9, 0.9, 1.02, 1.24, 1.1];
/** Kilometres from where its line begins. */
const kmOn = (line: LineId, id: TownId) => (line !== "coast" && id === hub[line] ? 0 : town(id).km);
export function fare(journey: Journey, date: string): number {
  const base = journey.legs.reduce((sum, { service, calls }) => {
    if (service.line === "ferry") return sum + 9;
    const km = Math.abs(kmOn(service.line, calls[0].town) - kmOn(service.line, calls.at(-1)!.town));
    return sum + 4 + km * (service.fast ? 0.22 : perKm[service.line]);
  }, 0);
  const hour = journey.leaves / 60;
  const busy = hour < 7 ? 0.86 : hour < 9.5 ? 1.08 : hour >= 16 && hour < 19 ? 1.14 : 1;
  const ahead = daysTo(date) < 2 ? 1.12 : daysTo(date) > 9 ? 0.92 : 1;
  return Math.round(base * busy * ahead * byWeekday[new Date(`${date}T00:00:00Z`).getUTCDay()] * (0.95 + chance(`${date} ${journey.id}`) * 0.1));
}
/** What's still to leave that day. */
export const leaving = (from: TownId, to: TownId, date: string) => journeys(from, to).filter((journey) => date > now.date || journey.leaves > now.minute);
export const lowest = (from: TownId, to: TownId, date: string): number | null => {
  const fares = leaving(from, to, date).map((journey) => fare(journey, date));
  return fares.length ? Math.min(...fares) : null;
};

export type Party = { adults: number; children: number; bicycles: number };
export const BICYCLE = 6;
export const childFare = (adult: number) => Math.ceil(adult / 2);
export const total = (adult: number, party: Party) => adult * party.adults + childFare(adult) * party.children + BICYCLE * party.bicycles;

/* ---- The train: coaches, rows and seats ---- */

export type Side = "sea" | "hills";
export type Seat = { id: string; coach: string; row: number; letter: "A" | "B" | "C" | "D"; side: Side; window: boolean; table: boolean; /** The way it faces in the picture: 1 for east. */ faces: 1 | -1; x: number };
export type Thing = { kind: "table" | "cafe" | "bikes" | "door"; x: number; width: number };
export type Coach = { id: string; name: string; about: string; length: number; seats: Seat[]; things: Thing[]; panes: number[] };

export const PITCH = 48;
const TABLE = 34;
const DOOR = 40;

type Block = "east" | "west" | "bay" | "cafe" | "bikes";
function build(id: string, name: string, about: string, firstRow: number, blocks: Block[]): Coach {
  const coach: Coach = { id, name, about, length: 0, seats: [], things: [], panes: [] };
  let x = 0;
  let row = firstRow;
  const thing = (kind: Thing["kind"], width: number) => {
    coach.things.push({ kind, x, width });
    x += width;
  };
  const seats = (faces: 1 | -1, table: boolean) => {
    for (const letter of ["A", "B", "C", "D"] as const)
      coach.seats.push({ id: `${row}${letter}`, coach: id, row, letter, side: letter < "C" ? "sea" : "hills", window: letter === "A" || letter === "D", table, faces, x });
    coach.panes.push(x);
    row += 1;
    x += PITCH;
  };
  thing("door", DOOR);
  for (const block of blocks) {
    if (block === "cafe") thing("cafe", 184);
    else if (block === "bikes") thing("bikes", 148);
    else if (block === "bay") {
      seats(1, true);
      thing("table", TABLE);
      seats(-1, true);
    } else seats(block === "east" ? 1 : -1, false);
  }
  thing("door", DOOR);
  coach.length = x;
  return coach;
}
const quiet = build("A", "Quiet", "No calls, no speakers", 1, ["east", "east", "east", "bay", "bay", "west", "west", "west"]);
const cafe = build("B", "Café", "Coffee, soup and rolls", 11, ["cafe", "bay", "bay", "east", "east", "west"]);
const bikes = build("C", "Bicycles", "Hooks and a step-free door", 21, ["east", "east", "west", "bay", "bay", "bikes"]);
export const coachesOf = (service: Service) => (service.fast ? [quiet, cafe, bikes] : [quiet, bikes]);
export const seatOf = (id: string) => [quiet, cafe, bikes].flatMap((coach) => coach.seats).find((seat) => seat.id === id)!;

const takenBy = new Map<string, Set<string>>();
/** The seats somebody has already. */
export function taken(service: Service, date: string): Set<string> {
  const key = `${service.id} ${date}`;
  let set = takenBy.get(key);
  if (!set) {
    const full = (service.fast ? 0.4 : 0.26) + (byWeekday[new Date(`${date}T00:00:00Z`).getUTCDay()] - 1) * 0.6;
    set = new Set();
    // People mostly travel in twos, and by the window.
    for (const coach of coachesOf(service))
      for (const seat of coach.seats) {
        const pair = chance(`${key} ${seat.row} ${seat.side}`);
        if (pair < full * 0.7 || (seat.window && pair < full * 1.25)) set.add(seat.id);
      }
    takenBy.set(key, set);
  }
  return set;
}

/** Free seats side by side, or as near each other as there are. */
export function together(service: Service, way: 1 | -1, free: (id: string) => boolean, count: number): string[] {
  const seats = coachesOf(service).flatMap((coach) => coach.seats).filter((seat) => free(seat.id));
  let best: Seat[] = [];
  let least = Infinity;
  for (const first of seats) {
    const far = (seat: Seat) => (seat.coach === first.coach ? 0 : 1000) + Math.abs(seat.x - first.x) + (seat.side === first.side ? 0 : 60) + (seat.window ? 0 : 4) + (seat.faces === way ? 0 : 9);
    const group = seats.toSorted((a, b) => far(a) - far(b)).slice(0, count);
    const spread = group.reduce((sum, seat) => sum + far(seat), 0) - (first.window && first.side === "sea" ? 30 : 0);
    if (group.length === count && spread < least) [best, least] = [group, spread];
  }
  return best.map((seat) => seat.id);
}

/** "Window, sea side, at a table, facing forward." */
export const describe = (seat: Seat, way: 1 | -1) => `${seat.window ? "Window" : "Aisle"}, ${seat.side === "sea" ? "sea side" : "mountain side"}, ${seat.table ? "at a table, " : ""}${seat.faces === way ? "facing forward" : "facing back"}`;

/* ---- People and their tickets ---- */

export const adults = ["Ada Quill", "Bram Quill", "Selma Roe", "Hugo Lind", "Otis Marsh", "Wren Calder"];
export const children = ["Juno Quill", "Pip Quill", "Nella Roe", "Tam Lind"];
export const email = "ada@quill.example";

export type Ticket = { id: string; date: string; journey: Journey; people: string[]; seats: string[]; paid: number; torn: boolean; state: "coming" | "past" | "refunded" };

/** Six letters and figures nobody mistakes for one another. */
export const reference = (text: string) => Array.from({ length: 6 }, (_, index) => "ACDEFHJKLMNPRTUVWXY34679"[Math.floor(chance(`${text} ${index}`) * 24)]).join("");
const bought = (from: TownId, to: TownId, date: string, id: string, people: string[], seats: string[], state: Ticket["state"]): Ticket => {
  const journey = journeys(from, to).find((each) => each.id === id) ?? journeys(from, to)[0];
  return { id: reference(`${date} ${id}`), date, journey, people, seats, paid: fare(journey, date) * people.length, torn: state === "past", state };
};
export const startTickets: Ticket[] = [
  bought("averil", "corrow", "2027-05-11", "107-9", ["Ada Quill", "Bram Quill"], ["14A", "14B"], "coming"),
  bought("vell", "averil", "2027-05-03", "310-106", ["Ada Quill"], ["7D"], "past"),
  bought("averil", "vell", "2027-05-01", "203-305", ["Ada Quill"], ["4D"], "past"),
  bought("averil", "merrow", "2027-04-16", "203", ["Ada Quill", "Selma Roe"], ["24A", "25A"], "past"),
];

/** When a leg goes past a town, whether or not it stops there. */
export function passes(leg: Leg, id: TownId): number | null {
  const { km } = town(id);
  for (let index = 0; index + 1 < leg.calls.length; index += 1) {
    const [a, b] = [leg.calls[index], leg.calls[index + 1]];
    const [from, to] = [town(a.town).km, town(b.town).km];
    if (km < Math.min(from, to) || km > Math.max(from, to)) continue;
    return Math.round(a.leaves + ((km - from) / (to - from)) * (b.arrives - a.leaves));
  }
  return null;
}
