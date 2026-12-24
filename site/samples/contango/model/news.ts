import { chance, hash, luck, oneOf } from "./chance.js";
import { families, instruments } from "./names.js";

/*
 * What happens in a day that nobody at the screen did: some of it to one firm,
 * some to a family of them, a little to everybody. It's known beforehand, by
 * the market and by nobody else, and it's what moves the prices after it.
 */

export type News = {
  id: string;
  /** Seconds since the day began. */
  at: number;
  /** Whom it's about: one of them, a family, or everybody. */
  about: { one: number } | { family: number } | "all";
  /** How much it's worth, as a share, up or down. */
  worth: number;
  kind: "news" | "figures" | "dividend";
  title: string;
  text: string;
};

/** A headline and a line under it. ~ is the name. */
type Lines = readonly (readonly [title: string, text: string])[];
const good: Lines[] = [
  [["~ finds a second use for sawdust", "It’s the first use, with a label."], ["~ buys a forest", "It was for sale because of the view, which goes first."], ["Orders for ~ booked to the spring", "Somebody is building something large and won’t say what."], ["~ gets its big saw back", "Eleven weeks at the grinder’s. It has been missed."]],
  [["~ makes a pane you can’t find", "Two of the testers are still looking."], ["~ to glaze the new station", "All of it, including the parts that will be painted over."], ["A record quarter in breakages for ~", "Other people’s."], ["~ lights the coast road", "Four hundred lamps, and a man with a ladder."]],
  [["~ runs on time for a month", "Passengers unprepared. Several missed it."], ["~ gets the tunnel", "Nine years, two hills, one signature."], ["~ sells out its summer trains", "Including the seats that face the toilet."], ["~ to carry the post again", "After forty years. Some of it is the same post."]],
  [["~ connects the islands", "They had asked not to be, but the price was good."], ["A wet winter for ~", "The reservoirs are at the brim, and so is the board."], ["~ wins the street lights", "Until 2041, or until they’re switched off."], ["~ halves the time to charge", "The time to find a plug is unchanged."]],
  [["~ is on every breakfast table", "In the survey, at least."], ["~ opens in Harrowmark", "The queue was eleven people, which there is a crowd."], ["A good harvest for ~", "And for whoever has to carry it."], ["~ puts its prices up, and nobody minds", "They mind. They pay."]],
  [["~ passes its last trial", "It works, and most of the rats have gone home."], ["Regulator says yes to ~", "Twice a day, after food."], ["~ finds what it does", "It was sold for something else for sixty years."], ["A long winter forecast, and ~ is ready", "Four million boxes, all of them orange."]],
  [["A mine for ~ stays shut", "The lift goes down. That was never the difficulty."], ["Makers fight over ~", "There’s enough for one of them."], ["~ runs short at the docks", "Two ships, and one of them is empty."]],
  [["A queue for ~ at every counter", "Travellers want it. Nobody can say why."], ["The bank behind ~ raises its rate", "By a quarter, after four hours in a small room."], ["The country behind ~ balances its books", "They were found under the other books."]],
];
const bad: Lines[] = [
  [["~ loses a barge", "It was full. It’s still full."], ["Beetles at ~", "Only in the good wood."], ["~ closes the second mill", "For a week. The first one said that too."], ["A big order for ~ falls through", "So did the floor it was for."]],
  [["A crack at ~", "In the main furnace, and in the accounts."], ["~ recalls its largest mirrors", "They were a little too honest."], ["The windows of ~ let in rain", "On the inside of the inside."], ["~ drops a year’s lenses", "One tray. It was a small year."]],
  [["Leaves, says ~", "On the line, in quantity."], ["~ mislays a train", "It was last seen at Umber Halt, leaving."], ["A signal sticks at ~", "Red, since Tuesday."], ["~ to lose its best route", "To a road, of all things."]],
  [["No wind for ~", "Eleven days. The brochure is being reprinted."], ["A dry spring at ~", "You can see the old village, and its church."], ["~ goes dark for an hour", "The hour everybody was cooking."], ["Batteries from ~ get warm", "They were sold as hand warmers in one town, and did well."]],
  [["~ takes back its jars", "The lids were fine. That was the trouble."], ["The price of sugar catches up with ~", "It had been running behind for a year."], ["Something in the vats at ~", "Alive, and by all accounts friendly."], ["A strike at ~", "For longer mornings."]],
  [["~ stops a trial", "It made no difference to anyone, which was the finding."], ["Regulator asks ~ for more", "More paper. There are nine boxes of it already."], ["~ loses its patent", "From midnight, anybody may."], ["A side effect at ~", "Whistling."]],
  [["A new seam of ~", "Under a golf course. The members are divided."], ["Makers learn to do without ~", "It took them an afternoon."], ["Warehouses full of ~", "And the doors were counted twice."]],
  [["Holders tire of ~", "All of them before lunch."], ["The bank behind ~ lowers its rate", "And its flag, by mistake."], ["The country behind ~ prints another note", "With one more nought, and a bird."]],
];
const upAll: Lines = [["The rate stays where it is", "The bank looked at it for two days and left it alone."], ["People are buying things again", "Mostly chairs. But it’s a start."], ["The strait is open", "Fourteen ships went through before breakfast."]];
const downAll: Lines = [["Fog on the strait", "Nothing sails until it lifts, and nobody will say when."], ["The bank puts the rate up", "By a quarter. It said sorry, which it doesn’t."], ["Everything costs more, says the office", "Including the office."]];
const upFamily: Lines[] = [
  [["A cold winter, a good year for wood", "The trees took their time, and it shows in the grain."]], [["The new building rules ask for more window", "At least one to a room."]], [["More people took the train last year", "Some of them on purpose."]], [["A cold spell, and everybody plugs in", "The meters are going round nicely."]],
  [["People are eating breakfast again", "Two in three, and the third has it at eleven."]], [["Everybody has the same cough", "It began on the coast and came inland by rail."]], [["The foundries are back at work", "All six, and they want everything at once."]], [["The scrip is out of fashion", "Everybody else’s money looks better this morning."]],
];
const downFamily: Lines[] = [
  [["Flat boxes, half the board", "A clever fold, and a bad day for the people who make boxes."]], [["Sand is dear", "There’s any amount of it, in the wrong places."]], [["The railways are to be looked into", "A committee of nine. They came by car."]], [["A warm week, and nobody plugs in", "The sea is lovely, if you’re not in heating."]],
  [["The larders are full", "People bought two of everything in January."]], [["Nobody has caught anything", "The healthiest month since they began counting."]], [["The foundries stop for repairs", "It was that or stop without them."]], [["The scrip is the one to have", "For now. It has said that before."]],
];

const SECONDS = 30_600;
const signed = (share: number) => `${share >= 0 ? "+" : "−"}${Math.abs(share * 100).toFixed(0)}%`;

/** Everything that's going to happen on a day, in order. The first and the last quarter of an hour are left alone: they're busy enough. */
export function newsOf(seed: number, day: number, wild: number): News[] {
  const random = luck(hash(seed, day, 77));
  const when = () => Math.round(900 + random() ** 0.9 * (SECONDS - 2400));
  const found: News[] = [];
  const add = (about: News["about"], worth: number, kind: News["kind"], [title, text]: readonly [string, string], name = "") => found.push({ id: `${day}-${found.length}`, at: when(), about, worth, kind, title: title.replaceAll("~", name), text });
  // Names go round before they come up again.
  const order = instruments.map((_, index) => index).sort((a, b) => chance(seed, day * 100 + a, 5) - chance(seed, day * 100 + b, 5));
  const many = 9 + Math.floor(random() * 4 + wild * 2);
  for (let index = 0; index < many; index += 1) {
    const one = instruments[order[index]];
    const up = random() < 0.52;
    add({ one: one.index }, (up ? 1 : -1) * one.wild * (1.1 + random() * 1.9), "news", oneOf((up ? good : bad)[one.family], random), one.name);
  }
  // Two or three firms say how the last quarter went, first thing or after lunch.
  for (let index = 0, some = 2 + Math.floor(random() * 2); index < some; index += 1) {
    const one = instruments[order[many + index]];
    if (one.family > 5) continue;
    const share = (random() - 0.45) * 0.3;
    const surprise = random() - 0.48;
    const line = surprise > 0.12 ? "Better than anybody had guessed." : surprise < -0.12 ? "They had hoped for more, and had said so." : "About what was expected, and it still moved.";
    add({ one: one.index }, surprise * one.wild * 7, "figures", [`${one.name}: sales ${signed(share)}`, line]);
  }
  const paid = instruments[order[many + 4]];
  if (paid.family < 6) add({ one: paid.index }, -0.004, "dividend", [`${paid.name} pays its dividend`, `${(paid.price * 0.011).toFixed(2)} a share, to whoever held it last night.`]);
  for (let index = 0, some = 1 + Math.floor(random() * 2.4); index < some; index += 1) {
    const family = Math.floor(random() * families.length);
    const up = random() < 0.5;
    add({ family }, (up ? 1 : -1) * (family === 7 ? 0.003 : 0.009) * (0.7 + random()), "news", oneOf((up ? upFamily : downFamily)[family], random));
  }
  if (random() < 0.3 + wild * 0.25) {
    const up = random() < 0.42;
    add("all", (up ? 1 : -1) * 0.007 * (0.8 + random() * wild), "news", oneOf(up ? upAll : downAll, random));
  }
  return found.sort((one, other) => one.at - other.at);
}

/** Whether it touches one of them, and how much of it does. */
export function touches(news: News, index: number): number {
  const instrument = instruments[index];
  if (news.about === "all") return instrument.market;
  if ("family" in news.about) return news.about.family === instrument.family ? instrument.kin : 0;
  return news.about.one === index ? 1 : 0;
}
