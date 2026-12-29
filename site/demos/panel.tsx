import { Activity, Badge, Button, Facts, Panel, PanelSection } from "@bisel/react";
import { Hammer, MapPin } from "lucide-react";
import { useState } from "react";

/** A record beside the list it came from. The title and the actions stay put; only the middle scrolls. On a phone it's a sheet you can throw back down, by its top or by what's in it once there's no more of that above. */
export function Record() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open job 0142</Button>
      <Panel
        dismissible
        open={open}
        onClose={() => setOpen(false)}
        icon={<Hammer aria-hidden />}
        eyebrow="JOB-0142"
        title="Alder dining table"
        context={<span className="flex items-center gap-2"><Badge dot tone="warn">Waiting for timber</Badge> Pilar Soto</span>}
        supporting={<>Total <span className="font-semibold text-ink">$2,480.00</span></>}
        actions={<><Button onClick={() => setOpen(false)}>Close</Button><Button variant="primary" onClick={() => setOpen(false)}>Send to the shop</Button></>}
      >
        <PanelSection title="The piece">
          <Facts items={[{ label: "Size", value: "2200 × 950 × 740 mm" }, { label: "Timber", value: "Alder, 40 mm" }, { label: "Finish", value: "Oil, two coats" }, { label: "Promised for", value: "19 February" }]} />
        </PanelSection>
        <PanelSection title="What happened">
          <Activity
            label="Job 0142"
            items={[
              { id: "1", person: { name: "Maren Holt" }, action: "drew revision 04", date: "2026-12-14T09:00:00Z" },
              { id: "2", person: { name: "Idris Kane" }, date: "2026-12-16T15:20:00Z", comment: "She wants to keep the knot." },
            ]}
          />
        </PanelSection>
      </Panel>
    </>
  );
}

const stops = [
  ["09:10", "Harbour School", "Six benches, back gate"],
  ["10:45", "Café Tramuntana", "Counter top, two people"],
  ["12:30", "St Brannock’s", "Collect the lectern"],
  ["14:00", "Pilar Soto", "Third floor, no lift"],
  ["15:20", "Olu Adeyemi", "Leave it with the neighbour"],
  ["16:10", "Ines Falk", "Shelves, bring the drill"],
];

/** On a phone, a sheet that rests half-way. Drag it up for the rest, down to see what's behind it, and further to send it away. On a wider screen it's a panel like any other. */
export function Heights() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<MapPin aria-hidden />} onClick={() => setOpen(true)}>Today’s round</Button>
      <Panel dismissible detents={[0.5, 1]} open={open} onClose={() => setOpen(false)} title="Today’s round" context="Six stops, back by five" actions={<Button variant="primary" onClick={() => setOpen(false)}>Start driving</Button>}>
        <ol className="grid divide-y divide-line">
          {stops.map(([time, who, what]) => (
            <li key={time} className="flex gap-4 py-3 first:pt-0">
              <span className="w-11 shrink-0 text-ink-3 tabular-nums">{time}</span>
              <span className="min-w-0"><span className="block font-medium text-ink">{who}</span><span className="block text-small text-ink-2">{what}</span></span>
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
