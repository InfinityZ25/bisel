import { Button, Checkbox, Dialog, Field, Input, Menu, MenuItem, MenuSeparator, Slider, Soundscape, Switch, Tabs, toast } from "@bisel/react";
import { useState } from "react";

import { Stand, useKit } from "./said.js";

/** The controls of any app, which know nothing about sound. */
export function Controls() {
  const kit = useKit();
  const [typing, setTyping] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("cut");
  const [speed, setSpeed] = useState(40);
  return (
    <Stand heard code={`<Soundscape kit="${kit}" haptics${typing ? " typing" : ""} />`}>
      <Soundscape kit={kit} typing={typing} haptics />
      <div className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => toast.good("The oak is cut")}>Cut the oak</Button>
            <Menu label="More" trigger={<Button>More</Button>}>
              <MenuItem onSelect={() => toast("Swept")}>Sweep up</MenuItem>
              <MenuItem onSelect={() => toast.warn("The blade is getting blunt")}>Check the blade</MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={() => toast.bad("The saw is off")}>Start the saw</MenuItem>
            </Menu>
            <Button onClick={() => setOpen(true)}>Open a dialog</Button>
          </div>
          <Tabs label="Step" value={tab} onValueChange={setTab} items={[["cut", "Cut", "Along the grain first."], ["sand", "Sand", "Up to 240, and dust it."], ["oil", "Oil", "Two coats, a night apart."]].map(([value, label, content]) => ({ value, label, content: <p className="pt-3 text-body text-ink-2">{content}</p> }))} />
          <Field label="Speed of the saw"><Slider value={speed} onValueChange={setSpeed} /></Field>
        </div>
        <div className="flex flex-col gap-5">
          <Switch label="Dust bag" defaultChecked />
          <Checkbox label="Gloves on" />
          <Switch label="A sound for every letter" checked={typing} onChange={(event) => setTyping(event.target.checked)} />
          <Field label="Note for the workshop"><Input placeholder="Mind the knots" /></Field>
        </div>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Stop for today?" actions={<><Button onClick={() => setOpen(false)}>Not yet</Button><Button variant="primary" onClick={() => setOpen(false)}>Stop</Button></>}>The oil needs the night to dry anyway.</Dialog>
    </Stand>
  );
}
