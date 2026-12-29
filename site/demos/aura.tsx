import { Aura, IconButton, Segmented } from "@bisel/react";
import { Pause, Play } from "lucide-react";
import { useState } from "react";

import { DayFilm } from "../parts/film.js";
import { ChairPicture, LampPicture, TablePicture } from "../parts/pictures.js";

const pictures = { chair: ChairPicture, table: TablePicture, lamp: LampPicture };

/** A picture on a wall. Choose another, and the light on the wall turns into its colours. */
export function Wall() {
  const [name, setName] = useState<keyof typeof pictures>("chair");
  const Picture = pictures[name];
  return (
    <div className="grid w-full max-w-md justify-items-center gap-10 py-8">
      <Aura className="w-full rounded-card"><Picture className="aspect-3/2 rounded-card" /></Aura>
      <Segmented label="Picture" value={name} onValueChange={(next) => setName(next as keyof typeof pictures)} options={[{ value: "chair", label: "Chair" }, { value: "table", label: "Table" }, { value: "lamp", label: "Lamp" }]} />
    </div>
  );
}

/** Something that moves. The light follows a few times a second, only while it's playing and in view. */
export function Film() {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="w-full max-w-2xl px-2 py-10 sm:px-10">
      <Aura live={playing} strength={0.75} spread={64} className="rounded-card">
        <DayFilm playing={playing} role="img" aria-label="A day at sea, from one night to the next" className="aspect-video w-full rounded-card" />
        <IconButton label={playing ? "Pause" : "Play"} variant="secondary" className="absolute start-3 bottom-3" onClick={() => setPlaying(!playing)}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
      </Aura>
    </div>
  );
}
