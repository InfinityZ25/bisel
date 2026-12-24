import { Button, Field, Glide, IconButton, Input, Rearrange, Reveal, cn } from "bisel";
import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { Home, Scene } from "./data.js";
import { HEIGHT, WIDTH, lamps } from "./flat.js";
import { Small, SmallWalls } from "./drawing.js";
import { lightPainter } from "./light.js";
import { rgb, skyAt } from "./sky.js";

/** The flat as the scene would leave it, at its own hour, painted once by what paints the large one. */
function Picture({ home, minute }: { home: Home; minute: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const board = canvas.current!;
    // This small, a dim lamp has to be a little brighter to be seen at all.
    lightPainter(board, 0.25)({ level: (lamp) => home.lamps[lamp].level && 30 + home.lamps[lamp].level * 0.7, warmth: (lamp) => home.lamps[lamp].warmth, blind: (room) => home.blinds[room], cloth: (room) => home.blinds[room], minute, sky: skyAt(minute) });
    board.setAttribute("data-painted", "");
  }, [home, minute]);
  return (
    <span className="relative isolate block" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <Small />
      <canvas ref={canvas} aria-hidden className="nido-light absolute inset-0 size-full" style={{ backgroundColor: rgb(skyAt(minute).indoors) }} />
      <SmallWalls />
    </span>
  );
}

const says = (home: Home) => {
  const on = lamps.filter((lamp) => home.lamps[lamp.id].level > 0).length;
  return `${on} ${on === 1 ? "lamp" : "lamps"}, ${home.wanted.living}°`;
};

export function Scenes({ scenes, active, onChoose, onKeep, onRemove }: { scenes: Scene[]; active: string | null; onChoose: (scene: Scene) => void; onKeep: (name: string) => void; onRemove: (scene: Scene) => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [wrong, setWrong] = useState<string>();
  const close = () => {
    setNaming(false);
    setName("");
    setWrong(undefined);
  };
  return (
    <section aria-labelledby="nido-scenes">
      <div className="mb-2 flex h-9 items-center justify-between gap-3">
        <h2 id="nido-scenes" className="text-body font-semibold text-ink">Scenes</h2>
        <Button size="sm" variant="ghost" className="-me-3" icon={<Plus aria-hidden />} disabled={active !== null} onClick={() => setNaming(!naming)}>Keep this one</Button>
      </div>
      <Reveal open={naming && active === null}>
        <form
          className="flex items-start gap-2 pb-4"
          onSubmit={(event) => {
            event.preventDefault();
            const wanted = name.trim();
            if (!wanted) return setWrong("Give it a name first.");
            if (scenes.some((scene) => scene.name.toLowerCase() === wanted.toLowerCase())) return setWrong(`There’s a ${wanted} already.`);
            onKeep(wanted);
            close();
          }}
        >
          <Field label="What is it for?" name="scene" error={wrong} className="min-w-0 flex-1"><Input autoFocus maxLength={24} value={name} placeholder="Supper, homework…" autoComplete="off" onChange={(event) => { setName(event.target.value); setWrong(undefined); }} /></Field>
          <Button type="submit" variant="primary" className="mt-6.5">Keep</Button>
        </form>
      </Reveal>
      <div className="relative isolate">
        <Glide watch={active} className="-z-1 rounded-card ring-2 ring-accent" />
        <Rearrange as="ul" className="nido-scenes grid grid-cols-2 gap-2.5 max-lg:grid-cols-4 max-sm:gap-2 max-[24rem]:grid-cols-3">
          {scenes.map((scene) => (
            <li key={scene.id} className="relative min-w-0">
              <button
                type="button"
                aria-pressed={active === scene.id}
                data-selected={active === scene.id || undefined}
                onClick={() => onChoose(scene)}
                className={cn("press-wide focus-ring raised block w-full cursor-pointer rounded-card p-2.5 text-start hover:bg-control-hover max-sm:p-1.5", active === scene.id && "bg-accent-soft hover:bg-accent-soft")}
              >
                <Picture home={scene.home} minute={scene.minute} />
                <span className="mt-2 block truncate px-0.5 text-body leading-5 font-medium text-ink max-sm:mt-1 max-sm:text-center max-sm:text-small">{scene.name}</span>
                <span className="block truncate px-0.5 text-caption text-ink-3 max-sm:sr-only">{says(scene.home)}</span>
              </button>
              {scene.own && <IconButton size="xs" variant="secondary" label={`Remove ${scene.name}`} onClick={() => onRemove(scene)} className="absolute! -end-1.5 -top-1.5"><X aria-hidden /></IconButton>}
            </li>
          ))}
        </Rearrange>
      </div>
    </section>
  );
}
