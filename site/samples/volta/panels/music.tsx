/* The records. Six of them, and none ever made. */
import { CoverFlow, IconButton, Slider, useFeel } from "@bisel/react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useMemo } from "react";

import { Cover } from "../music/covers.js";
import { player, usePlayer } from "../music/player.js";
import { clockOf, levelsAt, secondsOf, tracks, type Track } from "../music/score.js";
import { SoundKey } from "../sound-key.js";
import { PanelHead } from "./head.js";

/** How loud it gets along the way, so that a hand can find the quiet part again. */
const drawn = (track: Track, long: number) => Array.from({ length: 48 }, (_, index) => {
  const loud = [0.05, 0.3, 0.55, 0.8].map((part) => {
    const { low, mid, high } = levelsAt(track, ((index + part) / 48) * long);
    return low * 0.45 + mid * 0.5 + high * 0.3;
  });
  return Math.min(1, 0.1 + (Math.max(...loud) + loud.reduce((sum, each) => sum + each, 0) / 4) * 0.5);
});

export default function MusicPanel() {
  const { playing, track, at } = usePlayer();
  const [{ sound }] = useFeel();
  const on = tracks[track];
  const long = secondsOf(on);
  const wave = useMemo(() => drawn(on, long), [on, long]);
  return (
    <div className="volta-stack volta-music">
      <PanelHead title="Music" end={<SoundKey />}>{sound ? (playing ? "Playing, and the light’s keeping time" : "Six records in the glovebox") : "The sound’s off. The light hears it anyway"}</PanelHead>
      <CoverFlow<Track>
        label="Records"
        items={tracks}
        renderItem={({ id }) => <Cover id={id} />}
        itemName={({ name }) => name}
        caption={({ name, by }) => <><span className="block text-title font-semibold">{name}</span><span className="block text-small text-ink-3">{by}</span></>}
        value={track}
        onValueChange={player.choose}
        onOpen={() => player.play()}
        width="var(--record)"
        className="volta-right volta-records"
      />
      <div className="volta-time flex items-center gap-3 text-small text-ink-3 tabular-nums">
        <span className="w-9">{clockOf(at)}</span>
        <Slider aria-label="Where it is" min={0} max={long} value={at} wave={wave} format={clockOf} onValueChange={player.seek} className="volta-thick flex-1" />
        <span className="w-9 text-end">{clockOf(long)}</span>
      </div>
      <div className="volta-keys flex items-center justify-center gap-5">
        <IconButton size="lg" label="Back" onClick={() => player.skip(-1)}><SkipBack aria-hidden fill="currentColor" /></IconButton>
        <IconButton size="lg" variant="primary" label={playing ? "Pause" : "Play"} onClick={() => player.play()} className="volta-play">{playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}</IconButton>
        <IconButton size="lg" label="Next record" onClick={() => player.skip(1)}><SkipForward aria-hidden fill="currentColor" /></IconButton>
      </div>
    </div>
  );
}
