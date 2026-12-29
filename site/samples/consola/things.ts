/* What can be earned here, and what can be bought with it. */
import type { SoundKit } from "@bisel/react";

export type RoomId = "none" | "silk" | "field" | "paper" | "topo" | "water" | "stars" | "rain" | "aurora" | "ember" | "city";
export type ShellId = "plain" | "steel" | "brass" | "smoke";

/** How many in a hundred have it, which decides what it's made of. */
export type Trophy = { id: string; name: string; how: string; share: number; earns: number };
export const trophies: Trophy[] = [
  { id: "on", name: "Power", how: "For turning it on", share: 100, earns: 40 },
  { id: "clicks", name: "It clicks", how: "For putting a cartridge in the slot", share: 81, earns: 20 },
  { id: "back", name: "The small print", how: "For reading the back of a cartridge", share: 64, earns: 20 },
  { id: "loud", name: "Neighbours", how: "For turning the sound on", share: 58, earns: 20 },
  { id: "sofa", name: "Shove up", how: "For a race in Hairpin with somebody beside you", share: 44, earns: 30 },
  { id: "window", name: "Just looking", how: "For leaving the shop with nothing", share: 41, earns: 30 },
  { id: "sleep", name: "Lights out", how: "For putting the machine to sleep", share: 33, earns: 30 },
  { id: "sealed", name: "Yours sincerely", how: "For typing a letter in Ribbon to its end", share: 29, earns: 30 },
  { id: "roll", name: "To the last hole", how: "For playing a roll of Spinet to its end", share: 27, earns: 30 },
  { id: "first", name: "First to the flag", how: "For winning a race in Hairpin", share: 24, earns: 40 },
  { id: "company", name: "Three’s company", how: "For getting two friends into a party", share: 22, earns: 40 },
  { id: "sheet", name: "Not one left", how: "For popping a whole sheet of Wrap", share: 18, earns: 40 },
  { id: "fifty", name: "Fifty in a row", how: "For fifty notes of Plectrum without a slip", share: 16, earns: 40 },
  { id: "ten", name: "Ten storeys", how: "For ten slabs in Overhang", share: 14, earns: 50 },
  { id: "spotless", name: "Nothing to rub out", how: "For a letter in Ribbon without one wrong key", share: 11, earns: 60 },
  { id: "heart", name: "By heart", how: "For saying ten notes back to Spinet", share: 9, earns: 60 },
  { id: "tidy", name: "Not a blade of grass", how: "For a race in Hairpin that never left the road", share: 8, earns: 60 },
  { id: "sixty", name: "Sixty a minute", how: "For sixty words a minute in Ribbon", share: 7, earns: 80 },
  { id: "straight", name: "Dead straight", how: "For five in a row in Overhang, not a hair off", share: 6, earns: 80 },
  { id: "nans", name: "Faster than Nan", how: "For a lap of Hairpin quicker than hers", share: 5, earns: 80 },
  { id: "clean", name: "Not a note dropped", how: "For a whole song of Plectrum, every note of it", share: 4, earns: 80 },
  { id: "shelf", name: "The whole shelf", how: "For playing every cartridge at least once", share: 3, earns: 120 },
  { id: "nobody", name: "Nobody home", how: "For leaving it alone until it played by itself", share: 1, earns: 100 },
];
export type Rarity = "common" | "uncommon" | "rare" | "unheard";
export const rarityOf = ({ share }: Trophy): Rarity => (share > 35 ? "common" : share > 12 ? "uncommon" : share > 2 ? "rare" : "unheard");

export type Ware = { id: string; name: string; about: string; price: number; /** In megabytes: it has to come down first. */ size: number } & ({ kind: "room"; room: RoomId } | { kind: "kit"; kit: SoundKit } | { kind: "shell"; shell: ShellId });
export const wares: Ware[] = [
  { id: "room-water", kind: "room", room: "water", name: "Shallow end", about: "The floor of a pool, about four in the afternoon", price: 60, size: 212 },
  { id: "room-stars", kind: "room", room: "stars", name: "No street lamps", about: "A night sky, and by day a chart of one", price: 60, size: 340 },
  { id: "room-topo", kind: "room", room: "topo", name: "Contours", about: "Hills, seen by someone who has to walk them", price: 40, size: 96 },
  { id: "room-rain", kind: "room", room: "rain", name: "Staying in", about: "Rain on a window that isn’t yours to clean", price: 80, size: 288 },
  { id: "room-aurora", kind: "room", room: "aurora", name: "Far north", about: "Curtains of light. No draught", price: 90, size: 410 },
  { id: "shell-steel", kind: "shell", shell: "steel", name: "Steel", about: "Brushed, and it takes the light with it", price: 90, size: 64 },
  { id: "shell-brass", kind: "shell", shell: "brass", name: "Brass", about: "For people who own a telescope", price: 140, size: 64 },
  { id: "shell-smoke", kind: "shell", shell: "smoke", name: "Smoke", about: "Dark whatever the hour", price: 50, size: 40 },
  { id: "kit-metal", kind: "kit", kit: "metal", name: "Toolbox", about: "Everything sounds like a spanner put down carefully", price: 40, size: 118 },
  { id: "kit-wood", kind: "kit", kit: "wood", name: "Marimba", about: "Rosewood, tuned by ear", price: 40, size: 124 },
  { id: "kit-arcade", kind: "kit", kit: "arcade", name: "1984", about: "Square waves with rounded manners", price: 40, size: 1 },
];
export const wareOf = (id: string) => wares.find((ware) => ware.id === id);

/** What every machine comes with. The rest comes from the shop. */
export const ROOMS: { id: RoomId; name: string }[] = [
  { id: "none", name: "Nothing" }, { id: "silk", name: "Silk" }, { id: "field", name: "Pins" }, { id: "paper", name: "Paper" }, { id: "topo", name: "Contours" }, { id: "water", name: "Shallow end" }, { id: "rain", name: "Staying in" }, { id: "stars", name: "No street lamps" }, { id: "aurora", name: "Far north" },
];
export const KITS: { id: SoundKit; name: string }[] = [{ id: "felt", name: "Felt" }, { id: "glass", name: "Glass" }, { id: "wood", name: "Marimba" }, { id: "metal", name: "Toolbox" }, { id: "arcade", name: "1984" }];
export const SHELLS: { id: ShellId; name: string }[] = [{ id: "plain", name: "As it came" }, { id: "steel", name: "Steel" }, { id: "brass", name: "Brass" }, { id: "smoke", name: "Smoke" }];
