/* What hangs from a keeper's belt. Each changes a rule, for as long as the winter lasts. */
export const charms = {
  tooth: { name: "Flint tooth", words: "The first Fire card of every fight costs nothing, and hits 4 harder." },
  sock: { name: "Odd sock", words: "Every fight starts with shelter 8." },
  nail: { name: "Bent nail", words: "Whatever you set burning burns 1 more." },
  cup: { name: "Tin cup", words: "5 coal back after every fight." },
  hagstone: { name: "Hag stone", words: "Every fight starts with smoke 3 on everything." },
  matchbox: { name: "Matchbox", words: "The first turn of a fight has 1 more warmth and 1 more card." },
  thread: { name: "Red thread", words: "The third card you play in a turn gives shelter 3." },
  bell: { name: "Cracked bell", words: "4 warmth a turn instead of 3. Fires don’t warm you any more." },
  stub: { name: "Candle stub", words: "The first time the coal goes out, it comes back with 14." },
  cone: { name: "Pine cone", words: "Every fight starts with kindling 4, and a Fire card uses only half of what there is." },
  tongs: { name: "Iron tongs", words: "Whenever a card burns up, shelter 4 and draw one." },
  feather: { name: "Owl feather", words: "After a fight there are two more cards to choose from, and the one you take is seasoned." },
} as const;

export type CharmName = keyof typeof charms;
export const charmNames = Object.keys(charms) as CharmName[];
