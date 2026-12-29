import { Card, CopyButton, Facts, Switch, Veil } from "@bisel/react";
import { useState } from "react";

/** Press it and it comes clear. Press it again and it goes back. What’s behind the blur only has the same shape: the value isn’t in the page until it’s shown, so nobody finds it, copies it or makes it out in a picture of the screen. */
export function Basic() {
  return (
    <div className="w-full max-w-md rounded-card p-4 lifted">
      <h3 className="text-body font-medium text-ink">Workshop account</h3>
      <p className="mt-0.5 text-small text-ink-3">
        Signed in as <Veil label="the address" className="font-mono text-ink">mara@alder.example</Veil> · Yearly plan
      </p>
    </div>
  );
}

const accounts = [
  { name: "Everyday", balance: "$4,218.60" },
  { name: "Timber and tools", balance: "$12,930.00" },
  { name: "Tax, put aside", balance: "$7,405.25" },
];

/** One switch for all of them. A `Veil` that’s told what to show, and has nobody to tell, isn’t a button: there’s one thing to press and not four. */
export function Together() {
  const [shown, setShown] = useState(false);
  return (
    <Card title="Accounts" className="w-full max-w-sm">
      <Facts items={accounts.map(({ name, balance }) => ({ label: name, value: <Veil label={name} shown={shown}>{balance}</Veil> }))} />
      <div className="mt-3 border-t border-line pt-3"><Switch end label="Show balances" checked={shown} onCheckedChange={setShown} /></div>
    </Card>
  );
}

const key = "alder_live_9aQmZ2vLpT7wXr4B";

/** It can be copied without being seen. Once it’s shown, its words can be selected as well. */
export function Key() {
  return (
    <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-card p-3 ps-4 lifted">
      <div className="min-w-0">
        <p className="text-small text-ink-3">Key for the till</p>
        <Veil label="the key" className="font-mono text-small text-ink">{key}</Veil>
      </div>
      <CopyButton value={key} label="Copy the key" />
    </div>
  );
}
