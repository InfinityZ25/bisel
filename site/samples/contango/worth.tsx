import { EmptyState, TimeChart } from "@bisel/react";
import { TrendingUp } from "lucide-react";
import { useMemo, useRef, type ReactNode } from "react";

import { Gain, useWorth } from "./bits.js";
import { sayGain, sayMoney, sayShare, START, type Account } from "./model/account.js";
import { momentOf } from "./model/day.js";
import { useTall } from "./tall.js";
import { useStore } from "./store.js";

/** What a chart has under its picture: two lines of time, and the whole of it to choose from where there's room. */
const [TIMES, WHOLE] = [40, 48];
const BEGAN = [{ value: START, label: "Where it began" }];

/** The furthest it has been from the best it had been, as a share. */
function worstFall(line: Account["line"]): number {
  let [most, fall] = [START, 0];
  for (const [, , worth] of line) {
    most = Math.max(most, worth);
    fall = Math.min(fall, worth / most - 1);
  }
  return fall;
}

/** What it was all worth, from the first morning on. Nights aren't in it: nothing happens in them that anybody can do anything about. */
export function WorthPanel() {
  const line = useStore((state) => state.account.line);
  const now = useWorth();
  const host = useRef<HTMLDivElement>(null);
  const tall = useTall(host) - TIMES - 8;
  const whole = tall > 260;
  const data = useMemo(() => ({ times: line.map(([day, minute]) => momentOf(day, minute * 60)), values: [line.map(([, , worth]) => worth)] }), [line]);
  return (
    <div className="flex h-full flex-col">
      <dl className="grid shrink-0 grid-cols-4 border-b border-line bg-surface-2 text-small tabular-nums">
        <Fact name="Worth">{sayMoney(now.worth, false)}</Fact>
        <Fact name="Today"><Gain value={now.today}>{sayGain(now.today, false)}</Gain></Fact>
        <Fact name="In the market">{now.held}%</Fact>
        <Fact name="Worst fall"><Gain value={worstFall(line)}>{sayShare(worstFall(line), 1)}</Gain></Fact>
      </dl>
      <div ref={host} className="min-h-0 flex-1 px-2 pt-2">
        {line.length < 3
          ? <EmptyState size="sm" icon={<TrendingUp />} title="A straight line, so far">It gets a point every five minutes.</EmptyState>
          : <TimeChart label="What it’s all worth" series={[{ name: "Worth" }]} data={data} height={Math.max(60, whole ? tall - WHOLE : tall)} strip={whole} controls={false} gap={7_200_000} format={(value) => sayMoney(value, false)} limits={BEGAN} />}
      </div>
    </div>
  );
}
const Fact = ({ name, children }: { name: string; children: ReactNode }) => <div className="min-w-0 border-line px-3 py-1.5 not-first:border-s"><dt className="truncate text-caption text-ink-3">{name}</dt><dd className="text-body font-semibold">{children}</dd></div>;
