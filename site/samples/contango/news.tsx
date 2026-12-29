import { EmptyState, cn } from "@bisel/react";
import { Coins, FileText, Newspaper } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useSeen } from "./beat.js";
import { Gain } from "./bits.js";
import { showStretch } from "./board.js";
import { floor } from "./floor.js";
import { sayShare } from "./model/account.js";
import { momentOf, sayTime } from "./model/day.js";
import { families, instruments } from "./model/names.js";
import { touches, type News } from "./model/news.js";
import { focus, set, useStore } from "./store.js";

const icons = { news: Newspaper, figures: FileText, dividend: Coins };
/** What everything it's about has done since it came out. */
function doneSince(item: News): number {
  const { market } = floor;
  const from = Math.max(60, item.at - 5);
  const all = instruments.filter(({ index }) => touches(item, index) >= (item.about === "all" ? 0.5 : 0.9) || (typeof item.about === "object" && "family" in item.about && item.about.family === instruments[index].family));
  if (!all.length) return 0;
  return all.reduce((sum, { index }) => sum + (1 + market.change(index)) / (1 + market.change(index, from)) - 1, 0) / all.length;
}
const nameOf = ({ about }: News) => (about === "all" ? "Everything" : "family" in about ? families[about.family] : instruments[about.one].code);

/** What has happened today, newest first, and what it did. Press one, and the chart goes to the bars it moved. */
export function NewsPanel({ onPick }: { onPick?: () => void }) {
  const looking = useStore((state) => state.looking);
  const shown = useStore((state) => state.shown);
  const all = useSeen(() => {
    const { market } = floor;
    return market.day.news.filter(({ at }) => at <= market.time).map((item) => ({ id: item.id, done: Math.round(doneSince(item) * 1e4) / 1e4 })).reverse();
  }, 900, [looking]);
  const known = floor.market.day.news;
  // The one that has just come in slides in. Those that were here already don't.
  const [first] = useState(() => new Set(all.map(({ id }) => id)));
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (shown) list.current?.querySelector(`[data-news="${shown}"]`)?.scrollIntoView({ block: "nearest" });
  }, [shown]);
  if (!all.length) return <div className="flex h-full items-center justify-center"><EmptyState size="sm" icon={<Newspaper />} title="No news">Give it a quarter of an hour.</EmptyState></div>;
  const pick = (item: News) => {
    const one = item.about === "all" ? null : "family" in item.about ? instruments.find(({ family }) => typeof item.about === "object" && "family" in item.about && family === item.about.family)! : instruments[item.about.one];
    if (one) focus(one.code);
    set({ shown: item.id });
    onPick?.();
    const { index } = floor.market.day;
    // The chart may be another one by now, and has to be there first.
    setTimeout(() => showStretch(momentOf(index, item.at - 900), momentOf(index, Math.min(floor.market.time + 120, item.at + 2100))), 60);
  };
  return (
    <ol ref={list} aria-label="Today’s news" className="h-full overflow-y-auto overscroll-contain">
      {all.map(({ id, done }) => {
        const item = known.find((each) => each.id === id)!;
        const Icon = icons[item.kind];
        return (
          <li key={id} data-news={id} className={cn("border-b border-line last:border-0", !first.has(id) && "contango-comes")}>
            <button type="button" onClick={() => pick(item)} aria-pressed={shown === id} className={cn("focus-ring-inset flex w-full cursor-pointer gap-2.5 px-3 py-2 text-start", shown === id ? "bg-accent-soft" : "hover:bg-ink/4")}>
              <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
              <span className="min-w-0 flex-1">
                <span className="contango-word block text-small leading-snug font-medium text-pretty">{item.title}</span>
                <span className="contango-word block text-caption text-pretty text-ink-3">{item.text}</span>
              </span>
              <span className="shrink-0 text-end text-caption tabular-nums"><span className="contango-word block text-ink-3">{sayTime(item.at)}</span><Gain value={done} className="contango-word block font-medium">{sayShare(done, 1)}</Gain><span className="contango-word block text-ink-3">{nameOf(item)}</span></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
