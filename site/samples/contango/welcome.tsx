import { Button, Dialog } from "@bisel/react";

import { set } from "./store.js";

const points: [title: string, text: string][] = [
  ["It trades by itself", "Sixty things that don’t exist, bought and sold by people who don’t either. When something is in the news, it moves for that reason, and you can go and look."],
  ["You have ¤100,000 of paper", "Press a price on the ladder to wait there. Drag a stop on the chart. Or type it: buy 100 KORR at 41.2."],
  ["Time is yours", "Stop it, run it sixty times as fast, or take hold of the ribbon at the bottom and look at any minute of the day again."],
];
/** The first time, while the morning comes in behind it. */
export function Welcome() {
  const done = () => set({ open: null, welcomed: true });
  return (
    <Dialog open sheet title="A trading desk, for paper money" onClose={done} actions={<Button variant="primary" onClick={done}>To the desk</Button>}>
      <ol className="grid gap-4">
        {points.map(([title, text], at) => <li key={title} className="flex gap-3.5"><span aria-hidden className="raised grid size-7 shrink-0 place-items-center rounded-control text-small font-semibold tabular-nums">{at + 1}</span><div><p className="text-body font-medium">{title}</p><p className="mt-0.5 text-body text-pretty text-ink-2">{text}</p></div></li>)}
      </ol>
    </Dialog>
  );
}
