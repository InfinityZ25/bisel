/*
 * What the auctioneer says. The more there is at stake the less of it there is:
 * it starts with whole sentences and ends with one word.
 */
import { bidderOf, type Who } from "./bidders.js";
import type { Lot } from "./lots.js";
import { capital, say, shorter, shortest } from "./money.js";

export type Said = {
  text: string;
  /** From 0, the weather, to 3, the hammer. How large and how loud it is. */
  weight: 0 | 1 | 2 | 3;
};
type Pick = <T>(all: readonly T[]) => T;

const numbers = ["nought", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const nameOf = (who: Who, paddle: number) => (who === "you" ? `number ${say(paddle)}` : bidderOf(who).called);
const address = (who: Who, paddle: number) => (who === "you" ? say(paddle) : bidderOf(who).spoken);
const to = (who: Who, paddle: number) => (who === "you" ? `you, ${say(paddle)}` : bidderOf(who).called);

export function introduce(lot: Lot, number: number, start: number, own: boolean, pick: Pick): Said {
  const first = `Lot ${numbers[number] ?? number}.`;
  if (own) return { text: `${first} ${capital(lot.title)}, from a private collection in the third row. ${capital(say(start))}?`, weight: 0 };
  return { text: `${first} ${capital(lot.title)}. ${pick([`Shall we say ${say(start)}?`, `Who’ll start me at ${say(start)}?`, `${capital(say(start))}, to be polite.`, `I’m told to begin at ${say(start)}.`])}`, weight: 0 };
}

/** After a bid. `tense` goes from 0 to 1. */
export function call(by: Who, amount: number, ask: number, tense: number, paddle: number, pick: Pick): Said {
  const name = nameOf(by, paddle);
  if (tense > 0.8) return { text: pick([`${capital(shortest(amount))}. ${capital(shortest(ask))}?`, `${capital(shortest(ask))}?`, `${capital(shortest(amount))}!`]), weight: 2 };
  if (tense > 0.5) return { text: pick([`${capital(shorter(amount))}. ${capital(shortest(ask))}?`, `${capital(shorter(amount))}, ${address(by, paddle)}. ${capital(shortest(ask))}?`, `Now ${shorter(ask)}?`]), weight: 1 };
  if (tense > 0.22) return { text: pick([`${capital(shorter(amount))} with ${name}. ${capital(shorter(ask))} anywhere?`, `${capital(name)}, ${shorter(amount)}. Do I see ${shorter(ask)}?`, `${capital(shorter(amount))}. Is that ${shorter(ask)}, or a cough?`]), weight: 1 };
  return { text: pick([`${capital(say(amount))} with ${name}. Do I hear ${say(ask)}?`, `Thank you, ${address(by, paddle)}. ${capital(say(amount))}. May I say ${say(ask)}?`, `${capital(say(amount))}, from ${name}. ${capital(say(ask))}, anybody?`]), weight: 0 };
}

export const jumped = (by: Who, amount: number, paddle: number, pick: Pick): Said => ({
  text: by === "you" ? pick([`${capital(shorter(amount))}! ${capital(say(paddle))} is in a hurry.`, `${capital(shorter(amount))}, straight out! Sit down, everyone.`, `${capital(shorter(amount))}! I felt that from here.`]) : pick([`${capital(shorter(amount))}! That’s ${nameOf(by, paddle)}, showing off.`, `${capital(shorter(amount))}, says ${nameOf(by, paddle)}. Goodness.`]),
  weight: 2,
});
export const tied = (amount: number, paddle: number): Said => ({ text: `Two paddles at ${shorter(amount)}. I saw ${say(paddle)} first.`, weight: 2 });
export const saved = (amount: number, paddle: number, pick: Pick): Said => ({ text: pick([`Stop! ${capital(shorter(amount))}, number ${say(paddle)}. An inch to spare.`, `Wait. I have a paddle. ${capital(shorter(amount))}.`, `${capital(shorter(amount))}! Give a man some warning, ${say(paddle)}.`]), weight: 3 });
export const letter = (amount: number, paddle: number, pick: Pick): Said => ({ text: pick([`I have a letter here at ${shorter(amount)}. Nice handwriting.`, `The envelope says ${shorter(amount)}, on behalf of ${say(paddle)}.`, `${capital(shorter(amount))}, in writing.`]), weight: 1 });
export const letterBack = (paddle: number): Said => ({ text: `There’s a letter here too, ${say(paddle)}, and I’m told not to open it. It’s about your purse.`, weight: 1 });
export const lettersEnd = (paddle: number): Said => ({ text: `That’s all the letter says, ${say(paddle)}. The rest is up to your arm.`, weight: 1 });

/** Nobody has moved for a while. */
export const lull = (lot: Lot, times: number): Said => ({ text: lot.asides[times % 2], weight: 0 });
export const lower = (start: number, pick: Pick): Said => ({ text: pick([`Nobody? ${capital(say(start))}, then. It’s been a long week.`, `${capital(say(start))}. I’m not proud.`]), weight: 0 });

export const once = (price: number, by: Who, paddle: number, tense: number): Said => ({ text: tense > 0.5 ? "Going once." : `Going once, at ${shorter(price)}, to ${to(by, paddle)}.`, weight: 2 });
export const twice = (): Said => ({ text: "Going twice.", weight: 3 });
export const waiting = (pick: Pick): Said => ({ text: pick(["I see you. Take your time.", "There’s an arm going up. We’ll wait for the rest of it.", "Yes? In your own time."]), weight: 1 });
/** Somebody went out in the middle of it, or the page did. */
export const back = (price: number | null, by: Who | null, ask: number, paddle: number): Said => ({ text: price === null || !by ? `Where were we? Nowhere much. ${capital(say(ask))}, anybody?` : `Where were we? ${capital(say(price))}, with ${by === "you" ? say(paddle) : bidderOf(by).called}.`, weight: 1 });
export const itch = (paddle: number): Said => ({ text: `Was that a bid, ${say(paddle)}, or an itch?`, weight: 1 });

export function sold(price: number, by: Who, paddle: number, own: boolean, pick: Pick): Said {
  if (by === "you") return { text: pick([`Sold! ${capital(shorter(price))}, to ${say(paddle)}. Well done, I think.`, `Sold! To ${say(paddle)}. It’s yours, and so is the bill.`, `Sold! ${capital(say(paddle))} has it. No, you may not hold it yet.`]), weight: 3 };
  return { text: `Sold! ${capital(shorter(price))}. ${own ? "Somebody in the third row has done well out of" : "To"} ${own ? "that" : bidderOf(by).wins}${own ? "." : ""}`, weight: 3 };
}
export const passed = (own: boolean, bid: boolean): Said => ({ text: own ? "Not sold. It would like to go home with you." : bid ? "It hasn’t reached what we promised its mother. Back to the cupboard." : "No? Back to the cupboard. We’ll say no more about it.", weight: 1 });
