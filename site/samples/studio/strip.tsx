import { Button, Dial, IconButton, Kbd, NumberStepper, Popover, Segmented, Swap, Ticker, cn } from "@bisel/react";
import { Eraser, Keyboard, Play, Square, Undo2 } from "lucide-react";
import { useSyncExternalStore, type Dispatch } from "react";

import type { Pattern, Slot } from "./data.js";
import type { Change } from "./machine.js";
import { say, useNote } from "./note.js";

type TransportProps = {
  patterns: Pattern[];
  pattern: Pattern;
  waiting: Slot | null;
  playing: boolean;
  canUndo: boolean;
  onPlay: () => void;
  onPattern: (slot: Slot) => void;
  onClear: () => void;
  onUndo: () => void;
  dispatch: Dispatch<Change>;
};

/** Along the top of the machine: what's played, how fast, and what's happening. */
export function Transport({ patterns, pattern, waiting, playing, canUndo, onPlay, onPattern, onClear, onUndo, dispatch }: TransportProps) {
  return (
    <section aria-label="Transport" className="sixteen-transport">
      <h1 className="sixteen-title text-title font-semibold text-ink max-md:sr-only">Sixteen</h1>
      <Button variant="primary" size="lg" icon={playing ? <Square aria-hidden className="fill-current" /> : <Play aria-hidden className="fill-current" />} onClick={onPlay} className="sixteen-play">{playing ? "Stop" : "Play"}</Button>
      <NumberStepper aria-label="Tempo" min={40} max={220} value={pattern.tempo} format={(tempo) => `${tempo} BPM`} onValueChange={(tempo) => dispatch({ type: "pattern", to: { tempo } })} className="sixteen-tempo" />
      <div className="sixteen-swing">
        <Dial size={40} aria-label="Swing" min={50} max={75} value={pattern.swing} defaultValue={50} format={(swing) => `${swing} %`} onValueChange={(swing) => {
          dispatch({ type: "pattern", to: { swing } });
          say("Swing", `${swing} %`);
        }} />
        <span className="grid"><span aria-hidden className="text-caption text-ink-3">Swing</span><Ticker className="text-small font-medium text-ink">{`${pattern.swing} %`}</Ticker></span>
      </div>
      <Segmented
        label="Pattern"
        value={waiting ?? pattern.slot}
        onValueChange={onPattern}
        full
        className="sixteen-patterns md:w-auto"
        options={patterns.map(({ slot, name }) => ({
          value: slot,
          name: `${slot.toUpperCase()}, ${name}`,
          label: <span className="flex items-center gap-2 px-0.5 max-md:flex-col max-md:gap-1 max-md:px-0">{slot.toUpperCase()}<span aria-hidden data-lit={slot === pattern.slot || undefined} data-waiting={slot === waiting || undefined} className="sixteen-lamp" /></span>,
        }))}
      />
      <Window pattern={pattern} next={patterns.find((each) => each.slot === waiting)} playing={playing} />
      <div className="sixteen-actions">
        {/* Not truly disabled: the last undo would take the focus away with it. */}
        <IconButton label="Undo" aria-disabled={!canUndo || undefined} onClick={() => canUndo && onUndo()} className="aria-disabled:opacity-45 aria-disabled:hover:bg-transparent"><Undo2 aria-hidden /></IconButton>
        <IconButton label="Clear the steps" onClick={onClear}><Eraser aria-hidden /></IconButton>
        <Popover label="Keys" align="end" className="w-80" trigger={<IconButton label="Keys" className="max-md:hidden"><Keyboard aria-hidden /></IconButton>}><Keys /></Popover>
      </div>
    </section>
  );
}

/** A small window in the machine's face. It says what plays, what comes next and what your hand is doing, and four lamps count the bar. */
function Window({ pattern, next, playing }: { pattern: Pattern; next: Pattern | undefined; playing: boolean }) {
  const note = useNote();
  const empty = pattern.tracks.every((steps) => steps.every((step) => !step));
  const [what, value] = next ? [`${next.name} from the next bar`, ""] : note ? [note.what, note.value] : empty ? ["Empty. Press a key to set a step", ""] : [pattern.name, ""];
  return (
    <div className="sixteen-readout">
      <Swap id={next ? "next" : note ? `note ${note.what}` : empty ? "empty" : pattern.slot} className="min-w-0 flex-1 text-small font-medium text-ink">
        <span className="flex min-w-0 items-baseline gap-2"><span className="truncate">{what}</span>{value && <span className="shrink-0 text-ink-2 tabular-nums">{value}</span>}</span>
      </Swap>
      <span aria-hidden className={cn("sixteen-bar", !playing && "sixteen-rest")}>{[0, 1, 2, 3].map((beat) => <span key={beat} data-beat={beat} className="sixteen-lamp" />)}</span>
      <span role="status" className="sr-only">{next ? `${next.name} from the next bar` : ""}</span>
    </div>
  );
}

const useMac = () => useSyncExternalStore(() => () => {}, () => /Mac|iPhone|iPad/.test(navigator.platform), () => true);

/** The whole machine from the keyboard. Each goes down here as you press it, and does what it says. */
function Keys() {
  const mac = useMac();
  const groups: { does: string; keys: string[]; hold?: string }[][] = [
    [{ does: "Play and stop", keys: ["Space"] }, { does: "Pattern", keys: ["A", "B", "C", "D"] }],
    [{ does: "Hit a sound", keys: ["1", "2", "3", "4", "5", "6", "7", "8"] }, { does: "Mute, solo the track", keys: ["M", "S"] }],
    [{ does: "Move over the steps", keys: ["←", "↑", "↓", "→"] }, { does: "Set a step, or take it out", keys: ["↵"] }, { does: "Harder, softer", keys: ["↑", "↓"], hold: "⇧" }, { does: "Undo", keys: ["Z"], hold: mac ? "⌘" : "Ctrl" }],
  ];
  return (
    <div className="grid gap-3">
      <p className="text-title font-semibold text-ink">Keys</p>
      {groups.map((rows, index) => (
        <dl key={index} className="grid gap-2 border-line not-first-of-type:border-t not-first-of-type:pt-3">
          {rows.map(({ does, keys, hold }) => (
            <div key={does} className="flex min-h-5 items-center justify-between gap-3">
              <dt className="text-small text-ink-2">{does}</dt>
              <dd className="flex shrink-0 gap-1">{hold && <Kbd listen>{hold}</Kbd>}{keys.map((key) => <Kbd key={key} listen>{key}</Kbd>)}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}
