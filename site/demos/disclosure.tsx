import { Accordion, Disclosure } from "@bisel/react";

/** More, for those who want it. It's the browser's own details, so it works before the script does, and find-in-page opens it. */
export function Single() {
  return <Disclosure className="w-full max-w-md" title="How we work out the price" aside="1 minute">Timber at cost, hours at the bench, and a tenth for what goes wrong. If nothing goes wrong, you get the tenth back.</Disclosure>;
}

/** Several as one surface. Sharing a name, opening one closes the last. */
export function Several() {
  return (
    <Accordion
      name="questions"
      className="w-full max-w-md"
      items={[
        { title: "How long does a table take?", content: "Four weeks from the day the timber arrives.", defaultOpen: true },
        { title: "Can I choose the boards?", content: "Yes. Come by any weekday before five." },
        { title: "Do you repair old pieces?", content: "If we can see it first." },
      ]}
    />
  );
}
