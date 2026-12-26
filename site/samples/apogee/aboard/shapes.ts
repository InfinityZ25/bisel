import { buildLand } from "./land.js";
import type { Mesh } from "./mesh.js";
import { PAINT } from "./paints.js";
import { buildPerson } from "./person.js";
import { CORD } from "./shape.js";
import { buildBall, buildBell, buildChute, buildDrop, buildDuck, buildFlag, buildLine, buildParcel, buildPrints, buildProbe, buildRock, buildVisitor, buildWater } from "./things.js";
import type { RockId } from "./trip.js";
import { PIECES, PRINTS } from "./view.js";
import { buildPanes, buildWren } from "./wren.js";

const stones: Record<RockId, () => Mesh> = {
  white: () => buildRock(3, PAINT.pale),
  mixed: () => buildRock(8, PAINT.rock),
  orange: () => buildRock(5, PAINT.soil),
  lava: () => buildRock(11, PAINT.rubber),
  glass: () => buildRock(6, PAINT.green),
};
/** Everything there is to draw. Each is made once, when it's first needed. */
export const shapes: Record<string, () => Mesh> = {
  wren: buildWren, panes: buildPanes, person: buildPerson, visitor: buildVisitor, parcel: buildParcel, ball: buildBall, duck: buildDuck, bell: () => buildBell(CORD.long), drop: buildDrop,
  flag: buildFlag, probe: buildProbe, chute: buildChute, water: buildWater, land: buildLand, line: () => buildLine(PIECES), prints: () => buildPrints(PRINTS), ...stones,
};
