/* What the games you choose a page of have in common: the list you choose it from, the question about the sound, and how everybody did. */
import { Button, cn, setFeel, sound, useFeel } from "@bisel/react";
import { Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";

import { useSave, win } from "./memory.js";
import { players } from "./people.js";
import css from "./songbook.css?inline";

export const BookStyle = () => <style href="con-book" precedence="default">{css}</style>;

export type Page = { id: string; name: string; /** What there's to know before choosing it. */ about: ReactNode; /** How they did last time. */ best?: string };

/** Out of three, and in a word. */
export const Hard = ({ much, words = ["Easy", "Not so easy", "Hard"] }: { much: number; /** What each of the three is called. */ words?: [string, string, string] }) => (
  <>
    <span className="con-hard" aria-hidden>{[1, 2, 3].map((step) => <i key={step} data-on={step <= much || undefined} />)}</span>
    {words[much - 1]}
  </>
);

/** A few to choose from. The first of them, or the one before, has the light. */
export function Songs({ label, pages, at, onAt, onChoose, className }: { label: string; pages: Page[]; /** The one that had it before. */ at: string; /** The light is on it, or a hand is over it. */ onAt?: (id: string) => void; onChoose: (id: string) => void; className?: string }) {
  return (
    <ul aria-label={label} className={cn("con-songs", className)}>
      {pages.map(({ id, name, about, best }) => (
        <li key={id}>
          <button type="button" data-first={id === at || undefined} data-song={id} onFocus={() => onAt?.(id)} onPointerEnter={() => onAt?.(id)} onClick={() => onChoose(id)} className="con-song raised press-wide focus-ring">
            <b>{name}</b>
            <span className="con-song-best">{best}</span>
            <span className="con-song-about">{about}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** It's better heard, and can be done without. So it's asked once, plainly, and never decided for them. */
export function Hear({ on = "Turn the sound on", off = "Turn it off", size = "sm" }: { on?: string; off?: string; size?: "sm" | "md" }) {
  const [{ sound: level }] = useFeel();
  return (
    <Button
      size={size}
      data-sound="none"
      icon={level ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
      onClick={() => {
        setFeel({ sound: level ? 0 : 0.6 });
        if (level) return;
        sound("on");
        win("loud");
      }}
    >
      {level ? off : on}
    </Button>
  );
}
export function Hearing({ without }: { /** What it's like without. */ without: string }) {
  const [{ sound: level }] = useFeel();
  return <div className="con-hearing"><p>{level ? "You’ll hear it." : without}</p><Hear /></div>;
}

/** Everybody's best at one of them, the best first. */
export function Everybody({ song, say }: { song: string; say: (score: number) => string }) {
  const save = useSave();
  const all = players.map(({ id, name }) => ({ id, name, score: save.players[id].songs[song] ?? 0 })).sort((a, b) => b.score - a.score);
  return <ol>{all.map(({ id, name, score }) => <li key={id} data-me={id === save.who || undefined}><span>{name}</span><span className="tabular-nums">{score ? say(score) : "nothing yet"}</span></li>)}</ol>;
}
