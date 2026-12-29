/* The end of a winter: the thaw, or a cold dish in the snow. */
import { Button, CopyButton, Ticker, burst, sound, touch } from "@bisel/react";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { makeThaw } from "./art/thaw.js";
import { onInks } from "./art/inks.js";
import { ShownCard } from "./card.js";
import css from "./css/ending.css?inline";
import spread from "./css/spread.css?inline";
import { recipeOf } from "./rules/cards.js";
import { nightOf, winters, type Run } from "./rules/run.js";
import { NIGHTS } from "./rules/way.js";
import { addressOf, posed, quickly } from "./sent.js";
import { getState, goHome, setOut } from "./store.js";

/** Whether it's only just over. Whoever comes back to it later finds it as it is. */
function justNow(run: Run) {
  if (quickly()) return false;
  const [past] = getState().past;
  return posed() === "the-thaw" || (past?.seed === run.seed && Date.now() - past.when < 9000);
}

export default function EndingView({ run, won }: { run: Run; won: boolean }) {
  const { tally, coal, most, keeper, seed, winter, deck } = run;
  const room = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const sun = useRef<HTMLSpanElement>(null);
  const [fresh] = useState(() => justNow(run));
  /** The light has come far enough to read by. */
  const [come, setCome] = useState(!fresh);
  useEffect(() => {
    const thaw = makeThaw(room.current!, board.current!, won);
    let wide = `${board.current!.clientWidth} ${board.current!.clientHeight}`;
    if (!fresh) thaw.settle();
    else {
      if (won) sound("level");
      thaw.begin(() => {
        setCome(true);
        if (!won) return;
        burst(sun.current, { kind: "embers", count: 36, power: 0.7 });
        touch("good");
      });
    }
    const size = new ResizeObserver(() => {
      const now = `${board.current?.clientWidth} ${board.current?.clientHeight}`;
      if (now === wide) return;
      wide = now;
      thaw.settle();
      setCome(true);
    });
    size.observe(board.current!);
    const quiet = onInks(thaw.settle);
    return () => {
      size.disconnect();
      quiet();
      thaw.stop();
    };
  }, [won, fresh]);
  const night = nightOf(run);
  const last = tally.last && deck.find((each) => each.kind === tally.last);
  const next = won && winter < winters.length - 1 && getState().past.filter((past) => past.won && past.winter === winter).length === 1;
  const figures = [["Nights", won ? NIGHTS : night - 1], ["Turns", tally.turns], ["Seen off", tally.felled], ["Coal lost", tally.lost]] as const;
  return (
    <div ref={room} className="embers-place embers-after" data-won={won || undefined} data-fresh={fresh || undefined} data-come={come || undefined}>
      <style dangerouslySetInnerHTML={{ __html: spread + css }} />
      <canvas ref={board} aria-hidden className="embers-after-board" />
      <span ref={sun} aria-hidden className="embers-after-sun" />
      <section className="embers-after-panel edge lifted">
        <div className="embers-after-body">
          <h2 className="text-display font-semibold text-balance">{won ? "The thaw" : "It’s out"}</h2>
          <p>{won ? `${keeper} walked out of the woods with ${coal} of ${most} coal, and lit every stove in the valley with it.` : `${keeper} got as far as night ${night}. Somebody will find the dish in the spring, and somebody will carry the next one.`}</p>
          <div className="embers-ending">
            {tally.last && (
              <div className="embers-ending-card">
                <ShownCard kind={tally.last} better={last ? last.better : undefined} reach={90} />
              </div>
            )}
            <dl className="embers-figures">
              {figures.map(([name, value]) => <div key={name}><dt>{name}</dt><dd><Ticker>{come ? value : 0}</Ticker></dd></div>)}
            </dl>
            {tally.last && <p className="embers-ending-last">{won ? `${recipeOf(tally.last).name} ended it. That’s remembered.` : `${recipeOf(tally.last).name} was the last card played.`}</p>}
          </div>
          <p className="embers-ending-seed"><span>This winter’s name</span><b>{seed}</b><CopyButton value={addressOf(seed, winter)} label="Copy a link to this winter" size="sm" /></p>
          {next && <p><b>{winters[winter + 1].name}</b> is open now. {winters[winter + 1].words}</p>}
        </div>
        <div className="embers-after-foot">
          <Button size="lg" icon={<RotateCcw aria-hidden />} data-choice onClick={() => setOut(seed, winter)}>{won ? "The same winter" : "That winter again"}</Button>
          <Button size="lg" variant="primary" data-choice onClick={goHome}>Another winter</Button>
        </div>
      </section>
    </div>
  );
}
