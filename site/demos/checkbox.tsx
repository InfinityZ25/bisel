import { Checkbox } from "@bisel/react";
import { useState } from "react";

/** Yes or no, applied with the rest of the form. The words are part of the target. */
export function Basic() {
  return (
    <div className="grid gap-3">
      <Checkbox label="Oil the underside too" defaultChecked />
      <Checkbox label="Leave the bark on one edge" description="Only on boards wider than 60 cm." />
      <Checkbox label="Deliver on a Sunday" disabled />
    </div>
  );
}

/** Some of them. The one above stands for the rest: a dash when only some are on. */
export function Some() {
  const parts = ["Top", "Legs", "Stretcher"];
  const [cut, setCut] = useState(["Top"]);
  return (
    <div className="grid gap-3">
      <Checkbox label="Everything is cut" checked={cut.length === parts.length} indeterminate={cut.length > 0 && cut.length < parts.length} onCheckedChange={(all) => setCut(all ? parts : [])} />
      <div className="grid gap-3 ps-7">
        {parts.map((part) => (
          <Checkbox key={part} label={part} checked={cut.includes(part)} onCheckedChange={(on) => setCut(on ? [...cut, part] : cut.filter((each) => each !== part))} />
        ))}
      </div>
    </div>
  );
}
