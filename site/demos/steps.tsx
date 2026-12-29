import { Button, Steps } from "@bisel/react";
import { useState } from "react";

const steps = [
  { label: "Measure", description: "On site" },
  { label: "Draw", description: "Two rounds" },
  { label: "Build", description: "Four weeks" },
  { label: "Deliver", description: "By van" },
];

/** Where someone is in something with an order. Done steps can take you back. */
export function Across() {
  const [at, setAt] = useState(1);
  return (
    <div className="grid w-full gap-6">
      <Steps label="A new piece" steps={steps.map(({ label }) => ({ label }))} current={at} onSelect={setAt} />
      <div className="flex justify-end gap-2">
        <Button size="sm" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</Button>
        <Button size="sm" variant="primary" disabled={at === steps.length} onClick={() => setAt(at + 1)}>Continue</Button>
      </div>
    </div>
  );
}

/** Down the side, with room for a few words each. */
export function Down() {
  return <Steps vertical label="A new piece" steps={steps} current={2} />;
}
