import { Backdrop, Badge, Button, Delta, Lit, LitGroup, Meter, Readout, SoundToggle, celebrate, themeStyle, toast, water } from "@bisel/react";
import { Waves } from "lucide-react";
import { useRef, useState } from "react";

/*
 * What it's about: a club swimming in turns for a day and a night, against its own record.
 * The one thing: how far they've come, in metres, turning over a length at a time.
 * What was done to it: the figure is as large as the window, it stands in water, and the button that counts a length moves it.
 */
const LENGTH = 25;
const RECORD = 81_350;
const theme = themeStyle({ hue: 215, chroma: 0.12, highlight: 165, third: 60, paper: "main", tint: 2, dark: 0.7, round: 1.2, glow: 0.6 });

export default function Louder() {
  const [metres, setMetres] = useState(81_225);
  const figure = useRef<HTMLDivElement>(null);
  const left = Math.max(0, RECORD - metres);
  const count = () => {
    const next = metres + LENGTH;
    setMetres(next);
    // Once: when the record falls, and not for each length.
    if (metres <= RECORD && next > RECORD) {
      celebrate(figure.current);
      toast.good("That’s the record. Everything from here on is new.");
    }
  };
  return (
    <main className="bisel-theme relative isolate flex min-h-dvh flex-col bg-canvas text-ink" style={theme}>
      <Backdrop kind={water} quiet="middle" />
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <p className="text-title font-semibold">Twenty-four hours, one lane</p>
        <SoundToggle />
      </header>

      <div className="grid flex-1 content-center justify-items-center gap-6 px-4 py-8 text-center">
        <div ref={figure}><Readout look="flip" size="clamp(4.25rem, 19vw, 15rem)" aria-label={`${metres.toLocaleString("en")} metres`}>{metres.toLocaleString("en")}</Readout></div>
        <p className="max-w-md text-title text-pretty text-ink-2">{left ? <>metres. <strong className="font-semibold text-ink tabular-nums">{left} more</strong> and it’s further than the club has ever been.</> : "metres. Nobody here has been this far before."}</p>
        <Button size="lg" variant="primary" icon={<Waves aria-hidden />} onClick={count}>Count a length</Button>
      </div>

      <LitGroup className="mx-auto grid w-full max-w-5xl gap-3 px-4 pb-6 sm:grid-cols-3 sm:px-8">
        <Lit className="grid content-between gap-3 p-4"><p className="flex items-center justify-between gap-2 text-small text-ink-2">In the water<Badge dot tone="accent">Lane 4</Badge></p><p className="text-title font-semibold">Noémie, for 18 minutes</p></Lit>
        <Lit className="grid content-between gap-3 p-4"><p className="text-small text-ink-2">The last hour</p><p className="flex items-baseline justify-between gap-2 text-title font-semibold tabular-nums">3,425 m<Delta value={0.06}>on the one before</Delta></p></Lit>
        <Lit className="grid content-between gap-3 p-4"><Meter label="Of the day and night" value={23.2} max={24} format={(value) => `${Math.floor(value)} h ${Math.round((value % 1) * 60)} min`} detailed /></Lit>
      </LitGroup>
    </main>
  );
}
