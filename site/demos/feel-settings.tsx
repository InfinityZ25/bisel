import { Button, Card, Checkbox, FeelSettings, Menu, MenuItem, Segmented, Slider, SoundToggle, Soundscape, Switch, toast } from "@bisel/react";
import { useState } from "react";

/** The panel. Turn one and it answers with what it would do. Press its picture and it does it once more. Whatever someone chooses is kept in their browser, and with it at zero nothing in the app makes that noise, moves or lights up. */
export function Settings() {
  return (
    <Card className="w-full max-w-md">
      <FeelSettings />
    </Card>
  );
}

/** Just the sound. A small button for the corner of an app, which comes back as loud as it was. */
export function Toggle() {
  return (
    <div className="flex items-center gap-3">
      <SoundToggle />
      <span className="text-body text-ink-2">Quiet until you press it</span>
    </div>
  );
}

/** What gives them a sound. Soundscape is mounted once and listens to the page, so the controls know nothing about it. Turn the sound on and use them. */
export function Everything() {
  const [finish, setFinish] = useState("oil");
  const [speed, setSpeed] = useState(40);
  return (
    <div className="grid w-full max-w-md gap-5">
      <Soundscape kit="wood" />
      <div className="flex flex-wrap items-center gap-3">
        <SoundToggle />
        <Button variant="primary" onClick={() => toast.good("The oak is cut")}>Cut the oak</Button>
        <Menu label="More" trigger={<Button>More</Button>}>
          <MenuItem onSelect={() => toast.bad("The blade is blunt")}>Check the blade</MenuItem>
          <MenuItem onSelect={() => toast("Swept")}>Sweep up</MenuItem>
        </Menu>
        <Button data-sound="coin">Get paid</Button>
      </div>
      <Segmented label="Finish" value={finish} onValueChange={setFinish} options={[{ value: "oil", label: "Oil" }, { value: "wax", label: "Wax" }, { value: "paint", label: "Paint" }]} />
      <Slider aria-label="Speed of the saw" value={speed} onValueChange={setSpeed} />
      <div className="flex flex-wrap gap-6">
        <Switch label="Dust bag" defaultChecked />
        <Checkbox label="Gloves on" />
      </div>
    </div>
  );
}
