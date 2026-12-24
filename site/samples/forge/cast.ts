/*
 * The shapes, turned on a lathe: a line drawn from the middle outwards and round
 * the back, and then spun about the bar. Numbers only; who draws them is metal.ts.
 */
import type { Plate } from "./iron.js";

/** Painted iron as it comes out of the sand, steel off the lathe, and steel cut so that hands hold on. */
export const IRON = 0, STEEL = 1, KNURL = 2;
/** A place on the line: along the bar, out from the middle, what it's made of from here on, and whether it's part of a curve. */
type Mark = [x: number, out: number, stuff?: number, round?: boolean];
/** Seven numbers for each corner: where, which way it faces, and what it's made of. */
export type Mesh = { corners: Float32Array; order: Uint16Array };

export const BAR = {
  /** Through the middle of everything that slides on. */
  sleeve: 0.025,
  shaft: 0.0142,
  collar: 0.041,
  /** From the inside of one collar to the inside of the other. */
  between: 1.31,
  lip: 0.03,
};
/** How many corners a circle has. Drawn small, nobody can tell the second from the first, and a slow machine can. */
export const [ROUND, ROUGH] = [72, 28];

function turn(line: Mark[], around: number): Mesh {
  const faces = line.slice(1).map(([x, out], index) => {
    const [fromX, from] = line[index];
    const long = Math.hypot(x - fromX, out - from) || 1;
    return [(out - from) / long, -(x - fromX) / long];
  });
  const corners: number[] = [];
  const order: number[] = [];
  for (let face = 0; face < faces.length; face++) {
    const stuff = line[face][2] ?? IRON;
    const begin = corners.length / 7;
    for (const end of [face, face + 1]) {
      const [x, out, , round] = line[end];
      let [along, away] = faces[face];
      const other = faces[end === face ? face - 1 : face + 1];
      if (round && other) {
        const long = Math.hypot(along + other[0], away + other[1]) || 1;
        [along, away] = [(along + other[0]) / long, (away + other[1]) / long];
      }
      for (let step = 0; step <= around; step++) {
        const angle = (step / around) * 2 * Math.PI;
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
        corners.push(x, out * cos, out * sin, along, away * cos, away * sin, stuff);
      }
    }
    for (let step = 0; step < around; step++) {
      const [a, b] = [begin + step, begin + step + around + 1];
      order.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { corners: new Float32Array(corners), order: new Uint16Array(order) };
}

/** A quarter turn from facing one way to facing the other, so that an edge catches the light somewhere from wherever it's seen. */
function corner(x: number, out: number, size: number, from: "front" | "rim", stuff?: number): Mark[] {
  return Array.from({ length: 5 }, (_, step): Mark => {
    const angle = (step / 4) * (Math.PI / 2);
    // From the front over to the rim, or from the rim over to the back.
    return from === "front" ? [x - size * (1 - Math.cos(angle)), out - size * (1 - Math.sin(angle)), stuff, true] : [x + size * (1 - Math.sin(angle)), out - size * (1 - Math.cos(angle)), stuff, true];
  });
}

/** A plate: a steel bush, a hub, a dish and a heavy rim. The small ones are a single piece with a step in it. */
export function plateShape({ radius: r, thick }: Plate, around: number): Mesh {
  const half = thick / 2;
  const bore = BAR.sleeve + 0.0012;
  const small = r < 0.11;
  const deep = thick * (small ? 0.16 : 0.27);
  const hub = small ? 0.041 : 0.05;
  const lip = r - Math.max(0.016, r * 0.14);
  const front: Mark[] = [
    [half - 0.004, bore, STEEL],
    [half, bore + 0.003, STEEL],
    [half, 0.0345, STEEL],
    [half - 0.0022, 0.036, IRON],
    [half - 0.0022, hub - 0.002, IRON, true],
    [half - 0.004, hub, IRON, true],
    [half - deep + 0.002, hub + 0.005, IRON, true],
    [half - deep, hub + 0.009, IRON, true],
    [half - deep, lip - 0.013, IRON, true],
    [half - deep + 0.002, lip - 0.008, IRON, true],
    [half - 0.0025, lip - 0.0015, IRON, true],
    [half, lip + 0.002, IRON, true],
  ];
  const back = front.map(([x, out, stuff, round]): Mark => [-x, out, stuff, round]).reverse();
  // What each stretch is made of was written at its start. Gone through backwards, that's its end.
  const turned = back.map((mark, index): Mark => [mark[0], mark[1], back[index + 1]?.[2] ?? STEEL, mark[3]]);
  return turn([...front, ...corner(half, r, 0.0055, "front"), ...corner(-half, r, 0.0055, "rim"), ...turned], around);
}

/** One end of the bar: the collar everything rests against at 0, the sleeve, and its cap. */
export function sleeveShape(long: number, around: number): Mesh {
  const { sleeve: s, collar: c, lip } = BAR;
  return turn([
    [long + 0.002, 0.0001, STEEL],
    [long + 0.002, 0.006, STEEL],
    [long - 0.002, 0.0085, STEEL],
    [long - 0.002, 0.0155, STEEL],
    [long + 0.001, 0.0172, STEEL],
    ...corner(long + 0.001, s, 0.003, "front", STEEL),
    [long - 0.018, s, STEEL],
    [long - 0.0192, s - 0.0014, STEEL],
    [long - 0.0212, s - 0.0014, STEEL],
    [long - 0.0224, s, STEEL],
    [0, s, STEEL],
    [0, s + 0.001, STEEL],
    ...corner(0, c, 0.004, "front", STEEL),
    ...corner(-lip, c, 0.006, "rim", STEEL),
    [-lip, s + 0.002, STEEL],
    [-lip - 0.014, s - 0.002, STEEL, true],
    [-lip - 0.022, BAR.shaft, STEEL, true],
  ], around);
}
export function shaftShape(): Mesh {
  const { shaft, between, lip } = BAR;
  const [from, to] = [-lip - 0.02, lip - between + 0.02];
  return turn([[from, shaft, STEEL], [from - 0.03, shaft, KNURL], [to + 0.03, shaft, STEEL], [to, shaft, STEEL]], 40);
}

/** What the bar rests in: a steel upright with a row of holes, and a hook. A box, six sides, thirty-six corners. */
export function boxShape([x, y, z]: readonly [number, number, number], [wide, high, deep]: readonly [number, number, number]): Mesh {
  const corners: number[] = [];
  const order: number[] = [];
  const half = [wide / 2, high / 2, deep / 2];
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const begin = corners.length / 7;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const at = [0, 0, 0];
        at[axis] = side * half[axis];
        at[u] = a * half[u];
        at[v] = b * half[v];
        const faces = [0, 0, 0];
        faces[axis] = side;
        corners.push(at[0] + x, at[1] + y, at[2] + z, ...faces, 3);
      }
      order.push(begin, begin + 1, begin + 2, begin, begin + 2, begin + 3);
    }
  return { corners: new Float32Array(corners), order: new Uint16Array(order) };
}

/** For light that's round something: a square a metre and a bit across, seen from the front. */
export function paneShape(): Mesh {
  const wide = 0.62;
  return { corners: new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [0, b * wide, a * wide, 1, 0, 0, 4])), order: new Uint16Array([0, 1, 2, 0, 2, 3]) };
}
