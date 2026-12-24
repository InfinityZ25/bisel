/* What goes with each picture: its chapters, what's said in it, and when the people beside you can't help themselves. */
import type { FilmId } from "./films.js";
import type { MakeScene, Reach } from "./scenes/kit.js";

export type Chapter = { from: number; name: string };
export type Cue = { from: number; to: number; text: string };
export type Thrown = "heart" | "corn" | "gasp" | "laugh" | "clap" | "tear";
/** Somebody says something, or throws something, or both. */
export type Beat = { at: number; who: number; throws?: Thrown; says?: string };
export type Reel = { chapters: Chapter[]; cues: Cue[]; beats: Beat[]; /** The parts the trailer is made of: from when, and for how long. */ trailer: [from: number, long: number][]; make: () => Promise<MakeScene>; /** And what it does to the room. */ reach: () => Promise<Reach> };
export type ReelId = "delayed" | "east" | "keeper" | "lamp" | "water" | "king";

/** "12 7 Words": from the twelfth second, for seven. */
const cues = (text: string): Cue[] => text.trim().split("\n").map((row) => {
  const [, from, long, words] = row.trim().match(/^([\d.]+) ([\d.]+) (.*)$/)!;
  return { from: Number(from), to: Number(from) + Number(long), text: words };
});
/** "84 1 gasp Words": who, what they throw (or -), and what they say. */
const beats = (text: string): Beat[] => text.trim().split("\n").map((row) => {
  const [at, who, throws, ...says] = row.trim().split(" ");
  return { at: Number(at), who: Number(who), ...(throws !== "-" && { throws: throws as Thrown }), ...(says.length && { says: says.join(" ") }) };
});
const chapters = (...all: [number, string][]): Chapter[] => all.map(([from, name]) => ({ from, name }));

export const reels: Record<ReelId, Reel> = {
  delayed: {
    make: () => import("./scenes/delayed.js").then((it) => it.make),
    reach: () => import("./scenes/delayed.js").then((it) => it.reach()),
    chapters: chapters([0, "Platform two"], [38, "Leaving, in the end"], [80, "Flat country"], [124, "The viaduct"], [174, "More or less there"]),
    trailer: [[84, 3.4], [106, 4], [140.6, 3.6], [204, 5]],
    cues: cues(`
      2 5 [rain on a tin roof]
      8 5.5 We apologise for the late running of the 23:10.
      14 5 It is now the 23:50. We’ve grown fond of it.
      21 4 Is this seat taken?
      25.6 3.4 Only by my bag. It hasn’t paid.
      30 5 [a whistle, a long way down the platform]
      39 5 [the train begins to move]
      46 4.5 Going far?
      51 4.5 As far as it goes. You?
      57 4 The one before.
      66 5.5 Ladies and gentlemen, you’ll notice some weather.
      78 4 [thunder]
      85.5 3.6 That one was close.
      90 4 You’re holding my newspaper.
      94.4 3.6 I’m reading it.
      98.4 3.2 It’s upside down.
      104 4.5 I’ve got a flask. It’s only tea.
      109.4 4 “Only tea,” he says.
      115 5 My sister says I talk to anyone.
      120.6 3.4 I’m not anyone.
      126 5.4 We’re now crossing the viaduct. Do look down.
      132.6 3 Don’t look down.
      142.4 4 Were you frightened, just then?
      147 4.4 No. I just like your sleeve.
      155 4 [the rain, further away]
      163 5 What happens at the last stop?
      168.6 4.4 They turn it round and it comes back.
      178 5 [nobody says anything for a while]
      188 5 This was my stop.
      194 4 Was it?
      200 5.5 We’ll shortly be arriving, more or less.
      208 5.5 Thank you for your patience. It suited you.`),
    beats: beats(`
      15 1 laugh
      25.8 0 laugh Paid!
      58 2 - Oh, so close
      84.6 0 gasp
      97.6 1 gasp WHAT
      99 2 laugh Upside down
      121 2 heart
      129.4 0 gasp
      133 1 laugh
      148 2 heart The sleeve!
      150 0 heart
      181 2 tear I’m fine
      195 0 heart
      209 1 clap
      212 2 heart`),
  },
  east: {
    make: () => import("./scenes/east.js").then((it) => it.make),
    reach: () => import("./scenes/east.js").then((it) => it.reach()),
    chapters: chapters([0, "Six o’clock"], [40, "Supper, opposite"], [84, "Everybody’s television"], [126, "Ten to four"], [178, "East"]),
    trailer: [[22, 3.6], [64, 4], [100, 4], [203, 5]],
    cues: cues(`
      3 5 [a trumpet, not very well]
      10 5 He has a lesson on Thursdays. It’s Friday.
      22 5 Six o’clock. The lights come on in the order they always do.
      30 4.6 Third floor, right, first. She runs up the stairs.
      42 4.6 [two spoons]
      49 5 Soup again. They’ve stopped apologising for it.
      58 5.4 He tells the plant about his day. It’s coming on nicely.
      68 5 The moon’s up. Nobody’s noticed but one of us.
      78 4 [the trumpet finds the note]
      82.4 3.4 There it is.
      86 5 [a television, through two walls]
      93 5 She thinks nobody can see.
      99 5 One of us can see.
      108 5 Goodnight, trumpet.
      118 5.6 There’s a torch under those covers, and a very good book.
      127 5 [the city, breathing out]
      136 5.6 Ten to four belongs to cats and bakers.
      150 5 He’s fallen asleep in the adverts.
      164 5 [a page turning]
      172 4.4 One more chapter, then.
      180 5 [birds, arguing]
      189 5 It comes up over there. It always has.
      197 5 It takes its time, and then it’s all over the floor.
      204 5 Good. The warm bit’s mine.`),
    beats: beats(`
      6 1 laugh Oh no
      30.6 0 - Run!
      50 2 heart
      59 2 heart The plant
      79 0 clap He got it!!
      83 1 clap
      94 0 heart Dance!
      109 2 tear
      119 1 heart
      133 2 heart Look at him go down
      151 0 laugh
      173 1 laugh Same
      194 2 heart
      205 0 heart The warm bit
      207 1 clap`),
  },
  keeper: {
    make: () => import("./scenes/keeper.js").then((it) => it.make),
    reach: () => import("./scenes/keeper.js").then((it) => it.reach()),
    chapters: chapters([0, "One"], [42, "Two"], [84, "Three, and four"], [134, "Carry one"], [180, "Check your working"]),
    trailer: [[23, 3.6], [71, 3.8], [116, 3.4], [158, 5]],
    cues: cues(`
      3 5 [the sea, going about its business]
      10 5.4 One. The Marigold, out with the tide. She’s always first.
      22 4.6 A light every four and a half seconds.
      28 4.6 Nineteen thousand turns a night. I count those too.
      44 5 Two. The Constance, coming home.
      52 5 You don’t need to see a ship to know her.
      60 5.6 The wireless says fog. The wireless says a good many things.
      76 4 Three.
      84 4.6 [the fog comes in without knocking]
      92 5 That’s it down, then. Like a lid.
      100 5 Four. That’s the last of them. That’s all of them.
      110 5 Thirty years, and it’s always come right.
      121 4.6 [the light goes round]
      136 3.6 No.
      142 5 There’s nothing there when the light’s on it.
      149 4 Five.
      155 5.4 Put it in the book, then. Put down what you saw.
      163 5 “Three masts. No lamp. She slowed down for me.”
      172 5 [the fog lifts as if it had been told to]
      182 5.4 Four out, four home. I’ve been over it twice.
      190 5 I had it wrong all these years.
      197 5 You start with one. There’s whoever’s counting.
      206 5 Five. That’s right. That comes out right.`),
    beats: beats(`
      11 1 - Go on Marigold
      29 0 laugh He counts those too
      62 2 laugh
      85 2 - Oh I don’t like this
      101 1 - That’s four
      136.6 0 gasp
      139 2 gasp NO
      144 1 gasp Where did it go
      150 0 gasp
      164 2 tear She slowed down
      173 1 - Breathe
      198 0 heart
      207 2 tear Oh that’s lovely
      209 1 clap`),
  },
  lamp: {
    make: () => import("./scenes/lamp.js").then((it) => it.make),
    reach: () => import("./scenes/lamp.js").then((it) => it.reach()),
    chapters: chapters([0, "The wireless next door"], [38, "May I"], [84, "Waltz"], [126, "The bulb"], [164, "Monday"]),
    trailer: [[43, 3.6], [70, 3.6], [104, 4.4], [144, 5]],
    cues: cues(`
      2 5 [a door, a taxi, nobody]
      9 5 They’ve gone till Monday.
      15 5 [a wireless, through the wall]
      23 4 Did you move?
      28 4 I never move.
      34 3.6 You moved.
      39 5 I’ve stood next to you for eleven years.
      45 4.6 I know. I’ve been the light on.
      51 5 [a waltz in three, and then in earnest]
      60 4.6 You’ve done this before.
      65.4 4 I’ve hung up a lot of coats. You listen.
      74 5 Mind the chairs.
      79.6 3.6 The chairs are fine. The chairs are counting.
      88 5 Faster.
      94 4 You’ll come off your stand.
      99 4 I came off it a while ago.
      110 5 [the whole flat, turning]
      124 3.6 [the bulb]
      129 3 Oh.
      133 5 Don’t stop. There’s a moon.
      141 5 I’m a different colour.
      147 4.4 It suits you.
      154 6 [quieter now, because it’s late]
      165 3.4 [a key]
      169 3.6 Places!
      176 5.4 Did you leave the lamp on?
      183 5 Just the lamp?
      190 4.4 That’s odd. Your coat’s warm.
      197 5 [a wireless, through the wall]`),
    beats: beats(`
      24 1 laugh He moved
      35 0 laugh
      46 2 heart The light on
      56 0 clap Look at them!
      75 1 laugh
      89 0 heart
      100 2 heart
      108 1 clap
      126.6 2 gasp No no no
      134 0 heart A moon
      148 2 heart
      166 1 gasp Quick!
      170 0 laugh Places!!
      191 2 heart Warm
      198 1 clap`),
  },
  water: {
    make: () => import("./scenes/water.js").then((it) => it.make),
    reach: () => import("./scenes/water.js").then((it) => it.reach()),
    chapters: chapters([0, "High"], [44, "Slack"], [92, "What was down there"], [190, "Low"]),
    trailer: [[18, 3.6], [98, 3.8], [146, 5], [218, 5]],
    cues: cues(`
      3 5 [oars]
      10 5.4 My grandmother said the bay has a floor. She’d felt it once.
      20 5 My mother said it was further than that.
      30 5 Tonight it’s as low as it gets.
      46 5 This is the place. You line up the chapel and the pine.
      56 4.6 [nothing at all, for miles]
      64 5 You mustn’t shout. It isn’t rude, exactly. It’s just not done.
      74 4.6 Down you go, then.
      81 4 [a small splash]
      94 5 Ten fathoms. The colours go first.
      103 4 Twenty.
      112 5 Mother let out thirty, and the rope went slack.
      120 5 She never said what that meant.
      130 4.6 [every fish, leaving]
      144.6 5 Hello.
      152 5 [something very large, being careful]
      162 5.4 It’s got the lamp in its eye. It’s got me in its eye.
      171 4 [the rope]
      176 4.6 All right. All right. You can have it a minute.
      184 5 [it gives it back]
      198.6 5 [it breathes, once]
      208 5 I’ll say it was thirty fathoms, and went slack.
      216 5.6 You get asked. You find you’d rather not say.
      224 4.6 [oars, and something keeping up]`),
    beats: beats(`
      21 1 - Further??
      47 0 - I’d go home
      82 2 - Don’t
      104 1 gasp
      122 0 gasp She KNEW
      131 2 gasp Why are they leaving
      145.4 0 gasp
      146.4 1 gasp OH
      153 2 tear It’s being careful
      163 0 heart
      185 2 heart It gave it back
      200 1 clap
      217 0 tear
      226 2 heart It’s under the boat!`),
  },
  king: {
    make: () => import("./scenes/king.js").then((it) => it.make),
    reach: () => import("./scenes/king.js").then((it) => it.reach()),
    chapters: chapters([0, "Before the curtain"], [24, "Act one, with a sea"], [80, "Act two, with a storm"], [128, "Act three, with a fish"], [188, "Everybody, for the bow"]),
    trailer: [[18.6, 3.4], [50, 3.4], [101, 3], [155, 5]],
    cues: cues(`
      2 5 [an audience of two, sitting down]
      8 4.6 Is it on? Is it working?
      13 4 Your feet are showing.
      18 5 [a gramophone, wound up too far]
      26 4.6 I am the King! And this is my sea.
      32 4.4 You have to turn the handle.
      37 4 I am turning the handle.
      46 5 There is nowhere I can’t go. Up to about there.
      58 5 My castle! Somebody has put it on the left again.
      64 4.6 [a crab, who isn’t in this scene]
      70 4 Go away. You’re in act three.
      82 5 Act two! In which there is some weather.
      89 4 [a baking tray, shaken]
      95 4.6 I am not afraid of paper.
      103 5 I’m a little afraid of scissors.
      112 4 Turn it slower!
      117 4.6 It only goes the one speed!
      132 5 Act three. The bottom of the sea. I’ve brought a stick.
      142 4.6 Is that the fish? It’s bigger than we said.
      148.6 4 We had a lot of orange left.
      154 3.6 Now look here,
      161 4 [gulp]
      166 3 [an enormous sneeze]
      171 4.4 He didn’t care for the beard.
      178 5 And that is why there’s salt in the sea. The end.
      190 5 [all two of them, on their feet]
      198 4.6 Bow. Now the crab. No, let him.
      207 4 Same time tomorrow?
      214 5 [the kitchen light]`),
    beats: beats(`
      14 0 laugh Feet!
      33 1 laugh
      38 2 laugh
      47 0 laugh Up to about THERE
      60 1 laugh
      66 2 heart The crab!!
      71 0 laugh
      96 1 laugh
      104 2 laugh Scissors
      118 0 laugh
      143 1 gasp That’s so big
      149 2 laugh Orange
      160.6 0 gasp
      168 1 laugh ACHOO
      191 0 clap
      193 2 clap
      196 1 clap
      199 2 heart Let him bow`),
  },
};
export const hasReel = (id: FilmId): id is ReelId => id in reels;

export const chapterAt = (chapters: Chapter[], seconds: number) => Math.max(0, chapters.findLastIndex(({ from }) => seconds >= from));
export const cueAt = (cues: Cue[], seconds: number) => cues.find(({ from, to }) => seconds >= from && seconds < to) ?? null;
/** The last thing anybody said before that, and not what could be heard. */
export const lastSaid = (cues: Cue[], seconds: number) => cues.findLast(({ to, text }) => to <= seconds && text[0] !== "[")?.text ?? null;
/** What's happened since the last look, and nothing when it has been sent somewhere else. */
export const beatsBetween = (beats: Beat[], before: number, now: number) => (now <= before || now - before > 1.5 ? [] : beats.filter(({ at }) => at > before && at <= now));
