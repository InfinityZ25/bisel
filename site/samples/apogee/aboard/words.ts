import { ground } from "./land.js";
import { FEET, HATCH } from "./shape.js";
import { LINE, isReady, rocks, type Chapter, type Deed, type Happened, type Trip } from "./trip.js";

/* Everything that's said on the way, in as few words as a six-year-old has patience for. */

/** One word for the button, and all of it for whoever can't see what it's about. */
export const deeds: Record<Deed, { word: string; full: string }> = {
  spin: { word: "Spin", full: "Turn a somersault" },
  ring: { word: "Ring", full: "Ring the bell" },
  water: { word: "Water", full: "Let some water out of the tap" },
  look: { word: "Look", full: "Look out of the window" },
  back: { word: "Back", full: "Come away from the window" },
  sit: { word: "Sit", full: "Sit down and take the stick" },
  out: { word: "Out", full: "Open the door and go out" },
  in: { word: "In", full: "Go back in" },
  pull: { word: "Pull", full: "Pull the wing open" },
  take: { word: "Take", full: "Take the parcel" },
  engine: { word: "Engine", full: "Engine. Hold it down" },
  jump: { word: "Jump", full: "Jump. Hold it to go higher" },
  rock: { word: "Pick up", full: "Pick up the rock" },
  plant: { word: "Flag", full: "Plant the flag" },
  wake: { word: "Wake", full: "Wake it up" },
  climb: { word: "Climb", full: "Climb back up the ladder" },
  chute: { word: "Pull", full: "Pull the parachute" },
};

export type Said = { say: string; why: string };
const kilometres = (value: number) => (value >= 1000 ? `${Math.round(value / 1000)} thousand kilometres` : `${Math.round(value)} kilometres`);

/** What's going on, and what to do about it. */
export function said(trip: Trip): Said {
  const { chapter, you, wing, parcel, since, flag, probe, ship } = trip;
  if (trip.way?.then === "home") return { say: "Up you go.", why: "Eleven rungs, and you weigh as much as a cat." };
  if (trip.way && ["out", "ground"].includes(trip.way.then)) return { say: "Out you go.", why: chapter === "landed" ? "It’s a long way down, and you’ll fall slowly." : "The line’s on. You can’t get lost." };
  if (you.looking) return chapter === "above" ? { say: "That’s the Moon.", why: "Nobody’s ever been to most of it." } : trip.far > 0.4 ? { say: "Nothing for a long way.", why: "The stars don’t twinkle up here. That’s the air’s doing." } : { say: "That’s home.", why: "Everyone you know is on it." };
  switch (chapter) {
    case "aboard": {
      if (isReady(trip)) return { say: "Ready for the Moon.", why: "Float over to the chair and sit down." };
      if (wing >= 3) return { say: "One more thing outside.", why: "Your rocket brought a parcel. It’s still out there." };
      if (parcel.where === "in") return { say: "A flag, and a pair of moon boots.", why: "Now the wing. It’s stuck, and Wren needs the power." };
      return since < 7 ? { say: "Welcome aboard Wren.", why: "Nothing weighs anything here. Push off, and see." } : { say: "One of her wings is stuck.", why: "Go out through the door, on the right, and pull it open." };
    }
    case "outside": {
      if (you.holding) return { say: "Got it.", why: "Bring it in through the door." };
      if (wing === 0) return { say: "You’re walking in space.", why: "Fly to the wing on the right, and pull it open." };
      if (wing < 3) return { say: wing === 1 ? "It’s coming." : "Once more.", why: "Go along to the next piece, and pull again." };
      return parcel.where === "out" ? { say: "Her lights are on.", why: "Now the parcel. It’s by your rocket, on the left." } : { say: "All done out here.", why: "Go in through the door, or stay for a while." };
    }
    case "burn": return trip.speed < 7.75 ? { say: "Off to the Moon.", why: "Hold the button down until she’s fast enough." } : trip.speed < 10 ? { say: "Keep holding.", why: "Everything has weight again, for as long as she burns." } : { say: "Nearly there.", why: "Eleven kilometres every second." };
    case "across": {
      const left = kilometres(384400 - trip.high);
      if (since < 7) return { say: "The world gets smaller.", why: "Look out of the window. It took three days, once." };
      return trip.far < 0.6 ? { say: "Half way.", why: `${left} to go. Time for a somersault.` } : { say: "There it is.", why: `The Moon, and ${left} to go.` };
    }
    case "above": return { say: "You’re going round the Moon.", why: "Sit down when you’re ready to land." };
    case "down": {
      const height = ship.y - (ground(ship.x) - FEET);
      if (trip.touched !== null) return { say: trip.touched < 1.3 ? "Like a feather." : trip.touched < 2.3 ? "Down, and softly." : "Down. That’ll have woken everyone.", why: "You’re on the Moon." };
      if (trip.caught) return { say: "The computer’s got her.", why: "A bit sooner next time. Hold it, and she slows down." };
      return height > 40 ? { say: "Slowly, now.", why: "Hold the button to slow down. Let go to sink." } : { say: "Nearly down.", why: "Little pushes. The softer the better." };
    }
    case "landed": {
      if (you.sitting) return { say: "Listen. Nothing.", why: "There’s no air out there to carry a sound." };
      return flag === null ? { say: "You’re on the Moon.", why: "Take the flag, and go out through the door." } : { say: "Time to go home?", why: "Sit down when you are. Or go out again." };
    }
    case "moon": {
      if (flag === null) return since < 7 && !trip.prints.length ? { say: "Slowly down.", why: "You weigh a sixth of what you do at home." } : { say: "You’re standing on the Moon.", why: "Jump, and hold it. Then take the flag up the rise, on the right." };
      if (!probe) return { say: "It’ll stand there for ever.", why: "Something’s shining, a long way to the left." };
      return trip.rocks.length < rocks.length ? { say: "It says hello to home.", why: `${rocks.length - trip.rocks.length === 1 ? "One more rock" : `${rocks.length - trip.rocks.length} more rocks`} to find, or climb the ladder.` } : { say: "You’ve found all there is.", why: "Climb the ladder when you’re ready." };
    }
    case "up": return { say: "Home.", why: "Hold the button, and don’t look down." };
    case "back": return since < 6 ? { say: "Your footprints are still there.", why: "There’s no wind on the Moon. They’ll stay." } : { say: "It’s getting bigger.", why: "All the blue is sea. That’s where you’ll come down." };
    case "near": return { say: "There’s the sea.", why: "Sit down, and hold on to something." };
    case "fall": {
      if (trip.chute > 0) return { say: trip.caught ? "The computer pulled it." : "Three good parachutes.", why: "From here on she only has to float." };
      if (since < 4) return { say: "Goodbye, engine.", why: "She only needs the half that you’re in." };
      if (since < 15) return { say: "It’s only the air.", why: "She’s so fast that it glows. Keep her upright." };
      return { say: "Now!", why: "Pull the parachute." };
    }
    case "sea": return { say: "Home.", why: "You’ve been to the Moon." };
  }
}

/** The five lamps on the brow of it. */
export function lamps(trip: Trip): { name: string; on: boolean; next: boolean }[] {
  const at = (chapter: Chapter) => ["down", "landed", "moon", "up", "back", "near", "fall", "sea"].includes(chapter);
  const all = [
    { name: "Wing", on: trip.wing >= 3 },
    { name: "Parcel", on: trip.parcel.where === "in" },
    { name: "Moon", on: at(trip.chapter) && (trip.chapter !== "down" || trip.touched !== null) },
    { name: "Flag", on: trip.flag !== null },
    { name: "Home", on: trip.chapter === "sea" },
  ];
  const next = all.findIndex(({ on }) => !on);
  return all.map((lamp, index) => ({ ...lamp, next: index === next }));
}

/** Where you are, for the top of the window. */
export const places: Record<Chapter, string> = { aboard: "Round the world", outside: "Outside", burn: "On the way", across: "On the way", above: "Round the Moon", down: "Coming down", landed: "On the Moon", moon: "On the Moon", up: "Going home", back: "Going home", near: "Round the world", fall: "Coming home", sea: "At sea" };

/** What’s worth stopping for, over the window for a while. */
export function told(what: Happened, trip: Trip): string | null {
  switch (what) {
    case "power": return "The whole wing’s open. Wren has all the power she needs.";
    case "stow": return "Inside: a flag, and moon boots in your size.";
    case "rock": {
      const { name, says } = rocks.find(({ id }) => id === trip.rocks.at(-1))!;
      return `${name}. ${says}`;
    }
    case "wake": return "“Hello?” It’s been asleep for forty-one years.";
    case "water": return trip.drops.length === 1 ? "With no weight, water’s a ball. Swim into it to drink it." : null;
    case "caught": return trip.chapter === "down" ? "Too fast. The computer’s slowing her down." : null;
    default: return null;
  }
}

export type Dial = { name: string; unit: string; most: number; ticks: number; read: (trip: Trip) => number; format: (value: number) => string; scale?: (value: number) => string; zones?: readonly { from: number; to?: number; tone: "good" | "warn" | "bad" }[] };
const tenth = (value: number) => value.toFixed(1);
const whole = (value: number) => String(Math.round(value));
const speed: Dial = { name: "Speed", unit: "km/s", most: 12, ticks: 3, read: (trip) => trip.speed, format: tenth, zones: [{ from: 10.9, tone: "good" }] };
const home: Dial = { name: "From home", unit: "thousand km", most: 400, ticks: 100, read: (trip) => trip.high / 1000, format: whole };
const felt: Dial = { name: "You weigh", unit: "of what you do", most: 100, ticks: 25, read: (trip) => (trip.weight / 9.8) * 100, format: (value) => `${whole(value)} %` };
const best: Dial = { name: "Highest jump", unit: "m", most: 8, ticks: 2, read: (trip) => Math.max(trip.best, trip.jump && !trip.you.inside ? trip.jump.top - trip.jump.from : 0), format: tenth };
const found: Dial = { name: "Rocks", unit: `of ${rocks.length}`, most: rocks.length, ticks: 1, read: (trip) => trip.rocks.length, format: whole };
const height = (trip: Trip) => Math.max(0, trip.ship.y - (ground(trip.ship.x) - FEET));
const up: Dial = { name: "Height", unit: "m", most: 120, ticks: 30, read: height, format: whole };
const sinking: Dial = { name: "Sinking", unit: "m/s", most: 12, ticks: 3, read: (trip) => Math.max(0, -trip.ship.vy), format: tenth, zones: [{ from: 0, to: 2.2, tone: "good" }, { from: 4.5, tone: "bad" }] };
const line: Dial = { name: "Line out", unit: `of ${LINE} m`, most: 40, ticks: 10, read: ({ you }) => Math.hypot(you.x - HATCH.x, you.y - HATCH.y), format: whole, zones: [{ from: LINE - 4, tone: "warn" }] };
const going: Dial = { name: "Your speed", unit: "m/s", most: 6, ticks: 2, read: ({ you }) => Math.hypot(you.vx, you.vy), format: tenth };
const power: Dial = { name: "Power", unit: "%", most: 100, ticks: 25, read: ({ wing }) => [35, 55, 75, 100][wing], format: whole, zones: [{ from: 0, to: 60, tone: "warn" }, { from: 90, tone: "good" }] };
const heat: Dial = { name: "Outside", unit: "°C", most: 2000, ticks: 500, read: ({ ship }) => 20 + ship.hot * 1650, format: (value) => String(Math.round(value / 10) * 10), scale: (value) => String(value), zones: [{ from: 1200, tone: "bad" }] };
const above: Dial = { name: "Height", unit: "km", most: 120, ticks: 30, read: ({ high }) => high, format: (value) => (value < 10 ? tenth(value) : whole(value)) };

/** The two that matter now. */
export function dials({ chapter }: Trip): readonly [Dial, Dial] {
  switch (chapter) {
    case "aboard": return [power, speed];
    case "outside": return [line, going];
    case "burn": return [speed, felt];
    case "down": return [sinking, up];
    case "landed": case "moon": return [found, best];
    case "up": return [up, felt];
    case "fall": case "sea": return [heat, above];
    default: return [home, speed];
  }
}
