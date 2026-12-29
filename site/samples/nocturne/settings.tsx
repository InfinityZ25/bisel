import { Button, FeelSettings, Field, Panel, Segmented, Switch, toast } from "@bisel/react";
import { useEffect, useState } from "react";

import { change, useHouse } from "./house.js";
import { forget, leave, sizes, watcher } from "./model.js";

/** How you like things. It opens as it arrives, since it's only fetched when somebody asks. */
export default function Settings({ onClose }: { onClose: () => void }) {
  const house = useHouse();
  const who = watcher(house);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(true), []);
  const shut = () => {
    setOpen(false);
    setTimeout(onClose, 400);
  };
  const first = who.name.split(" ")[0];
  const undone = (says: string, undo: () => void) => toast(says, { action: { label: "Undo", onSelect: undo } });
  return (
    <Panel open={open} onClose={shut} dismissible title="How you like things" detents={[0.62, 1]}>
      <section className="grid gap-4">
        <h3 className="text-title font-semibold text-ink">The film</h3>
        <Switch end label="Trailers start by themselves" description="After a while, quietly" checked={house.trailers} onCheckedChange={(trailers) => change((now) => ({ ...now, trailers }))} />
        <Switch end label="Watch together" description="Juno, Pim and Bea, in the row in front" checked={house.together} onCheckedChange={(together) => change((now) => ({ ...now, together }))} />
        <Switch end label="Subtitles" checked={house.subtitles} onCheckedChange={(subtitles) => change((now) => ({ ...now, subtitles }))} />
        <Field label="Their size"><Segmented full value={house.size} onValueChange={(size) => change((now) => ({ ...now, size }))} options={sizes.map((size) => ({ value: size, label: size[0].toUpperCase() + size.slice(1) }))} /></Field>
      </section>
      <section className="grid gap-4 border-t border-line pt-6">
        <h3 className="text-title font-semibold text-ink">The house</h3>
        <FeelSettings kinds={["sound", "glow", "shake", "touch"]} />
      </section>
      <section className="grid justify-items-start gap-2.5 border-t border-line pt-6">
        <h3 className="text-title font-semibold text-ink">{who.name}</h3>
        <Button disabled={!Object.keys(who.watched).length} onClick={() => undone("Never happened", change((now) => forget(now)))}>Forget what {first} watched</Button>
        <Button variant="danger" disabled={house.profiles.length < 2} onClick={() => undone(`${first} has gone home`, change((now) => leave(now, who.id)))}>Send {first} home</Button>
      </section>
    </Panel>
  );
}
