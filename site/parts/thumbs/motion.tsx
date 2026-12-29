import { Switch, Ticker, Veil } from "@bisel/react";
import type { ReactNode } from "react";

export const thumbs: Record<string, ReactNode> = {
  ticker: <span className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-ink"><Ticker>$12,480</Ticker></span>,
  decode: <span className="font-mono text-title text-ink" aria-label="Workshop open">Works<span className="text-accent-ink">#/~&amp;</span><span className="text-ink-3">=%?+</span></span>,
  reveal: <div className="w-52 rounded-card p-3 lifted"><Switch end defaultChecked label="Gift wrap" /><div className="mt-2.5 rounded-item bg-surface-3 px-3 py-2 text-small text-ink-2">A note goes in the box</div></div>,
  veil: <div className="grid w-52 gap-1.5 rounded-card p-3 font-mono text-small text-ink lifted"><span className="font-sans text-ink-3">Account</span><Veil label="the account number" shown={false}>4021 8837 1290</Veil><span>4021 8837 1290</span></div>,
  rearrange: <div className="grid w-52 gap-1.5">{["Glue up", "Sand", "Oil"].map((step, index) => <div key={step} className="rounded-item px-3 py-1.5 text-small lifted" style={{ translate: `${[0, 10, 0][index]}px 0`, rotate: `${[0, -2, 0][index]}deg` }}>{step}</div>)}</div>,
};
