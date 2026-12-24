/* What's on, and what's out on loan. Every film, everybody in it and every place it's gone to is made up. */

export type FilmId = "delayed" | "east" | "keeper" | "lamp" | "water" | "king" | "umbrellas" | "reverse" | "surveyor" | "landing" | "tall" | "snowed" | "garden" | "pistols" | "floors" | "menders" | "length" | "insured" | "address" | "birches" | "nil" | "volcano" | "spare" | "cat";

export const genres = ["Drama", "Comedy", "Thriller", "Crime", "Romance", "Family", "Documentary", "Science fiction", "Music", "Horror"] as const;
export type Genre = (typeof genres)[number];
/** What it's like to sit through. Two films with the same ones suit the same evening. */
export const moods = ["Rain on the window", "Laughs, quietly", "Nobody speaks", "Wide awake", "Good before bed", "Best with company"] as const;
export type Mood = (typeof moods)[number];

export type Film = {
  id: FilmId;
  title: string;
  director: string;
  year: number;
  /** In seconds. */
  long: number;
  genres: Genre[];
  moods: Mood[];
  /** One line, for a card. */
  line: string;
  about: string;
  cast: [name: string, part: string][];
  /** Out of five, from everybody who has said. */
  liked: number;
  votes: number;
  /** The hue of its light, and how much colour there is in it. */
  hue: number;
  chroma: number;
  /** Where the print is, as it follows "The print is", and when it's back, as it follows "It's back". The ones in the building have none. */
  away?: { where: string; back: string };
};

const film = (id: FilmId, title: string, director: string, year: number, long: string, [hue, chroma]: [number, number], genres: Genre[], moods: Mood[], [liked, votes]: [number, number], line: string, about: string, cast: string, away?: [where: string, back: string]): Film => {
  const [minutes, seconds] = long.split(":").map(Number);
  return {
    id, title, director, year, long: minutes * 60 + seconds, genres, moods, line, about, liked, votes, hue, chroma,
    cast: cast.split(", ").map((one) => one.split(": ") as [string, string]),
    ...(away && { away: { where: away[0], back: away[1] } }),
  };
};

export const films: Film[] = [
  film("delayed", "The 23:10, Delayed", "Marit Oster", 2019, "3:40", [250, 0.11], ["Drama", "Romance"], ["Rain on the window", "Good before bed"], [4.6, 812],
    "Two strangers, one compartment, and all of the weather.", "The last train of the night sets off forty minutes late into the worst storm in thirty years. Nobody on it is in a hurry any more. That turns out to be the best thing that could have happened to two of them.",
    "Ilse Brandvold: The woman in 14A, Tomas Quill: The man in 14B, Aune Halden: The conductor, Bram Lisle: The announcement"),
  film("east", "Fourth Floor, Facing East", "Yusra Pell", 2021, "3:30", [35, 0.12], ["Drama"], ["Nobody speaks", "Good before bed"], [4.4, 640],
    "A cat, a window, and everybody else’s evening.", "One window, one night, one cat. Across the street people come home, fall out, make soup and fall asleep in front of the television. The cat has seen this one before.",
    "Biscuit: The cat, Oren Valli: The neighbour with the trumpet, Dita Marsh: Third floor, left, Paul Okonjo-Reed: The man with the plant"),
  film("keeper", "The Keeper’s Arithmetic", "Fergus Alder", 1974, "3:36", [85, 0.1], ["Drama", "Thriller"], ["Nobody speaks", "Wide awake"], [4.7, 1204],
    "He has counted every ship for thirty years. Tonight it doesn’t add up.", "Every night the keeper counts the ships out and counts them in again. The sums have always come right. Then, in a fog, he gets one more than he started with.",
    "Edmund Rook: The keeper, Signe Vaur: The voice on the wireless, Hal Penhallow: The other keeper"),
  film("lamp", "The Lamp Was Left On", "Colette Amaro", 1961, "3:24", [60, 0.13], ["Music", "Romance"], ["Laughs, quietly", "Best with company"], [4.5, 977],
    "Nobody’s in. The shadows make the most of it.", "They went away for the weekend and forgot the lamp. A coat stand asks a floor lamp to dance. What follows is the best party the flat has ever had, and nobody will ever know.",
    "Ada Fennimore: Her shadow, Lucien Sorrel: His shadow, The Linden Street Trio: The wireless next door"),
  film("water", "Low Water", "Ines Tavares-Holm", 2016, "3:50", [205, 0.08], ["Drama", "Science fiction"], ["Nobody speaks", "Rain on the window"], [4.8, 1530],
    "She rows out to see how deep it is. It’s looking back.", "Once a year, on the lowest tide, a woman rows out to the middle of the bay and lets down a lamp on a rope. Her mother did it, and her grandmother. This is the year something pulls.",
    "Runa Skeld: The woman in the boat, Itself: The other one"),
  film("king", "The Cardboard King", "Anselm & Dot Pevery", 1988, "3:45", [18, 0.13], ["Family", "Comedy"], ["Laughs, quietly", "Best with company"], [4.9, 2210],
    "A play in three acts and one shoebox.", "He has a paper crown, a paper ship and a paper temper. What he hasn’t got is a sea, so somebody in the wings had better turn the handle. Performed on the kitchen table, once, for an audience of two.",
    "Anselm Pevery: The King, Dot Pevery: The sea and all of the fish, Mister Button: The curtain"),

  film("umbrellas", "Nineteen Umbrellas", "Hana Lindqvist", 2012, "7:12", [25, 0.12], ["Romance", "Drama"], ["Rain on the window", "Good before bed"], [4.3, 388],
    "Eighteen of them match.", "A photographer takes the same crossroads from the same roof every wet morning for a year. On the last day one umbrella looks up.",
    "Noemi Carrow: The photographer, Felix Dunmore: The red umbrella", ["at a film club in Tarrow Bay", "Sunday"]),
  film("reverse", "Reverse the Charges", "Leo Marchetti-Boyd", 1979, "8:40", [10, 0.12], ["Romance", "Comedy"], ["Laughs, quietly", "Wide awake"], [4.1, 265],
    "They only talk when the other one’s paying.", "She’s in a call box and he’s in a kitchen, four hundred miles and one bad line apart. Neither will say it first. Both can hear the money running out.",
    "Greta Loam: Her, Sidney Farrow: Him, Pearl Adeyo: The operator", ["in the projection box, being mended", "Thursday"]),
  film("surveyor", "The Surveyor", "Ruben Haas-Oduya", 2008, "11:05", [255, 0.1], ["Crime", "Thriller"], ["Wide awake", "Nobody speaks"], [4.4, 701],
    "The island isn’t on any map. The prints are his.", "A mapmaker is sent to measure an island that keeps a little ahead of him. By the third contour he has noticed whose hand it is.",
    "Marcus Eld: The surveyor, Joan Pettifer: The boatwoman", ["on the mail boat to Saint Orrin", "when the wind drops"]),
  film("landing", "The Eleventh Landing", "Vera Constantin", 1966, "9:30", [45, 0.13], ["Thriller", "Horror"], ["Wide awake", "Best with company"], [4.2, 533],
    "There are ten floors. She has counted.", "Mrs Adler has gone up the same stairs for forty years. On the night the lift breaks there’s one more landing than there was, with a light on, and somebody coming down.",
    "Ottoline Marr: Mrs Adler, Kit Warrender: Somebody", ["at a festival in Lower Marsh", "Monday"]),
  film("tall", "Tall for His Age", "Pip Oyelaran", 2020, "5:20", [88, 0.12], ["Family", "Comedy"], ["Laughs, quietly", "Best with company"], [4.7, 1480],
    "A new boy at school. The ceilings are a problem.", "It’s the giraffe’s first day. He’s been told to sit at the back, keep his head down and not eat the display. He manages one of them.",
    "Teddy Nkemelu: Gerald, Miss Alba Finch: Herself", ["at a school in Netherby, by demand", "Friday"]),
  film("snowed", "Snowed In, Again", "Aksel Lunde", 2017, "6:06", [230, 0.03], ["Comedy", "Drama"], ["Good before bed", "Laughs, quietly"], [4.0, 299],
    "Day nine. They have run out of jigsaw.", "Two brothers who don’t get on, one cabin, one spoon. Outside it’s very beautiful, which is starting to annoy both of them.",
    "Odd Lunde: Odd, Even Lunde: Even", ["somewhere under the Hallin pass", "in the spring, probably"]),
  film("garden", "Nobody Waters the Moon", "Imogen Tait", 2023, "10:15", [150, 0.09], ["Science fiction", "Family"], ["Nobody speaks", "Good before bed"], [4.6, 890],
    "One gardener, one seed, no rain.", "The last person on the moon was meant to lock up and come home. She’d just planted something, though. You can’t leave it when you’ve just planted something.",
    "Cora Whitlow: The gardener, Anders Bly: Earth", ["at the observatory in Fell End", "after the full moon"]),
  film("pistols", "Pistols and Toast", "Bertrand Loy", 1982, "4:44", [50, 0.13], ["Comedy"], ["Laughs, quietly", "Best with company"], [4.5, 1102],
    "At dawn. Three and a half minutes. Runny.", "Two gentlemen have insulted each other’s marmalade. Honour demands breakfast.",
    "Rex Ambler: The soft one, Hugo Penn-Darrow: The hard one, Two slices: The seconds", ["at a hotel in Marlow Sands", "Wednesday, by breakfast"]),
  film("floors", "Eighty-Eight Floors", "Theo Baptiste-Lowe", 1959, "8:08", [75, 0.1], ["Music", "Drama"], ["Wide awake", "Best with company"], [4.8, 1344],
    "The lift plays every one of them.", "A lift operator who can’t read music takes a famous pianist to the top of the tallest building in town, stopping at every floor. By the roof they have a tune.",
    "Cassius Monday: The operator, Lena Voss-Aguilar: The pianist", ["in a jazz cellar in Port Sallow", "Saturday, late"]),
  film("menders", "The Menders", "Agnes Rothwell", 2014, "9:52", [30, 0.09], ["Drama", "Romance"], ["Nobody speaks", "Rain on the window"], [4.2, 410],
    "They share a shop, a kettle and nothing else.", "He mends plates and she mends coats. They were married once, and the lease has a year to run. Then someone brings in something that needs both of them.",
    "Harriet Osei: Coats, William Thorn: Plates", ["being restored, as it happens", "in the new year"]),
  film("length", "Length Forty", "Sol Nakagawa-Reyes", 2022, "5:58", [195, 0.09], ["Documentary"], ["Nobody speaks", "Good before bed"], [4.3, 356],
    "Seventy-one, and not stopping at the wall.", "Every morning at six Marguerite swims a mile and says nothing to anybody. One morning we asked if we could get in.",
    "Marguerite Dahl: Herself", ["at the baths in Kelder, being shown on the water", "Tuesday"]),
  film("insured", "Fully Insured", "Conrad Blyth", 1971, "7:49", [260, 0.12], ["Crime", "Comedy"], ["Wide awake", "Laughs, quietly"], [4.1, 478],
    "The perfect crime. If only it would light.", "Mr Pym has a damp house, a dry policy and a box of matches. It has been raining for eleven days.",
    "Desmond Pym-Hollis: Mr Pym, Constable Ruth Arlo: Herself", ["being held as evidence", "after the hearing"]),
  film("address", "No Such Address", "Lotte Verbeek-Shaw", 2011, "8:26", [215, 0.08], ["Romance", "Drama"], ["Rain on the window", "Good before bed"], [4.6, 723],
    "Every letter comes back but one.", "A postman delivers four hundred letters to a house that isn’t there. He’d stop, but the handwriting is lovely. Then a reply comes, and it has no stamp.",
    "Ignatius Moor: The postman, Elspeth Rae: The handwriting", ["in the post", "any day now"]),
  film("birches", "Eleven Birches", "Pavel Istrin", 1969, "10:41", [140, 0.04], ["Horror", "Drama"], ["Nobody speaks", "Wide awake"], [4.5, 866],
    "There were ten on the way in.", "Her grandmother told her three things about the wood: stay on the path, don’t whistle, and count the trees. She did the first two.",
    "Mila Sarkany: The girl, Not credited: The eleventh", ["in a barn outside Ostrey", "before dark, they promise"]),
  film("nil", "Nil All", "Dermot Quaye", 2018, "6:30", [150, 0.11], ["Documentary", "Comedy"], ["Laughs, quietly", "Best with company"], [3.9, 212],
    "Ninety minutes in which nothing happens, in six.", "The longest run without a goal in the history of the Dunmere Sunday League, told by the two goalkeepers, who became friends.",
    "Big Col: Goalkeeper, Little Col: Goalkeeper", ["at the clubhouse in Dunmere", "after the replay"]),
  film("volcano", "The Volcano Next Door", "Rosa Quintanar", 2015, "6:54", [15, 0.09], ["Family", "Comedy"], ["Good before bed", "Laughs, quietly"], [4.7, 1290],
    "He was here first. He’s very good about the washing.", "The Bellamys’ new neighbour is large, quiet and four thousand years old. He only wants to be asked round.",
    "June Bellamy: June, Uncle Ferro: The volcano", ["at a village hall in Upper Sarn", "Sunday"]),
  film("spare", "Spare Key", "Dolores Finch-Amadi", 1984, "9:14", [55, 0.13], ["Drama", "Thriller"], ["Wide awake", "Rain on the window"], [4.3, 594],
    "It’s under the horizon.", "Her brother left her a house, a map and a car with one headlight. He didn’t say which way up the map goes. She has until the sun’s down.",
    "Renata Cole: The sister, Boyd Hask: The man at the pump", ["at the drive-in, Mile Forty", "Thursday"]),
  film("cat", "The Cat Did It", "Percival Snow", 1993, "7:33", [90, 0.11], ["Crime", "Family"], ["Laughs, quietly", "Best with company"], [4.8, 1876],
    "Nobody saw it. Two people heard it purr.", "A necklace is gone from the Countess’s bedside. There’s a ladder, a window, a butler and a saucer of cream. Inspector Gray looks everywhere but down.",
    "Lady Agatha Bligh: The Countess, Norris Gray: The inspector, Soot: No comment", ["with the Countess, who won’t give it back", "on Friday, she says"]),
];

export const filmOf = (id: FilmId) => films.find((each) => each.id === id)!;
export const isFilm = (id: string): id is FilmId => films.some((each) => each.id === id);
/** What can be watched tonight. */
export const tonight = films.filter((each) => !each.away);

/** 220 → "3:40". */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
/** 220 → "4 minutes", as you'd say it. */
export const minutes = (seconds: number) => {
  const about = Math.max(1, Math.round(seconds / 60));
  return `${about} minute${about === 1 ? "" : "s"}`;
};
