/* A light that goes round, and what it finds. */
import { at, bar, blend, cos, cut, disc, draw, ease, line, max, mix, PI, seeded, sin, TAU, type Pen } from "../posters/press.js";
import { ACROSS, along, beamOf, chance, clouds, DOWN, during, fade, glow, inks, lay, lit, plate, track, wash, type MakeScene, type Reach, type Room } from "./kit.js";

const [LAMP, HEIGHT, SEA] = [292, 47, 132];
/** Once round, in seconds. */
export const ROUND = 9;
const high = inks([0, "#0a1a2c"], [84, "#071320"], [128, "#0b1a26"], [178, "#132a3e"], [206, "#6f8fb0"], [216, "#86a7c2"]);
const low = inks([0, "#1d4256"], [84, "#14303f"], [128, "#24424c"], [178, "#3a5a6c"], [206, "#f0bd90"], [216, "#ffdcae"]);
const water = inks([0, "#0d2836"], [84, "#081c28"], [128, "#16303a"], [178, "#1d3e4c"], [206, "#5d7f8f"], [216, "#6f95a2"]);
const thick = track([0, 0.12], [40, 0.2], [84, 0.5], [128, 1], [168, 1], [190, 0.35], [208, 0.1]);

/** When each one passes, how big it looks, and which way it's going. */
const ships = [
  { from: 8, to: 40, size: 0.6, way: 1, y: 134 },
  { from: 44, to: 80, size: 0.8, way: -1, y: 137 },
  { from: 74, to: 112, size: 0.55, way: 1, y: 133 },
  { from: 98, to: 134, size: 0.95, way: -1, y: 140 },
];
const steamer = (pen: Pen, ink: string) => {
  draw(pen, ink, "M-34-6H36L30 5H-28Z");
  bar(pen, ink, -20, -13, 34, 8);
  bar(pen, ink, -12, -19, 20, 7);
  bar(pen, ink, -4, -29, 6, 11);
  line(pen, ink, 1, "M24-6V-24M-28-6V-20");
};
/** The one that isn't in the book. */
const stranger = (pen: Pen, ink: string) => {
  draw(pen, ink, "M-62-10C-40-4 40-4 66-18C62 0 50 12 42 14H-42C-52 10-60 0-62-10Z");
  for (const [x, tall] of [[-34, 74], [2, 92], [36, 78]]) {
    line(pen, ink, 1.8, `M${x}-6V${-tall}`);
    for (const [up, wide] of [[0.34, 17], [0.62, 14], [0.86, 9.5]]) {
      const y = -tall * up;
      draw(pen, ink, `M${x - wide} ${y - tall * 0.12}H${x + wide}C${x + wide - 3} ${y} ${x + wide - 2} ${y + 4} ${x + wide + 2} ${y + tall * 0.1}C${x + 4} ${y + tall * 0.04} ${x - 4} ${y + tall * 0.04} ${x - wide - 2} ${y + tall * 0.1}C${x - wide + 2} ${y + 4} ${x - wide + 3} ${y} ${x - wide} ${y - tall * 0.12}Z`);
    }
  }
  line(pen, ink, 1, "M66-18L92-32L36-74M-62-10L-34-70");
};

export const make: MakeScene = (scale) => {
  const [lampGlow, eye, shipGlow] = [glow(scale, "#ffe9a8", 60), glow(scale, "#fff3cf", 230, 6), glow(scale, "#ffcf80", 14)];
  const sun = glow(scale, "#ffd9a0", 170, 6);
  const [bank, wisps] = [clouds(scale, "#a9c3cc", [700, 110], 40, 5, 70), clouds(scale, "#cfe0e2", [560, 70], 18, 9, 60)];
  const beamPlate = beamOf([255, 236, 176]);
  const tower = plate(scale * 1.2, [LAMP - 60, 26, 170, 150], (pen) => {
    const next = seeded(6);
    draw(pen, "#0b161e", `M${LAMP - 58} 152C${LAMP - 46} 134 ${LAMP - 34} 140 ${LAMP - 26} 126C${LAMP - 14} 118 ${LAMP + 20} 116 ${LAMP + 32} 124C${LAMP + 44} 128 ${LAMP + 62} 140 ${LAMP + 78} 142L${LAMP + 104} 152L${LAMP + 110} 176H${LAMP - 60}Z`);
    for (let index = 0; index < 14; index++) draw(pen, index % 2 ? "#13232c" : "#081017", `M${LAMP - 40 + next() * 110} ${136 + next() * 14}l${6 + next() * 9} ${-3 - next() * 5}l${5 + next() * 8} ${6 + next() * 6}Z`);
    const wide = (y: number) => mix(8, 14.5, (y - 60) / 62);
    for (let index = 0; index < 6; index++) {
      const [from, to] = [60 + index * 10.6, 60 + (index + 1) * 10.6];
      cut(pen, index % 2 ? "#dfe3dc" : "#a83a30", [[LAMP - wide(from), from], [LAMP + wide(from), from], [LAMP + wide(to), to], [LAMP - wide(to), to]]);
    }
    pen.globalCompositeOperation = "source-atop";
    const round = pen.createLinearGradient(LAMP - 15, 0, LAMP + 15, 0);
    round.addColorStop(0, "rgb(4 12 20 / 0.72)");
    round.addColorStop(0.32, "rgb(4 12 20 / 0.36)");
    round.addColorStop(1, "rgb(4 12 20 / 0.84)");
    pen.fillStyle = round;
    pen.fillRect(LAMP - 16, 58, 32, 66);
    pen.globalCompositeOperation = "source-over";
    bar(pen, "#0b161e", LAMP - 12, 56, 24, 4, 1);
    line(pen, "#0b161e", 0.7, `M${LAMP - 12} 56V50H${LAMP + 12}V56M${LAMP - 6} 56V50M${LAMP + 6} 56V50`);
    bar(pen, "#0b161e", LAMP - 7, 40, 1.4, 16);
    bar(pen, "#0b161e", LAMP + 5.6, 40, 1.4, 16);
    draw(pen, "#0b161e", `M${LAMP - 10} 41C${LAMP - 7} 32 ${LAMP + 7} 32 ${LAMP + 10} 41Z`);
    line(pen, "#0b161e", 1, `M${LAMP} 34V28`);
    // Where he lives.
    draw(pen, "#1b2b34", `M${LAMP + 20} 126V110L${LAMP + 34} 101L${LAMP + 48} 110V130Z`);
    draw(pen, "#0b161e", `M${LAMP + 17} 111L${LAMP + 34} 99L${LAMP + 51} 111L${LAMP + 48} 112L${LAMP + 34} 103L${LAMP + 20} 112Z`);
  });

  const swell = (pen: Pen, ink: string, crest: string | null, y: number, tall: number, long: number, speed: number, t: number) => {
    const top = new Path2D();
    for (let x = -6; x <= ACROSS + 8; x += 7) top.lineTo(x, y - tall * (0.6 * sin(x / long + t * speed) + 0.4 * sin(x / (long * 0.43) - t * speed * 0.7)));
    if (crest) line(pen, crest, 0.7, top);
    top.lineTo(ACROSS + 8, DOWN + 6);
    top.lineTo(-6, DOWN + 6);
    pen.fillStyle = ink;
    pen.fill(top);
  };

  return (pen, t, part) => {
    const fog = thick(t);
    const dawn = ease(184, 212, t);
    const turn = (t / ROUND) * TAU;
    const night = 1 - dawn;
    const sea = water(t);
    const [away, towards] = [cos(turn), sin(turn)];
    /** How much of the light is on the water beside the tower just now. There are two beams, back to back. */
    const found = Math.abs(away) ** 5 * night;
    if (part !== "front") {
      wash(pen, [[0, high(t)], [1, low(t)]], 0, SEA + 4);
      for (let index = 0; index < 70; index++) fade(pen, night * (1 - fog) * (0.4 + 0.5 * chance(index, 4)), () => disc(pen, "#e9f2ff", chance(index) * ACROSS, chance(index, 2) * 104, 0.3 + chance(index, 8) * 0.5));
      if (dawn) {
        lay(pen, sun, 96, SEA + 14 - dawn * 34, dawn);
        disc(pen, "#fff6df", 96, SEA + 14 - dawn * 34, 9);
      }
      along(pen, bank, t * 2.2, 40, 0.25 + fog * 0.5);
      bar(pen, sea, -10, SEA, 420, 80);
      fade(pen, dawn, () => { for (let index = 0; index < 12; index++) bar(pen, "#ffe6bd", 96 - (4 + index * 2) * (0.7 + 0.3 * sin(t * 1.8 + index * 2)), SEA + 1.5 + index * 3, (8 + index * 4) * (0.7 + 0.3 * sin(t * 1.8 + index * 2)), 1, 0.5); });

      for (const { from, to, size, way, y } of ships) {
        if (t < from || t > to) continue;
        const x = way > 0 ? mix(-50, 450, (t - from) / (to - from)) : mix(450, -50, (t - from) / (to - from));
        if (x > LAMP - 30 && x < LAMP + 60 && size > 0.9) continue;
        fade(pen, 1 - fog * 0.4, () => at(pen, x, y + sin(t * 1.2 + from) * 0.8, sin(t * 0.9 + from) * 0.02, size, () => {
          pen.scale(way, 1);
          steamer(pen, blend(blend(sea, "#04090d", 0.6), "#e9d9a8", found * 0.7));
          for (const spot of [-15, -8, -1, 6]) bar(pen, "#ffd98f", spot, -11, 3, 2.4);
          lit(pen, () => {
            lay(pen, shipGlow, 24, -24, 0.9);
            lay(pen, shipGlow, -28, -20, 0.5);
          });
        }));
      }
      // It's there when the light isn't. When the light comes round there's nothing.
      const there = during(t, 138, 176, 7) * (1 - 0.94 * found);
      if (there > 0) fade(pen, there * 0.8, () => at(pen, mix(120, 196, ease(138, 178, t)), 146 + sin(t * 0.6) * 1.6, sin(t * 0.5) * 0.025, 1.22, () => stranger(pen, blend(sea, "#dfeef0", 0.2))));

      along(pen, bank, -t * 4, 84, fog * 0.6);
      // The beam, going away from you, across, towards you and back.
      lit(pen, () => {
        for (const side of [1, -1]) {
          const long = away * side;
          const near = towards * side;
          if (Math.abs(long) < 0.03) continue;
          fade(pen, night * (0.34 + fog * 0.66) * (0.45 + 0.55 * Math.abs(long)), () => at(pen, LAMP, HEIGHT + 1, 0.1 * near, 1, () => {
            pen.scale(long * 1.05, 0.62 + 0.9 * max(0, near) + 0.3 * Math.abs(near));
            lay(pen, beamPlate);
          }));
        }
        // Looking straight at you.
        const facing = max(0, Math.abs(towards) - 0.9) * 10;
        lay(pen, eye, LAMP, HEIGHT + 1, facing * facing * 0.7 * night);
        if (!part) lay(pen, lampGlow, LAMP, HEIGHT + 1, 0.9 * night);
      });
      swell(pen, blend(sea, "#04090d", 0.12), `rgb(210 232 240 / ${0.12 + dawn * 0.2})`, SEA + 12, 1.4, 17, 0.8, t);
    }
    if (part !== "back") {
      lay(pen, tower);
      // With a title behind it, what the lamp does to the air is in front of that too.
      if (part) lit(pen, () => lay(pen, lampGlow, LAMP, HEIGHT + 1, 0.9 * night));
      disc(pen, blend("#fff6d6", "#e9dfc4", dawn), LAMP, HEIGHT + 1, 3.6, 5);
      // He goes up at dusk and comes down when it's done. The windows say where he is.
      const climb = track([0, 0], [6, 0], [30, 3], [172, 3], [196, 0])(t);
      for (const [index, y] of [112, 95, 78].entries()) {
        const here = max(0, 1 - Math.abs(climb - index) * 1.4);
        bar(pen, blend("#101c24", "#ffd27a", max(here, 0)), LAMP - 2, y, 3.6, 5.6, 1.8);
        lit(pen, () => lay(pen, shipGlow, LAMP, y + 3, here * 0.7));
      }
      bar(pen, blend("#101c24", "#ffd27a", night), LAMP + 30, 113, 7, 7, 0.6);
      lit(pen, () => lay(pen, shipGlow, LAMP + 33, 117, night * 0.8));
      // Chalk, on the wall by the door.
      const count = ships.filter(({ from }) => t > from + 14).length;
      pen.save();
      pen.globalAlpha = 0.85;
      for (let index = 0; index < count; index++) line(pen, "#e8ede6", 0.8, `M${LAMP - 5.4 + index * 2.5} 119.4v-5`);
      if (t > 150) line(pen, "#e8ede6", 0.8, `M${LAMP - 7} 118.6l${12 * ease(150, 151, t)} ${-3.4 * ease(150, 151, t)}`);
      pen.restore();
      along(pen, wisps, t * 9, 104, fog * 0.75);
      swell(pen, blend(sea, "#04090d", 0.3), `rgb(220 238 244 / ${0.2 + dawn * 0.3})`, SEA + 27, 3, 24, 1, t);
      swell(pen, blend(sea, "#04090d", 0.46), `rgb(220 238 244 / ${0.16 + dawn * 0.2})`, SEA + 42, 4.4, 33, 1.15, t);
      along(pen, wisps, -t * 14, 138, fog * 0.55);
      swell(pen, blend(sea, "#04090d", 0.62), null, SEA + 57, 6, 46, 1.3, t);
    }
  };
};

/** Where the light finds the room, each time one of the two beams comes round to it. */
const passes = (t: number, { picture }: Room) => [0, PI].flatMap((off) => {
  const turn = (t / ROUND) * TAU + off;
  const towards = sin(turn);
  if (towards < 0.1) return [];
  return { x: picture.left + picture.width * (LAMP / ACROSS + (cos(turn) / towards) * 0.42), much: towards ** 0.6 * (1 - ease(184, 212, t)) * (1 - thick(t) * 0.45) };
});
export const reach = (): Reach => ({
  rims: (t, room) => passes(t, room).map(({ x, much }) => ({ x, wide: room.picture.width * 0.11, much, ink: [255, 233, 176], casts: true })),
  wall(pen, t, room) {
    const { width, height } = room;
    for (const { x, much } of passes(t, room)) at(pen, x, height * 0.42, 0, 1, () => {
      const wide = max(90, width * 0.13);
      pen.scale(wide / 100, height / 130);
      const pool = pen.createRadialGradient(0, 0, 0, 0, 0, 100);
      pool.addColorStop(0, `rgb(255 233 176 / ${0.4 * much})`);
      pool.addColorStop(0.5, `rgb(255 226 160 / ${0.14 * much})`);
      pool.addColorStop(1, "rgb(255 226 160 / 0)");
      pen.fillStyle = pool;
      pen.fillRect(-100, -100, 200, 200);
    });
  },
});
