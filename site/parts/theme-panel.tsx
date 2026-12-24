import { Button, Field, Segmented, Slider, TextLink, defaultTheme, randomTheme } from "bisel";
import { Shuffle } from "lucide-react";

import { setLocale, useLocale } from "../locale.js";
import { changeTheme, useTheme } from "../theme.js";
import { snug } from "./harmony.js";
import { whole } from "./later.js";
import { MaterialTiles, Sun, sunName } from "./theme-tiles.js";

/** Every hue there is, at the strength a slider can show. */
export const hueTrack = `linear-gradient(to right in oklch longer hue, oklch(.64 .13 0), oklch(.64 .13 360))`;

/** The few settings most people want. All of them are on the Themes page. */
export function ThemePanel({ colour }: { /** Only what the colours and corners are, where the light has a place of its own. */ colour?: boolean }) {
  const theme = useTheme();
  const locale = useLocale();
  return (
    <div className="grid gap-4">
      <div>
        <div className="flex justify-between text-small"><label htmlFor="hue" className="font-medium text-ink-2">Main colour</label><output className="text-ink-3 tabular-nums">hue {theme.hue}</output></div>
        <Slider id="hue" max={359} value={theme.hue} onValueChange={(hue) => changeTheme({ hue }, { step: "hue" })} track={hueTrack} />
        <div className="mt-1 flex justify-between text-small"><label htmlFor="chroma" className="font-medium text-ink-2">Strength</label><output className="text-ink-3 tabular-nums">chroma {theme.chroma.toFixed(2)}</output></div>
        <Slider id="chroma" max={0.14} step={0.005} value={theme.chroma} onValueChange={(chroma) => changeTheme({ chroma }, { step: "chroma" })} />
      </div>
      {!colour && <div>
        <p className="text-small font-medium text-ink-2">Made of</p>
        <div className="mt-1.5"><MaterialTiles theme={theme} low /></div>
      </div>}
      {!colour && <div>
        <p className="flex justify-between text-small"><span className="font-medium text-ink-2">The light</span><span className="text-ink-3">{sunName(theme.sun)}</span></p>
        <div className="mt-1.5"><Sun theme={theme} low /></div>
      </div>}
      <Field label="Shape"><Segmented full size="sm" className={snug} label="Shape" value={theme.shape} onValueChange={(shape) => changeTheme({ shape })} options={[{ value: "pill", label: "Pill" }, { value: "soft", label: "Soft" }, { value: "square", label: "Square" }, { value: "sharp", label: "Sharp" }]} /></Field>
      <Field label="Language"><Segmented full size="sm" label="Language" value={locale} onValueChange={(to) => void whole().then(() => setLocale(to))} options={[{ value: "en-US", label: "English" }, { value: "es-EC", label: "Español" }]} /></Field>
      <p className="text-caption text-ink-3">Components, dates and amounts change language. These pages stay in English.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" icon={<Shuffle aria-hidden />} onClick={() => changeTheme(randomTheme({}, { bold: 0.4 }), { melt: true })}>Shuffle</Button>
        <Button size="sm" variant="ghost" onClick={() => changeTheme(defaultTheme, { melt: true })}>Original</Button>
        <TextLink href="/themes" className="ms-auto text-small">All the settings</TextLink>
      </div>
    </div>
  );
}
