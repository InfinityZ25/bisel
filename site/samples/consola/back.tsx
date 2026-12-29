import { formatDate } from "@bisel/react";

import css from "./back.css?inline";
import { smallPrintOf } from "./backs.js";
import { serialOf } from "./cart.js";
import type { Game } from "./games.js";
import { useSave } from "./memory.js";
import { type PlayerId, players, whoIsAt } from "./people.js";

const often = (times: number) => (times === 1 ? "Once" : times === 2 ? "Twice" : `${times} times`);
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/**
 * What's on the back: who has it on at this moment, how often it has been
 * played and by whom, and who's best at it. At the foot is the theme it opens
 * in, as a code that works.
 */
export function Back({ game }: { game: Game }) {
  const { players: all, who, slot } = useSave();
  const me = who ?? "guest";
  const { slug } = game;
  const own = all[me].played[slug];
  const friend = whoIsAt(slug);
  const others = players.filter(({ id }) => id !== me && all[id].played[slug]).map(({ name }) => name);
  const best = players.reduce((best, each) => (all[each.id].high > all[best.id].high ? each : best));
  const lapOf = (id: PlayerId) => all[id].laps.lantern ?? Infinity;
  const quick = players.reduce((best, each) => (lapOf(each.id) < lapOf(best.id) ? each : best));
  const sheets = players.reduce((sum, { id }) => sum + all[id].sheets, 0);
  const facts: [string, string][] = [
    ["On it now", list([...(slot === slug ? ["you"] : []), ...(friend ? [friend.name.split(" ")[0]] : [])]).replace(/^y/, "Y") || "Nobody"],
    ["You", own ? `${often(own.times)}, last on ${formatDate(new Date(own.last).toISOString().slice(0, 10), "en-GB", { day: "numeric", month: "long" })}` : "Not yet"],
    ["The others", others.length ? list(others) : "Nobody"],
    ...(slug === "overhang" ? [["The best", all[best.id].high ? `${best.name}, ${all[best.id].high} high` : "Up for grabs"] as [string, string]] : []),
    ...(slug === "hairpin" ? [["Round Lantern Way", `${quick.name}, in ${lapOf(quick.id).toFixed(2)} seconds`] as [string, string]] : []),
    ...(slug === "wrap" ? [["Sheets finished", sheets ? String(sheets) : "None, so far"] as [string, string]] : []),
  ];
  const serial = serialOf(game);
  return (
    <>
      {/* Kept once, however many are turned over at a time. */}
      <style href="con-back" precedence="default">{css}</style>
      <span className="con-print">
        <b className="con-name">{game.name}</b>
        <span className="con-about">{game.about}</span>
        <span className="con-facts">{facts.map(([name, value]) => <span key={name}><i>{name}</i><span>{value}</span></span>)}</span>
        <span className="con-small">{smallPrintOf(slug)}</span>
        <span className="con-code">
          <span className="con-bars">{[...serial.replace(/-/g, "")].flatMap((letter, index) => [<i key={`${index}a`} style={{ flexGrow: 1 + (letter.charCodeAt(0) % 4) }} />, <i key={`${index}b`} data-gap="" style={{ flexGrow: 1 + (letter.charCodeAt(0) % 3) }} />])}</span>
          <span>{serial}</span>
        </span>
      </span>
    </>
  );
}
