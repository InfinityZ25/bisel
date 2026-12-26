import { buildBig, buildBob, buildBolts, buildBot, buildDish, buildFlash, buildGun, buildHeart, buildHop, buildLump, buildPuff, buildStar } from "./beasts.js";
import { foeOf } from "./foes.js";
import type { Mesh } from "./mesh.js";
import { buildPerson } from "./person.js";
import { CORD } from "./shape.js";
import { buildFriend, buildGate, buildGems, buildRocks, buildRover, buildWings, buildWorld } from "./there.js";
import { buildBall, buildBell, buildChute, buildDrop, buildDuck, buildFlag, buildLine, buildParcel, buildPrints, buildProbe, buildRock, buildVisitor, buildWater } from "./things.js";
import { PIECES, PRINTS } from "./view.js";
import { worldOf } from "./worlds.js";
import { buildPanes, buildWren } from "./wren.js";

/** What there's one of, wherever she is. Each is made once, when it's first needed. */
export const shapes: Record<string, () => Mesh> = {
  wren: buildWren, panes: buildPanes, person: buildPerson, visitor: buildVisitor, parcel: buildParcel, ball: buildBall, duck: buildDuck, bell: () => buildBell(CORD.long), drop: buildDrop,
  flag: buildFlag, probe: buildProbe, chute: buildChute, water: buildWater, line: () => buildLine(PIECES), prints: () => buildPrints(PRINTS),
  gems: buildGems, rocks: buildRocks, gate: buildGate, rover: buildRover, wings: buildWings,
  bob: () => buildBob(foeOf.bob.hue), hop: () => buildHop(foeOf.hop.hue), dish: () => buildDish(foeOf.dish.hue), puff: () => buildPuff(foeOf.puff.hue), big: () => buildBig(foeOf.big.hue),
  gun: buildGun, bot: buildBot, bolts: buildBolts, heart: buildHeart, quick: buildFlash, large: buildLump, star: buildStar,
};
/** What's needed all at once as soon as somebody turns up. */
export const BRAWL = ["bob", "hop", "dish", "puff", "gun", "bolts", "gems", "heart"];
/** And what there's one of for each world: its land, who lives there, and what there is to find. */
export function shapeOf(name: string): Mesh {
  const [what, world, which] = name.split(" ");
  switch (what) {
    case "land": return buildWorld(Number(world));
    case "friend": return buildFriend(Number(world));
    case "find": {
      const { form, paint } = worldOf(Number(world)).finds[Number(which)];
      return buildRock(form, paint);
    }
    default: return shapes[name]();
  }
}
