import { Activity, Badge, Button, Facts, Panel, PanelSection } from "bisel";
import { Hammer } from "lucide-react";
import { useState } from "react";

/** A record beside the list it came from. The title and the actions stay put; only the middle scrolls. On a phone it's a sheet you can throw back down. */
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
