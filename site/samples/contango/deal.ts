import { sound, toast, touch } from "@bisel/react";

import { useSeen } from "./beat.js";
import { reveal } from "./dock-bar.js";
import { floor, priceOf } from "./floor.js";
import { nameOfOrder, positionOf, type Draft } from "./model/account.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { get, set, useStore } from "./store.js";

/* What hands do with orders, wherever they do it: the ladder, the chart, the ticket, the command box. */

/** Whether anything can be sent now, and why not in a word. */
export function closedFor(): string | null {
  const { looking, caught } = get();
  if (caught < 1) return "The morning is still coming in. A moment.";
  if (looking !== null) return "That was then. Go back to now to trade.";
  if (floor.market.over) return "It’s closed. It opens again tomorrow at eight.";
  return null;
}
/** The same, for a button that has to know before it's pressed. */
export const useClosed = () => useSeen(closedFor, 400, [useStore((state) => state.looking), useStore((state) => state.caught)]);

const refuse = (words: string) => {
  sound("bad", { volume: 0.35 });
  toast(words, { tone: "warn" });
  return false;
};
export function place(draft: Draft): boolean {
  const shut = closedFor();
  if (shut || !floor.broker) return refuse(shut ?? "A moment.");
  const { order, judged } = floor.broker.place(draft);
  if (!order) return refuse(judged.no!);
  sound("press", { volume: 0.6 });
  touch("press");
  return true;
}
/** Out of one, or out of everything. Whatever closes something comes by here, so nothing is sold now by somebody who's looking at an hour ago. */
export function out(code?: string): boolean {
  const shut = closedFor();
  if (shut || !floor.broker) return refuse(shut ?? "A moment.");
  const { account } = get();
  if (code ? !positionOf(account, code) : !account.positions.length) return refuse(code ? `You hold no ${code}.` : "You hold nothing.");
  floor.broker.flatten(code);
  return true;
}
/** A stop or a target for what's held. One that would go off at once is a mistake, and not an order. */
export function protect(code: string, closing: "stop" | "target", price: number): boolean {
  const shut = closedFor();
  const held = positionOf(get().account, code);
  if (shut || !floor.broker || !held) return refuse(shut ?? `You hold no ${code}.`);
  const now = priceOf(code);
  if ((closing === "stop" ? 1 : -1) * Math.sign(held.quantity) * (now - price) <= 0) return refuse(`It’s at ${sayPrice(now, instrumentOf(code).decimals)}, so a ${closing} there would go off at once.`);
  floor.broker.protect(code, closing, price);
  sound("press", { volume: 0.5 });
  return true;
}
/** Puts it in the ticket, to be read once more. */
export function send(draft: Draft) {
  set({ draft, focus: draft.code, place: "orders", ticket: true });
  reveal("ticket");
}
export function cancel(id: string) {
  if (get().looking !== null) return void refuse(closedFor()!);
  const order = floor.broker?.cancel(id);
  if (!order) return;
  sound("release", { volume: 0.5 });
  const name = order.closing ? `The ${order.closing} of ${order.code}` : nameOfOrder(order);
  toast(`${name}: taken back`, { action: { label: "Undo", onSelect: () => floor.broker?.again(order) } });
}
