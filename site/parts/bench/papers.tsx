import { AvatarGroup, Badge, Checkbox, IconButton, Menu, MenuItem, MenuSeparator, Progress, Segmented, Switch, toast } from "@bisel/react";
import { Copy, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { Feed } from "../../demos/activity.js";
import { Checked } from "../../demos/form.js";
import { Cell } from "./cell.js";

export function Papers() {
  return (
    <>
      <Cell className="p-5 lg:col-span-4"><Checked /></Cell>
      <Cell className="p-5 lg:col-span-4"><Feed /></Cell>
      <Cell className="p-5 lg:col-span-4"><Controls /></Cell>
    </>
  );
}

function Controls() {
  const [finish, setFinish] = useState("oil");
  const [coats, setCoats] = useState(1);
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="text-title font-semibold text-ink">Finishing</h3><p className="text-small text-ink-3">Alder dining table</p></div>
        <Menu label="Job actions" trigger={<IconButton label="Job actions" size="sm"><MoreHorizontal aria-hidden /></IconButton>}>
          <MenuItem icon={<Pencil aria-hidden />} onSelect={() => toast("Rename it from here")}>Rename</MenuItem>
          <MenuItem icon={<Copy aria-hidden />} onSelect={() => toast.good("Duplicated")}>Duplicate</MenuItem>
          <MenuSeparator />
          <MenuItem tone="bad" icon={<Trash2 aria-hidden />} onSelect={() => toast("Job deleted", { action: { label: "Undo", onSelect: () => toast.good("It’s back") } })}>Delete</MenuItem>
        </Menu>
      </div>
      <Segmented full label="Finish" value={finish} onValueChange={setFinish} options={[{ value: "oil", label: "Oil" }, { value: "wax", label: "Wax" }, { value: "lacquer", label: "Lacquer" }]} />
      <div className="grid gap-2">
        <Checkbox defaultChecked label="Sanded to 180" />
        <Checkbox label="First coat" checked={coats > 0} onCheckedChange={(on) => setCoats(on ? 1 : 0)} />
        <Checkbox label="Second coat" checked={coats > 1} onCheckedChange={(on) => setCoats(on ? 2 : 1)} />
      </div>
      <Progress detailed label="Finished" value={((coats + 1) / 3) * 100} tone={coats > 1 ? "good" : "accent"} />
      <Switch end defaultChecked label="Tell Pilar when it’s ready" />
      <div className="mt-auto flex items-center justify-between gap-3"><AvatarGroup people={[{ name: "Maren Holt" }, { name: "Idris Kane" }, { name: "Noémie Laurent" }]} /><Badge dot tone={coats > 1 ? "good" : "accent"}>{coats > 1 ? "Ready" : "In the shop"}</Badge></div>
    </div>
  );
}
