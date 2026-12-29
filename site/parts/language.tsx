import { Field, Segmented } from "@bisel/react";

import { setLocale, useLocale } from "../locale.js";
import { whole } from "./later.js";

/** What components, dates and amounts are written in. */
export function Language() {
  const locale = useLocale();
  return (
    <>
      <Field label="Language"><Segmented full size="sm" label="Language" value={locale} onValueChange={(to) => void whole().then(() => setLocale(to))} options={[{ value: "en-US", label: "English" }, { value: "es-EC", label: "Español" }]} /></Field>
      <p className="text-caption text-ink-3">Components, dates and amounts change language. These pages stay in English.</p>
    </>
  );
}
