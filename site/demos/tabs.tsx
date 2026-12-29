import { Facts, TabLinks, Tabs } from "@bisel/react";
import { useSyncExternalStore } from "react";

/** Parts of one thing, in the same place. A panel comes in from the side its tab is on, and the page makes room for its height. Arrows move between them. */
export function Parts() {
  return (
    <Tabs
      className="w-full"
      label="Job 0142"
      items={[
        { value: "piece", label: "The piece", content: <Facts items={[{ label: "Size", value: "2200 × 950 mm" }, { label: "Timber", value: "Alder, 40 mm" }, { label: "Finish", value: "Oil, two coats" }, { label: "Promised for", value: "19 February" }]} /> },
        { value: "drawings", label: "Drawings", count: 3, content: <p className="text-ink-2">Three revisions. The last is from this morning, with the legs set in by 40 millimetres.</p> },
        { value: "hours", label: "Hours", count: 31, content: <Facts items={[{ label: "Quoted", value: "36" }, { label: "Worked", value: "31" }]} /> },
      ]}
    />
  );
}

/** More of them than fit. The row scrolls, fades where there's more, and brings the chosen one to the middle. */
export function Many() {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return <Tabs className="w-full max-w-md" label="Deliveries in 2027" defaultValue="May" items={months.map((month, index) => ({ value: month, label: month, content: <p className="text-ink-2">{(index * 5) % 7 + 2} deliveries in {month}.</p> }))} />;
}

const subscribe = (changed: () => void) => {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
};

/** The same look for pages of their own: links, each with its address. */
export function Links() {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => "");
  return <TabLinks className="w-full" label="Clients" current={hash === "#companies" ? hash : "#people"} items={[{ href: "#people", label: "People", count: 48 }, { href: "#companies", label: "Companies", count: 7 }]} />;
}
