import { BEST, enginePrice, optionsOf, type Option } from "./choose.js";
import { FEET, STAND } from "./shape.js";
import { LINE, MOON_FAR, isReady, outBy, type Chapter, type Deed, type Happened, type Trip } from "./state.js";
import { hasDrawers } from "./trip.js";
import { worldOf, type World } from "./worlds.js";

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
  drawers: { word: "Drawers", full: "Open the drawers and make something" },
  go: { word: "Go", full: "Go there" },
  make: { word: "Make", full: "Make it out of crystals" },
  stay: { word: "Stay", full: "Stay here for now" },
  shut: { word: "Close", full: "Close the drawers" },
  ride: { word: "Drive", full: "Get on and drive" },
  fly: { word: "Fly", full: "Flap your wings. Hold it to go up" },
  wave: { word: "Wave", full: "Wave to them" },
  boost: { word: "Boost", full: "Go faster. Hold it down" },
};

export type Said = { say: string; why: string };
const kilometres = (value: number) => (value >= 1000 ? `${Math.round(value / 1000)} thousand kilometres` : `${Math.round(value)} kilometres`);
/** As it's called in the middle of a sentence. */
export const called = (world: World | null) => (!world ? "home" : world.index === 0 ? "the Moon" : world.name);
const side = (x: number) => (x < 0 ? "left" : "right");
export const crystals = (many: number) => `${many} ${many === 1 ? "crystal" : "crystals"}`;
/** How many crystals her engine wants before she can get to the furthest place anyone knows, or 0. */
export const wants = ({ made, known }: Trip) => (made.engine < known - 1 ? enginePrice(made.engine) : 0);

/** What each thing that comes out of the drawers is, and what it's good for. */
export const parts: Record<NonNullable<Option["part"]>, { name: string; does: string; done: string }> = {
  pack: { name: "Stronger pack", does: "Hold jump, and it carries you for longer.", done: "Your pack carries you for longer now." },
  boots: { name: "Springy boots", does: "You run faster and jump higher.", done: "Your boots are springier now." },
  magnet: { name: "Magnet", does: "Crystals come to you from further away.", done: "Crystals come to you from further away now." },
};
/** What the one in front of you is, and what to do about it. */
export function saidOf(trip: Trip, option: Option): Said {
  const { state, price, world, part } = option;
  const short = `You have ${trip.crystals}.`;
  if (part) {
    const { name, does } = parts[part];
    return { say: `${name}.`, why: state === "full" ? `${does} It can’t get any better.` : price > trip.crystals ? `${does} It takes ${crystals(price)}. ${short}` : `${does} ${crystals(price)}.` };
  }
  if (state === "unknown") return { say: "Nobody knows.", why: `Something asleep on ${called(worldOf(trip.known - 1))} does. Go and wake it up.` };
  if (!world) return { say: "Home.", why: state === "here" ? "You’re going round it now." : "The sea, and everyone you know." };
  if (state === "here") return { say: `You’re on ${called(world)}.`, why: "Stay, and look about some more." };
  if (state === "open") return { say: `${world.name}.`, why: world.about };
  return { say: `${world.name}.`, why: price > trip.crystals ? `Her engine needs ${crystals(price)} to get there. ${short}` : `It’s too far for her engine. Make a better one, for ${crystals(price)}.` };
}

/** What's going on, and what to do about it. */
export function said(trip: Trip): Said {
  const { chapter, you, wing, parcel, since, flag, probe, ship, world, to, known, friend, rover } = trip;
  if (trip.choice) return saidOf(trip, optionsOf(trip)[trip.choice.at]);
  if (trip.way?.then === "home") return { say: "Up you go.", why: friend?.with ? "Somebody small is coming up behind you." : world.index ? "Eleven rungs, and the kettle’s on." : "Eleven rungs, and you weigh as much as a cat." };
  if (trip.way && ["out", "ground"].includes(trip.way.then)) return { say: "Out you go.", why: chapter === "landed" ? (world.index ? "Mind the last step." : "It’s a long way down, and you’ll fall slowly.") : "The line’s on. You can’t get lost." };
  if (you.looking) return chapter === "above" ? { say: `That’s ${called(world)}.`, why: world.index ? world.about : "Nobody’s ever been to most of it." } : trip.far > 0.4 ? { say: "Nothing for a long way.", why: "The stars don’t twinkle up here. That’s the air’s doing." } : { say: "That’s home.", why: "Everyone you know is on it." };
  switch (chapter) {
    case "aboard": {
      if (isReady(trip)) return known > 1 ? { say: "Where to next?", why: "Sit down in the chair, and she’ll show you the chart." } : { say: "Ready for the Moon.", why: "Float over to the chair and sit down." };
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
    case "burn": return trip.speed < 7.75 ? { say: `Off to ${called(to)}.`, why: "Hold the button down until she’s fast enough." } : trip.speed < 10 ? { say: "Keep holding.", why: "Everything has weight again, for as long as she burns." } : { say: "Nearly there.", why: "Eleven kilometres every second." };
    case "across": {
      const left = kilometres(MOON_FAR - trip.high);
      if (since < 7) return { say: "The world gets smaller.", why: "Look out of the window. It took three days, once." };
      return trip.far < 0.6 ? { say: "Half way.", why: `${left} to go. Time for a somersault.` } : { say: "There it is.", why: `The Moon, and ${left} to go.` };
    }
    case "between": {
      if (trip.hop?.hurt) return { say: "Bump.", why: "She’s only slower for a moment. Nothing’s broken." };
      if (since < 5) return { say: to ? `You’re flying her to ${called(to)}.` : "You’re flying her home.", why: "Steer through the rings, and pick up the crystals." };
      if (trip.far > 0.68) return { say: "There it is.", why: `${to?.name ?? "Home"}, straight ahead.` };
      return trip.lit ? { say: "Faster!", why: "Mind the rocks." } : { say: "It’s a long way.", why: "Hold the button, and she goes faster." };
    }
    case "above": return { say: `You’re going round ${called(world)}.`, why: "Sit down when you’re ready to land." };
    case "down": {
      const height = ship.y - (world.ground(ship.x) - FEET);
      if (trip.touched !== null) return { say: trip.touched < 1.3 ? "Like a feather." : trip.touched < 2.3 ? "Down, and softly." : "Down. That’ll have woken everyone.", why: `You’re on ${called(world)}.` };
      if (trip.caught) return { say: "The computer’s got her.", why: "A bit sooner next time. Hold it, and she slows down." };
      return height > 40 ? { say: "Slowly, now.", why: "Hold the button to slow down. Let go to sink." } : { say: "Nearly down.", why: "Little pushes. The softer the better." };
    }
    case "landed": {
      if (you.sitting) return world.index ? { say: `You’re on ${called(world)}.`, why: world.weighs } : { say: "Listen. Nothing.", why: "There’s no air out there to carry a sound." };
      if (flag === null && !probe) return { say: `You’re on ${called(world)}.`, why: "Take the flag, and go out through the door." };
      if (flag === null) return { say: "You’ve been here before.", why: "Go out and look for more crystals, or sit down and fly on." };
      if (!probe) return { say: "Time to go home?", why: `Or go out again. Something’s shining, a long way to the ${side(world.probe)}.` };
      if (hasDrawers(trip) && trip.crystals >= 6 && since < 9) return { say: `You’ve brought ${crystals(trip.crystals)}.`, why: "Make something of them at the drawers, under the window." };
      return { say: "Where to next?", why: "Sit down when you’re ready. Or go out again." };
    }
    case "walk": return afoot(trip);
    case "up": return { say: to ? `On to ${called(to)}.` : "Home.", why: "Hold the button, and don’t look down." };
    case "back": return since < 6 ? { say: "Your footprints are still there.", why: "There’s no wind on the Moon. They’ll stay." } : { say: "It’s getting bigger.", why: "All the blue is sea. That’s where you’ll come down." };
    case "near": return { say: "There’s the sea.", why: "Sit down, and hold on to something." };
    case "fall": {
      if (trip.chute > 0) return { say: trip.caught ? "The computer pulled it." : "Three good parachutes.", why: "From here on she only has to float." };
      if (since < 4) return { say: "Goodbye, engine.", why: "She only needs the half that you’re in." };
      if (since < 15) return { say: "It’s only the air.", why: "She’s so fast that it glows. Keep her upright." };
      return { say: "Now!", why: "Pull the parachute." };
    }
    case "sea": return { say: "Home.", why: `You’ve been to ${called(world)}.` };
  }
  function afoot({ prints, rocks, crystals: got }: Trip): Said {
    if (rover?.on) return { say: "You’re driving.", why: "Press to jump over things. Push down to get off." };
    if (world.wings && !you.grounded && you.y - STAND - world.ground(you.x) > 2.4) return { say: "You’re flying.", why: "Hold the button to flap. Let go, and you glide." };
    if (friend && !friend.with && Math.abs(friend.x - you.x) < 9) return { say: "Somebody’s looking at you.", why: "Go over and wave." };
    if (flag === null) {
      if (since < 7 && !prints.length) return { say: "Slowly down.", why: world.index ? world.weighs : "You weigh a sixth of what you do at home." };
      return { say: world.first, why: `${world.index ? "T" : "Jump, and hold it. Then t"}ake the flag up the rise, on the ${side(world.rise)}.` };
    }
    if (!probe) return { say: "It’ll stand there for ever.", why: `Something’s shining, a long way to the ${side(world.probe)}.` };
    const price = wants(trip);
    if (price > got) return { say: `Next, ${called(worldOf(known - 1))}.`, why: `Wren’s engine needs ${crystals(price)} to get there. You have ${got}.` };
    const left = world.finds.length - rocks.length;
    return left > 0 ? { say: price ? `You’ve enough for ${called(worldOf(known - 1))}.` : "It says hello to home.", why: `${left === 1 ? "One more rock" : `${left} more rocks`} to find, or climb the ladder.` } : { say: "You’ve found all there is.", why: "Climb the ladder when you’re ready." };
  }
}

/** The five lamps on the brow of it. */
export function lamps(trip: Trip): { name: string; on: boolean; next: boolean }[] {
  const { chapter, world, to } = trip;
  const left = (["burn", "across", "between"] as Chapter[]).includes(chapter) && to !== null;
  const about = left ? to : world;
  const there = !left && !["aboard", "outside"].includes(chapter) && (chapter !== "above" && (chapter !== "down" || trip.touched !== null));
  const all = about.index === 0 || ["aboard", "outside"].includes(chapter) ? [
    { name: "Wing", on: trip.wing >= 3 },
    { name: "Parcel", on: trip.parcel.where === "in" },
    { name: "Moon", on: there },
    { name: "Flag", on: there && trip.flag !== null },
    { name: "Home", on: chapter === "sea" },
  ] : [
    { name: about.name, on: there },
    { name: "Flag", on: there && trip.flag !== null },
    { name: "Hello", on: there && trip.probe },
    { name: "Rocks", on: there && trip.rocks.length >= about.finds.length },
    { name: "Home", on: chapter === "sea" },
  ];
  const next = all.findIndex(({ on }) => !on);
  return all.map((lamp, index) => ({ ...lamp, next: index === next }));
}

/** Where you are, for the top of the window. */
export function placeName({ chapter, world, to }: Trip): string {
  switch (chapter) {
    case "aboard": case "near": return "Round the world";
    case "outside": return "Outside";
    case "burn": case "across": return "On the way";
    case "between": return to ? `To ${called(to)}` : "Going home";
    case "above": return `Round ${called(world)}`;
    case "down": return "Coming down";
    case "landed": case "walk": return world.place;
    case "up": return to ? `To ${called(to)}` : "Going home";
    case "back": return "Going home";
    case "fall": return "Coming home";
    case "sea": return "At sea";
  }
}

/** What’s worth stopping for, over the window for a while. */
export function told(what: Happened, trip: Trip): string | null {
  const { made, world, choice } = trip;
  switch (what) {
    case "power": return "The whole wing’s open. Wren has all the power she needs.";
    case "stow": return "Inside: a flag, and moon boots in your size.";
    case "rock": {
      const { name, says } = world.finds.find(({ id }) => id === trip.rocks.at(-1))!;
      return `${name}. ${says}`;
    }
    case "wake": return `“Hello?” It’s been asleep for ${world.slept}. And it knows the way to ${called(worldOf(world.index + 1))}.`;
    case "water": return trip.drops.length === 1 ? "With no weight, water’s a ball. Swim into it to drink it." : null;
    case "caught": return trip.chapter === "down" ? "Too fast. The computer’s slowing her down." : null;
    case "crystal": return trip.crystals === 1 && trip.known === 1 && !made.engine ? "A crystal. Wren’s engine likes them. The more she has, the further she goes." : null;
    case "ride": return "Left and right to drive. Press to jump, and push down to get off.";
    case "wave": return "It’s waving back. It wants to come along.";
    case "friend": return "Somebody small has come aboard. They’ve never been anywhere else.";
    case "make": return choice?.of === "drawers" ? parts[optionsOf(trip)[choice.at].part!].done : `Now she can get to ${called(worldOf(made.engine))}.`;
    default: return null;
  }
}

export type Dial = { name: string; unit: string; most: number; ticks: number; read: (trip: Trip) => number; format: (value: number) => string; scale?: (value: number) => string; zones?: readonly { from: number; to?: number; tone: "good" | "warn" | "bad" }[] };
const tenth = (value: number) => value.toFixed(1);
const whole = (value: number) => String(Math.round(value));
const speed: Dial = { name: "Speed", unit: "km/s", most: 12, ticks: 3, read: (trip) => trip.speed, format: tenth, zones: [{ from: 10.9, tone: "good" }] };
const fast: Dial = { ...speed, most: 80, ticks: 20, format: whole, zones: undefined };
const home: Dial = { name: "From home", unit: "thousand km", most: 400, ticks: 100, read: (trip) => trip.high / 1000, format: whole };
const felt: Dial = { name: "You weigh", unit: "of what you do", most: 100, ticks: 25, read: (trip) => (trip.weight / 9.8) * 100, format: (value) => `${whole(value)} %` };
const best: Dial = { name: "Highest jump", unit: "m", most: 8, ticks: 2, read: (trip) => Math.max(trip.best, trip.jump && !trip.you.inside ? trip.jump.top - trip.jump.from : 0), format: tenth };
const high: Dial = { name: "Height", unit: "m", most: 16, ticks: 4, read: ({ you, world }) => Math.max(0, you.y - STAND - world.ground(you.x)), format: tenth };
const height = ({ ship, world }: Trip) => Math.max(0, ship.y - (world.ground(ship.x) - FEET));
const up: Dial = { name: "Height", unit: "m", most: 120, ticks: 30, read: height, format: whole };
const sinking: Dial = { name: "Sinking", unit: "m/s", most: 12, ticks: 3, read: (trip) => Math.max(0, -trip.ship.vy), format: tenth, zones: [{ from: 0, to: 2.2, tone: "good" }, { from: 4.5, tone: "bad" }] };
const line: Dial = { name: "Line out", unit: `of ${LINE} m`, most: 40, ticks: 10, read: outBy, format: whole, zones: [{ from: LINE - 4, tone: "warn" }] };
const going: Dial = { name: "Your speed", unit: "m/s", most: 6, ticks: 2, read: ({ you }) => Math.hypot(you.vx, you.vy), format: tenth };
const power: Dial = { name: "Power", unit: "%", most: 100, ticks: 25, read: ({ wing }) => [35, 55, 75, 100][wing], format: whole, zones: [{ from: 0, to: 60, tone: "warn" }, { from: 90, tone: "good" }] };
const heat: Dial = { name: "Outside", unit: "°C", most: 2000, ticks: 500, read: ({ ship }) => 20 + ship.hot * 1650, format: (value) => String(Math.round(value / 10) * 10), scale: (value) => String(value), zones: [{ from: 1200, tone: "bad" }] };
const above: Dial = { name: "Height", unit: "km", most: 120, ticks: 30, read: ({ high: far }) => far, format: (value) => (value < 10 ? tenth(value) : whole(value)) };
const engine: Dial = { name: "Engine", unit: "", most: 12, ticks: 3, read: ({ made }) => made.engine + 1, format: whole };
/** Green from where there are enough of them to go on. */
const purse = (trip: Trip): Dial => {
  const price = wants(trip);
  return { name: "Crystals", unit: price ? `of ${price}` : "to spend", most: Math.max(24, Math.ceil(price / 12) * 16), ticks: 8, read: (now) => now.crystals, format: whole, zones: price ? [{ from: price, tone: "good" }] : undefined };
};

/** The two that matter now. */
export function dials(trip: Trip): readonly [Dial, Dial] {
  if (trip.choice) return [purse(trip), trip.choice.of === "chart" ? engine : { name: "Made", unit: `of ${3 * BEST}`, most: 3 * BEST, ticks: 5, read: ({ made }) => made.pack + made.boots + made.magnet, format: whole }];
  switch (trip.chapter) {
    case "aboard": return trip.known > 1 ? [purse(trip), speed] : [power, speed];
    case "outside": return [line, going];
    case "burn": return [speed, felt];
    case "between": return [purse(trip), fast];
    case "down": return [sinking, up];
    case "landed": case "walk": return [purse(trip), trip.world.wings ? high : best];
    case "up": return [up, felt];
    case "fall": case "sea": return [heat, above];
    default: return [home, speed];
  }
}
