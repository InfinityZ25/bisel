import { Button, ButtonLink, Card, randomTheme } from "@bisel/react";
import { Shuffle } from "lucide-react";

import { changeTheme, useTheme } from "../theme.js";
import { HarmonyTiles } from "./harmony.js";
import { ThemePreview, useOuting } from "./theme-preview.js";
import { Wheel, hueName } from "./wheel.js";

/** The wheel, and a page in what it makes. */
export function Turned() {
  const theme = useTheme();
  const outing = useOuting();
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Card className="md:max-lg:col-span-2">
        <Wheel theme={theme} onChange={(change, step) => changeTheme(change, { step })} className="mx-auto w-full max-w-72 lg:max-w-80" />
        <p className="mt-4 text-center text-body font-medium text-ink">{hueName(theme.hue)[0].toUpperCase() + hueName(theme.hue).slice(1)}, with {hueName(theme.hue + theme.highlight)} and {hueName(theme.hue + theme.third)}</p>
        <HarmonyTiles theme={theme} className="mx-auto mt-5 w-full max-w-md" />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button icon={<Shuffle aria-hidden />} onClick={() => changeTheme(randomTheme(), { melt: true })}>Shuffle</Button>
          <ButtonLink variant="ghost" href="/themes">All the settings</ButtonLink>
        </div>
      </Card>
      <ThemePreview mode="light" outing={outing} />
      <ThemePreview mode="dark" outing={outing} />
    </div>
  );
}
