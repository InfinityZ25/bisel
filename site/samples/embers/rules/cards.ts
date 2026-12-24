/* The cards: what each costs, what it does, and how it says so. */
/** What a figure is before the card has been seasoned at a fire, and after. */
type Pair = readonly [plain: number, seasoned: number];
export type Sort = "fire" | "tend" | "habit" | "frost";
export type Rank = "first" | "common" | "fine" | "rare" | "none";

export type Figures = { hit?: Pair; times?: Pair; burn?: Pair; smoke?: Pair; shelter?: Pair; kindling?: Pair; coal?: Pair; warmth?: Pair; draw?: Pair; more?: Pair };
export type Figure = keyof Figures;

export type Recipe = Figures & {
  name: string;
  /** Fire goes on a creature, what's tended goes on the coal, and a habit stays until the fight is over. */
  sort: Sort;
  rank: Rank;
  /** In warmth. "all" takes whatever there is. */
  cost: Pair | "all";
  /** It does it to every creature there is. */
  every?: true;
  /** It burns up: gone until the next fight. */
  gone?: true;
  /** With {names} where the figures go. */
  words: string;
  /** Its figures are only for the words: what it does with them is in deeds.ts. */
  own?: true;
};

const recipes = {
  /* What every keeper sets out with. */
  ember: { name: "Ember", sort: "fire", rank: "first", cost: [1, 1], hit: [6, 9], words: "Hit for {hit}." },
  cloak: { name: "Cloak", sort: "tend", rank: "first", cost: [1, 1], shelter: [5, 8], words: "Shelter {shelter}." },
  flint: { name: "Flint", sort: "fire", rank: "first", cost: [1, 1], burn: [4, 6], words: "Burn {burn}." },
  twigs: { name: "Dry twigs", sort: "tend", rank: "first", cost: [0, 0], kindling: [2, 4], words: "Kindling {kindling}." },

  /* What's easily found. */
  poker: { name: "Poker", sort: "fire", rank: "common", cost: [1, 1], hit: [8, 11], draw: [1, 1], own: true, words: "Hit for {hit}. If it’s burning, draw a card." },
  ash: { name: "Handful of ash", sort: "fire", rank: "common", cost: [1, 1], hit: [4, 6], smoke: [2, 3], words: "Hit for {hit}. Smoke {smoke}." },
  green: { name: "Green wood", sort: "fire", rank: "common", cost: [1, 1], burn: [3, 5], smoke: [1, 2], words: "Burn {burn}. Smoke {smoke}." },
  wall: { name: "Snow wall", sort: "tend", rank: "common", cost: [2, 2], shelter: [13, 18], words: "Shelter {shelter}." },
  sparks: { name: "Sparks", sort: "fire", rank: "common", cost: [1, 1], hit: [2, 2], times: [3, 5], words: "Hit {times} times for {hit}." },
  huddle: { name: "Huddle", sort: "tend", rank: "common", cost: [1, 1], shelter: [6, 8], kindling: [1, 2], words: "Shelter {shelter}. Kindling {kindling}." },
  log: { name: "Split log", sort: "fire", rank: "common", cost: [2, 2], hit: [17, 23], words: "Hit for {hit}." },
  hands: { name: "Warm hands", sort: "tend", rank: "common", cost: [0, 0], shelter: [3, 5], draw: [1, 1], words: "Shelter {shelter}. Draw a card." },
  brand: { name: "Brand", sort: "fire", rank: "common", cost: [2, 2], hit: [8, 11], burn: [4, 6], words: "Hit for {hit}. Burn {burn}." },
  bellows: { name: "Bellows", sort: "tend", rank: "common", cost: [1, 1], kindling: [3, 4], draw: [2, 2], words: "Kindling {kindling}. Draw 2 cards." },
  smoulder: { name: "Smoulder", sort: "fire", rank: "common", cost: [1, 1], every: true, burn: [3, 4], words: "Burn {burn} on everything." },
  leaves: { name: "Damp leaves", sort: "fire", rank: "common", cost: [1, 1], every: true, smoke: [2, 3], shelter: [4, 6], words: "Smoke {smoke} on everything. Shelter {shelter}." },

  /* What takes some finding. */
  fan: { name: "Fan the flames", sort: "fire", rank: "fine", cost: [1, 0], words: "Twice the burn on it." },
  back: { name: "Backdraught", sort: "fire", rank: "fine", cost: [1, 1], more: [2, 3], own: true, words: "Hit for {more} times its burn, and put the burn out." },
  choke: { name: "Choke", sort: "fire", rank: "fine", cost: [1, 1], hit: [6, 8], more: [3, 3], own: true, words: "Hit for {hit}, and {more} more for each smoke on it." },
  feed: { name: "Feed the coal", sort: "tend", rank: "fine", cost: [0, 0], warmth: [2, 2], draw: [1, 2], own: true, words: "Burn up another card. {warmth} warmth, and draw {draw}." },
  hearth: { name: "Hearthstone", sort: "habit", rank: "fine", cost: [1, 1], more: [3, 5], words: "Every turn starts with shelter {more}." },
  woodpile: { name: "Woodpile", sort: "habit", rank: "fine", cost: [1, 1], more: [2, 3], words: "Every turn starts with {more} more kindling." },
  chimney: { name: "Chimney", sort: "habit", rank: "fine", cost: [1, 0], more: [1, 1], words: "Whatever you set burning gets smoke {more} as well." },
  crackle: { name: "Crackle", sort: "fire", rank: "fine", cost: [1, 1], hit: [3, 4], own: true, words: "Hit for {hit}, once for every card played this turn." },
  thaw: { name: "Thaw", sort: "fire", rank: "fine", cost: [1, 1], hit: [11, 15], own: true, words: "Break its ice, then hit for {hit}." },
  blanket: { name: "Old blanket", sort: "tend", rank: "fine", cost: [1, 1], shelter: [7, 10], own: true, words: "Shelter {shelter}. Twice that below half your coal." },
  lantern: { name: "Lantern", sort: "tend", rank: "fine", cost: [1, 1], shelter: [6, 9], warmth: [1, 1], own: true, words: "Shelter {shelter}. {warmth} more warmth next turn." },
  scorch: { name: "Scorched snow", sort: "fire", rank: "fine", cost: [2, 2], every: true, burn: [6, 9], words: "Burn {burn} on everything." },
  charcoal: { name: "Charcoal", sort: "tend", rank: "fine", cost: [1, 1], coal: [6, 9], gone: true, words: "{coal} coal back. Burns up." },

  /* What's found once in a winter, if that. */
  wildfire: { name: "Wildfire", sort: "fire", rank: "rare", cost: [2, 2], every: true, burn: [5, 7], words: "Burn {burn} on everything. Then all of it bites at once." },
  slow: { name: "Slow burn", sort: "habit", rank: "rare", cost: [1, 0], words: "Burn doesn’t die down any more." },
  bonfire: { name: "Bonfire", sort: "fire", rank: "rare", cost: "all", hit: [5, 7], burn: [2, 3], own: true, words: "All your warmth. For each: hit for {hit}, burn {burn}." },
  sun: { name: "Midwinter sun", sort: "tend", rank: "rare", cost: [0, 0], warmth: [2, 3], draw: [2, 2], gone: true, words: "{warmth} warmth. Draw 2 cards. Burns up." },
  heart: { name: "Heart of the coal", sort: "habit", rank: "rare", cost: [1, 0], words: "Every turn takes 1 coal and gives 1 more warmth." },
  ring: { name: "Ring of stones", sort: "habit", rank: "rare", cost: [2, 1], words: "Shelter stays from one turn to the next." },
  last: { name: "The last log", sort: "fire", rank: "rare", cost: [3, 3], every: true, hit: [16, 22], coal: [8, 10], gone: true, words: "Hit everything for {hit}. {coal} coal back. Burns up." },
  shower: { name: "Shower of sparks", sort: "fire", rank: "rare", cost: [2, 2], hit: [3, 3], times: [5, 7], words: "Hit {times} times for {hit}." },

  /* What nobody wants. */
  frost: { name: "Frost", sort: "frost", rank: "none", cost: [1, 1], gone: true, words: "Takes 1 coal a turn while held. Burns up." },
} satisfies Record<string, Recipe>;

export type CardName = keyof typeof recipes;
export const cardNames = Object.keys(recipes) as CardName[];
export const recipeOf = (kind: CardName): Recipe => recipes[kind];

/** One card of a deck. Two of a kind are two cards. */
export type Card = { id: string; kind: CardName; better?: boolean };

export const figureOf = ({ kind, better }: Pick<Card, "kind" | "better">, name: Figure) => recipeOf(kind)[name]?.[better ? 1 : 0] ?? 0;
/** null when it takes all there is. */
export const costOf = ({ kind, better }: Pick<Card, "kind" | "better">) => {
  const { cost } = recipeOf(kind);
  return cost === "all" ? null : cost[better ? 1 : 0];
};
/** What it's aimed at. */
export const aimOf = (kind: CardName): "one" | "every" | "coal" => (recipeOf(kind).sort !== "fire" ? "coal" : recipeOf(kind).every ? "every" : "one");
export const titleOf = ({ kind, better }: Pick<Card, "kind" | "better">) => (better ? `${recipeOf(kind).name}, seasoned` : recipeOf(kind).name);
/** What it says, with its figures, or with others: those it has in the middle of a fight. */
export const wordsOf = (card: Pick<Card, "kind" | "better">, figure: (name: Figure) => number = (name) => figureOf(card, name)) => recipeOf(card.kind).words.replace(/\{(\w+)\}/g, (_, name: Figure) => String(figure(name)));

/** What there is of each rank to find on the way. */
export const found = (rank: Rank) => cardNames.filter((kind) => recipes[kind].rank === rank);
