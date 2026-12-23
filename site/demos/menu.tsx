import { Avatar, ContextMenu, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator } from "bisel";
import { Archive, Copy, LogOut, MoreHorizontal, Pencil, Settings, Trash2 } from "lucide-react";
import { useState } from "react";

/** A menu of actions. Open it with the pointer and nothing is chosen yet; open it with ↓ and you start on the first entry. */
export function Actions() {
  return (
    <Menu label="Job actions" trigger={<IconButton label="Job actions" variant="secondary"><MoreHorizontal aria-hidden /></IconButton>}>
      <MenuItem icon={<Pencil aria-hidden />} shortcut="E">Edit</MenuItem>
      <MenuItem icon={<Copy aria-hidden />} shortcut="⌘D">Duplicate</MenuItem>
      <MenuItem icon={<Archive aria-hidden />} disabled>Archive</MenuItem>
      <MenuSeparator />
      <MenuItem icon={<Trash2 aria-hidden />} tone="bad">Delete…</MenuItem>
    </Menu>
  );
}

/** Choices that are on or off. Without a trigger, the menu brings a button with its own label. */
export function Choices() {
  const [columns, setColumns] = useState(["Client", "Due"]);
  const toggle = (name: string) => setColumns(columns.includes(name) ? columns.filter((each) => each !== name) : [...columns, name]);
  return (
    <Menu label="Columns" align="start">
      <MenuLabel>Shown in the list</MenuLabel>
      {["Client", "Due", "Timber", "Hours"].map((name) => (
        <MenuItem key={name} checked={columns.includes(name)} onSelect={() => toggle(name)}>{name}</MenuItem>
      ))}
    </Menu>
  );
}

/** Any button can open one. This one is a face. */
export function Account() {
  return (
    <Menu
      label="Account"
      trigger={<button type="button" aria-label="Account" className="press focus-ring rounded-full"><Avatar name="Maren Holt" decorative /></button>}
    >
      <MenuItem icon={<Settings aria-hidden />} description="Name, picture, password" href="#account">Settings</MenuItem>
      <MenuSeparator />
      <MenuItem icon={<LogOut aria-hidden />}>Sign out</MenuItem>
    </Menu>
  );
}

/** The same entries on a right click. Offer them somewhere visible too: nobody guesses a right click. */
export function RightClick() {
  return (
    <ContextMenu
      label="Drawing"
      menu={
        <>
          <MenuItem icon={<Pencil aria-hidden />}>Rename</MenuItem>
          <MenuItem icon={<Copy aria-hidden />}>Copy link</MenuItem>
        </>
      }
    >
      <div className="grid h-28 w-full max-w-sm place-items-center rounded-card border border-dashed border-line-field text-small text-ink-3">Right click here</div>
    </ContextMenu>
  );
}
