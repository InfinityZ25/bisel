/* The typewriter as a thing: its paper, its hammers and its keys. What moves is moved by whoever plays it; these are only drawn again when there's another letter in it. */
import { memo, type CSSProperties } from "react";

import { INSET, nameOf, type Rows } from "./keys.js";
import { WIDE } from "./letters.js";

/** All of a letter, in pencil. What has been typed is marked on it as it happens. */
export const Sheet = memo(function Sheet({ lines }: { lines: readonly string[] }) {
  return (
    <div aria-hidden className="rib-sheet">
      {lines.map((line, index) => (
        <p key={index} className="rib-line">
          {[...line].map((char, at) => <span key={at}>{char}</span>)}
          {index < lines.length - 1 && <span className="rib-turn">↵</span>}
        </p>
      ))}
    </div>
  );
});

/** What the paper is in: the roller, its knobs, and the lever that sends it back. */
export const Roller = memo(() => <div aria-hidden className="rib-roller" style={{ "--wide": WIDE } as CSSProperties}><i className="rib-lever" /><i className="rib-knob" /><i className="rib-knob" /></div>);

/** How far to each side the outermost hammer lies, in degrees. */
const FAN = 57;
/** One hammer for each key. They lie in a half circle round the one place that all of them strike. */
export const Hammers = memo(function Hammers({ rows }: { rows: Rows }) {
  // The left hand's are on the left, whichever row they're from.
  const all = rows.slice(0, 3).flatMap((row, index) => row.map((key, at) => ({ key, at: at + INSET[index] }))).sort((a, b) => a.at - b.at);
  return <div aria-hidden className="rib-hammers">{all.map(({ key }, index) => <i key={key} data-hammer={key} style={{ "--at": `${(FAN - (2 * FAN * index) / (all.length - 1)).toFixed(1)}deg` } as CSSProperties} />)}</div>;
});

export const Keys = memo(function Keys({ rows, at }: { rows: Rows; /** The one the light would come back to. */ at: string }) {
  return rows.map((row, index) => (
    <div key={index} className="rib-row" style={{ "--in": INSET[index] ?? 0 } as CSSProperties}>
      {index === 2 && <i aria-hidden data-shift className="rib-shift"><b>⇧</b></i>}
      {row.map((key) => (
        <button key={key} type="button" data-key={key} data-sound="none" tabIndex={key === at ? 0 : -1} aria-label={nameOf(key)} className="rib-key">
          <b aria-hidden>{key === " " ? "" : key.toUpperCase()}</b>
        </button>
      ))}
      {index === 2 && <i aria-hidden data-shift className="rib-shift"><b>⇧</b></i>}
    </div>
  ));
});
