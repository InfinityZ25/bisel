import { AppearancePicker, Button, ConfirmDialog, FeelSettings, Panel, PanelSection, sound, type SoundKit } from "bisel";
import { Gamepad2, Moon, RotateCcw, Trash2, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Face } from "./face.js";
import { tell, useSave } from "./memory.js";
import { usePads } from "./pad.js";
import css from "./over.css?inline";
import { playerOf } from "./people.js";
import { isOwned } from "./save.js";
import { KITS, ROOMS, SHELLS, wares, type RoomId, type ShellId } from "./things.js";

const swatches: Record<string, string> = {
  silk: "linear-gradient(120deg, color-mix(in oklab, var(--bisel-lamp-accent) 60%, transparent), transparent 40%, color-mix(in oklab, var(--bisel-lamp-accent) 45%, transparent) 72%, transparent)",
  field: "radial-gradient(circle, var(--bisel-lamp-accent) 1.4px, transparent 1.9px) 0 0 / 9px 9px",
  paper: "conic-gradient(from 20deg at 60% 40%, var(--bisel-surface-3), var(--bisel-surface), var(--bisel-surface-3))",
  topo: "repeating-radial-gradient(90% 100% at 30% 20%, transparent 0 5px, var(--bisel-lamp-accent) 5.5px 6.5px, transparent 7px)",
  water: "radial-gradient(60% 80% at 30% 70%, color-mix(in oklab, var(--bisel-lamp-accent) 70%, transparent), transparent), radial-gradient(50% 60% at 80% 30%, color-mix(in oklab, var(--bisel-lamp-accent) 50%, transparent), transparent)",
  rain: "repeating-linear-gradient(100deg, transparent 0 6px, color-mix(in oklab, var(--bisel-lamp-accent) 60%, transparent) 6.5px 7.5px)",
  stars: "radial-gradient(circle at 30% 40%, var(--bisel-ink) 1px, transparent 1.6px) 0 0 / 17px 15px, radial-gradient(circle at 70% 60%, var(--bisel-lamp-accent) 1px, transparent 1.6px) 0 0 / 13px 19px",
  aurora: "linear-gradient(100deg, transparent 10%, color-mix(in oklab, var(--bisel-lamp-accent) 70%, transparent) 40%, color-mix(in oklab, var(--bisel-lamp-highlight) 50%, transparent) 60%, transparent 85%)",
  steel: "linear-gradient(100deg, oklch(0.62 0.008 250), oklch(0.93 0.005 250) 45%, oklch(0.6 0.008 250))",
  brass: "linear-gradient(100deg, oklch(0.6 0.09 75), oklch(0.91 0.09 92) 45%, oklch(0.58 0.09 72))",
  smoke: "linear-gradient(oklch(0.4 0.008 270), oklch(0.24 0.006 270))",
  plain: "linear-gradient(var(--plastic-high), var(--plastic-low))",
};

/** One of a few, each of them seen. What hasn't been bought isn't here: this is no place to be sold anything. */
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="con-choice">
      {options.map(({ id, name }) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)} className="focus-ring press">
          {swatches[id] && <i aria-hidden style={{ background: swatches[id] }} />}
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

/** Which controllers there are. A browser says nothing of one before it has been pressed, so that's the first thing to know. */
function Controllers() {
  const { light } = useConsole();
  const pads = usePads();
  if (!pads.length) return <p className="text-small text-pretty text-ink-3">Plug one in, or pair it in the settings of your computer. Then press any button on it, and it’s here. A second one is for whoever sits beside you.</p>;
  return (
    <ul className="grid gap-2">
      {pads.map(({ index, shakes }, at) => (
        <li key={index} className="flex min-h-11 items-center gap-3">
          <Gamepad2 aria-hidden className="size-5 text-ink-2" />
          <span className="min-w-0 flex-1 text-body font-medium">Controller{pads.length > 1 && ` ${at + 1}`}</span>
          {shakes ? <Button size="sm" onClick={() => light()?.rumble(0.7, 0.7, 350, index)}>Shake it</Button> : <span className="text-small text-ink-3">It can’t shake in this browser</span>}
        </li>
      ))}
    </ul>
  );
}

const owns = (kind: string) => (id: string) => `${kind}-${id}`;

/** What slides in over anything: the few things worth changing without going anywhere. */
export default function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { switchPlayer, sleep, forget } = useConsole();
  const save = useSave();
  const [sure, setSure] = useState(false);
  const player = save.players[save.who ?? "guest"];
  const someone = playerOf(save.who ?? "guest");
  // Closed it asks for nothing: what opens it is the machine's own, and a game that's on may want that button for itself.
  useControls({ button: (name) => (name === "menu" ? (onClose(), true) : false), back: () => (onClose(), true) }, open);
  const has = (kind: string, id: string, own: readonly string[]) => own.includes(id) || isOwned(save, owns(kind)(id)) || !wares.some((ware) => ware.id === owns(kind)(id));
  const pick = <T extends string>(kind: string, all: { id: T; name: string }[], now: T, own: readonly T[]) => all.filter(({ id }) => id === now || has(kind, id, own));
  const line = (title: string, children: ReactNode) => <PanelSection title={title}>{children}</PanelSection>;
  return (
    <>
      <Panel open={open} onClose={onClose} title="Quick settings" dismissible detents={[0.62, 1]} context={
        <div className="flex items-center gap-3">
          <Face look={someone.face} size={44} />
          <div className="min-w-0 flex-1"><p className="text-body font-semibold">{someone.name}</p><p className="text-small text-ink-3">{someone.about}</p></div>
          <Button size="sm" icon={<UserRound aria-hidden />} onClick={switchPlayer}>Somebody else</Button>
        </div>
      }>
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div className="con-settings">
          {line("Feel", <FeelSettings />)}
          {line("Controllers", <Controllers />)}
          {line("Day or night", <AppearancePicker />)}
          {line("Wall", <Choice<RoomId> label="Wall" value={player.room} options={pick<RoomId>("room", ROOMS, player.room, ["none", "silk", "field", "paper", someone.room])} onChange={(room) => tell({ type: "room", room })} />)}
          {line("Sounds as if made of", <Choice<SoundKit> label="Sounds" value={player.kit} options={pick<SoundKit>("kit", KITS, player.kit, ["felt", "glass", someone.kit])} onChange={(kit) => { tell({ type: "kit", kit }); sound("tap", { kit, volume: 0.8 }); }} />)}
          {line("Case", <Choice<ShellId> label="Case" value={save.shell} options={pick<ShellId>("shell", SHELLS, save.shell, ["plain"])} onChange={(shell) => tell({ type: "shell", shell })} />)}
          {line("Machine", (
            <div className="flex flex-wrap gap-2">
              <Button icon={<Moon aria-hidden />} onClick={sleep}>Put it to sleep</Button>
              <Button icon={<RotateCcw aria-hidden />} onClick={() => setSure(true)}>Start from the first evening</Button>
            </div>
          ))}
        </div>
      </Panel>
      <ConfirmDialog open={sure} onClose={() => setSure(false)} title="Forget everybody?" description="Trophies, notches, walls and records go, for all four of them. Nan will notice." confirmLabel={<><Trash2 aria-hidden className="size-4" />Forget everything</>} cancelLabel="Keep it" onConfirm={() => { setSure(false); forget(); }} />
    </>
  );
}
