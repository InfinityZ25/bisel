/* The things that are sold, in words. What they look like is in things/. */

export type Taste = "kitchen" | "sea" | "noise" | "time" | "grand" | "sad" | "metal" | "paper";
/** Something to be seen up close, and whether it's good news. */
export type Mark = { name: string; note: string; tells: 1 | 0 | -1 };
export type Lot = {
  id: string;
  title: string;
  /** Whose work, as far as anyone will admit. */
  by: string;
  story: string;
  condition: string;
  /** What the house says it will fetch. */
  estimate: [low: number, high: number];
  /** What it's really worth, which the house doesn't say. */
  worth: number;
  tastes: Taste[];
  /** Said about it when nobody bids. */
  asides: [string, string];
  marks: [Mark, Mark, Mark];
};

export const lots: Lot[] = [
  /* ---- Household errors ---- */
  {
    id: "teapot", title: "Teapot with two spouts", by: "Stoneware, by a married couple",
    story: "Made for two people who had stopped speaking but not stopped drinking tea. It pours for both of them at once. Neither ever had to ask.",
    condition: "One chip, on his side.", estimate: [80, 120], worth: 190, tastes: ["kitchen", "sad"],
    asides: ["It pours in both directions, madam. So do most families.", "The lid is original. The silence is included."],
    marks: [
      { name: "The left spout", note: "Worn smooth. She drank more than he did.", tells: 0 },
      { name: "The knob on the lid", note: "A second knob has been sanded off. It’s the only pot of its kind with one.", tells: 1 },
      { name: "The foot", note: "Two sets of initials, fired in, with a small heart scratched between them. Later, a line through the heart. Later still, the line rubbed out.", tells: 1 },
    ],
  },
  {
    id: "stool", title: "Three-legged stool with four legs", by: "Unknown, then an optimist",
    story: "It stood perfectly well on three. A previous owner felt sorry for it. It has rocked ever since, and it’s sold with the beer mat.",
    condition: "Three legs excellent. One leg keen.", estimate: [60, 90], worth: 45, tastes: ["kitchen"],
    asides: ["A quarter of it is much younger than the rest.", "Do sit on it. Not for long."],
    marks: [
      { name: "The fourth leg", note: "It’s a chair leg. It’s from our chairs.", tells: -1 },
      { name: "The seat", note: "Polished by about a hundred years of somebody waiting.", tells: 0 },
      { name: "The beer mat", note: "A name and a telephone number. The ink has run at the last two figures.", tells: 0 },
    ],
  },
  {
    id: "umbrella", title: "Umbrella for indoors", by: "Pargeter & Daughters, who were careful people",
    story: "Made entirely of lace, for a house where it was known to be bad luck to open one. She took the view that this wasn’t one.",
    condition: "Never been wet.", estimate: [40, 60], worth: 95, tastes: ["sad", "grand"],
    asides: ["It keeps off nothing at all, beautifully.", "In the event of weather, stay in."],
    marks: [
      { name: "The lace", note: "Eleven thousand knots, all of them tied by hand, one of them in anger.", tells: 1 },
      { name: "The handle", note: "Tooth marks. A small dog, or a large worry.", tells: 0 },
      { name: "The tip", note: "Silver, under the black. Nobody has mentioned it to the house, and nor shall we.", tells: 1 },
    ],
  },
  {
    id: "candle", title: "Candle, burnt at both ends", by: "The night shift",
    story: "Property of a junior doctor who was also in a band. It gave twice the light for half as long, and he says he’d do it again.",
    condition: "Four inches left in the middle.", estimate: [30, 50], worth: 30, tastes: ["sad", "metal"],
    asides: ["There’s an evening left in it, if you’re quick.", "The holder is brass. The candle is a lesson."],
    marks: [
      { name: "The left wick", note: "Out since about four in the morning.", tells: 0 },
      { name: "The wax", note: "A thumbprint, and beside it the first two bars of a song.", tells: 1 },
      { name: "The holder", note: "Plated. It’s tin underneath, and tired.", tells: -1 },
    ],
  },
  {
    id: "safe", title: "Very small safe", by: "Holdfast of Lower Tring Street",
    story: "Built to protect one thing the size of a walnut. The combination is known. It’s written down on a piece of paper, for safety, inside.",
    condition: "Locked.", estimate: [120, 180], worth: 280, tastes: ["metal", "grand"],
    asides: ["Something rattles. We’re all being very grown-up about it.", "It weighs what it weighs, sir. That isn’t a clue."],
    marks: [
      { name: "The dial", note: "Three numbers are cleaner than the others. Whoever owned it wasn’t a criminal, and it shows.", tells: 1 },
      { name: "The hinge", note: "Someone has tried to get in with a butter knife. The butter knife came second.", tells: 0 },
      { name: "The maker’s plate", note: "Number 1 of 1. Mr Holdfast made it for his wedding ring, and then lost his nerve.", tells: 1 },
    ],
  },
  {
    id: "bell", title: "Dinner bell, unanswered", by: "Foundry at Nether Wallow",
    story: "Rung every evening at seven for thirty-one years in a house where everybody was already in the kitchen.",
    condition: "Good voice. Slightly hurt.", estimate: [60, 100], worth: 115, tastes: ["kitchen", "noise", "metal"],
    asides: ["It can be heard for a mile. It can be ignored for further.", "I shan’t ring it. They’ll all sit down."],
    marks: [
      { name: "The rim", note: "“Coming!” is engraved here, in another hand. It’s dated the day she sold it.", tells: 1 },
      { name: "The handle", note: "Pear wood, dark from being held a moment too long.", tells: 0 },
      { name: "The crown", note: "A hairline crack. It goes quite well with the note.", tells: -1 },
    ],
  },

  /* ---- At sea, or nearly ---- */
  {
    id: "bottle", title: "Ship in a bottle, sinking", by: "A retired pilot, from memory",
    story: "Most model-makers choose the moment of leaving harbour. He had been on the other sort. It took him nine winters, and he always said it was going well.",
    condition: "Bottle perfect. Ship as described.", estimate: [150, 220], worth: 320, tastes: ["sea", "sad"],
    asides: ["The bottle floats, which is more than one can say.", "She’s been going down since before you were born, sir."],
    marks: [
      { name: "The stern", note: "There’s a man on it, the size of a comma. He’s waving. It could be either sort of wave.", tells: 1 },
      { name: "The cork", note: "Smells of rum. We checked twice.", tells: 0 },
      { name: "The water", note: "It’s window putty, combed with a real comb. You can see where he was happy.", tells: 1 },
    ],
  },
  {
    id: "map", title: "Map, the left half", by: "Captain Orlo Trask, before the argument",
    story: "Shows a coast, a palm tree, sixty paces and an arrow. The arrow points to the right. The captain’s brother had the right half, and used it to light a pipe.",
    condition: "Exactly half.", estimate: [200, 300], worth: 140, tastes: ["sea", "paper"],
    asides: ["You’d be half way there, madam.", "The right half is elsewhere. That’s rather the point of it."],
    marks: [
      { name: "The torn edge", note: "Not torn. Cut with nail scissors, slowly, by someone who was enjoying it.", tells: 0 },
      { name: "The palm tree", note: "Drawn by a man who had never seen one. It has an elbow.", tells: -1 },
      { name: "The corner", note: "A price in pencil: four shillings, and “gift shop”.", tells: -1 },
    ],
  },
  {
    id: "lighthouse", title: "Lighthouse lamp, still warm", by: "The lens-grinders of Port Amble",
    story: "It burned for eighty years on Skerrin Point and never lost a ship. When they switched it off, eleven people wrote in. One of them was a ship.",
    condition: "Working. Please don’t look at it.", estimate: [400, 600], worth: 780, tastes: ["sea", "grand", "metal"],
    asides: ["It’s for a hall, or for a very particular bedroom.", "It’s still warm. We’ve stopped asking."],
    marks: [
      { name: "The lens", note: "Not a scratch. It was polished every day by a man who had nobody to talk to.", tells: 1 },
      { name: "The gallery", note: "Forty-one small lines, in fives. Winters.", tells: 0 },
      { name: "The oil cap", note: "The number matches the point’s own log. It’s the real one.", tells: 1 },
    ],
  },
  {
    id: "fog", title: "Jar of fog", by: "Collected by hand, off Sallow Head",
    story: "Sealed on the last thick morning of the year by a ferry’s cook. It thins a little when anyone is certain of something nearby.",
    condition: "Full, we think.", estimate: [80, 120], worth: 60, tastes: ["sea", "sad", "kitchen"],
    asides: ["You’ll want to keep the lid on, sir. The last buyer hasn’t been seen since.", "Is it a lot? It’s hard to say from here."],
    marks: [
      { name: "The label", note: "“Fog, best. Use by.” And then nothing.", tells: 0 },
      { name: "The seal", note: "Broken once, and waxed again. It isn’t all the first fog.", tells: -1 },
      { name: "The fog", note: "For a moment there’s a mast in it.", tells: 1 },
    ],
  },
  {
    id: "compass", title: "Compass that points home", by: "Ferrol Quayle, instruments and regrets",
    story: "Takes no interest in the north. Wherever it’s carried the needle swings round to the same kitchen in Lower Merrin, where nobody lives now.",
    condition: "Homesick.", estimate: [180, 260], worth: 360, tastes: ["sea", "metal", "sad"],
    asides: ["No use for getting anywhere. Very good for getting back.", "It’s pointing at the door. It does that at about this time."],
    marks: [
      { name: "The needle", note: "It isn’t magnetic. It isn’t anything. It just leans.", tells: 1 },
      { name: "The rim", note: "N, E, S, W, and between them, very small: “or don’t”.", tells: 1 },
      { name: "The lid", note: "A dent the shape of a doorstep.", tells: 0 },
    ],
  },
  {
    id: "anchor", title: "Anchor, inflatable", by: "Buoyant Brothers, who meant well",
    story: "Weighs nothing, stows anywhere. Sold to the light-hearted end of the yachting world, once each.",
    condition: "Slow puncture.", estimate: [90, 140], worth: 65, tastes: ["sea"],
    asides: ["It’ll hold you in any calm.", "The brothers are no longer trading. They drifted."],
    marks: [
      { name: "The valve", note: "“Blow here in an emergency.”", tells: 0 },
      { name: "The patch", note: "A bicycle’s. The second one is a plaster, with a cartoon crab.", tells: -1 },
      { name: "The ring", note: "Solid iron. It’s the only part that ever went down.", tells: 0 },
    ],
  },

  /* ---- The estate of a late uncle ---- */
  {
    id: "pigeon", title: "Pigeon, said to be an eagle", by: "Mr Lovage, taxidermist, on commission",
    story: "Uncle told the whole family that he’d met an eagle. When they asked to see it he had until Thursday.",
    condition: "Noble, from the left.", estimate: [120, 180], worth: 210, tastes: ["sad", "grand"],
    asides: ["It’s all in how you hold yourself, madam.", "Several experts have been kind about it."],
    marks: [
      { name: "The beak", note: "Extended, in wax. The join has been powdered.", tells: 0 },
      { name: "The eye", note: "Glass, and a very good one. It has seen the sky over somewhere better.", tells: 1 },
      { name: "The ring on its leg", note: "“If found, return to N. Pocock.” Racing pigeon. It won things.", tells: 1 },
    ],
  },
  {
    id: "portrait", title: "Portrait of somebody else", by: "School of the man next door",
    story: "Uncle paid for a portrait. The painter came on the wrong day and did the plumber, who had the good manners to look away.",
    condition: "Varnish yellow. Sitter gone.", estimate: [300, 450], worth: 560, tastes: ["grand", "paper"],
    asides: ["The back of the head is very like him, whoever he is.", "He won’t turn round. We’ve waited."],
    marks: [
      { name: "The ear", note: "The best ear this house has ever sold. Somebody loved painting it.", tells: 1 },
      { name: "The corner", note: "Signed, then signed again by someone more famous, then scratched out by the first.", tells: 1 },
      { name: "The frame", note: "Plaster. The gold leaf stops where you can’t see from the sofa.", tells: 0 },
    ],
  },
  {
    id: "boots", title: "Boots, both left", by: "Bespoke, by a cobbler with a grudge",
    story: "Uncle never paid a bill the first time. He wore them to the hearing.",
    condition: "Worn in a circle.", estimate: [60, 90], worth: 80, tastes: ["sad"],
    asides: ["They’d suit two gentlemen with one each.", "The right ones are very well, thank you. They walked."],
    marks: [
      { name: "The soles", note: "Nailed in a pattern. It’s the amount owing.", tells: 1 },
      { name: "The laces", note: "One is a length of piano wire. That can’t have been comfortable.", tells: 0 },
      { name: "The heel", note: "Hollow. Empty now, but it smells of peppermint.", tells: 0 },
    ],
  },
  {
    id: "trophy", title: "Cup for coming second", by: "Hallmarked, by a sympathetic silversmith",
    story: "For a race with two runners. Uncle won it nine years running, and gave a speech every time. The winner stopped being invited.",
    condition: "Handles large, for consolation.", estimate: [150, 200], worth: 240, tastes: ["metal", "grand", "sad"],
    asides: ["You may be the under-bidder and still get it. That would be right.", "It holds two pints, or one long evening."],
    marks: [
      { name: "The engraving", note: "“Nearly.”", tells: 1 },
      { name: "The hallmark", note: "Sterling, with an extra stamp of a small, brave face.", tells: 1 },
      { name: "The base", note: "Nine names, and they’re all his. The ninth is spelt wrong.", tells: 0 },
    ],
  },
  {
    id: "spectacles", title: "Spectacles for looking back", by: "Optik Hellmuth Brode, to a prescription",
    story: "Two mirrors where the sides ought to be, so that one always knows what’s behind one. Uncle wore them forwards into a great many things.",
    condition: "Slightly rose-coloured.", estimate: [200, 300], worth: 170, tastes: ["sad", "metal"],
    asides: ["Everything in them looks a little better than it was.", "Not for driving. Possibly for parking."],
    marks: [
      { name: "The left mirror", note: "There’s a street in it. It isn’t the one outside.", tells: 1 },
      { name: "The bridge", note: "Mended with a paper clip, bent with great feeling.", tells: -1 },
      { name: "The lens", note: "Window glass. He could see perfectly well.", tells: -1 },
    ],
  },
  {
    id: "birdcage", title: "Birdcage, locked from the inside", by: "Wirework, Halloran & Finch",
    story: "Uncle’s canary was a private person. It took its meals through the bars and its key to bed. The perch still has a slight lean, towards the window.",
    condition: "Vacant. We knocked.", estimate: [250, 350], worth: 420, tastes: ["sad", "noise", "metal"],
    asides: ["It’s very secure. It just isn’t clear for whom.", "No, sir. It let itself out."],
    marks: [
      { name: "The lock", note: "The key is in it, on the bird’s side, and turned twice.", tells: 1 },
      { name: "The perch", note: "Scratched into the wood, by something with patience: “Tuesday”.", tells: 1 },
      { name: "The floor", note: "Newspaper, open at the property page. One is ringed.", tells: 0 },
    ],
  },

  /* ---- Clocks, horns and other noises ---- */
  {
    id: "clock", title: "Clock with thirteen hours", by: "Gideon Marl, who was behind with his orders",
    story: "He needed one more hour in the day, so he built it in, between two and three in the afternoon. He spent it on the clock.",
    condition: "Correct, and nobody agrees.", estimate: [500, 700], worth: 880, tastes: ["time", "grand"],
    asides: ["It’s a quarter to thirteen, ladies and gentlemen. We have all the time in the world.", "You’d never be late again. You’d never be on time either."],
    marks: [
      { name: "The thirteenth hour", note: "Painted with more care than the others, and a very small bed beside it.", tells: 1 },
      { name: "The hands", note: "The minute hand has been bent back, and forgiven.", tells: 0 },
      { name: "The movement", note: "Signed inside: “Finished at last. What time is it?”", tells: 1 },
    ],
  },
  {
    id: "trumpet", title: "Trumpet, tied in a knot", by: "Works band, Lower Merrin",
    story: "The neighbours clubbed together. It took four of them and a vice. It can still be played, but only the sort of tune that turns back.",
    condition: "Relieved.", estimate: [400, 600], worth: 470, tastes: ["noise", "metal"],
    asides: ["It’s a reef knot, for those who sail.", "One may blow into it. One is then asked to leave."],
    marks: [
      { name: "The knot", note: "Not a crease in it. Whoever did this respected the instrument.", tells: 1 },
      { name: "The mouthpiece", note: "Lacquer gone. He practised. That was the trouble.", tells: 0 },
      { name: "The bell", note: "Stuffed with a sock at some point. A Christmas one.", tells: 0 },
    ],
  },
  {
    id: "hourglass", title: "Hourglass, fifty-nine minutes", by: "A lecturer’s, by a friend of his students",
    story: "One minute’s worth of sand was let out through a pinhole in the term before the examinations. Nobody has ever owned up, and three of them are now bishops.",
    condition: "A minute short.", estimate: [300, 400], worth: 430, tastes: ["time", "sad"],
    asides: ["You’d get a minute back every hour, sir. It adds up.", "I’ve turned it over. Now we’re all in it."],
    marks: [
      { name: "The pinhole", note: "Plugged with chewing gum, now extremely valuable chewing gum.", tells: 1 },
      { name: "The sand", note: "From Sallow Head. One of the grains is a very small tooth.", tells: 0 },
      { name: "The frame", note: "“Sorry” is carved underneath, four times, in four hands.", tells: 1 },
    ],
  },
  {
    id: "gramophone", title: "Gramophone that only sighs", by: "Orison Talking Machine Company",
    story: "Whatever record is put on it, it breathes out, slowly, as if it had just sat down. It was returned to the shop nine times and kept each time a little longer.",
    condition: "Tired, in working order.", estimate: [700, 900], worth: 1080, tastes: ["noise", "grand", "sad"],
    asides: ["It isn’t you, madam. It does it to everybody.", "There’s a dance version. It’s the same, but it means it less."],
    marks: [
      { name: "The needle", note: "Never worn. It isn’t touching the record.", tells: 1 },
      { name: "The label", note: "“Side A: Oh well. Side B: Oh well (reprise).”", tells: 0 },
      { name: "The horn", note: "If you put an ear to it, it stops, and waits for you to go.", tells: 1 },
    ],
  },
  {
    id: "violin", title: "Violin for one note", by: "Attributed, then un-attributed, to a master",
    story: "It has one string. For forty years it sat in the third row of the Merrin Symphony, waiting for its bar. It has never once come in wrong.",
    condition: "Note perfect. Perfect note.", estimate: [800, 1200], worth: 1450, tastes: ["noise", "grand"],
    asides: ["It’s an F. It’s a very good F.", "The bow is extra. The bow is always extra."],
    marks: [
      { name: "The string", note: "Gut, and tuned with a file: it can’t go flat. It can’t go anywhere.", tells: 1 },
      { name: "Inside, through the slot", note: "A label. Under it another label. Under that: “All right, it was me.”", tells: 1 },
      { name: "The chin rest", note: "Worn on the wrong side. He listened to it more than he played it.", tells: 0 },
    ],
  },
  {
    id: "telephone", title: "Telephone, off the hook", by: "General Post, exchange two",
    story: "In the spring she said “hold on a moment”, put it down on the hall table and went to see what the noise was. The line is still open. Someone’s being very patient.",
    condition: "In use.", estimate: [250, 350], worth: 260, tastes: ["noise", "sad"],
    asides: ["Do say hello if you buy it. It’s been a while.", "It isn’t the one we’re using for the telephone bids. That would be confusing."],
    marks: [
      { name: "The receiver", note: "Breathing. Perhaps a kettle.", tells: 1 },
      { name: "The dial", note: "The nought is missing. She always got the wrong people, and liked some of them.", tells: -1 },
      { name: "The cord", note: "Plaited, neatly, by someone who was on it for hours.", tells: 0 },
    ],
  },

  /* ---- The evening sale ---- */
  {
    id: "globe", title: "Globe with a continent too many", by: "Ambrose Tew, geographer, unsupervised",
    story: "There was a space in the ocean and he couldn’t bear it. He gave it rivers, a capital and a cricket team. Two expeditions went. One of them sent postcards.",
    condition: "Accurate elsewhere.", estimate: [1200, 1800], worth: 2350, tastes: ["sea", "grand", "paper"],
    asides: ["It’s the pink one. Everyone always asks.", "The postcards are lot four hundred, next year, if they arrive."],
    marks: [
      { name: "The extra continent", note: "Its capital is called Elsie. So was his wife.", tells: 1 },
      { name: "The stand", note: "Drawn on the brass, very fine: the route of the second expedition. It gets there.", tells: 1 },
      { name: "The south", note: "“Here be more of the same.”", tells: 0 },
    ],
  },
  {
    id: "crown", title: "Crown, cardboard, worn in earnest", by: "Her Majesty, aged six",
    story: "She reigned from breakfast to about four, over two brothers and a goat. The laws were just, and there was pudding. It’s the only crown we’ve sold that nobody has died for.",
    condition: "Rained on once, and pressed.", estimate: [900, 1400], worth: 1700, tastes: ["grand", "paper", "sad"],
    asides: ["The jewels are boiled sweets. Two have been tasted.", "It’s adjustable, sir. Power is."],
    marks: [
      { name: "The large jewel", note: "Raspberry. The marks on it are the goat’s.", tells: 1 },
      { name: "The band", note: "On the inside, in crayon: “property of ME”. No court has ever overturned it.", tells: 1 },
      { name: "The join", note: "Sticky tape. Later sticky tape over it. She grew.", tells: 0 },
    ],
  },
  {
    id: "goldfish", title: "Goldfish, clockwork, tame", by: "Automata by the sisters Vell",
    story: "It swims in air, in a slow circle, for as long as it’s wound, and comes when it’s called. The bowl is so it doesn’t feel looked at.",
    condition: "Wound. Pleased to see you.", estimate: [1500, 2200], worth: 2600, tastes: ["metal", "time", "grand"],
    asides: ["It’s eaten, thank you.", "Don’t tap the glass, madam. It taps back."],
    marks: [
      { name: "The key", note: "The bow is shaped like a crumb.", tells: 0 },
      { name: "The scales", note: "Three hundred and twelve, each engraved with a different face. They’re all the sisters.", tells: 1 },
      { name: "The eye", note: "It followed the glass. There’s nothing in the works that would do that.", tells: 1 },
    ],
  },
  {
    id: "key", title: "Key to a door that was bricked up", by: "The blacksmith, on both occasions",
    story: "He made the lock, the key, and then, at the family’s request, the wall. He kept the key. “You never know,” he told his son, who is selling it because he does.",
    condition: "Turns.", estimate: [600, 900], worth: 480, tastes: ["metal", "sad"],
    asides: ["It opens nothing now. But it opened it very well.", "The house is still standing. Part of it hums."],
    marks: [
      { name: "The bit", note: "Cut twice. Somebody had another one made, and it worked.", tells: -1 },
      { name: "The bow", note: "Brick dust, and it’s fresh.", tells: 1 },
      { name: "The label", note: "“Not that one.”", tells: 0 },
    ],
  },
  {
    id: "king", title: "Chess king, resigned", by: "Turned in ebony, for a bad loser",
    story: "It has a small lead weight in one side. When its game can’t be won it lies down, two or three moves before the player sees why. It has never been wrong, and never been thanked.",
    condition: "Lying down.", estimate: [2000, 3000], worth: 3600, tastes: ["grand", "sad", "time"],
    asides: ["It was standing up this morning. Take from that what you will.", "I’m told it’s the bidding, not the game."],
    marks: [
      { name: "The cross", note: "Worn away on top by people picking it up and saying “no, wait”.", tells: 1 },
      { name: "The base", note: "Felt, and under it the score of its last game. It was right again.", tells: 1 },
      { name: "The collar", note: "A crack, glued in the heat of the moment.", tells: 0 },
    ],
  },
  {
    id: "hammer", title: "The house’s second-best hammer", by: "This house, daily, since it opened",
    story: "With it we sold everything you have, at one time or another. It was retired the day it came down on a sale that nobody had finished. We’ve always felt that we owed it an evening of its own.",
    condition: "Struck, forty thousand times.", estimate: [3000, 5000], worth: 5800, tastes: ["grand", "noise"],
    asides: ["I’ll be using the other one. It’s nervous.", "Nobody tell it what it’s worth."],
    marks: [
      { name: "The striking face", note: "Under the dents there are smaller dents. Under those, one careful one: the first.", tells: 1 },
      { name: "The band", note: "Brass, and inside it, where only the turner would look: “Sold!” He was proud of it.", tells: 1 },
      { name: "The handle", note: "Five hands have worn it. The last one, by the thumb, was mine. A.T.", tells: 1 },
    ],
  },
];

export const lotOf = (id: string): Lot => lots.find((lot) => lot.id === id)!;

export type Theme = { id: string; name: string; line: string; lots: string[] };
/** The season, in the order the house lets you in. After it, things come back. */
export const season: Theme[] = [
  { id: "errors", name: "Household errors", line: "Six things that nearly work.", lots: ["teapot", "stool", "umbrella", "candle", "bell", "safe"] },
  { id: "sea", name: "At sea, or nearly", line: "Salvage, souvenirs and one jar.", lots: ["anchor", "fog", "bottle", "map", "compass", "lighthouse"] },
  { id: "uncle", name: "The estate of a late uncle", line: "He was late for everything. By order of the family.", lots: ["boots", "pigeon", "spectacles", "trophy", "birdcage", "portrait"] },
  { id: "noises", name: "Clocks, horns and other noises", line: "Please hold your applause, and your clocks.", lots: ["telephone", "hourglass", "trumpet", "clock", "gramophone", "violin"] },
  { id: "evening", name: "The evening sale", line: "Important things, by lamplight.", lots: ["key", "crown", "globe", "goldfish", "king", "hammer"] },
];
