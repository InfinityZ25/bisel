/* Forge: training with weights, held in one hand between two sets. On a desk the same year lies open. */
import { BiselProvider, IconButton, Rail, SoundToggle, TabBar, getSoundKit, setSoundKit, sound, useSettings, type Place } from "@bisel/react";
import { CalendarDays, Dumbbell, History, PersonStanding, Settings2 } from "lucide-react";
import { Suspense, lazy, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { record } from "./act.js";
import bench from "./bench.css?inline";
import css from "./forge.css?inline";
import hand from "./hand.css?inline";
import { go, openSheet, usePlace, useSheet, type PlaceId } from "./place.js";
import { Anvil, Ring, Tools } from "./ring.js";
import { useSaid } from "./say.js";
import sizes from "./sizes.css?inline";
import { pose, unpose, useFollowing, useForge } from "./store.js";
import { Today } from "./today.js";

/** What isn't seen at first is fetched once the bar is there, so that nothing's waited for with a phone in a sweaty hand. */
const parts = { sheets: () => import("./sheets.js"), plan: () => import("./plan-view.js"), log: () => import("./log-view.js"), body: () => import("./body-view.js"), finish: () => import("./finish.js"), rounds: () => import("./rounds.js") };
const [Sheets, PlanView, LogView, BodyView, RoundsNow] = [lazy(parts.sheets), lazy(parts.plan), lazy(parts.log), lazy(parts.body), lazy(parts.rounds)];
/** On the first screen, but nobody's resting in the first moment: the bar comes before them. */
const Clocks = lazy(() => import("./resting.js"));
const never = () => () => {};
/** Not on a server, and not before the page answers. */
const useAwakened = () => useSyncExternalStore(never, () => true, () => false);

const places: Place[] = [
  { id: "today", label: "Today", icon: <Dumbbell aria-hidden /> },
  { id: "plan", label: "Plan", icon: <CalendarDays aria-hidden /> },
  { id: "log", label: "History", icon: <History aria-hidden /> },
  { id: "body", label: "Body", icon: <PersonStanding aria-hidden /> },
];
const withAnvil: Place[] = places.toSpliced(2, 0, { id: "more", label: "More to do", icon: <Anvil /> });

export default function Forge() {
  return (
    <SampleFrame slug="forge" app>
      <English><App /></English>
    </SampleFrame>
  );
}
/** It's written in one language, so its dates are too. */
function English({ children }: { children: ReactNode }) {
  const { Link } = useSettings();
  return <BiselProvider locale="en-GB" link={Link}>{children}</BiselProvider>;
}

function App() {
  const state = useForge();
  const following = useFollowing(state);
  const place = usePlace();
  const sheet = useSheet();
  const there = useAwakened();
  // They're fetched for the first one, and stay to be able to leave.
  const [asked, setAsked] = useState(false);
  if (sheet && !asked) setAsked(true);
  useEffect(() => {
    const before = getSoundKit();
    setSoundKit("metal");
    return () => setSoundKit(before);
  }, []);
  // With #record in the address it's the moment itself, to look at. Nothing of it is kept.
  useEffect(() => {
    if (location.hash === "#record") pose(record(Date.now() - 2600));
    return unpose;
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => Object.values(parts).forEach((fetch) => void fetch().catch(() => {})), 1500);
    return () => clearTimeout(timer);
  }, []);
  const to = (id: string) => go(id as PlaceId);
  return (
    <div className="forge" data-screen data-place={place}>
      <style dangerouslySetInnerHTML={{ __html: css + bench + hand + sizes }} />
      <Rail label="Forge" places={places} value={place} onValueChange={to} className="forge-rail" header={<><span className="grid place-items-center"><Anvil /></span><span className="text-title font-semibold">Forge</span></>} />
      <svg aria-hidden width="0" height="0" className="absolute"><linearGradient id="forge-steel" x2="0" y2="1"><stop stopColor="white" stopOpacity=".34" /><stop offset=".12" stopColor="white" stopOpacity=".1" /><stop offset=".5" stopColor="white" stopOpacity=".02" /><stop offset="1" stopColor="black" stopOpacity=".45" /></linearGradient></svg>
      <div className="forge-room">
      <div className="forge-top">
        <span className="forge-brand"><Anvil /><span className="sr-only">Forge</span></span>
        <Suspense>{there && <Clocks state={state} turn={following.turn} beside={place === "today" && sheet === null} />}</Suspense>
        <span className="ms-auto flex gap-1">
          <Tools over={state.over} any={state.done.length > 0} />
          <SoundToggle variant="ghost" />
          <IconButton label="Settings" onClick={() => openSheet("settings")}><Settings2 aria-hidden /></IconButton>
        </span>
      </div>
      <main id="bisel-main" tabIndex={-1} className="forge-main">
        <Suspense>
          {place === "today" && <Today state={state} following={following} />}
          {place === "today" && state.interval && <Suspense><RoundsNow interval={state.interval} /></Suspense>}
          {place === "plan" && <PlanView state={state} following={following} />}
          {place === "log" && <LogView state={state} following={following} />}
          {place === "body" && <BodyView state={state} following={following} />}
        </Suspense>
      </main>
      </div>
      <TabBar
        label="Forge"
        variant="float"
        contained
        places={withAnvil}
        value={place}
        onValueChange={(id) => id !== "more" && to(id)}
        onDetent={() => sound("detent", { kit: "metal", volume: 0.5 })}
        className="forge-tabs"
        wrap={(link, { id }) => (id !== "more" ? link : <Ring over={state.over} any={state.done.length > 0}><button type="button" aria-label="More to do" className="bisel-tabbar-place forge-anvil"><Anvil className="size-7" /></button></Ring>)}
      />
      <Said />
      <Suspense>{asked && <Sheets sheet={sheet} state={state} following={following} />}</Suspense>
    </div>
  );
}
const Said = () => <p aria-live="polite" className="sr-only">{useSaid()}</p>;
