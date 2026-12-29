/* The smallest use of each thing that works. They're read, not run: the pages for agents, the types' own examples and the prompts take them from here. */
import { Button, ButtonGroup, ButtonLink, CommandPalette, ContextMenu, CopyButton, GroupButton, HoldButton, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator, PowerButton, RadialMenu, Submenu, TextLink, ToggleButton, Toolbar } from "@bisel/react";
import { Archive, Bell, Bold, Italic, MoreHorizontal, Pencil, Search, Send, Star, Trash2 } from "lucide-react";
import { useState } from "react";

import { archive, remove, rename, save, send } from "./handlers.js";

export const examples = {
  Button: () => (
    <div className="flex gap-2">
      <Button onClick={save}>Save draft</Button>
      <Button variant="primary" icon={<Send aria-hidden />} onClick={send}>Send quote</Button>
    </div>
  ),
  ButtonLink: () => <ButtonLink href="/jobs/new" variant="primary">New job</ButtonLink>,
  IconButton: () => <IconButton label="Notifications" variant="secondary"><Bell aria-hidden /></IconButton>,
  ButtonGroup: () => {
    const [week, setWeek] = useState(48);
    return (
      <ButtonGroup label="Week">
        <GroupButton onClick={() => setWeek(week - 1)}>Earlier</GroupButton>
        <GroupButton onClick={() => setWeek(week + 1)}>Later</GroupButton>
      </ButtonGroup>
    );
  },
  GroupButton: () => <ButtonGroup label="Zoom"><GroupButton aria-label="Zoom out">−</GroupButton><GroupButton aria-label="Zoom in">+</GroupButton></ButtonGroup>,
  ToggleButton: () => {
    const [late, setLate] = useState(false);
    return <ToggleButton pressed={late} onPressedChange={setLate} count={3}>Needs attention</ToggleButton>;
  },
  CopyButton: () => <CopyButton value="JOB-0142" label="Copy the job number" />,
  TextLink: () => <p>The drawing is in <TextLink href="/files/table.pdf">Alder table, final.pdf</TextLink>.</p>,
  HoldButton: () => <HoldButton onHold={remove} done="Deleted">Hold to delete</HoldButton>,
  PowerButton: () => {
    const [state, setState] = useState<"off" | "working" | "on">("off");
    const press = async () => {
      if (state === "on") return setState("off");
      setState("working");
      await send();
      setState("on");
    };
    return <PowerButton label="Compressor" state={state} onClick={press} />;
  },
  Menu: () => (
    <Menu label="Job actions" trigger={<IconButton label="More"><MoreHorizontal aria-hidden /></IconButton>}>
      <MenuItem icon={<Pencil aria-hidden />} onSelect={rename}>Rename</MenuItem>
      <MenuSeparator />
      <MenuItem tone="bad" icon={<Trash2 aria-hidden />} onSelect={remove}>Delete</MenuItem>
    </Menu>
  ),
  MenuItem: () => <MenuItem icon={<Pencil aria-hidden />} shortcut="R" onSelect={rename}>Rename</MenuItem>,
  Submenu: () => <Submenu label="Move to"><MenuItem onSelect={archive}>Archive</MenuItem></Submenu>,
  MenuLabel: () => <Menu label="View"><MenuLabel>Show</MenuLabel><MenuItem checked onSelect={save}>Hours</MenuItem></Menu>,
  MenuSeparator: () => <Menu label="Job"><MenuItem onSelect={rename}>Rename</MenuItem><MenuSeparator /><MenuItem tone="bad" onSelect={remove}>Delete</MenuItem></Menu>,
  ContextMenu: () => (
    <ContextMenu label="Job actions" menu={<MenuItem onSelect={rename}>Rename</MenuItem>}>
      <article tabIndex={0}>Alder dining table</article>
    </ContextMenu>
  ),
  RadialMenu: () => (
    <RadialMenu label="Picture" items={[{ label: "Keep", icon: <Star aria-hidden />, onSelect: save }, { label: "Archive", icon: <Archive aria-hidden />, onSelect: archive }, { label: "Delete", icon: <Trash2 aria-hidden />, tone: "bad", onSelect: remove }]}>
      <Button>Hold me</Button>
    </RadialMenu>
  ),
  Toolbar: () => {
    const [bold, setBold] = useState(false);
    const [italic, setItalic] = useState(false);
    return (
      <Toolbar
        label="Text"
        groups={[[
          { id: "bold", label: "Bold", icon: <Bold aria-hidden />, pressed: bold, onPressedChange: setBold },
          { id: "italic", label: "Italic", icon: <Italic aria-hidden />, pressed: italic, onPressedChange: setItalic },
        ]]}
      />
    );
  },
  CommandPalette: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button icon={<Search aria-hidden />} onClick={() => setOpen(true)}>Search</Button>
        <CommandPalette
          open={open}
          onOpenChange={setOpen}
          commands={[
            { id: "jobs", label: "Jobs", group: "Go to", href: "/jobs" },
            { id: "clients", label: "Clients", group: "Go to", href: "/clients", keywords: "people customers" },
            { id: "new", label: "New job", group: "Do", onSelect: save },
          ]}
        />
      </>
    );
  },
};
