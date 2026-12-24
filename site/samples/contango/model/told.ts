import { sayGain, sayMoney, type Account } from "./account.js";
import { sayDay } from "./day.js";

/*
 * How a day is told once it's over. A good one without a fanfare, and a bad
 * one kindly: what it came to, that it's small against what's left, and at
 * most two things that would have made it smaller. Never "loser", never "you
 * should have".
 */
export function dayTold(account: Account, day: number, worth: number): { title: string; text: string; notes: string[] } {
  const name = sayDay(day).split(" ")[0];
  const title = `${name} is over`;
  const today = worth - account.dawn;
  const trips = account.trips.filter(({ closed }) => closed?.[0] === day);
  const share = Math.abs(today) / Math.max(1, account.dawn);
  const part = share < 0.001 ? "hardly anything" : `${(share * 100).toFixed(1)}%`;
  const traded = account.trips.some(({ fills }) => fills.some(({ at }) => at[0] === day));
  const notes: string[] = [];

  const lost = trips.filter(({ profit }) => profit < 0);
  const bare = lost.filter(({ stop }) => stop === undefined);
  const best = trips.toSorted((one, other) => other.profit - one.profit)[0];
  const worst = lost.toSorted((one, other) => one.profit - other.profit)[0];
  const fees = trips.reduce((sum, { fees }) => sum + fees, 0);
  if (best && best.profit > 0) notes.push(`${best.code} was the best of it: ${sayGain(best.profit, false)}.`);
  if (worst && lost.length > 2 && worst.profit < (lost.reduce((sum, { profit }) => sum + profit, 0) / lost.length) * 2) notes.push(`Most of what went, went on ${worst.code}. One like that is worth a stop.`);
  else if (bare.length && bare.length === lost.length && lost.length > 1) notes.push("None of those that lost had a stop. With one you’d have known in the morning how bad it could be.");
  if (trips.length > 5 && fees > Math.abs(today) * 0.5) notes.push(`Fees came to ${sayMoney(fees, false)}. Fewer and larger would have cost less.`);
  const held = account.positions.map(({ code }) => code);
  if (held.length) notes.push(`You take ${held.length > 3 ? `${held.length} of them` : held.join(", ").replace(/, (\w+)$/, " and $1")} home for the night. ${held.length > 1 ? "They open at eight, wherever they like" : "It opens at eight, wherever it likes"}.`);

  if (!traded && !account.positions.length) return { title, text: "You watched, and bought nothing. It’s how most people who are good at this began.", notes };
  if (today >= 0) return { title, text: share < 0.001 ? "About where you were this morning. That’s most days, for most people." : `${sayMoney(today, false)} more than this morning, which is ${part}. Leave it at that for today.`, notes };
  if (share < 0.01) return { title, text: `${sayMoney(-today, false)} less than this morning, which is ${part}. Days like this one are what the others are for.`, notes };
  return { title, text: `It went the other way today, by ${sayMoney(-today, false)}. You still have ${sayMoney(worth, false)}, and it opens again at eight as if nothing had happened.`, notes };
}
