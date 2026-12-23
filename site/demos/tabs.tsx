import { Facts, TabLinks, Tabs } from "bisel";

/** Parts of one thing, in the same place. Arrows move between them. */
export function Parts() {
  return (
    <Tabs
      className="w-full"
      label="Job 0142"
      items={[
        { value: "piece", label: "The piece", content: <Facts items={[{ label: "Size", value: "2200 × 950 mm" }, { label: "Timber", value: "Alder, 40 mm" }]} /> },
        { value: "drawings", label: "Drawings", count: 3, content: <p className="text-ink-2">Three revisions. The last is from this morning.</p> },
        { value: "hours", label: "Hours", count: 31, content: <p className="text-ink-2">31 of the 36 that were quoted.</p> },
      ]}
    />
  );
}

/** The same look for pages of their own: links, each with its address. */
export function Links() {
  return <TabLinks className="w-full" label="Clients" current="#people" items={[{ href: "#people", label: "People", count: 48 }, { href: "#companies", label: "Companies", count: 7 }]} />;
}
