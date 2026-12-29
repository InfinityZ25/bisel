/* What the ring opens. All of it comes up from the bottom of a phone, and goes back when it's thrown. */
import { Button, Checkbox, Dialog, FeelSettings, Input, Kbd, NumberStepper, Panel, PanelSection, Reveal, Segmented, Switch, Textarea, toast } from "@bisel/react";
import { Flag, Play, RotateCcw } from "lucide-react";
import { useState } from "react";

import { nextDay, type State } from "./act.js";
import { clock, lengthOf, type Rounds } from "./clock.js";
import { allPlates, kilos, listed, nearest, stackFor, totalOf } from "./iron.js";
import { liftOf } from "./lifts.js";
import { PagesLook } from "./look.js";
import { openSheet, type SheetId } from "./place.js";
import { Sets } from "./sets.js";
import { Sleeve } from "./sleeve.js";
import { fromFour, standing } from "./stats.js";
import { doing, undo, type Following } from "./store.js";
import { estimate } from "./strength.js";
import { longDay, many } from "./words.js";

type Props = { state: State; following: Following };
const close = () => openSheet(null);

export default function Sheets({ sheet, ...props }: Props & { sheet: SheetId | null }) {
  const { state, following } = props;
  const { page } = following;
  return (
    <>
      <PagesLook />
      <Panel dismissible detents={[0.72, 1]} open={sheet === "sets"} onClose={close} eyebrow={longDay(state.today)} title={page?.name ?? "Today"} actions={<Button variant="primary" size="lg" className="max-sm:flex-1" onClick={close}>Back to the bar</Button>}>
        <Sets state={state} page={page} onPicked={close} />
        {!state.over && state.done.length > 0 && <Button size="lg" icon={<Flag aria-hidden />} onClick={() => {
          close();
          doing({ type: "finish" });
        }}>That’s enough for today</Button>}
      </Panel>
      <Dialog sheet dismissible size="sm" open={sheet === "plates"} onClose={close} title="Plates for a weight"><Plates {...props} /></Dialog>
      <Dialog sheet dismissible size="sm" open={sheet === "intervals"} onClose={close} title="Intervals" description="For the ropes, the bike, or whatever it is you do at the end."><Intervals rounds={state.rounds} /></Dialog>
      <Dialog sheet dismissible size="sm" open={sheet === "note"} onClose={close} title="Note" actions={<Button variant="primary" size="lg" className="max-sm:flex-1" onClick={close}>Done</Button>}><Note {...props} /></Dialog>
      <Panel dismissible open={sheet === "settings"} onClose={close} title="Settings"><Settings {...props} /></Panel>
    </>
  );
}

function Plates({ state, following }: Props) {
  const { bar, plates, lift } = state;
  const [weight, setWeight] = useState(() => (state.stack.length ? totalOf(state.stack, bar) : following.turn.asked.weight));
  const { stack, over } = stackFor(weight, bar, plates);
  const best = standing(following.history)[lift];
  const one = best ? estimate(best.weight, best.reps) : 0;
  return (
    <div className="grid gap-5">
      <Sleeve stack={stack} className="forge-sleeve-large" />
      <NumberStepper aria-label="Weight" size="lg" min={bar} max={500} step={2 * Math.min(...plates)} value={weight} format={(value) => `${kilos(value)} kg`} onValueChange={setWeight} className="w-full" />
      <p aria-live="polite" className="min-h-11 text-body text-ink-2">
        {over > 0 ? <>Those plates can’t make {kilos(weight)}. The nearest is <button type="button" className="focus-ring cursor-pointer rounded-item font-medium text-accent-ink underline underline-offset-3" onClick={() => setWeight(nearest(weight, bar, plates))}>{kilos(nearest(weight, bar, plates))}</button>.</> : stack.length ? <><span className="font-medium text-ink tabular-nums">{listed(stack.map(kilos))}</span> on each side of a bar of {kilos(bar)}.</> : `Only the bar. It’s ${kilos(bar)} by itself.`}
      </p>
      {one > 0 && (
        <div>
          <p className="text-small text-ink-3">Of your best {liftOf(lift).short}, about {kilos(Math.round(one))} for one</p>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {[50, 60, 70, 80, 90].map((share) => <Button key={share} size="lg" className="px-0" onClick={() => setWeight(nearest((one * share) / 100, bar, plates))}>{share}%</Button>)}
          </div>
        </div>
      )}
      <Button variant="primary" size="lg" disabled={over > 0} onClick={() => {
        close();
        doing({ type: "load", stack });
      }}>Put it on the bar</Button>
    </div>
  );
}

function Intervals({ rounds }: { rounds: Rounds }) {
  const set = (what: Partial<Rounds>) => doing({ type: "rounds", rounds: { ...rounds, ...what } });
  const all = lengthOf(rounds);
  return (
    <div className="grid gap-5">
      <div aria-hidden className="forge-rounds">
        {Array.from({ length: rounds.rounds }, (_, round) => <span key={round} style={{ flexGrow: rounds.work + (round < rounds.rounds - 1 ? rounds.rest : 0) }}><i style={{ flexGrow: rounds.work }} />{round < rounds.rounds - 1 && <b style={{ flexGrow: rounds.rest }} />}</span>)}
      </div>
      <div className="grid gap-3">
        {([["Work", "work", 5, 300, 5, clock], ["Rest", "rest", 0, 300, 5, clock], ["Rounds", "rounds", 1, 30, 1, String]] as const).map(([name, key, min, max, step, format]) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <span id={`forge-${key}`} className="text-body font-medium">{name}</span>
            <NumberStepper aria-labelledby={`forge-${key}`} size="lg" min={min} max={max} step={step} value={rounds[key]} format={format} onValueChange={(value) => set({ [key]: value })} className="w-44" />
          </div>
        ))}
      </div>
      <Button variant="primary" size="lg" icon={<Play aria-hidden fill="currentColor" />} onClick={() => {
        close();
        doing({ type: "go" });
      }}>Go, for {clock(all)}</Button>
    </div>
  );
}

function Note({ state }: Props) {
  const { lift } = state;
  return (
    <div className="grid gap-5">
      <label className="grid gap-1.5">
        <span className="text-body font-medium">Today</span>
        <Textarea rows={3} value={state.note} disabled={state.over} placeholder="Slept badly. Moved well anyway." onChange={(event) => doing({ type: "note", note: event.target.value })} />
        {state.over && <span className="text-small text-ink-3">The day’s closed. Undo that and you can write.</span>}
      </label>
      <label className="grid gap-1.5">
        <span className="text-body font-medium">Next time you {liftOf(lift).short}</span>
        <Input value={state.cues[lift] ?? ""} maxLength={90} placeholder="Knees out. Breathe first." onChange={(event) => doing({ type: "cue", lift, cue: event.target.value })} />
        <span className="text-small text-ink-3">It’s over the bar until you change it.</span>
      </label>
    </div>
  );
}

function Settings({ state, following }: Props) {
  const own = (kg: number, there: boolean) => {
    const plates = there ? [...state.plates, kg] : state.plates.filter((each) => each !== kg);
    if (plates.length) doing({ type: "gym", plates });
  };
  const next = nextDay(following.plan, state.today);
  return (
    <>
      <PanelSection title="The gym">
        <div className="grid gap-4">
          <Row name="The bar"><Segmented label="The bar" size="lg" value={String(state.bar)} options={["20", "15"].map((value) => ({ value, label: `${value} kg` }))} onValueChange={(bar) => doing({ type: "gym", bar: Number(bar) })} /></Row>
          <fieldset>
            <legend className="text-body">Plates there are</legend>
            <div className="mt-1 grid grid-cols-3 gap-x-3 sm:grid-cols-4">
              {allPlates.map((kg) => <Checkbox key={kg} label={kilos(kg)} checked={state.plates.includes(kg)} disabled={state.plates.length === 1 && state.plates[0] === kg} onCheckedChange={(there) => own(kg, there)} className="py-2" />)}
            </div>
          </fieldset>
          <Row name="Rest between sets"><NumberStepper aria-label="Rest between sets" size="lg" min={30} max={600} step={15} value={state.resting} format={clock} onValueChange={(seconds) => doing({ type: "resting", seconds })} className="w-40" /></Row>
        </div>
      </PanelSection>
      <PanelSection title="From the keyboard">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-small text-ink-2">
          {[["1 – 7", "A plate on, heaviest first"], ["⌫", "The last one off"], ["L", "Load what’s asked for"], ["R", "Count a rep"], ["D", "Done with the set"], ["U", "Undo"]].map(([key, what]) => <div key={key} className="contents"><dt><Kbd>{key}</Kbd></dt><dd>{what}</dd></div>)}
        </dl>
      </PanelSection>
      <PanelSection title="How it feels" description="The clang, the shake and the sparks."><FeelSettings /></PanelSection>
      <PanelSection title={state.given ? "Start from nothing" : "Whose is this?"} description={state.given ? "The year in here is somebody else’s, made up. Put your own four numbers in and it writes you four weeks." : next ? `Yours. ${many(state.own.length, "session")} so far.` : undefined}>
        {state.given ? <Fresh /> : <Button size="lg" icon={<RotateCcw aria-hidden />} onClick={() => {
          doing({ type: "again" });
          close();
          toast("The made-up year is back", { action: { label: "Undo", onSelect: undo } });
        }}>Bring back the made-up year</Button>}
      </PanelSection>
    </>
  );
}
function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><span aria-hidden className="text-body">{name}</span>{children}</div>;
}

const four = [["squat", 60], ["bench", 45], ["deadlift", 80], ["press", 30]] as const;
/** Four sets of five that anyone can guess at, and that's enough to begin with. */
function Fresh() {
  const [fives, setFives] = useState<Record<string, number>>(Object.fromEntries(four));
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Switch label="These are my numbers" checked={open} onCheckedChange={setOpen} />
      <Reveal open={open}>
        <div className="grid gap-3 pt-4">
          <p className="text-small text-ink-3">What could you do for a hard five? Guess low. It catches up in a week.</p>
          {four.map(([lift]) => <Row key={lift} name={liftOf(lift).name}><NumberStepper aria-label={liftOf(lift).name} size="lg" min={20} max={300} step={2.5} value={fives[lift]} format={(value) => `${kilos(value)} kg`} onValueChange={(weight) => setFives({ ...fives, [lift]: weight })} className="w-44" /></Row>)}
          <Button variant="primary" size="lg" onClick={() => {
            const most = Object.fromEntries(Object.entries(fives).map(([lift, weight]) => [lift, estimate(weight, 5, 9)])) as Parameters<typeof fromFour>[0];
            doing({ type: "empty", first: fromFour(most) });
            close();
          }}>Write me four weeks</Button>
        </div>
      </Reveal>
    </div>
  );
}
