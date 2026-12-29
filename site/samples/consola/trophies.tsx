import { Tilt, TiltLayer, refuse, shine, sound, touch, type SoundName } from "@bisel/react";
import { useState, type CSSProperties } from "react";

import { useConsole } from "./console.js";
import { Engraved, cutOf, foilOf } from "./medal.js";
import { useSave } from "./memory.js";
import { Room } from "./places.js";
import { rarityOf, trophies, type Rarity, type Trophy } from "./things.js";

const words: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", unheard: "Almost unheard of" };
const rings: Record<Rarity, SoundName> = { common: "tap", uncommon: "count", rare: "coin", unheard: "sparkle" };
const maskOf = (trophy: Trophy) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${cutOf(trophy)}"/></svg>`)}")`;

export function Trophies() {
  const save = useSave();
  const { won } = save.players[save.who ?? "guest"];
  const count = Object.keys(won).length;
  return (
    <Room title="Trophies" about={count === trophies.length ? "All of them. There’s nothing left to want." : `${count} of ${trophies.length}. The fewer people have one, the more it shines.`} className="con-trophies">
      {trophies.map((trophy, index) => <Stand key={trophy.id} trophy={trophy} when={won[trophy.id]} first={index === 0} />)}
    </Room>
  );
}

/** One of them on its stand, or the hole it would stand in. */
function Stand({ trophy, when, first }: { trophy: Trophy; when?: number; first: boolean }) {
  const { light } = useConsole();
  const [turns, setTurns] = useState(0);
  const rarity = rarityOf(trophy);
  const won = when !== undefined;
  return (
    <button
      type="button"
      data-first={first || undefined}
      data-rarity={rarity}
      data-won={won || undefined}
      onClick={(event) => {
        if (!won) {
          refuse(event.currentTarget.querySelector(".con-hole"));
          sound("bad", { volume: 0.35 });
          return light()?.rumble(0.3, 0, 90);
        }
        setTurns(turns + 1);
        sound(rings[rarity], { volume: 0.7 });
        touch("tap");
        light()?.rumble(0, 0.4, 60);
        shine(event.currentTarget.querySelector<HTMLElement>(".bisel-tilt"), { tone: rarity === "rare" ? "warn" : "accent", strength: 0.5 });
      }}
      className="con-stand"
    >
      <span className="con-hole">
        <svg aria-hidden viewBox="0 0 100 100" className="con-hole-cut"><path d={cutOf(trophy)} /></svg>
        {won ? (
          // Pressed, it goes once round. However often, it ends the way it was.
          <span key={turns} data-turning={turns || undefined} className="con-turn">
            <Tilt to="lamp" reach={110} max={26} glare={rarity === "common" ? 0.25 : 0.7} foil={foilOf[rarity]} film={false} picture={<span className="con-metal" />} className="con-trophy" style={{ "--cut-out": maskOf(trophy) } as CSSProperties}>
              <TiltLayer depth={0} className="con-trophy-edge"><svg aria-hidden viewBox="0 0 100 100"><path d={cutOf(trophy)} /><circle cx="50" cy="50" r="33" /></svg></TiltLayer>
              <TiltLayer depth={16} className="con-trophy-sign"><Engraved trophy={trophy} /></TiltLayer>
            </Tilt>
          </span>
        ) : <Engraved trophy={trophy} />}
      </span>
      <span className="con-stand-text">
        <b>{trophy.name}</b>
        <span>{trophy.how}</span>
        <span className="con-share"><i aria-hidden style={{ "--share": trophy.share / 100 } as CSSProperties} />{!won && <span className="sr-only">Not yet. </span>}{words[rarity]}, {trophy.share}%</span>
      </span>
    </button>
  );
}
