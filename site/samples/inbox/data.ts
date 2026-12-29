/* What's in the post on Tuesday 2 February 2027 at 10:24. Everyone and everything in it is made up. */
import type { TagColor } from "@bisel/react";

export type Picture = { id: string; name: string };
export type Attached = { name: string; size: number };
export type Letter = { id: string; at: string; from: string; text: string; /** Only the three of them see it. */ note?: boolean; pictures?: Picture[]; files?: Attached[] };
/** Something done to the conversation, by one of them: "gave it to Idris". */
export type Deed = { id: string; at: string; from: string; did: string };
export type Item = Letter | Deed;
export type Tray = "inbox" | "snoozed" | "archive";
export type Thread = {
  id: string;
  /** Who it's with. */
  who: string;
  subject: string;
  tray: Tray;
  /** Snoozed, when it comes back. */
  until?: string;
  owner: string | null;
  labels: string[];
  unread?: boolean;
  /** What it's written in, when it isn't English. */
  lang?: string;
  items: Item[];
};
export type Contact = { kind: string; place: string; email: string; phone: string; facts?: [string, string][]; about?: string };

/** Typed straight, set curly. */
const curly = (text: string) => text.replaceAll("'", "’");

export const NOW = "2027-02-02T10:24";
export const ME = "Maren Holt";
export const team = [ME, "Idris Kane", "Noémie Laurent"];
export const labels: { name: string; color: TagColor }[] = [
  { name: "Quote", color: "blue" },
  { name: "Delivery", color: "orange" },
  { name: "Invoice", color: "purple" },
  { name: "Repair", color: "brown" },
  { name: "Timber", color: "green" },
];
export const labelColor = (name: string) => labels.find((label) => label.name === name)?.color;

export const saved = [
  { name: "We have it", text: "Hello {name},\n\nThank you for writing. We have your message, and one of us will answer properly by tomorrow evening." },
  { name: "Delivery day", text: "Hello {name},\n\nWe deliver on Thursdays, between eight and one. Two of us come, and we need a clear way to the room and somewhere to stand a trolley. We'll ring half an hour before we get to you." },
  { name: "What a quote needs", text: "Hello {name},\n\nTo give you a price we need three things: how wide, how high and how deep; the timber, if you have one in mind; and a photograph of where it will go. A drawing on the back of an envelope is fine." },
  { name: "Copy of an invoice", text: "Hello {name},\n\nHere is the invoice again. It can be paid by transfer to the account at the foot of it, and we write to you when it arrives." },
  { name: "Late, and why", text: "Hello {name},\n\nI'm sorry, this is going to be late. The boards we need haven't come from the mill, and I would rather wait for the right ones than use what we have. I'll write again on Friday with a day." },
  { name: "Looking after oil", text: "Hello {name},\n\nWipe it with a cloth that's barely damp, and dry it after. Once a year, rub in a spoonful of the oil we left you and take off what's still wet after twenty minutes. Lay the cloth out flat to dry: folded up, it can catch fire." },
].map(({ name, text }) => ({ name, text: curly(text) }));

export const contacts: Record<string, Contact> = {
  "Pilar Soto": { kind: "Customer since 2024", place: "14 Chandler Street", email: "pilar@example.com", phone: "555 0142", facts: [["Alder dining table", "$2,480"], ["Side table, 2024", "$410"]], about: "Rings rather than writes when it's urgent. Take the back lane: the van doesn't fit in the street." },
  "Harbour School": { kind: "Customer since 2021", place: "Harbour Road", email: "office@school.example", phone: "555 0117", facts: [["Oak bookcase", "$3,900"], ["Twelve stools", "$2,160"]], about: "Dilys Marrow runs the office. Deliver before 8:30 or after 16:00." },
  "Hélène Marchetti": { kind: "New", place: "3 Quay Steps", email: "helene@example.com", phone: "555 0190" },
  "Tidewater Carriers": { kind: "Haulier", place: "Dock 4", email: "bookings@carriers.example", phone: "555 0164", about: "Book by noon the day before." },
  "Tomás Vidal": { kind: "Customer since 2025", place: "Orchard End", email: "tomas@example.com", phone: "555 0128", facts: [["Garden gate, oak", "$1,240"]], about: "Prefers Spanish. Noémie writes to him." },
  "Olu Adeyemi": { kind: "Customer since 2026", place: "27 Mill Rise", email: "olu@example.com", phone: "555 0135", facts: [["Walnut writing desk", "$3,150"]] },
  "Low Fell Sawmill": { kind: "Supplier", place: "Low Fell", email: "yard@sawmill.example", phone: "555 0151", facts: [["Owed at month end", "$1,118"]], about: "Closed on Wednesdays." },
  "Wilhelmina Featherstonehaugh-Abernathy": { kind: "New", place: "The Old Rectory", email: "wilhelmina.featherstonehaugh-abernathy@example.com", phone: "555 0177" },
  "Café Tramuntana": { kind: "Customer since 2026", place: "The Square", email: "joana@cafe.example", phone: "555 0109", facts: [["Ash bench", "$640"]], about: "Joana is there from seven. Closed on Mondays, but she answers." },
  "Ines Falk": { kind: "Customer since 2026", place: "8 Lookout Hill", email: "ines@example.com", phone: "555 0156", facts: [["Window seat, ash", "$1,900"]] },
  "Orrery Finishes": { kind: "Supplier", place: "Unit 12, Eastgate", email: "orders@finishes.example", phone: "555 0183" },
  "St Brannock’s": { kind: "Customer since 2019", place: "Church Lane", email: "warden@church.example", phone: "555 0101", facts: [["Church door, new panel", "$1,780"], ["Candle stand, 2026", "$290"]], about: "Anything on the door needs the diocese to say yes first." },
  "Casimir Dunne": { kind: "Customer since 2025", place: "61 Weir Street", email: "casimir@example.com", phone: "555 0148", facts: [["Blanket box, 2026", "$860"]] },
  "Bea Lindqvist": { kind: "New", place: "Flat 2, 9 Ropewalk", email: "bea@example.com", phone: "555 0172" },
  "Pennant Ironmongers": { kind: "Supplier", place: "Market Row", email: "counter@ironmongers.example", phone: "555 0120" },
  "Corin Achebe": { kind: "New", place: "Harbour Road", email: "corin@example.com", phone: "555 0199" },
  "Rosalind Pryce": { kind: "New", place: "40 Bellows Lane", email: "rosalind@example.com", phone: "555 0186" },
  "Dov Carrick": { kind: "New", place: "Berth 16", email: "dov@example.com", phone: "555 0114" },
  Juno: { kind: "New", place: "Not given", email: "juno@example.com", phone: "Not given" },
};

const [MAREN, IDRIS, NOEMIE] = team;
let made = 0;
const wrote = (at: string, from: string, text: string, more: Partial<Letter> = {}): Letter => ({ id: `m${++made}`, at, from, text: curly(text), ...more });
const noted = (at: string, from: string, text: string): Letter => wrote(at, from, text, { note: true });
const did = (at: string, from: string, what: string): Deed => ({ id: `d${++made}`, at, from, did: curly(what) });

export const threads: Thread[] = [
  {
    id: "knot", who: "Pilar Soto", subject: "The knot at the left end", tray: "inbox", owner: MAREN, labels: ["Quote"],
    items: [
      wrote("2027-01-14T16:05", "Pilar Soto", "Hello Maren,\n\nThe new drawing came, thank you. I like the legs much more this way.\n\nBefore I say yes to the price, can you tell me about the mark on the wide board? In the photograph it looks like a hole."),
      wrote("2027-01-15T09:10", MAREN, "Hello Pilar,\n\nIt's a knot, not a hole. Alder has them, and this one is sound: I've tapped all round it and nothing moves. Here it is close up.", { pictures: [{ id: "grain", name: "The knot, close up" }] }),
      wrote("2027-01-15T12:40", "Pilar Soto", "That helps. My mother says knots fall out. Do they?"),
      wrote("2027-01-15T14:02", MAREN, "Loose ones do. They have a dark ring of bark all the way round. Yours has grown into the board on every side, and we fill the hairline on its left with clear resin before the oil goes on.\n\nI'd have it on my own table."),
      wrote("2027-01-18T08:55", "Pilar Soto", "Then I want to keep it. Can it be at the end where I sit? That's the left as you come in from the kitchen."),
      noted("2027-01-18T09:20", IDRIS, "Left from the kitchen is right on our drawing. I've chalked KNOT HERE on the underside so nobody turns the top round."),
      wrote("2027-01-18T11:30", MAREN, "It will be at your end. We've marked the board, so it can't be turned round by mistake.", { files: [{ name: "Alder table, revision 05.pdf", size: 428_000 }] }),
      did("2027-02-02T09:58", NOEMIE, "gave it to you"),
      wrote("2027-02-02T10:12", "Pilar Soto", "Good morning,\n\nWe've counted the chairs again and we're ten at Easter, not eight. Is it too late to make the table 10 cm longer? I've marked it out on the floor with tape, and 230 still leaves room to get to the window.\n\nThis is the one it replaces, so you can see how we sit.\n\nIf it changes the price, tell me before you cut anything.\n\nPilar", { pictures: [{ id: "table", name: "The table we have now" }, { id: "window", name: "The window it has to clear" }] }),
    ],
  },
  {
    id: "bookcase", who: "Harbour School", subject: "Where is our bookcase?", tray: "inbox", owner: IDRIS, labels: ["Delivery"], unread: true,
    items: [
      wrote("2027-01-25T10:15", "Harbour School", "Good morning,\n\nJust checking that the bookcase is still coming on 2 February. We've cleared the wall and the books are in the corridor.\n\nDilys Marrow, school office"),
      wrote("2027-01-25T11:02", IDRIS, "Morning Dilys,\n\nWe're waiting for two boards. If they come on Friday we'll make it. I'll tell you on Friday either way."),
      noted("2027-01-29T16:40", IDRIS, "The mill sent ash. ASH. Two oak boards promised for the 5th now."),
      did("2027-01-29T16:41", IDRIS, "labelled it Delivery"),
      wrote("2027-02-02T10:03", "Harbour School", "Good morning,\n\nIt's the 2nd and nobody has come. Is it today? The books are still in the corridor and the fire officer visits on Monday.\n\nDilys"),
    ],
  },
  {
    id: "bibliotheque", who: "Hélène Marchetti", subject: "Une bibliothèque sous l’escalier", tray: "inbox", owner: null, labels: [], unread: true, lang: "fr",
    items: [
      wrote("2027-02-02T09:47", "Hélène Marchetti", "Bonjour,\n\nOn m’a donné votre adresse au café. Nous venons d’emménager et nous cherchons quelqu’un pour faire une bibliothèque sous l’escalier : environ 2,40 m de long, et la hauteur va de 40 cm à 2,10 m. Rien n’est droit, évidemment.\n\nNous aimons le frêne, sans vernis. Est-ce que quelqu’un pourrait passer voir, plutôt un samedi ? Et sauriez-vous nous dire à peu près combien cela coûte ?\n\nMerci d’avance, et pardon pour mon anglais absent.\n\nHélène Marchetti"),
    ],
  },
  {
    id: "collection", who: "Tidewater Carriers", subject: "Thursday: two pallets, one with a tail lift", tray: "inbox", owner: IDRIS, labels: ["Delivery"],
    items: [
      wrote("2027-02-01T16:55", IDRIS, "Two for Thursday please. The bookcase goes to Harbour School, 140 kg, and it needs the tail lift. The other is offcuts for the community garden and can go any time."),
      wrote("2027-02-02T09:31", "Tidewater Carriers", "Booked. Van at yours 07:15 Thursday, driver is Halvard. Bookcase first, school before 08:30. Tail lift is $18 on top of the $64.\n\nIf it isn't ready tell us by noon tomorrow or it's charged."),
    ],
  },
  {
    id: "puerta", who: "Tomás Vidal", subject: "La puerta del jardín", tray: "inbox", owner: NOEMIE, labels: ["Quote"], lang: "es",
    items: [
      wrote("2027-01-28T18:20", "Tomás Vidal", "Hola Noémie:\n\nHe medido otra vez el hueco. Son 98 cm arriba y 101 abajo. El muro es viejo y no me sorprende. ¿Eso complica la puerta?"),
      wrote("2027-01-29T09:05", NOEMIE, "Hola Tomás:\n\nNo la complica. Hacemos la puerta a 96 y el poste del lado de las bisagras lo corregimos con una cuña de roble. Por fuera se verá recta."),
      noted("2027-01-29T09:12", NOEMIE, "He asks whether 3 cm out of square changes the $1,240. It doesn't: a wedge and half an hour."),
      wrote("2027-02-02T09:05", "Tomás Vidal", "Perfecto. Entonces sí a los 1.240. Solo una cosa: mi hija pregunta si puede haber un agujero abajo para el gato. No es broma, es un gato grande."),
    ],
  },
  {
    id: "drawer", who: "Olu Adeyemi", subject: "The desk: a drawer that locks", tray: "inbox", owner: MAREN, labels: [], unread: true,
    items: [
      wrote("2027-01-20T19:40", "Olu Adeyemi", "Hi Maren, one more thought about the desk. Could the left drawer lock? I keep other people's papers in it."),
      wrote("2027-01-21T08:30", MAREN, "It can. A brass lock let into the drawer front, with two keys. That's $45, and it doesn't change the day."),
      wrote("2027-01-21T08:44", "Olu Adeyemi", "Yes please."),
      did("2027-01-21T09:00", MAREN, "added the lock to the job"),
      wrote("2027-01-30T10:20", MAREN, "The drawers went together this morning. Walnut fronts, maple sides, cut by hand. I thought you'd like to see the corner before it's hidden for a hundred years.", { pictures: [{ id: "dovetail", name: "The corner of the left drawer" }] }),
      wrote("2027-01-30T10:52", "Olu Adeyemi", "Oh, that is lovely. I've shown everybody."),
      wrote("2027-02-02T08:50", "Olu Adeyemi", "Morning! Is the 12th still good? I'm taking the day off for it. And do I need to be there with a second pair of hands, or do you bring your own?"),
    ],
  },
  {
    id: "boards", who: "Low Fell Sawmill", subject: "Two oak boards for Friday", tray: "inbox", owner: IDRIS, labels: ["Timber"],
    items: [
      wrote("2027-01-29T16:52", IDRIS, "You've sent us ash. The order says oak: two boards, 2,100 long, 280 wide, 30 thick, quarter-sawn. A school is waiting for these."),
      wrote("2027-01-30T07:40", "Low Fell Sawmill", "Our mistake, the tags were swapped in the yard. Keep the ash, no charge. Oak cut Monday."),
      wrote("2027-02-02T08:22", "Low Fell Sawmill", "Two oak boards are on the kiln trolley, 9% moisture. We can bring them Friday the 5th first thing, or you can fetch them from three today.", { pictures: [{ id: "logs", name: "The stack they came from" }] }),
    ],
  },
  {
    id: "gateleg", who: "Wilhelmina Featherstonehaugh-Abernathy", subject: "Re: Fwd: Re: The repair of my late grandfather’s oak gateleg table, which was in the flood of 2019 and has been in the garage since, and whether it could be ready before the christening on the 27th", tray: "inbox", owner: null, labels: ["Repair"], unread: true,
    items: [
      wrote("2027-01-31T12:10", "Wilhelmina Featherstonehaugh-Abernathy", "Dear Sirs,\n\nI enclose particulars of a gateleg table. One leaf has cupped, two feet are soft and a hinge is missing. It seats six when it is well.", { files: [{ name: "Table, particulars and history, typed by Mother.docx", size: 61_440 }] }),
      wrote("2027-02-01T17:48", "Wilhelmina Featherstonehaugh-Abernathy", "Dear Sirs,\n\nFurther to my letter of yesterday, I have now measured it, and I ought to have said that it was in the flood. The water stood at eleven inches for two days. My grandfather dried it in front of the range, which I understand was wrong.\n\nThe top is 48 inches by 60 with both leaves up. The feet are soft to the depth of a thumbnail, at the front only. The hinge that is missing is not lost: I have it in an envelope.\n\nI don't mind if it looks repaired. I should mind very much if it looked new. My niece is to be christened on Saturday the 27th and I had hoped to put the cake on it, since it is where my own was.\n\nIf it can't be done by then, please say so plainly, and I will put the cake on something else and we can take our time.\n\nYours faithfully,\nWilhelmina Featherstonehaugh-Abernathy"),
    ],
  },
  {
    id: "benches", who: "Café Tramuntana", subject: "Three more benches, like the first", tray: "inbox", owner: MAREN, labels: ["Quote"], unread: true,
    items: [
      wrote("2027-01-26T11:30", "Café Tramuntana", "Hi all! The bench by the door is always full, so we'd like three more for the terrace. Same ash, same height. What would that be?\n\nJoana"),
      wrote("2027-01-26T14:15", MAREN, "Hello Joana,\n\nThe same again is $640 each, so $1,920 for three. If you'd like them for the season, tell us by mid February and they'll be there by the end of March."),
      wrote("2027-02-01T16:20", "Café Tramuntana", "That works. Two questions from my brother, who pays: is there a price for three at once, and can they stay out in the rain?"),
    ],
  },
  {
    id: "windowseat", who: "Ines Falk", subject: "Window seat: the wall isn’t straight", tray: "inbox", owner: MAREN, labels: [],
    items: [
      wrote("2027-01-12T09:30", "Ines Falk", "Hi Maren, I put a long ruler against the wall as you asked. There's daylight behind it in the middle, about a finger's worth."),
      wrote("2027-01-12T10:05", MAREN, "Thank you, that's just what I needed. A finger is about 15 mm, and a cushion won't hide that. We'll cut the back edge to follow the wall."),
      wrote("2027-01-12T10:11", "Ines Falk", "You can do that?"),
      wrote("2027-01-12T10:20", MAREN, "With a pencil, a block of wood and some patience. We bring it 20 mm too deep and take off what the wall doesn't want."),
      wrote("2027-01-22T17:45", "Ines Falk", "Here's the window in the evening, so you can see where the sun gets to. I'd like to be able to lift the cushion and put blankets under it.", { pictures: [{ id: "window", name: "The window, about five o’clock" }] }),
      wrote("2027-01-25T08:50", MAREN, "Then the seat gets two lids, with a stay on each so they don't come down on your fingers. It fits in the $1,900."),
      wrote("2027-02-01T15:02", "Ines Falk", "Two lids, yes. I've ordered the cushion from a friend and she asks for the exact depth. When will you know it?"),
    ],
  },
  {
    id: "oil", who: "Orrery Finishes", subject: "Your oil ships on the 9th", tray: "inbox", owner: null, labels: ["Delivery"],
    items: [wrote("2027-02-01T12:15", "Orrery Finishes", "Order 4471: six tins of hard oil, matt, 2.5 litres, and one of clear resin. It leaves us on Tuesday 9 February and reaches you the same day.\n\nKeep it above 5 °C. It thickens if it freezes, and we can't take it back.", { files: [{ name: "Order 4471.pdf", size: 88_200 }] })],
  },
  {
    id: "door", who: "St Brannock’s", subject: "The door, and the bats", tray: "inbox", owner: IDRIS, labels: ["Repair"],
    items: [
      wrote("2027-01-19T14:00", "St Brannock’s", "Dear Idris,\n\nThe diocese has said yes to the new panel. There is one condition, which is that the bats in the porch are not disturbed."),
      wrote("2027-01-19T15:30", IDRIS, "How many bats?"),
      wrote("2027-01-20T09:10", "St Brannock’s", "Eleven at the last count. They're asleep until the middle of March, and after that they go out at dusk."),
      noted("2027-01-20T09:25", IDRIS, "No drill in the porch before mid March. We can take the door off on its own hinges and do all of it here. Needs a board in the opening for three days."),
      wrote("2027-02-01T10:40", "St Brannock’s", "Taking the door away suits everyone, including the eleven. Would the week of the 22nd do? There's a wedding on the 6th of March, and the bride's mother has views on plywood."),
    ],
  },
  {
    id: "twice", who: "Casimir Dunne", subject: "Invoice 0118: did I pay it twice?", tray: "inbox", owner: NOEMIE, labels: ["Invoice"],
    items: [
      wrote("2027-01-29T20:12", "Casimir Dunne", "Hello, I think I've paid for the blanket box twice, once on the 15th and again on the 28th. Can you look?"),
      wrote("2027-02-01T08:40", NOEMIE, "Hello Casimir,\n\nYou have. $860 on both days. I can send the second one back, or keep it against the shelves you talked about. Whichever you like."),
      wrote("2027-02-01T09:12", "Casimir Dunne", "Send it back please, the shelves are still an argument in this house. Same account it came from."),
    ],
  },
  {
    id: "shortleg", who: "Bea Lindqvist", subject: "A chair with one short leg", tray: "inbox", owner: null, labels: ["Repair"], unread: true,
    items: [wrote("2027-01-31T20:14", "Bea Lindqvist", "Hi! This came from my aunt and it rocks. I've had a beer mat under it for a year. Is it worth bringing in, or is that a silly thing to ask a proper workshop?", { pictures: [{ id: "chair", name: "The chair that rocks" }] })],
  },
  {
    id: "stools", who: "Harbour School", subject: "Stools: which blue?", tray: "inbox", owner: IDRIS, labels: [],
    items: [
      wrote("2027-01-29T12:30", IDRIS, "Dilys, before we paint the feet: the light blue or the dark one? Both samples are with you."),
      wrote("2027-01-30T11:05", "Harbour School", "The children voted. It's the dark blue, 61 to 58. There has been talk of a recount.\n\nDilys"),
    ],
  },
  {
    id: "hinges", who: "Pennant Ironmongers", subject: "Hinges are back", tray: "inbox", owner: null, labels: [],
    items: [wrote("2027-01-29T17:30", "Pennant Ironmongers", "The long strap hinges you asked about are in. Black, 450 mm, $22 the pair. We've put four pairs behind the counter with your name on them until the 12th.")],
  },
  {
    id: "apprentice", who: "Corin Achebe", subject: "Do you take apprentices?", tray: "inbox", owner: MAREN, labels: [],
    items: [
      wrote("2027-01-28T16:02", "Corin Achebe", "Hello,\n\nI'm 17 and I finish school in June. I've made a stool, a box with a lid that nearly fits, and most of a boat. I'd like to learn to do it properly. Do you take apprentices, or could I sweep up for a week to see if you'd want one?"),
      wrote("2027-01-29T09:40", MAREN, "Hello Corin,\n\nCome on a Saturday and bring the box with the lid that nearly fits. We'd learn more from that than from a stool."),
      wrote("2027-01-29T14:10", "Corin Achebe", "Really? Thank you. Is this Saturday or the one after better? I'll bring the boat too if it's dry."),
    ],
  },
  {
    id: "deposit", who: "Olu Adeyemi", subject: "Deposit for the desk", tray: "inbox", owner: NOEMIE, labels: ["Invoice"],
    items: [
      wrote("2027-01-27T10:00", NOEMIE, "Hello Olu,\n\nHere's the invoice for the deposit: 30% of $3,150, so $945. The rest is due when the desk is in the room and you're happy with it.", { files: [{ name: "Invoice 0131, deposit.pdf", size: 74_100 }] }),
      wrote("2027-01-28T09:00", "Olu Adeyemi", "Paid this morning. Could the final one be made out to my practice instead of to me?"),
    ],
  },
  {
    id: "chairs", who: "Pilar Soto", subject: "Chairs to go with it", tray: "inbox", owner: MAREN, labels: ["Quote"],
    items: [wrote("2027-01-27T13:26", "Pilar Soto", "No hurry with this one. When the table's done, would you make two chairs for the ends? Not a set. My mother says chairs that match are for restaurants.", { pictures: [{ id: "chair", name: "Something like this" }] })],
  },

  {
    id: "alcove", who: "Rosalind Pryce", subject: "Shelves for an alcove that leans", tray: "snoozed", until: "2027-02-05T08:00", owner: NOEMIE, labels: ["Quote"],
    items: [
      wrote("2027-01-24T15:20", "Rosalind Pryce", "The alcove is 112 cm wide at the bottom and 109 at the top. I'd like five shelves in anything that isn't white. I can send a drawing when I've found the tape again.", { pictures: [{ id: "shelves", name: "What I have in mind" }] }),
      wrote("2027-01-25T10:10", NOEMIE, "Hello Rosalind,\n\nFind the tape, and send the depth too. Five shelves in ash would be around $700, and I'll know better when I know the depth."),
      did("2027-01-25T10:11", NOEMIE, "snoozed it until Friday"),
    ],
  },
  {
    id: "tiller", who: "Dov Carrick", subject: "Oil or varnish for a tiller", tray: "snoozed", until: "2027-02-08T08:00", owner: MAREN, labels: [],
    items: [
      wrote("2027-01-21T18:33", "Dov Carrick", "I've been told both, by people who don't speak to each other. It's ash, laminated, and it lives outside."),
      wrote("2027-01-22T09:15", MAREN, "Varnish. Oil needs doing every few weeks out there, and nobody does it. Bring it by and I'll show you how we'd cut the old coat back."),
      did("2027-01-22T09:16", MAREN, "snoozed it until he's back in port"),
    ],
  },
  {
    id: "terrace", who: "Café Tramuntana", subject: "Oiling the bench in spring", tray: "snoozed", until: "2027-03-01T08:00", owner: IDRIS, labels: ["Repair"],
    items: [
      wrote("2027-01-08T10:00", "Café Tramuntana", "You said to oil it once a year. Is that us, or you?\n\nJoana"),
      wrote("2027-01-08T10:25", IDRIS, "The first one is on us. I'll come by in the first week of March, before you open."),
      did("2027-01-08T10:26", IDRIS, "snoozed it until March"),
    ],
  },

  {
    id: "statement", who: "Low Fell Sawmill", subject: "January statement", tray: "archive", owner: NOEMIE, labels: ["Invoice", "Timber"],
    items: [
      wrote("2027-02-01T07:30", "Low Fell Sawmill", "January: $1,346 of oak and alder, less $228 for the boards that came back. $1,118 to pay by the 28th.", { files: [{ name: "Statement, January 2027.pdf", size: 52_300 }] }),
      did("2027-02-01T08:20", NOEMIE, "archived it"),
    ],
  },
  {
    id: "ladder", who: "Ines Falk", subject: "Your ladder", tray: "archive", owner: IDRIS, labels: [],
    items: [
      wrote("2027-01-25T18:05", "Ines Falk", "You left a ladder in my hall. It's a good ladder. I'm giving you until Friday."),
      wrote("2027-01-26T08:02", IDRIS, "I'll be there at nine tomorrow."),
      did("2027-01-27T09:40", IDRIS, "archived it"),
    ],
  },
  {
    id: "visit", who: "Harbour School", subject: "Class 4 at the workshop", tray: "archive", owner: MAREN, labels: [],
    items: [
      wrote("2027-01-13T09:00", "Harbour School", "Would Thursday the 21st suit you? Twenty-two children, three adults.\n\nDilys"),
      wrote("2027-01-13T09:45", MAREN, "It would. Closed shoes, long hair tied back, and everybody goes home with a peg they made."),
      wrote("2027-01-22T08:30", "Harbour School", "Thank you all. We have twenty-two pegs and a great many questions about glue.", { pictures: [{ id: "workshop", name: "The bench they worked at" }] }),
      did("2027-01-22T09:00", MAREN, "archived it"),
    ],
  },
  {
    id: "clamp", who: "Tomás Vidal", subject: "Gracias por la prensa", tray: "archive", owner: NOEMIE, labels: [], lang: "es",
    items: [
      wrote("2027-01-11T19:12", "Tomás Vidal", "Os he dejado la prensa en la puerta, limpia. Gracias por prestármela: la mesa ha pegado bien."),
      did("2027-01-12T08:15", NOEMIE, "archived it"),
    ],
  },
  {
    id: "arrived", who: "Café Tramuntana", subject: "The bench is here", tray: "archive", owner: NOEMIE, labels: ["Delivery"],
    items: [
      wrote("2026-12-11T12:40", "Café Tramuntana", "It's here, and four people sat on it before we'd unwrapped it. Thank you!\n\nJoana"),
      did("2026-12-11T13:00", NOEMIE, "archived it"),
    ],
  },
  {
    id: "candles", who: "St Brannock’s", subject: "Candle stand", tray: "archive", owner: IDRIS, labels: [],
    items: [
      wrote("2026-12-18T16:20", "St Brannock’s", "Collected, installed and lit. Nobody can remember what we did without it."),
      did("2026-12-18T16:45", IDRIS, "archived it"),
    ],
  },
];

/** What Maren had begun to write before today. */
export const begun: Record<string, string> = { benches: "Hello Joana,\n\nFor three at once we can do $1,800, since we only set the machines up one time. And yes, they can stay out: ash doesn't mind rain if it can dry, so " };

/** What Idris writes while you're looking, and what the post brings a little later. */
export const idrisNote: Letter = { id: "live-note", at: "2027-02-02T10:25", from: IDRIS, note: true, text: "The boards are 240 as they stand, so nothing’s lost. 10 cm more is two longer rails and a bit of oil: call it $90. I haven’t cut anything." };
export const chisels: Thread = {
  id: "chisels", who: "Juno", subject: "Do you sharpen chisels?", tray: "inbox", owner: null, labels: [], unread: true,
  items: [{ id: "live-letter", at: "2027-02-02T10:26", from: "Juno", text: "Four of them, and one is more of a screwdriver by now. I can drop them off at lunch." }],
};
