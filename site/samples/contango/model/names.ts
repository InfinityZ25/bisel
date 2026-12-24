/* What's traded: sixty things that aren't, in eight families. The money is scrip, which is what paper money is called. */

export const families = ["Timber", "Glass", "Rail", "Power", "Larder", "Remedies", "Metals", "Currencies"] as const;
export type Family = (typeof families)[number];

export type Instrument = {
  /** Its place among all of them. */
  index: number;
  code: string;
  name: string;
  /** What it is, in a few words. */
  about: string;
  family: number;
  /** What it closed at the evening before the first day. */
  price: number;
  /** The least it can move by, and how many decimals that takes. */
  tick: number;
  decimals: number;
  /** How far it goes in an ordinary day, as a share. */
  wild: number;
  /** How closely it follows the whole market, and how closely its family. */
  market: number;
  kin: number;
  /** How many change hands in an ordinary day. */
  traded: number;
  /** How many go in one order, for whoever hasn't said. */
  lot: number;
};

type Row = [code: string, name: string, about: string, price: number, wild: number, market: number, kin: number, traded: number];
const rows: Row[][] = [
  [
    ["KORR", "Korrin Timber", "Oak, slowly", 41.2, 0.017, 0.8, 1, 2.6e6],
    ["LKSP", "Larkspar Board", "Plywood and hardboard", 18.44, 0.021, 0.9, 1.1, 3.9e6],
    ["SEDG", "Sedge Veneers", "The outside of furniture", 62.1, 0.014, 0.6, 0.8, 9e5],
    ["TALF", "Tallowfield Mills", "Eleven sawmills and a dog", 27.36, 0.019, 1, 1.2, 1.8e6],
    ["BURR", "Burr & Knot", "Flooring", 9.82, 0.026, 1.1, 1.1, 5.2e6],
    ["HOLN", "Hollin Crate", "Boxes for other people’s things", 33.75, 0.015, 0.7, 0.7, 1.1e6],
    ["WTHN", "Withen Paper", "Paper, some of it money", 14.08, 0.018, 0.8, 0.9, 2.4e6],
    ["OXBO", "Oxbow & Daughters", "Chairs", 24.7, 0.016, 0.7, 0.9, 1.3e6],
  ],
  [
    ["TESG", "Tesserin Glass", "Windows", 24.16, 0.022, 1.1, 1, 4.1e6],
    ["CNDL", "Candlemoor Lamps", "Lamps, and the dark round them", 48.9, 0.018, 0.9, 0.8, 1.6e6],
    ["OBBD", "Obbard Optics", "Lenses you’ve looked through", 118.4, 0.02, 1.2, 0.8, 7.4e5],
    ["QNCH", "Quench Kilns", "Hot rooms by the hour", 7.64, 0.031, 1.2, 1.2, 6.8e6],
    ["BELW", "Bellwin Mirror", "Mirrors", 35.52, 0.016, 0.7, 0.9, 9.5e5],
    ["FENL", "Fennick Lenses", "Smaller lenses", 86.2, 0.023, 1.1, 0.9, 8.2e5],
    ["SKYL", "Skylight & Son", "Roofs you can see out of", 21.7, 0.019, 0.8, 1, 1.9e6],
  ],
  [
    ["NARG", "Narrow Gauge Group", "Short lines, steep hills", 53.3, 0.013, 0.7, 1, 1.4e6],
    ["PNTS", "Points & Crossing", "Where one line becomes two", 29.9, 0.016, 0.8, 1, 1.7e6],
    ["SLOW", "The Slow Train Company", "Gets there", 12.42, 0.012, 0.5, 0.8, 3.1e6],
    ["UMBR", "Umberline", "The coast, every half hour", 44.65, 0.015, 0.8, 1, 1.2e6],
    ["SGNL", "Signal & Lamp", "Red, amber and green", 71.8, 0.018, 0.9, 0.9, 6.6e5],
    ["SLPR", "Sleeper Cars", "Beds that move", 16.94, 0.024, 1, 0.9, 2.8e6],
    ["HALT", "Halt Junction", "Station cafés", 8.36, 0.027, 1, 0.8, 4.4e6],
    ["LOST", "Lost Property", "Umbrellas, mainly", 5.92, 0.022, 0.6, 0.7, 3.8e6],
  ],
  [
    ["WEIR", "Weir & Sluice", "Water, going down", 38.6, 0.012, 0.5, 1, 1.5e6],
    ["TIDW", "Tidewheel", "Water, both ways", 22.84, 0.024, 1, 1.1, 3.3e6],
    ["NETL", "Nettle Power", "Wind, and complaints about it", 15.26, 0.026, 1.1, 1.2, 4.7e6],
    ["FUSE", "Long Fuse", "Fuses", 57.1, 0.017, 0.8, 0.8, 8.8e5],
    ["DRAY", "Dray Batteries", "Electricity for later", 92.4, 0.032, 1.5, 0.9, 2.1e6],
    ["HOBB", "Hobb Gas", "Gas, for now", 11.18, 0.016, 0.6, 0.9, 5.6e6],
    ["MILR", "Millrace Electric", "Old mills, new wires", 31.42, 0.015, 0.7, 1, 1.3e6],
    ["DUSK", "Dusk Grid", "Mostly between five and eight", 19.88, 0.019, 0.8, 1, 2.5e6],
  ],
  [
    ["MPIP", "Marrow & Pip", "Vegetables with ideas", 26.5, 0.014, 0.6, 0.9, 1.6e6],
    ["CRMB", "Crumb Bakeries", "Bread by six", 34.9, 0.011, 0.5, 0.9, 1.9e6],
    ["RIND", "Old Rind", "Cheese, laid down in 1961", 76.3, 0.012, 0.4, 0.8, 5.5e5],
    ["SALT", "Saltcove Fish", "Fish", 13.72, 0.021, 0.7, 1, 3.4e6],
    ["BRBL", "Bramble Preserves", "Jam", 42.8, 0.01, 0.4, 0.8, 9.1e5],
    ["THIM", "Thimble Tea", "Tea, in small amounts", 58.2, 0.013, 0.5, 0.7, 7.7e5],
    ["OATS", "Oatsworth", "Porridge", 20.34, 0.009, 0.3, 0.9, 1.2e6],
    ["FIZZ", "Sherbet & Fizz", "Lemonade", 10.56, 0.028, 1.1, 0.8, 4.9e6],
  ],
  [
    ["QUIL", "Quillard Remedies", "Pills", 64.7, 0.018, 0.7, 1, 1.4e6],
    ["PLTC", "Poultice", "Plasters, hot and cold", 23.1, 0.016, 0.6, 1, 1.8e6],
    ["LINC", "Linctus & Lozenge", "Winter", 47.35, 0.013, 0.5, 0.9, 9.8e5],
    ["BALM", "Balmoor", "Creams nobody can smell", 36.8, 0.015, 0.6, 0.9, 1.1e6],
    ["UMBL", "Dr Umble’s", "Drops. Ask your doctor", 6.48, 0.035, 0.9, 0.9, 7.3e6],
    ["SNIF", "Sniffle Research", "Nearly has it", 17.62, 0.038, 1.2, 1, 5.9e6],
    ["DRWS", "Drowse Laboratories", "Sleep", 81.6, 0.021, 0.9, 1, 7.9e5],
  ],
  [
    ["ORIN", "Orrin", "Soft, yellow, and kept in cellars", 1864, 0.009, -0.3, 1, 3.2e5],
    ["MOON", "Moon silver", "Tarnishes if you talk about it", 26.48, 0.018, 0, 1.3, 2.9e6],
    ["VELG", "Velgar", "Goes into everything with a motor", 412.5, 0.021, 0.7, 1, 4.8e5],
    ["HALV", "Halverine", "Lighter than it looks", 88.7, 0.017, 0.6, 0.9, 1.1e6],
    ["BCOP", "Black copper", "Wire, mostly", 8.94, 0.016, 0.8, 1, 8.8e6],
    ["KTIN", "Kettle tin", "Kettles", 31.05, 0.014, 0.5, 0.8, 1.5e6],
    ["PWTR", "Pewter, loose", "By the bucket", 4.72, 0.02, 0.4, 0.9, 6.1e6],
  ],
  [
    ["VESK", "Vesk of Veskaria", "Backed by a lake", 1.2418, 0.0052, 0.2, 1, 4.2e8],
    ["TALM", "Talmere crown", "Steady since the flood", 0.8836, 0.0041, 0.1, 1, 3.6e8],
    ["BROV", "Brov of Ambrovia", "Printed in a hurry", 0.4472, 0.0098, 0.5, 1, 9.5e8],
    ["PERR", "Perrin shell", "Not an actual shell since 1904", 2.064, 0.0063, 0.3, 1, 2.1e8],
    ["HARR", "Harrowmark florin", "The big neighbour", 1.0752, 0.0038, 0.2, 0.9, 6.4e8],
    ["SNDR", "Sundermere bell", "Twelve to the dozen", 0.3345, 0.0074, 0.3, 1, 5.8e8],
    ["QLON", "Quillon groat", "Small islands, large notes", 5.612, 0.0069, 0.4, 0.9, 1.4e8],
  ],
];

/** Small enough that a day has fifty to a hundred of them in it, and one a person would choose. */
const tickOf = (price: number, wild: number) => {
  const about = (price * wild) / 75;
  return [0.5, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005, 0.0002, 0.0001, 0.00005].find((tick) => tick <= about * 1.45) ?? 0.00005;
};
const placesOf = (tick: number) => Math.max(tick >= 0.01 ? 2 : 0, String(Number(tick.toFixed(6))).includes("e") ? 5 : (String(tick).split(".")[1]?.length ?? 0));
const lotOf = (price: number, money: boolean) => (money ? 10_000 : price > 200 ? 10 : 100);

export const instruments: Instrument[] = rows.flatMap((family, which) =>
  family.map(([code, name, about, price, wild, market, kin, traded]) => {
    const tick = tickOf(price, wild);
    return { index: 0, code, name, about, family: which, price: Number((Math.round(price / tick) * tick).toFixed(6)), tick, decimals: placesOf(tick), wild, market, kin, traded, lot: lotOf(price, which === families.length - 1) };
  }),
).map((instrument, index) => ({ ...instrument, index }));

const byCode = new Map(instruments.map((instrument) => [instrument.code, instrument]));
export const instrumentOf = (code: string): Instrument => byCode.get(code) ?? instruments[0];
export const isCode = (code: string) => byCode.has(code);

const figures = new Map<number, Intl.NumberFormat>();
/** A price with the decimals it has, and a minus as wide as a plus. */
export function sayPrice(value: number, decimals: number): string {
  let format = figures.get(decimals);
  if (!format) figures.set(decimals, (format = new Intl.NumberFormat("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })));
  return format.format(value).replace("-", "−");
}
export const priceOf = (instrument: Instrument, ticks: number) => ticks * instrument.tick;
/** Onto the nearest price there is. */
export const ticksOf = (instrument: Instrument, price: number) => Math.round(price / instrument.tick);
export const tidy = (instrument: Instrument, price: number) => Number((ticksOf(instrument, price) * instrument.tick).toFixed(instrument.decimals));
