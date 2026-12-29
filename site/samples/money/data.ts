/*
 * One list of payments. Every balance, total, pot and bar on the page is added
 * up from it, in cents, so they always agree.
 */
import { addDays, splitISO, weekday, type DateString } from "@bisel/react";

export const TODAY: DateString = "2027-02-18";
export const YOU = "Ines Falk";
/** Over this, a payment asks for the code. */
export const ASKS_OVER = 500_00;

export type AccountId = "everyday" | "savings" | "joint";
export const accounts: { id: AccountId; name: string; about: string }[] = [
  { id: "everyday", name: "Everyday", about: "Yours" },
  { id: "savings", name: "Savings", about: "Four pots" },
  { id: "joint", name: "With Olu", about: "Shared" },
];

export type PotId = "norway" | "bike" | "rainy" | "forty";
export const pots: { id: PotId; name: string; goal: number }[] = [
  { id: "norway", name: "Norway in June", goal: 3200_00 },
  { id: "rainy", name: "Rainy day", goal: 5000_00 },
  { id: "bike", name: "A better bike", goal: 1450_00 },
  { id: "forty", name: "Olu’s fortieth", goal: 600_00 },
];

export type CategoryId = "groceries" | "eating" | "home" | "travel" | "shopping" | "health" | "out" | "people" | "in" | "moved";
export const categories: { id: CategoryId; name: string; /** Money that has gone, not money that came in or changed place. */ spent: boolean }[] = [
  { id: "groceries", name: "Groceries", spent: true },
  { id: "eating", name: "Eating out", spent: true },
  { id: "home", name: "Home", spent: true },
  { id: "travel", name: "Getting around", spent: true },
  { id: "shopping", name: "Shopping", spent: true },
  { id: "health", name: "Health", spent: true },
  { id: "out", name: "Going out", spent: true },
  { id: "people", name: "People", spent: true },
  { id: "in", name: "Money in", spent: false },
  { id: "moved", name: "Moved", spent: false },
];
export const category = (id: CategoryId) => categories.find((each) => each.id === id)!;

export type PlaceKind = "cafe" | "greens" | "corner" | "books" | "lamps" | "pharmacy" | "cinema" | "restaurant" | "station" | "workshop" | "house" | "baths" | "church" | "school";
export type Line = { label: string; amount: number };
export type Payment = {
  id: string;
  account: AccountId;
  date: DateString;
  time: string;
  name: string;
  category: CategoryId;
  /** In cents. Below zero it left. */
  amount: number;
  /** Someone, rather than a place. */
  person?: boolean;
  place?: PlaceKind;
  where?: string;
  lines?: Line[];
  note?: string;
  card?: boolean;
  pot?: PotId;
  /** What others owe of it, once it's split. */
  owed?: { name: string; amount: number }[];
  /** Hasn't gone yet. */
  planned?: boolean;
};

export const people: { name: string; number: string }[] = [
  { name: "Olu Adeyemi", number: "TRN 4415 08" },
  { name: "Pilar Soto", number: "TRN 2093 61" },
  { name: "Tomás Vidal", number: "TRN 7750 12" },
  { name: "Noémie Laurent", number: "TRN 1182 47" },
  { name: "Maren Holt", number: "TRN 6604 90" },
  { name: "Idris Kane", number: "TRN 3127 55" },
  { name: "Harbour School", number: "TRN 9001 00" },
  { name: "Marie-Hélène van der Westhuizen", number: "TRN 5538 26" },
];

type Seller = { name: string; category: CategoryId; place: PlaceKind; where: string; shelf: [string, number][] };
const sellers = {
  cafe: { name: "Café Tramuntana", category: "eating", place: "cafe", where: "9 Quay Street", shelf: [["Cortado", 240], ["Toast with tomato", 420], ["Flat white", 310], ["Orange juice", 360], ["Almond cake", 390], ["Croissant", 260]] },
  greens: { name: "Marrow & Daughters", category: "groceries", place: "greens", where: "The covered market", shelf: [["Clementines, 1 kg", 340], ["Leeks", 220], ["Six eggs", 285], ["Sourdough", 480], ["Tomatoes", 390], ["Goat’s cheese", 610], ["Spinach", 195], ["Potatoes, 2 kg", 310]] },
  corner: { name: "Corner & Sons", category: "groceries", place: "corner", where: "31 Rope Walk", shelf: [["Pasta and rice", 540], ["Olive oil", 1190], ["Coffee beans", 980], ["Washing powder", 870], ["Two sea bream", 1860], ["Vegetables", 1240], ["Cheese", 720], ["Milk and yoghurt", 510], ["A bottle of red", 1150], ["Bread", 430]] },
  trams: { name: "City Trams", category: "travel", place: "station", where: "Quay Street stop", shelf: [["Ten rides", 1240]] },
  trains: { name: "Meridian", category: "travel", place: "station", where: "Harbour station", shelf: [["Return to Northgate", 3860]] },
  books: { name: "The Paper Room", category: "shopping", place: "books", where: "4 Bell Lane", shelf: [["A novel", 1650], ["Sheet music", 2240], ["Two notebooks", 1180], ["Birthday card", 380]] },
  pharmacy: { name: "Fennel Pharmacy", category: "health", place: "pharmacy", where: "17 Quay Street", shelf: [["Throat sweets", 480], ["Sun cream", 1290], ["Plasters", 360], ["Vitamin D", 940]] },
  cinema: { name: "Lantern Cinema", category: "out", place: "cinema", where: "Bell Lane", shelf: [["Two tickets", 1900], ["Salted popcorn", 480], ["Programme", 350]] },
  supper: { name: "The Salt House", category: "eating", place: "restaurant", where: "2 Harbour Steps", shelf: [["Rice for two", 3800], ["Grilled sardines", 1450], ["Green salad", 750], ["House white", 1900], ["Two coffees", 480], ["Lemon tart", 720]] },
} satisfies Record<string, Seller>;

/** The same number every time for the same day, so the server and the browser draw the same page. */
const chance = (seed: number) => {
  let mixed = Math.imul(seed + 0x6d2b79f5, 0x45d9f3b);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d);
  return ((mixed ^ (mixed >>> 13)) >>> 0) / 2 ** 32;
};
const shop = (from: keyof typeof sellers, seed: number, count: number): Line[] => {
  const { shelf } = sellers[from];
  const start = Math.floor(chance(seed) * shelf.length);
  return Array.from({ length: Math.min(count, shelf.length) }, (_, index) => shelf[(start + index * (shelf.length % 3 === 0 ? 1 : 3)) % shelf.length]).map(([label, amount]) => ({ label, amount }));
};
const total = (lines: Line[]) => lines.reduce((sum, line) => sum + line.amount, 0);

/** What happened once, written down by hand. */
const once: Record<DateString, Omit<Payment, "id" | "date">[]> = {
  "2027-02-18": [{ account: "everyday", time: "08:12", ...at("cafe"), ...paid([["Cortado", 240], ["Toast with tomato", 420]]) }],
  "2027-02-17": [{ account: "everyday", time: "17:40", name: "Candil", category: "shopping", place: "lamps", where: "22 Bell Lane", ...paid([["Reading lamp, brass", 11800], ["Linen shade", 3400], ["Delivery", 650]]), note: "For the corner by the piano." }],
  "2027-02-14": [{ account: "everyday", time: "21:26", ...at("supper"), ...paid([["Rice for two", 3800], ["Grilled sardines", 1450], ["Green salad", 750], ["House white", 1900], ["Two coffees", 480]]) }],
  "2027-02-12": [{ account: "everyday", time: "18:03", name: "Olu Adeyemi", person: true, category: "in", amount: 24_00, note: "My half of the cinema, and the popcorn." }],
  "2027-02-11": [{ account: "everyday", time: "19:48", ...at("cinema"), ...paid([["Two tickets", 1900], ["Salted popcorn", 480]]) }],
  "2027-02-10": [{ account: "everyday", time: "12:31", name: "Tomás Vidal", person: true, category: "people", amount: -35_00, note: "Pilar’s present. The good knife." }],
  "2027-02-09": [{ account: "joint", time: "10:15", name: "Holt & Kane", category: "home", place: "workshop", where: "The Old Ropery", ...paid([["Window seat in ash, deposit", 42000]]), note: "The rest when it’s fitted, second week of March." }],
  "2027-02-06": [{ account: "everyday", time: "09:02", ...at("trains"), ...paid([["Return to Northgate", 3860], ["Return to Northgate", 3860]]), note: "Olu and me, to see Marie-Hélène." }],
  "2027-01-30": [{ account: "everyday", time: "16:20", name: "St Brannock’s", category: "out", place: "church", where: "Chapel Hill", ...paid([["Two seats, evening concert", 3000]]) }, { account: "everyday", time: "11:05", name: "Pilar Soto", person: true, category: "in", amount: 41_50, note: "Supper. Thank you!" }],
  "2027-01-23": [{ account: "everyday", time: "14:10", name: "Noémie Laurent", person: true, category: "people", amount: -18_00, note: "The pottery class" }],
  "2027-01-16": [{ account: "everyday", time: "15:22", name: "Northgate Tailors", category: "shopping", place: "corner", where: "Northgate Arcade", ...paid([["Winter coat, relined", 9600]]) }],
  "2027-01-09": [{ account: "everyday", time: "10:40", name: "Maren Holt", person: true, category: "people", amount: -60_00, note: "Oak offcuts for the shelves" }],
  "2026-12-19": [{ account: "everyday", time: "12:12", ...at("books"), ...paid([["Sheet music", 2240], ["A novel", 1650], ["Two notebooks", 1180], ["Birthday card", 380]]) }],
  "2026-12-12": [{ account: "joint", time: "11:30", name: "Kettle & Loom", category: "home", place: "corner", where: "Rope Walk", ...paid([["Wool blanket", 14800], ["Two pillows", 6400]]) }],
  "2026-11-07": [{ account: "everyday", time: "09:30", name: "Piano tuner", category: "home", ...paid([["Tuning and two strings", 11500]]) }],
  "2026-08-08": [{ account: "everyday", time: "07:10", name: "Ferry to the islands", category: "travel", place: "station", where: "East Quay", ...paid([["Two cabins, both ways", 38600], ["Bicycles", 2400]]) }, { account: "savings", time: "09:00", name: "Out for the ferry", category: "moved", pot: "rainy", amount: -250_00 }, { account: "everyday", time: "09:00", name: "From Savings", category: "moved", amount: 250_00 }],
  "2026-06-20": [{ account: "joint", time: "13:00", name: "Kettle & Loom", category: "home", place: "corner", where: "Rope Walk", ...paid([["Kitchen table", 38000], ["Delivery", 2500]]) }],
};
function at(from: keyof typeof sellers) {
  const { shelf: _, ...seller } = sellers[from];
  return seller;
}
function paid(lines: [string, number][]) {
  const list = lines.map(([label, amount]) => ({ label, amount }));
  return { lines: list, amount: -total(list), card: true };
}

function write(): Payment[] {
  const first = addDays(TODAY, -365);
  const list: Payment[] = [];
  const add = (date: DateString, payment: Omit<Payment, "id" | "date">) => list.push({ id: `${date}-${list.length}`, date, ...payment });
  const buy = (date: DateString, time: string, from: keyof typeof sellers, seed: number, count: number, account: AccountId = "everyday") => {
    const lines = shop(from, seed, count);
    add(date, { account, time, ...at(from), lines, amount: -total(lines), card: true });
  };
  const brought = { time: "00:00", name: "Brought forward", category: "moved" } as const;
  add(first, { account: "everyday", amount: 1386_20, ...brought });
  add(first, { account: "joint", amount: 742_15, ...brought });
  add(first, { account: "savings", amount: 310_00, pot: "norway", ...brought });
  add(first, { account: "savings", amount: 2650_00, pot: "rainy", ...brought });
  add(first, { account: "savings", amount: 95_00, pot: "bike", ...brought });

  for (let index = 1; index <= 365; index += 1) {
    const date = addDays(first, index);
    const { month, day } = splitISO(date);
    const on = weekday(date);
    const odd = Math.floor((index + 3) / 7) % 2 === 1;
    if (day === 25) add(date, { account: "everyday", time: "06:00", name: "Harbour School", category: "in", place: "school", where: "Chapel Hill", amount: 1836_40, lines: [{ label: "Pay", amount: 2204_60 }, { label: "Tax", amount: -262_70 }, { label: "Pension", amount: -105_50 }], note: "Music, four days a week" });
    if (day === 26) {
      add(date, { account: "everyday", time: "07:00", name: "To With Olu", category: "moved", amount: -820_00, note: "Every month" });
      add(date, { account: "joint", time: "07:00", name: "From Ines", category: "moved", amount: 820_00 });
      add(date, { account: "joint", time: "07:30", name: "Olu Adeyemi", person: true, category: "in", amount: 820_00 });
      add(date, { account: "everyday", time: "07:01", name: "To Savings", category: "moved", amount: -350_00, note: "Every month, into the pots" });
      for (const [pot, amount] of [["norway", 170_00], ["bike", 85_00], ["rainy", 55_00], ["forty", 40_00]] as const) add(date, { account: "savings", time: "07:01", name: "From Everyday", category: "moved", pot, amount });
    }
    if (day === 1) {
      add(date, { account: "joint", time: "06:00", name: "Rent, Quay Street", category: "home", place: "house", where: "14 Quay Street", amount: -1180_00, lines: [{ label: `Second floor, ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month - 1]}`, amount: 1180_00 }] });
      add(date, { account: "savings", time: "03:00", name: "Interest", category: "in", pot: "rainy", amount: 5_40 + Math.round(chance(index) * 90) });
    }
    if (day === 3) add(date, { account: "everyday", time: "06:00", name: "Lark Mobile", category: "home", amount: -16_00, lines: [{ label: "One line, 20 GB", amount: 16_00 }] });
    if (day === 5) {
      const power = 41_00 + Math.round(Math.abs(month - 7) * 9_30 + chance(index) * 6_00);
      add(date, { account: "joint", time: "06:00", name: "Tidewater Energy", category: "home", amount: -power - 11_20, lines: [{ label: "Electricity and gas", amount: power }, { label: "Standing charge", amount: 11_20 }] });
    }
    if (day === 12) add(date, { account: "everyday", time: "06:00", name: "Harbour Baths", category: "health", place: "baths", where: "Harbour Steps", amount: -27_50, lines: [{ label: "A month of swimming", amount: 27_50 }] });
    if (day === 15) add(date, { account: "joint", time: "06:00", name: "Fathom Broadband", category: "home", amount: -34_00, lines: [{ label: "Home line", amount: 34_00 }] });
    if ((on === 2 || on === 4) && index !== 365) buy(date, on === 2 ? "08:04" : "08:09", "cafe", index, 1 + Math.round(chance(index * 3) * 1.6));
    if (on === 3) buy(date, "17:22", "greens", index, 4 + Math.round(chance(index * 5) * 2));
    if (on === 1) buy(date, "07:41", "trams", index, 1);
    if (on === 5 && odd && chance(index * 7) > 0.35) buy(date, "16:55", "trains", index, 1);
    if (on === 6) buy(date, "10:35", "corner", index, 4 + Math.round(chance(index * 11) * 2), "joint");
    if (on === 6 && !odd && !once[date]) buy(date, "20:50", "supper", index, 3 + Math.round(chance(index * 13) * 2));
    if (on === 0 && odd && chance(index * 17) > 0.3 && !once[date]) buy(date, "15:15", chance(index) > 0.5 ? "books" : "cinema", index, 2);
    if (day === 21) buy(date, "13:10", "pharmacy", index, 2);
    for (const each of once[date] ?? []) add(date, each);
  }
  // What's still to come.
  add("2027-02-22", { account: "everyday", time: "09:00", name: "Idris Kane", person: true, category: "people", amount: -45_00, note: "The bench vice", planned: true });
  return list;
}

/** Newest first. */
export const newestFirst = (a: Payment, b: Payment) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id);
export const payments: Payment[] = write().sort(newestFirst);

const sum = (list: Payment[]) => list.reduce((all, each) => all + each.amount, 0);
export const inAccount = (list: Payment[], account: AccountId) => list.filter((each) => each.account === account);
export const balanceOf = (list: Payment[], account: AccountId) => sum(list.filter((each) => each.account === account && !each.planned));
export const inPot = (list: Payment[], pot: PotId) => sum(list.filter((each) => each.pot === pot));
export const owedOn = (payment: Payment) => payment.owed?.reduce((all, each) => all + each.amount, 0) ?? 0;
/** What it cost you: what left, less what the others owe of it. */
export const yours = (payment: Payment) => (category(payment.category).spent && !payment.planned ? -payment.amount - owedOn(payment) : 0);
export const monthOf = (date: DateString) => date.slice(0, 7);

/** What's in an account at the end of each day given. The days run forwards. */
export function balancesOn(list: Payment[], account: AccountId, days: DateString[]): number[] {
  const own = inAccount(list, account).filter((each) => !each.planned).sort((a, b) => a.date.localeCompare(b.date));
  let at = 0;
  let balance = 0;
  return days.map((day) => {
    while (at < own.length && own[at].date <= day) balance += own[at++].amount;
    return balance;
  });
}

export type Period = "month" | "quarter" | "year";
export const periods: { value: Period; label: string; name: string; ago: string }[] = [
  { value: "month", label: "Month", name: "The last month", ago: "a month ago" },
  { value: "quarter", label: "3 months", name: "The last three months", ago: "three months ago" },
  { value: "year", label: "Year", name: "The last year", ago: "a year ago" },
];
export const daysOf = (period: Period): DateString[] => {
  const [count, step] = { month: [31, 1], quarter: [92, 1], year: [53, 7] }[period];
  return Array.from({ length: count }, (_, index) => addDays(TODAY, (index - count + 1) * step));
};
