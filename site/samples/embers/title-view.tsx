/* The door: where a winter begins, or where somebody comes back to one. */
import { Button, Field, IconButton, Input, Popover, Segmented, SoundToggle } from "@bisel/react";
import { BookOpen, Dices, Settings2, Users } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { openBook } from "./book-state.js";
import { StopSign } from "./glyphs.js";
import { CoalSpot, useRoom } from "./room.js";
import { seedFrom, tidySeed } from "./rules/dice.js";
import { winters } from "./rules/run.js";
import { sentSeed } from "./sent.js";
import { setOut, type State } from "./store.js";

const anySeed = () => seedFrom(Math.random(), Math.random());

export default function TitleView({ state }: { state: State }) {
  const stage = useRoom();
  const board = useRef<HTMLCanvasElement>(null);
  const [winter, setWinter] = useState(state.open);
  const [seed, setSeed] = useState("");
  const sent = sentSeed();
  // It's out there from the start. It has all the time in the world.
  useLayoutEffect(() => {
    if (!stage || !board.current) return;
    stage.cast([{ id: "title", beast: "night", canvas: board.current }]);
    return () => stage.cast([], true);
  }, [stage]);
  useEffect(() => setWinter(state.open), [state.open]);
  const won = state.past.filter((past) => past.won).length;
  return (
    <div className="embers-place embers-title">
      <div aria-hidden className="embers-title-beast"><canvas ref={board} /></div>
      <CoalSpot className="embers-title-coal" />
      <section aria-label="Embers" className="embers-title-words">
        <h1>Embers</h1>
        <p>One coal, nine nights, and something out there that would like it to go out. Your cards are all you have to keep it lit.</p>
        {sent && <p className="embers-title-sent floating-surface"><StopSign of="last" />Somebody sent you a winter: <b>{sent}</b></p>}
        {state.open > 0 && (
          <div className="grid justify-items-start gap-2">
            <Segmented label="How hard a winter" value={String(winter)} onValueChange={(to) => setWinter(Number(to))} options={winters.slice(0, state.open + 1).map((_, at) => ({ value: String(at), label: String(at + 1) }))} />
            <p className="embers-title-winter"><b>{winters[winter].name}.</b> {winters[winter].words}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="lg" onClick={() => setOut(sent ?? anySeed(), winter)}>{sent ? "Take that winter" : "Set out"}</Button>
          {sent ? <Button size="lg" onClick={() => setOut(anySeed(), winter)}>One of your own</Button> : (
            <Popover
              label="A winter by name"
              className="w-72"
              trigger={<Button size="lg" icon={<Dices aria-hidden />}>By name</Button>}
            >
              <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); setOut(tidySeed(seed) || anySeed(), winter); }}>
                <Field label="The winter’s name" hint="The same name is the same winter, for anyone.">
                  <Input value={seed} onChange={(event) => setSeed(event.target.value)} placeholder="FROSTY" maxLength={24} autoComplete="off" autoCapitalize="characters" spellCheck={false} data-autofocus />
                </Field>
                <Button type="submit" variant="primary">Set out</Button>
              </form>
            </Popover>
          )}
        </div>
        <div className="embers-title-more">
          <SoundToggle variant="ghost" />
          <Button variant="ghost" icon={<BookOpen aria-hidden />} onClick={() => openBook("almanac")}>Almanac</Button>
          {state.past.length > 0 && <Button variant="ghost" icon={<Users aria-hidden />} onClick={() => openBook("keepers")}>{won ? `${won} got through` : "Keepers"}</Button>}
          <IconButton label="Settings" onClick={() => openBook("settings")}><Settings2 aria-hidden /></IconButton>
        </div>
      </section>
    </div>
  );
}
