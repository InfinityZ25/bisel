/* Money, as it's written and as it's said. An auctioneer says less of a figure the more it matters. */

export const pounds = (amount: number) => `${amount < 0 ? "−" : ""}£${Math.abs(Math.round(amount)).toLocaleString("en-GB")}`;

const steps: [under: number, step: number][] = [[50, 5], [200, 10], [500, 20], [1000, 50], [2000, 100], [5000, 200], [10000, 500], [Infinity, 1000]];
/** What the next bid adds. */
export const stepAt = (price: number) => steps.find(([under]) => price < under)![1];
/** So many bids up from a price. */
export function up(price: number, times = 1): number {
  let to = price;
  for (let time = 0; time < times; time++) to += stepAt(to);
  return to;
}
/** The last figure somebody could bid without going over. */
export function under(limit: number): number {
  let to = 5;
  while (up(to) <= limit) to = up(to);
  return limit < 5 ? 0 : to;
}
/** How many bids up it is from one figure to another. */
export function between(from: number, to: number): number {
  let count = 0;
  for (let at = from; at < to; at = up(at)) count++;
  return count;
}

const small = ["nought", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** Four hundred and twenty. */
export function say(amount: number): string {
  const whole = Math.round(amount);
  if (whole < 20) return small[whole];
  if (whole < 100) return tens[Math.floor(whole / 10)] + (whole % 10 ? `-${small[whole % 10]}` : "");
  if (whole < 1000) return `${small[Math.floor(whole / 100)]} hundred${whole % 100 ? ` and ${say(whole % 100)}` : ""}`;
  const rest = whole % 1000;
  return `${say(Math.floor(whole / 1000))} thousand${rest ? `${rest < 100 ? " and" : ""} ${say(rest)}` : ""}`;
}
/** Four-twenty. Eleven hundred. */
export function shorter(amount: number): string {
  const whole = Math.round(amount);
  const hundreds = Math.floor(whole / 100);
  if (whole === 100) return "a hundred";
  if (whole < 100 || whole >= 10000 || !(whole % 1000)) return say(whole);
  if (!(whole % 100)) return `${say(hundreds)} hundred`;
  return hundreds < 20 ? `${say(hundreds)}-${say(whole % 100)}` : say(whole);
}
/** Twenty. */
export function shortest(amount: number): string {
  const whole = Math.round(amount);
  if (whole === 100) return "a hundred";
  if (whole < 100 || whole >= 10000) return shorter(whole);
  return whole % 100 ? say(whole % 100) : whole % 1000 && whole > 100 ? say(Math.floor(whole / 100)) : shorter(whole);
}
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the house takes from whoever buys, and from whoever sells. */
export const PREMIUM = 0.2;
export const COMMISSION = 0.1;
export const premiumOn = (price: number) => Math.round(price * PREMIUM);
/** What a winning bid takes out of a purse in the end. */
export const costs = (price: number) => price + premiumOn(price);
/** The most that can be bid with this much left. */
export const affords = (left: number) => under(Math.floor(left / (1 + PREMIUM)));
