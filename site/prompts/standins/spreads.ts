/** Figures round a middle, in no order. Yours go here, every one of them. */
const round = (middle: number, wide: number, count: number) => Float32Array.from({ length: count }, (_, at) => Math.max(0.3, middle + wide * (((at * 0.618) % 1) + ((at * 0.414) % 1) + ((at * 0.732) % 1) - 1.5) * 2));

const times = round(255, 42, 11_340);
export const marathon = () => times;
/** The same time as people say it: 3:58. */
export const clock = (minutes: number) => `${Math.floor(minutes / 60 + 1e-6)}:${String(Math.round(minutes) % 60).padStart(2, "0")}`;

const waited = ([["Lost and found", 7], ["Library cards", 8], ["Moving house", 11], ["Weddings", 14], ["Passports", 21], ["Taxes", 24]] as const).map(([name, middle]) => ({ name, values: round(middle, middle / 3, 600) }));
export const counters = () => waited;

const weighed = [{ name: "Old divider", values: round(811, 13, 1800) }, { name: "New divider", values: round(806, 3, 1800) }];
export const loaves = () => weighed;
