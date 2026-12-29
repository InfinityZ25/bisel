import { Avatar, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator, SoundToggle, cn } from "@bisel/react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { change, useHouse } from "./house.js";
import { featured, finished, partway, watcher } from "./model.js";
import { useLightOf } from "./wearing.js";

const Settings = lazy(() => import("./settings.js"));
const Newcomer = lazy(() => import("./newcomer.js"));

/** Who's watching, the sound, and how you like things. In the same place on every page. */
export function Top({ over }: { /** Over the window it's in the dark with it, and in its light. What it opens isn't. */ over: boolean }) {
  const house = useHouse();
  const who = watcher(house);
  const light = useLightOf(featured(who));
  const [asking, setAsking] = useState<"who" | "settings" | null>(null);
  return (
    <>
      <div data-appearance={over ? "dark" : undefined} data-over={over || undefined} style={over ? light : undefined} className={cn("noct-top", over && "bisel-theme")}>
        <SoundToggle />
        <IconButton label="How you like things" variant="secondary" onClick={() => setAsking("settings")}><SlidersHorizontal aria-hidden /></IconButton>
        <Menu label="Who’s watching" align="end" trigger={<button type="button" className="raised focus-ring press relative grid size-control-md cursor-pointer place-items-center rounded-full touch:size-11"><span className="sr-only">{`${who.name}, change who’s watching`}</span><Avatar name={who.name} decorative className="touch:size-10" /></button>}>
          <MenuLabel>Who’s in tonight?</MenuLabel>
          {house.profiles.map((each) => {
            const [seen, on] = [finished(each).length, partway(each).length];
            return <MenuItem key={each.id} checked={each.id === who.id} description={seen || on ? [seen && `${seen} seen`, on && `${on} on the go`].filter(Boolean).join(", ") : "Hasn’t seen anything"} onSelect={() => change((now) => ({ ...now, who: each.id }))}>{each.name}</MenuItem>;
          })}
          <MenuSeparator />
          <MenuItem icon={<Plus aria-hidden />} onSelect={() => setAsking("who")}>Somebody else</MenuItem>
        </Menu>
      </div>
      <Suspense>
        {asking === "who" && <Newcomer onClose={() => setAsking(null)} />}
        {asking === "settings" && <Settings onClose={() => setAsking(null)} />}
      </Suspense>
    </>
  );
}
