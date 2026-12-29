import { Button, Field, PinInput } from "@bisel/react";
import { useState } from "react";

/** One field under six boxes, so a phone offers the code it was sent and pasting fills them all. Try 246 810. Any other code is refused. */
export function Basic() {
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();
  const check = async (typed: string) => {
    await new Promise((done) => setTimeout(done, 900));
    const right = typed === "246810";
    if (!right) setProblem("That isn't the code. Check the latest message.");
    return right;
  };
  return (
    <div className="grid w-full max-w-84 justify-items-start gap-4">
      <Field label="The code we sent to your phone" hint="It lasts ten minutes." error={problem}>
        <PinInput
          every={3}
          value={code}
          onValueChange={(next) => {
            setCode(next);
            if (next) setProblem(undefined);
          }}
          onComplete={check}
        />
      </Field>
      <Button size="sm" onClick={() => setCode("")}>Start again</Button>
    </div>
  );
}

/** Dots for a code that is always the same, like a card's. This one takes 1234. */
export function Secret() {
  return <PinInput aria-label="Card PIN" length={4} mask onComplete={(code) => code === "1234"} />;
}

/** Letters are written as capitals, however they're typed. */
export function Letters() {
  return <Field label="Booking" hint="On your ticket, under the date."><PinInput letters length={5} defaultValue="HK" /></Field>;
}
