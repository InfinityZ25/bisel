import { Aura, Backdrop, Beam, Button, Card, Combo, Countdown, CoverFlow, Deck, EmptyState, FeelSettings, Flip, Gauge, GuardedSwitch, Hand, HandTarget, Level, Lever, Lit, LitGroup, Notice, Placeholder, PlayedCard, Pops, Progress, PullCord, Readout, Scene, SceneLayer, Skeleton, SlideTo, SoundToggle, Soundscape, Spinner, Surface, Tilt, TiltLayer, Toaster, Vessel, aurora, toast, type GaugeHandle, type PopsHandle } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { archive, restore, save, send } from "./handlers.js";

const records = [{ id: "1", name: "Harbour at Dusk" }, { id: "2", name: "Slow Water" }];

export const examples = {
  Gauge: () => <Gauge label="Pressure" value={62} max={100} zones={[{ from: 80, tone: "bad" }]}>bar</Gauge>,
  Level: () => <Level label="Microphone" value={48} peak />,
  Readout: () => <Readout look="flip">12:45</Readout>,
  GuardedSwitch: () => {
    const [cut, setCut] = useState(false);
    return <GuardedSwitch label="Cut the power" checked={cut} onCheckedChange={setCut} />;
  },
  Lever: () => <Lever aria-label="Speed" defaultValue={0} detents={[{ value: 0, label: "Stop" }, { value: 50, label: "Half" }, { value: 100, label: "Full" }]} />,
  PullCord: () => {
    const [lit, setLit] = useState(false);
    return <PullCord aria-label="Light" checked={lit} onCheckedChange={setLit} />;
  },
  SlideTo: () => <SlideTo onSlide={send} done="Paid">Slide to pay $2,480</SlideTo>,
  Notice: () => <Notice tone="warn" title="Two boards left" action={<Button size="sm">Order oak</Button>}>The bench job needs four.</Notice>,
  Toaster: () => <Toaster />,
  toast: () => (
    <div className="flex gap-2">
      <Button onClick={() => { archive(); toast("Ash bench archived", { action: { label: "Undo", onSelect: restore } }); }}>Archive</Button>
      <Button onClick={() => toast.promise(send(), { loading: "Sending…", good: "Quote sent", bad: "It didn’t go. Try again." })}>Send quote</Button>
    </div>
  ),
  Progress: () => <Progress label="Uploading the drawings" value={40} detailed />,
  Skeleton: () => <Skeleton lines={3} />,
  Placeholder: () => {
    const [client, setClient] = useState<{ name: string; about: string } | null>(null);
    useEffect(() => void fetch("/clients/1").then((answer) => answer.json()).then(setClient), []);
    return (
      <Placeholder ready={client !== null} skeleton={<><Skeleton className="h-5 w-40" /><Skeleton lines={3} className="mt-3" /></>}>
        <h2 className="text-title font-semibold text-ink">{client?.name}</h2>
        <p className="mt-3 text-ink-2">{client?.about}</p>
      </Placeholder>
    );
  },
  Spinner: () => <p><Spinner /> Looking for trains</p>,
  Vessel: () => <Vessel label="Oil in the tank" value={64} className="size-40">64%</Vessel>,
  Countdown: () => <Countdown className="h-64" from={3} onDone={save} />,
  Combo: () => {
    const [count, setCount] = useState(0);
    return <><Combo count={count} label="nails in a row" onLost={() => setCount(0)} /><Button size="lg" onClick={() => setCount(count + 1)}>Hit it</Button></>;
  },
  Pops: () => {
    const pops = useRef<PopsHandle>(null);
    return <><Button onClick={(event) => pops.current?.pop("+10", { at: event.currentTarget, tone: "good" })}>Score</Button><Pops ref={pops} /></>;
  },
  FeelSettings: () => <><Soundscape kit="wood" /><Card title="Sound and movement"><FeelSettings /></Card></>,
  SoundToggle: () => <SoundToggle />,
  Soundscape: () => <Soundscape kit="wood" />,
  EmptyState: () => <EmptyState title="No jobs yet" action={<Button variant="primary">New job</Button>}>Accept a quote and it lands here.</EmptyState>,
  Surface: () => (
    <div className="relative isolate p-10">
      <img src="/leaves.jpg" alt="" className="absolute inset-0 -z-1 size-full object-cover" />
      <Surface material="glass" height={2} className="p-5">Something with colour has to be behind it.</Surface>
    </div>
  ),
  Lit: () => <LitGroup className="grid gap-4 p-4 sm:grid-cols-2"><Lit className="rounded-card p-5">One</Lit><Lit className="rounded-card p-5">Two</Lit></LitGroup>,
  LitGroup: () => <LitGroup className="p-6"><Lit className="rounded-card p-5">The light goes from one to the next</Lit></LitGroup>,
  Beam: () => {
    const [saved, setSaved] = useState(0);
    return <div className="relative rounded-card p-5 lifted"><Beam watch={saved} /><Button onClick={() => setSaved(saved + 1)}>Save</Button></div>;
  },
  Tilt: () => <Tilt className="aspect-3/4 w-56 rounded-card" foil="holo" picture={<img src="/card.jpg" alt="" />}><TiltLayer depth={30}>Rare</TiltLayer></Tilt>,
  TiltLayer: () => <Tilt className="aspect-3/4 w-56 rounded-card"><TiltLayer depth={40}>Nearer</TiltLayer><TiltLayer depth={-20}>Further</TiltLayer></Tilt>,
  Aura: () => <Aura><img src="/record.jpg" alt="The cover of Slow Water" className="rounded-card" /></Aura>,
  Backdrop: () => <Backdrop kind={aurora} quiet="start" className="min-h-96 p-10"><h1 className="text-display">Harbour at Dusk</h1></Backdrop>,
  Deck: () => <Deck label="Lamps to choose from" items={records} itemName={(item) => item.name} renderItem={(item) => <Card className="h-full" title={item.name} />} ways={{ left: { label: "No" }, right: { label: "Keep", tone: "good" } }} onThrow={save} />,
  Hand: () => {
    const [cards, setCards] = useState(records);
    const [table, setTable] = useState<{ id: string; name: string } | null>(null);
    const play = (card: { id: string; name: string }) => {
      setCards(cards.filter((each) => each !== card));
      setTable(card);
    };
    return (
      <>
        <HandTarget name="table" label="The table" className="aspect-3/4 w-32">{table && <PlayedCard id={table.id} className="size-full">{table.name}</PlayedCard>}</HandTarget>
        <Hand label="Your cards" cards={cards} cardName={(card) => card.name} renderCard={(card) => card.name} onPlay={play} />
      </>
    );
  },
  HandTarget: () => <HandTarget name="table" label="The table" className="aspect-3/4 w-32">{({ aimed }) => (aimed ? "Let go" : "Put one here")}</HandTarget>,
  PlayedCard: () => <PlayedCard id="1" className="aspect-3/4 w-32" back={<span className="bg-accent" />} down>Seven of oak</PlayedCard>,
  Scene: () => (
    <Scene className="h-96">
      <SceneLayer depth={1}><img src="/sky.svg" alt="" /></SceneLayer>
      <SceneLayer depth={0.5}><h1 className="text-display">Slow Water</h1></SceneLayer>
      <SceneLayer depth={0.2}><img src="/hills.svg" alt="" /></SceneLayer>
    </Scene>
  ),
  SceneLayer: () => <Scene className="h-96"><SceneLayer depth={1}>Far away</SceneLayer><SceneLayer depth={0.1}>Near</SceneLayer></Scene>,
  CoverFlow: () => <CoverFlow label="Records" items={records} itemName={(record) => record.name} renderItem={(record) => <img src={`/covers/${record.id}.jpg`} alt="" />} />,
  Flip: () => <Flip label="Turn the card over" className="aspect-3/2 w-72" back="Wish you were here.">Harbour at Dusk</Flip>,
  GaugeHandle: () => {
    const speed = useRef<GaugeHandle>(null);
    return <Gauge label="Speed" ref={speed} max={240} onPointerMove={(event) => speed.current?.set(event.clientX / 4)} />;
  },
};
