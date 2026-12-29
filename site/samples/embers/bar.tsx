/* Along the top: which night it is, what's in the pockets, and what can be taken back. */
import { IconButton, Kbd, Menu, MenuItem, MenuSeparator, Popover, SoundToggle } from "@bisel/react";
import { BookOpen, DoorOpen, Ellipsis, Keyboard, Layers, Map as MapIcon, Settings2, Undo2, Users } from "lucide-react";

import { openBook } from "./book-state.js";
import { Sign, StopSign } from "./glyphs.js";
import { Picture } from "./picture.js";
import { charms } from "./rules/charms.js";
import { nightOf, type Run } from "./rules/run.js";
import { NIGHTS } from "./rules/way.js";
import { undo } from "./store.js";

export default function Bar({ run, back, busy, leave }: { run: Run; back: number; busy: boolean; leave: () => void }) {
  const night = Math.max(1, nightOf(run));
  const over = run.place.at === "over";
  return (
    <header className="embers-bar">
      <button type="button" onClick={() => openBook("map")} aria-label={`${run.keeper}, night ${night} of ${NIGHTS}. Look at the map`} className="embers-night embers-above floating-surface press focus-ring">
        <StopSign of="last" />
        <span className="tabular-nums">Night {night}<span className="embers-of"> of {NIGHTS}</span></span>
      </button>
      <span role="img" aria-label={`${run.buttons} buttons`} className="embers-purse embers-above floating-surface tabular-nums"><Sign of="button" /><span key={run.buttons} className="embers-chip-much">{run.buttons}</span></span>
      {run.charms.length > 0 && (
        <Popover
          label="On your belt"
          className="w-80"
          trigger={
            <button type="button" aria-label={`On your belt: ${run.charms.map((charm) => charms[charm].name).join(", ")}`} className="embers-belt embers-above floating-surface press focus-ring">
              {run.charms.map((charm) => <span key={charm} data-charm={charm} className="embers-belt-one"><Picture kind="charm" name={charm} /></span>)}
              {run.charms.length > 1 && <span className="embers-belt-more tabular-nums">+{run.charms.length - 1}</span>}
            </button>
          }
        >
          <ul className="grid gap-3">
            {run.charms.map((charm) => (
              <li key={charm} className="grid grid-cols-[3rem_1fr] items-center gap-3">
                <span className="embers-charm"><Picture kind="charm" name={charm} /></span>
                <span className="text-small"><b className="font-medium">{charms[charm].name}</b><br /><span className="text-ink-2">{charms[charm].words}</span></span>
              </li>
            ))}
          </ul>
        </Popover>
      )}
      <span className="embers-bar-end embers-above floating-surface">
        <IconButton label={back ? "Take it back" : "Nothing to take back"} aria-disabled={!back || busy || undefined} onClick={() => back && undo()} className="aria-disabled:opacity-40"><Undo2 aria-hidden /></IconButton>
        <IconButton label="Your deck" onClick={() => openBook("deck")} className="embers-bar-deck"><Layers aria-hidden /></IconButton>
        <SoundToggle variant="ghost" className="embers-bar-sound" />
        <Menu label="More" trigger={<IconButton label="More"><Ellipsis aria-hidden /></IconButton>}>
          <MenuItem icon={<Layers aria-hidden />} shortcut={<Kbd>D</Kbd>} onSelect={() => openBook("deck")}>Your deck</MenuItem>
          <MenuItem icon={<MapIcon aria-hidden />} shortcut={<Kbd>M</Kbd>} onSelect={() => openBook("map")}>The map</MenuItem>
          <MenuItem icon={<BookOpen aria-hidden />} shortcut={<Kbd>A</Kbd>} onSelect={() => openBook("almanac")}>Almanac</MenuItem>
          <MenuItem icon={<Users aria-hidden />} onSelect={() => openBook("keepers")}>Keepers before you</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Settings2 aria-hidden />} onSelect={() => openBook("settings")}>Settings</MenuItem>
          <MenuItem icon={<Keyboard aria-hidden />} shortcut={<Kbd>?</Kbd>} onSelect={() => openBook("keys")}>How it goes</MenuItem>
          {!over && (
            <>
              <MenuSeparator />
              <MenuItem icon={<DoorOpen aria-hidden />} tone="bad" onSelect={leave}>Give up this winter</MenuItem>
            </>
          )}
        </Menu>
      </span>
    </header>
  );
}
