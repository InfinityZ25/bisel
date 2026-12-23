import { Button, Field, Popover, Select, Switch } from "bisel";
import { SlidersHorizontal } from "lucide-react";

/** A few fields that belong to a button. The page stays usable behind it; Escape gives the focus back. */
export function Options() {
  return (
    <Popover label="View options" trigger={<Button icon={<SlidersHorizontal aria-hidden />}>View</Button>}>
      {({ close }) => (
        <div className="grid gap-4">
          <Field label="Order by"><Select defaultValue="due"><option value="due">Promised date</option><option value="price">Price</option></Select></Field>
          <Switch end label="Show delivered" />
          <Button size="sm" onClick={close} className="justify-self-end">Done</Button>
        </div>
      )}
    </Popover>
  );
}
