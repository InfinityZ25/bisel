import { AmountInput, Field, IconButton, Input, SearchInput, Textarea } from "bisel";
import { Eye, EyeOff, Mail } from "lucide-react";
import { useState } from "react";

/** One line of text. Fields are flat and outlined where buttons are raised, so typing and pressing never look alike. */
export function Basic() {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Field label="Client"><Input placeholder="Who is it for?" /></Field>
      <Field label="Job number"><Input readOnly value="JOB-0142" /></Field>
      <Field label="Workshop"><Input disabled value="North shed" /></Field>
    </div>
  );
}

/** Things inside. The whole field is the target, so pressing the icon lands in the text. */
export function Affixes() {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Field label="Email"><Input type="email" prefix={<Mail aria-hidden />} placeholder="name@example.com" /></Field>
      <Field label="Length"><Input inputMode="decimal" defaultValue="2200" suffix="mm" /></Field>
      <Field label="Password">
        <Input
          type={shown ? "text" : "password"}
          defaultValue="dovetail"
          autoComplete="off"
          suffix={<IconButton size="xs" label={shown ? "Hide the password" : "Show the password"} onClick={() => setShown(!shown)}>{shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</IconButton>}
        />
      </Field>
    </div>
  );
}

/** Money, however it's typed. Try 1.250,5 or 1,250.50 or 1250.5: each is read right and rewritten the way the locale does. */
export function Amount() {
  const [price, setPrice] = useState<number | null>(1250.5);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <Field label="Price"><AmountInput value={price} onValueChange={setPrice} currency="$" /></Field>
      <p className="text-small text-ink-3">The form gets <code className="font-mono text-ink">{String(price)}</code></p>
    </div>
  );
}

/** Search with a key of its own. Escape or the cross empties it. */
export function Search() {
  return <div className="w-full max-w-sm"><SearchInput placeholder="Search jobs" shortcut="/" /></div>;
}

/** Several lines. It grows as it's written, then scrolls. */
export function Multiline() {
  return (
    <div className="w-full max-w-sm">
      <Field label="Note for the shop"><Textarea defaultValue={"Knot on the left end: keep it.\nThe client chose this board for it."} /></Field>
    </div>
  );
}

/** Three heights, the same as the buttons', so they line up in a row. */
export function Sizes() {
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Input size="sm" aria-label="Small" placeholder="Small" />
      <Input aria-label="Medium" placeholder="Medium" />
      <Input size="lg" aria-label="Large" placeholder="Large" />
    </div>
  );
}
