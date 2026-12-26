/* What there is to type: short letters from people who live round here. Each line is as it stands on the paper, and none is longer than the paper is wide. */

export type LevelId = "fridge" | "door" | "office";
export type Level = {
  id: LevelId;
  name: string;
  hard: 1 | 2 | 3;
  /** Which keys it takes, for whoever is still looking for them. */
  takes: string;
  /** Who else types it, and how many words they do in a minute. Those who live here have a record of their own instead. */
  friends: Record<string, number>;
  letters: string[][];
};

/** The most that fits on a line. */
export const WIDE = 32;

export const levels: Level[] = [
  {
    id: "fridge", name: "On the fridge", hard: 1, takes: "small letters only", friends: { bea: 24, olu: 33, ines: 43 },
    letters: [
      ["the cat has had her tea", "she will say she has not", "do not believe the cat"],
      ["we are out of milk", "we are out of jam", "we are not out of soap", "so please use some"],
      ["there is one bun left", "it has my name on it", "i wrote it in the icing"],
      ["gone to look for the dog", "the dog is looking for me", "one of us will be back soon"],
    ],
  },
  {
    id: "door", name: "To next door", hard: 2, takes: "with capitals", friends: { bea: 19, olu: 28, ines: 38 },
    letters: [
      ["Dear Olu,", "The drums are very good.", "At two in the morning they are", "still very good, and very loud.", "Please go to bed.", "Nan"],
      ["Dear Ines,", "Your lamp shines into my room.", "I have begun to read by it.", "Please leave it on until ten.", "There are two chapters left.", "Vera"],
      ["Dear Bea,", "Your parcel came to us again.", "It hums when it is picked up,", "so it is in the bath for now,", "and nobody here has washed.", "Teo"],
      ["Dear Pilar,", "Thank you for the soup.", "We have kept the pot, the lid,", "the spoon, and the tablecloth.", "Come and get them on Sunday,", "and bring more soup."],
    ],
  },
  {
    id: "office", name: "To the office", hard: 3, takes: "every key there is", friends: { bea: 16, olu: 25, ines: 34 },
    letters: [
      ["To the Lost Property Office,", "I’ve lost an umbrella. It’s", "black, and it folds. Don’t they", "all? If somebody’s handed in a", "better one, I’ll say it’s mine.", "Yours, and still wet, Vera"],
      ["To whoever makes the kettles,", "Mine whistles in B flat.", "Is that usual? My last one", "couldn’t hold a note, and I’d", "grown used to singing alone.", "Yours in harmony, Nan"],
      ["To the Timetable Department,", "Why’s the quarter past nine", "always here at twenty past?", "Couldn’t you just call it that?", "We’d all be on time by Monday.", "Bea, Platform Two"],
      ["To the Head of Guarantees,", "It says it’ll last a lifetime.", "Whose? The toaster’s, or mine?", "I’m asking because it’s smoking,", "and I’ve only just sat down.", "Awaiting your reply, Olu"],
    ],
  },
];
export const levelOf = (id: string) => levels.find((level) => level.id === id);
/** One of them, however many have gone before it. They come round again. */
export const letterOf = ({ letters }: Level, turn: number) => letters[turn % letters.length];
/** As it's typed. A new line is a key as well. */
export const textOf = (lines: readonly string[]) => lines.join("\n");
