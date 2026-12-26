/* The last line on the back of each: what the house has to say about it. One that isn't in here says what they all could. */
const words: Record<string, string> = {
  workshop: "No part of this product was planed by a computer.",
  studio: "Warranty void if played before nine in the morning.",
  shop: "Lamp not included. Lamp never included.",
  home: "Turning the lights off here does not turn off yours.",
  money: "Contains no money. We looked.",
  trains: "Runs on time. Yours, not theirs.",
  inbox: "Replying to all is a choice you make.",
  volta: "Do not operate the car while operating the car.",
  forge: "Lift the cartridge with your knees.",
  cumulus: "Weather may differ from the weather.",
  gavel: "Scratching your nose may cost you a clock.",
  nocturne: "Rewind before returning. There is nothing to rewind.",
  apogee: "If it leaves the machine by itself, stand back.",
  embers: "Keep away from water, and from the other cards.",
  hairpin: "The brake is the other one.",
  plectrum: "Blisters are not covered by the guarantee.",
  spinet: "Please wash your hands. The keys remember.",
  ribbon: "Contains no letters. You’ll have to bring your own.",
  overhang: "The machine has never been beaten by a machine.",
  wrap: "Each bubble tested once, at the factory. We’re sorry.",
};
export const smallPrintOf = (slug: string) => words[slug] ?? "Do not blow into the cartridge. It never helped.";
