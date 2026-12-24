/* Two moments the game is shown by: the last night, half way through and going badly, and the morning after it. They're put up, and never kept. */
import type { CardName } from "./rules/cards.js";
import type { Fight } from "./rules/fight.js";
import { beginRun, type Run } from "./rules/run.js";
import type { Past } from "./store.js";

type Moment = [run: Run, past: Past[]];
function theLongNight(): Moment {
  const start = beginRun("MIDWINTER", 0);
  let made = 0;
  const card = (kind: CardName, better = false) => ({ id: `shown${made++}`, kind, ...(better && { better }) });
  const fight: Fight = {
    foes: [{ id: "foe0", kind: "night", life: 74, most: 170, shell: 0, burn: 9, smoke: 2, might: 2, move: "close", step: 1, angry: true }],
    hard: false, turn: 7, warmth: 3, later: 0, shelter: 6, kindling: 4,
    hand: [card("shower"), card("brand", true), card("bonfire"), card("fan"), card("last")],
    pile: [card("ember"), card("cloak"), card("huddle"), card("wall")], ashes: [card("cloak"), card("ember", true), card("green")], gone: [],
    habits: [{ kind: "slow", better: false, id: "slow" }], played: 0, lit: true, asks: null, frosts: 0,
  };
  const way = start.way;
  const path = [way[0][0].lane];
  for (let night = 0; night < way.length - 1; night++) path.push(way[night].find((stop) => stop.lane === path[night])!.to[0]);
  const run: Run = { ...start, coal: 17, buttons: 38, charms: ["thread", "cup", "tooth"], had: ["thread", "cup", "tooth"], path, place: { at: "fight", fight }, deck: [...fight.hand, ...fight.pile, ...fight.ashes] };
  return [run, []];
}
function theThaw(): Moment {
  const [run] = theLongNight();
  return [{ ...run, coal: 23, place: { at: "over", won: true }, tally: { ...run.tally, turns: 61, felled: 8, lost: 74, cards: 192, last: "last" } }, []];
}
export const moments = { "the-long-night": theLongNight, "the-thaw": theThaw };
