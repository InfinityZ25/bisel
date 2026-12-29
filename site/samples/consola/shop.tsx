import { Backdrop, Button, Card, HoldButton, IconButton, aurora, collect, rain, sound, stars, topo, water, type BackdropKind } from "@bisel/react";
import { Check, Eye, EyeOff, Play } from "lucide-react";
import { useEffect, useRef } from "react";

import { useConsole } from "./console.js";
import { useSave, tell, win } from "./memory.js";
import { Room } from "./places.js";
import { canBuy, isComing, isOwned } from "./save.js";
import { wares, type RoomId, type Ware } from "./things.js";

const kinds: Partial<Record<RoomId, BackdropKind>> = { water, stars, topo, rain, aurora };
const groups = [{ kind: "room", title: "Walls" }, { kind: "shell", title: "Cases" }, { kind: "kit", title: "Sounds" }] as const;

export function Shop() {
  const { tryRoom } = useConsole();
  const save = useSave();
  const { notches } = save.players[save.who ?? "guest"];
  const bought = useRef(false);
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
    return () => {
      tryRoom(null);
      // Looked at everything, touched nothing.
      if (!bought.current && performance.now() - since.current > 2500) win("window");
    };
  }, [tryRoom]);
  return (
    <Room title="Shop" about={<>You have <b className="font-semibold text-ink tabular-nums">{notches}</b> notches. They come with trophies, and there’s no way to pay for them.</>} className="con-shop">
      {groups.map(({ kind, title }) => (
        <section key={kind} aria-label={title} className="con-aisle">
          <h2>{title}</h2>
          <ul>{wares.filter((ware) => ware.kind === kind).map((ware) => <li key={ware.id}><Shelved ware={ware} onBuy={() => (bought.current = true)} /></li>)}</ul>
        </section>
      ))}
    </Room>
  );
}

function Shelved({ ware, onBuy }: { ware: Ware; onBuy: () => void }) {
  const { tryRoom, trying, visit } = useConsole();
  const save = useSave();
  const card = useRef<HTMLElement>(null);
  const [owned, coming, can] = [isOwned(save, ware.id), isComing(save, ware.id), canBuy(save, ware.id)];
  const short = ware.price - save.players[save.who ?? "guest"].notches;
  const player = save.players[save.who ?? "guest"];
  const used = ware.kind === "room" ? player.room === ware.room : ware.kind === "kit" ? player.kit === ware.kit : save.shell === ware.shell;
  const use = () => {
    if (ware.kind === "room") tell({ type: "room", room: ware.room });
    else if (ware.kind === "kit") tell({ type: "kit", kit: ware.kit });
    else tell({ type: "shell", shell: ware.shell });
    tryRoom(null);
    sound("good", { volume: 0.5 });
  };
  return (
    <Card flush className="con-ware" ref={card}>
      <div className="con-ware-look">
        {ware.kind === "room" ? <><Backdrop kind={kinds[ware.room]!} calm={1} strength={0.95} /><IconButton label={trying === ware.room ? "Take it down again" : `Hang ${ware.name} for a moment`} variant="secondary" size="sm" onClick={() => tryRoom(trying === ware.room ? null : ware.room)}>{trying === ware.room ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</IconButton></>
          : ware.kind === "kit" ? <Bars ware={ware} /> : <span aria-hidden data-shell={ware.shell} className="con-machine con-model"><span className="con-body" /></span>}
      </div>
      <div className="con-ware-text">
        <h3 className="text-body font-semibold">{ware.name}</h3>
        <p className="mb-3 text-small text-pretty text-ink-3">{ware.about}</p>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="con-price"><i aria-hidden className="con-notch" />{ware.price}<span className="sr-only"> notches</span></span>
          {owned ? <Button size="sm" disabled={used} icon={used ? <Check aria-hidden /> : undefined} onClick={use}>{used ? "In use" : "Use it"}</Button>
            : coming ? <Button size="sm" onClick={() => visit("downloads")}>On its way</Button>
            : can ? <HoldButton size="sm" tone="primary" duration={700} done="Yours" onHold={() => { onBuy(); collect(card.current!, 5, { kind: "coins", to: document.querySelector<HTMLElement>(".con-notches") ?? undefined }); tell({ type: "buy", ware: ware.id }); }}>Hold to buy</HoldButton>
            : <span className="text-small text-ink-3">{short} short</span>}
        </div>
      </div>
    </Card>
  );
}

/** Five bars that are what the whole machine would sound like. */
function Bars({ ware }: { ware: Extract<Ware, { kind: "kit" }> }) {
  const root = useRef<HTMLButtonElement>(null);
  const play = () => [0, 4, 7, 9, 12].forEach((pitch, index) => {
    sound("tap", { kit: ware.kit, pitch, delay: index * 0.13, volume: 0.8 });
    root.current?.children[index]?.animate({ transform: ["none", "translateY(5px)", "none"] }, { delay: index * 130, duration: 260, easing: "ease-out" });
  });
  return (
    <button ref={root} type="button" data-kit={ware.kit} data-sound="none" onClick={play} aria-label={`Listen to ${ware.name}`} className="con-bars-play">
      {[1, 0.88, 0.77, 0.7, 0.6].map((tall) => <i key={tall} style={{ height: `${tall * 100}%` }} />)}
      <Play aria-hidden className="fill-current" />
    </button>
  );
}
