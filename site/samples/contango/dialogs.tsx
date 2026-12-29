import { Button, ConfirmDialog, Dialog, FeelSettings, Field, Input, Kbd, Segmented, Switch } from "@bisel/react";
import { useState } from "react";

import { floor } from "./floor.js";
import { sheet } from "./keys.js";
import { get, keepDesk, renameDesk, set, useStore } from "./store.js";

const shut = () => set({ open: null });

/** Every key on one sheet. */
export function Keys() {
  return (
    <Dialog open size="lg" title="Keys" description={get().letters ? "All of it can be done without a mouse." : "Single keys are off just now. They’re in the settings."} onClose={shut}>
      <div className="gap-x-10 sm:columns-2">
        {sheet.map(({ name, keys }) => (
          <section key={name} className="mb-6 break-inside-avoid">
            <h3 className="mb-1.5 text-small font-medium text-ink-3">{name}</h3>
            <dl className="grid gap-1.5">{keys.map(([key, does]) => <div key={key} className="flex items-baseline justify-between gap-4 text-small"><dt className="order-2 shrink-0"><Kbd>{key}</Kbd></dt><dd className="text-ink-2">{does}</dd></div>)}</dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function Settings() {
  const ask = useStore((state) => state.ask);
  const limit = useStore((state) => state.limit);
  const letters = useStore((state) => state.letters);
  const [again, setAgain] = useState(false);
  return (
    <>
      <Dialog open title="Settings" onClose={shut} actions={<Button variant="primary" onClick={shut}>Done</Button>}>
        <div className="grid gap-7">
          <section className="grid gap-4">
            <Switch end label="Ask before an order goes" description="A press on the ladder fills in the ticket, and doesn’t send it." checked={ask} onCheckedChange={(on) => set({ ask: on })} />
            <Switch end label="Single keys" description="B buys, S sells, Space stops the market. Off, only ⌘K, F6 and the arrows do anything." checked={letters} onCheckedChange={(on) => set({ letters: on })} />
            <div>
              <p className="text-body font-medium" id="contango-limit">Stop me for the day</p>
              <p className="mb-2.5 text-small text-pretty text-ink-2">Once this much of the morning’s money is gone, everything is closed and the market waits. It’s easier to say now than then.</p>
              <Segmented full label="Stop me for the day" value={String(limit)} onValueChange={(value) => set({ limit: value === "null" ? null : Number(value) })} options={[{ value: "null", label: "Never" }, { value: "0.01", label: "1%" }, { value: "0.02", label: "2%" }, { value: "0.05", label: "5%" }]} />
            </div>
          </section>
          <section><h3 className="mb-3 text-small font-medium text-ink-3">What you hear and feel</h3><FeelSettings kinds={["sound", "glow", "touch"]} /></section>
          <section className="flex items-center justify-between gap-4 border-t border-line pt-5">
            <p className="text-small text-pretty text-ink-2">Another market, on its first morning, and a hundred thousand of paper.</p>
            <Button size="sm" onClick={() => setAgain(true)}>Start again</Button>
          </section>
        </div>
      </Dialog>
      <ConfirmDialog open={again} onClose={() => setAgain(false)} title="Start again?" confirmLabel="Start again" cancelLabel="Keep this one" onConfirm={() => { setAgain(false); floor.again(1 + (Math.floor(performance.now() * 7) % 9973)); }}>What you hold, the journal and every day so far are gone after this. Your desks stay as they are.</ConfirmDialog>
    </>
  );
}

/** What it's called: one that's kept as it is now, or one that had another name. */
export function NameDesk({ was, taken, onClose }: { was: string | null; taken: string[]; onClose: () => void }) {
  const [name, setName] = useState(was ?? "");
  const said = name.trim().replace(/\s+/g, " ").slice(0, 18);
  const twice = said !== was && taken.some((each) => each.toLowerCase() === said.toLowerCase());
  const done = () => {
    if (!said || twice) return;
    if (was === null) keepDesk(said);
    else if (said !== was) renameDesk(was, said);
    onClose();
  };
  return (
    <Dialog open size="sm" title={was === null ? "Keep this desk" : "Another name"} description={was === null ? "The panels where they are, and the charts as they’re set. The one it came from stays as it is from here on." : undefined} onClose={onClose} actions={<><Button onClick={onClose}>Leave it</Button><Button variant="primary" disabled={!said || twice} onClick={done}>{was === null ? "Keep it" : "Call it that"}</Button></>}>
      <form onSubmit={(event) => { event.preventDefault(); done(); }}>
        <Field label="What to call it" error={twice ? "There’s one of that name." : undefined}><Input autoFocus value={name} maxLength={18} onChange={(event) => setName(event.target.value)} placeholder="Mornings" /></Field>
      </form>
    </Dialog>
  );
}
