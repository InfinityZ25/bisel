import { Check, ChevronsUp, Expand, FastForward, Gem, Heart, Radar, Redo, Snowflake, Star, Stone, Wind, Zap, type LucideIcon } from "lucide-react";

import { Key } from "../parts.js";
import { armOf, type Arm } from "./arms.js";
import type { Game } from "./game.js";
import type { Hud } from "./hud.js";

/** What each kind of shot looks like, here and in the drawers. */
export const shots: Record<Arm, LucideIcon> = { dart: Zap, fan: Wind, bounce: Redo, frost: Snowflake, seek: Radar };
const powers = { quick: { Icon: FastForward, name: "Quick" }, large: { Icon: Expand, name: "Large" }, star: { Icon: Star, name: "Star" } };

/** What you have, over the picture: the number that everything's about, and out there what's left of you. */
export function Overlay({ game, hud }: { game: Game; hud: Hud }) {
  const { crystals, wants, stones, hearts, jets, arm, more, power, row, big, wave } = hud;
  const short = wants > crystals;
  const Shot = arm && shots[arm];
  const charge = power && powers[power.kind];
  return (
    <>
      <div role="group" aria-label="What you have" className="aboard-hud">
        <p className="aboard-has" data-hue="crystal" data-large=""><Gem aria-hidden /><b key={crystals}>{crystals}</b>{short && <small>of {wants}</small>}<span className="sr-only">{crystals === 1 ? " crystal" : " crystals"}</span></p>
        {stones > 0 && <p className="aboard-has" data-hue="stone"><Stone aria-hidden /><b key={stones}>{stones}</b><span className="sr-only">{stones === 1 ? " stone" : " stones"}</span></p>}
        {hearts && <p className="aboard-has" data-hue="heart">{Array.from({ length: hearts[1] }, (_, index) => <Heart key={index} aria-hidden data-on={index < hearts[0] || undefined} />)}<span className="sr-only">{hearts[0]} of {hearts[1]} hearts</span></p>}
        {jets && <p className="aboard-has" data-hue="jet"><ChevronsUp aria-hidden />{Array.from({ length: jets[1] }, (_, index) => <i key={index} aria-hidden data-on={index < jets[0] || undefined} />)}<span className="sr-only">{jets[0]} of {jets[1]} jets</span></p>}
        {Shot && (more ? (
          // Pressed by hand it doesn't keep the keyboard: the space bar's still the button.
          <button type="button" aria-label={`${armOf[arm].name}. Another one`} className="aboard-has focus-ring" data-hue="shot" onClick={(event) => (game.swap(1), event.detail && event.currentTarget.blur())}><Shot aria-hidden /><b key={arm}>{armOf[arm].name}</b><Swap /></button>
        ) : <p className="aboard-has" data-hue="shot"><Shot aria-hidden /><b>{armOf[arm].name}</b></p>)}
        {charge && <p className="aboard-has" data-hue="power" data-left={power.left}><charge.Icon aria-hidden /><b>{charge.name}</b><s aria-hidden><s style={{ scale: `${power.left / 10} 1` }} /></s></p>}
        {row > 2 && <p className="aboard-has" data-hue="row"><b key={row}>{row}</b><small>in a row</small></p>}
        {wave && <p className="aboard-has"><small>Wave</small><b key={wave[0]}>{wave[0]}</b>{wave[1] > 0 && <small>Best {wave[1]}</small>}</p>}
      </div>
      {big && <div role="meter" aria-label={big.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(big.left * 100)} className="aboard-big"><b>{big.name}</b><s aria-hidden><s style={{ scale: `${big.left} 1` }} /></s></div>}
    </>
  );
}
/** What does the same without going all the way up there. */
const Swap = () => <Key keys="E" pad="R" />;

/** It's been put away. Seen for a moment, each time that it's worth knowing. */
export const Saved = ({ times }: { times: number }) => (times ? <p key={times} aria-hidden className="aboard-saved"><Check />Saved</p> : null);
