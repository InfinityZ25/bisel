/* A bay at the lowest tide of the year, from above, and then from below. */
import { at, bar, blend, cos, cut, disc, draw, ease, line, max, min, mix, seeded, sin, TAU, type Pen } from "../posters/press.js";
import { ACROSS, along, chance, clouds, DOWN, during, fade, glow, inks, lay, lit, plate, track, wash, type MakeScene, type Reach, type Room } from "./kit.js";

const SEA = 96;
/** How far down we've gone, in units. The surface leaves by the top. */
const sunk = track([0, 0], [92, 0], [106, 200], [128, 236], [184, 236], [197, 0], [230, 0]);
const high = inks([0, "#06141f"], [150, "#071824"], [206, "#0e2a3c"], [230, "#2a4c62"]);
const low = inks([0, "#12384a"], [150, "#15404f"], [206, "#285668"], [230, "#c89a86"]);
/** Where the boat is, from the left. She rows in, waits, and rows home. */
const boatAt = track([0, 60], [44, 214], [196, 214], [230, 330]);
const rowing = (t: number) => (1 - ease(40, 46, t)) + ease(202, 208, t);
/** How deep the lamp is under the boat. */
const rope = track([0, 0], [80, 0], [92, 24], [116, 262], [172, 262], [180, 300], [190, 262], [204, 0], [230, 0]);

const boat = (pen: Pen, t: number, aboard: number) => {
  const stroke = t * 1.9;
  const pull = sin(stroke) * rowing(t);
  const hull = "#050d13";
  draw(pen, "#0c1a22", "M-36-6C-20-1 22-1 40-9L38-6C26 1-24 2-36-6Z");
  // Her, leaning into it.
  at(pen, 3, -4, pull * 0.26 + during(t, 78, 200, 3) * 0.34, 1, () => {
    draw(pen, hull, "M-8 1C-9-13-6-20 0-20C6-20 8-13 7 1Z");
    disc(pen, hull, 0.6, -24.4, 4.5, 5);
    draw(pen, "#b5482f", "M-4.4-26C-4.6-32 5-32 5.4-26.4L-4.8-24.6Z");
    line(pen, hull, 3, `M2-15L${13 + pull * 3}-9`);
  });
  if (rowing(t) > 0.02) at(pen, 14, -9, -0.34 + pull * 0.42, 1, () => {
    line(pen, "#0c1a22", 1.7, "M-12-4L32 13");
    draw(pen, "#0c1a22", "M30 11L41 14L40 17.6L29 14.6Z");
  });
  line(pen, hull, 1.3, "M-29-5V-24C-29-27-25-27-24-25");
  if (aboard > 0) {
    line(pen, hull, 0.8, "M-24-25V-21");
    fade(pen, aboard, () => {
      bar(pen, hull, -27, -21, 6, 1.4, 0.6);
      bar(pen, "#ffc266", -26.4, -20, 4.8, 6.4, 1.6);
      bar(pen, hull, -27, -13.8, 6, 1.4, 0.6);
    });
  }
  draw(pen, hull, "M-37-7C-22-1 22-1 41-10C36 7-28 9-37-7Z");
  line(pen, "rgb(214 232 226 / 0.34)", 0.7, "M-37-7C-22-1 22-1 41-10");
};

/** It is a good deal bigger than the picture. Drawn as the lights along it, because that's all anybody has seen. */
const thick = (share: number) => (share < 0.3 ? sin((share / 0.3) * Math.PI * 0.5) ** 0.72 : mix(1, 0.1, ease(0.26, 1.02, share)));
const beat = (share: number, t: number) => sin(t * 0.7 + share * 4) * 9 * share ** 1.6;
const back = (x: number, t: number) => -46 * thick(x / 460) + beat(x / 460, t);
const belly = (x: number, t: number) => 43 * thick(x / 460) + beat(x / 460, t);
function whale(pen: Pen, t: number, near: number, seen: number, spot: (ink: string, x: number, y: number, size: number, much: number) => void) {
  const body = new Path2D();
  for (let x = 0; x <= 460; x += 10) body.lineTo(x, back(x, t));
  const flick = beat(1, t) + sin(t * 0.7 + 4.6) * 9;
  body.bezierCurveTo(488, -8 + flick, 500, -34 + flick, 548, -44 + flick * 1.3);
  body.bezierCurveTo(520, -16 + flick * 1.2, 520, 14 + flick * 1.2, 546, 38 + flick * 1.3);
  body.bezierCurveTo(500, 30 + flick, 488, 8 + flick, 460, belly(460, t));
  for (let x = 450; x >= 0; x -= 10) body.lineTo(x, belly(x, t));
  body.closePath();
  pen.fillStyle = blend("#04141c", "#174650", near * 0.5);
  pen.fill(body);
  // Where the lamp reaches it, it has a side.
  pen.save();
  pen.clip(body);
  const shine = pen.createLinearGradient(0, -50, 0, 34);
  shine.addColorStop(0, `rgb(120 190 186 / ${0.34 * near + 0.05})`);
  shine.addColorStop(1, "transparent");
  pen.fillStyle = shine;
  pen.fillRect(-10, -60, 560, 100);
  for (let index = 0; index < 13; index++) {
    const pleat = new Path2D();
    for (let x = 14; x < 196 - index * 6; x += 12) pleat.lineTo(x, belly(x, t) - 3 - index * 4.2 * sin(min(1, x / (200 - index * 6)) * Math.PI) ** 0.8);
    line(pen, `rgb(150 214 206 / ${0.16 * near + 0.03})`, 0.8, pleat);
  }
  pen.restore();
  at(pen, 150, 30, 0.6 + sin(t * 0.7) * 0.16, 1, () => draw(pen, blend("#051922", "#1d525a", near * 0.4), "M-14-6C10-10 60 14 92 48C56 44 6 30-18 12Z"));
  line(pen, `rgb(170 226 214 / ${0.2 * near + 0.06})`, 1, "M4 8C24 16 52 14 74 2");
  // The lights along it: a map of somewhere.
  for (let index = 0; index < 96; index++) {
    const x = 14 + chance(index, 2) * 440;
    const across = chance(index, 5);
    const y = mix(back(x, t) + 4, belly(x, t) * 0.4, across ** 1.4);
    const wave = 0.5 + 0.5 * sin(t * 1.6 - x * 0.028 + chance(index, 8));
    spot("#8ff5dc", x, y, 0.5 + chance(index, 9) * 1.1, (0.25 + 0.75 * wave) * (1 - (across > 0.8 ? 0.4 : 0)));
  }
  for (let index = 0; index < 34; index++) spot("#c8fff0", 26 + index * 12.8, back(26 + index * 12.6, t) + 2.6, 0.9, 0.35 + 0.65 * (0.5 + 0.5 * sin(t * 1.6 - index * 0.36)));
  // And the eye. It opens when it's ready.
  at(pen, 88, 3, -0.08, 1, () => {
    disc(pen, "#03090c", 0, 0, 14, 11.4);
    const open = max(0.03, seen);
    pen.save();
    pen.beginPath();
    pen.ellipse(0, 0, 11.6, 9.4 * open, 0, 0, TAU);
    pen.clip();
    disc(pen, "#e9b95a", 0, 0, 12, 12);
    disc(pen, "#b8742c", 0, 0, 12, 12);
    disc(pen, "#f0c867", 0, 0.6, 9.4, 9.4);
    const look = [sin(t * 0.5) * 1.6 - 2, -1.6 + sin(t * 0.33)];
    disc(pen, "#04090c", look[0], look[1], 5.4, 5.8);
    // What it's looking at is in it.
    disc(pen, "#fff2c4", look[0] + 1.8, look[1] - 2.2, 1.7);
    pen.fillStyle = "rgb(3 9 12 / 0.5)";
    pen.fillRect(-14, -13, 28, 6);
    pen.restore();
    line(pen, `rgb(160 214 204 / ${0.2 + near * 0.3})`, 0.9, "M-15-3C-9-13 9-13 15-2M-13 6C-7 12 8 12 14 5");
  });
}

/** Where its nose is, as it goes by. */
const swimAt = (t: number) => mix(460, -330, ease(126, 190, t) * 0.5 + ((t - 126) / 64) * 0.5);

export const make: MakeScene = (scale) => {
  const [halo, lampLight, deepLight, breath] = [glow(scale, "#cfe6e0", 120, 10), glow(scale, "#ffb95e", 34), glow(scale, "#ffc873", 150, 2), glow(scale, "#dff3f2", 40)];
  const sparkles = new Map(["#8ff5dc", "#c8fff0", "#ffd98a", "#5fd8c8"].map((ink) => [ink, glow(Math.max(scale, 2), ink, 6, 0.3)]));
  const mist = clouds(scale, "#7fa6ae", [640, 50], 22, 4, 46);
  const stars = plate(scale, [0, 0, ACROSS, SEA], (pen) => {
    const next = seeded(8);
    for (let index = 0; index < 190; index++) disc(pen, next() > 0.8 ? "#ffe9c9" : "#dfeeff", next() * ACROSS, next() ** 1.4 * SEA, 0.2 + next() ** 3 * 0.9);
  });
  const spot = (pen: Pen) => (ink: string, x: number, y: number, size: number, much: number) => {
    const one = sparkles.get(ink)!;
    fade(pen, much, () => pen.drawImage(one.image, x - size * 4, y - size * 4, size * 8, size * 8));
  };

  return (pen, t, part) => {
    const down = sunk(t);
    const dawn = ease(204, 230, t);
    const lamp = rope(t);
    const surface = SEA - down;
    const x = boatAt(t);
    const bob = sin(t * 1.1) * 1.3;
    if (part !== "front" && surface > -DOWN) {
      pen.save();
      pen.translate(0, -down);
      wash(pen, [[0, high(t)], [1, low(t)]], 0, SEA);
      lay(pen, stars, 0, 0, 1 - dawn);
      const moon = [136 - t * 0.12, 40 + t * 0.03];
      lay(pen, halo, moon[0], moon[1], 0.62 * (1 - dawn * 0.6));
      disc(pen, "#f2ecd6", moon[0], moon[1], 21);
      for (const [off, up, size] of [[-6, -5, 4.6], [7, 3, 3.4], [-2, 8, 2.6], [9, -8, 1.8]]) disc(pen, "#e0d8bd", moon[0] + off, moon[1] + up, size);
      along(pen, mist, t * 1.3, SEA - 34, 0.4);
      // Land, or what's left of it at this distance.
      draw(pen, blend(high(t), low(t), 0.4), `M260 ${SEA}C280 ${SEA - 9} 300 ${SEA - 7} 318 ${SEA - 13}C340 ${SEA - 17} 368 ${SEA - 8} 410 ${SEA - 11}V${SEA}Z`);
      wash(pen, [[0, blend(low(t), "#04141c", 0.35)], [0.4, blend("#0a2a36", "#4a6a78", dawn * 0.7)], [1, blend("#041019", "#1c3b4a", dawn * 0.6)]], SEA, SEA + 130);
      // The moon's own road, a plank at a time.
      for (let index = 0; index < 34; index++) {
        const deep = index / 33;
        const y = SEA + 1.4 + deep ** 1.5 * 100;
        const wide = (5 + deep * 46) * (0.35 + 0.65 * Math.abs(sin(t * 0.9 + index * 1.9))) * (0.6 + 0.4 * chance(index, 3));
        fade(pen, (0.85 - deep * 0.45) * (1 - dawn * 0.5), () => bar(pen, "#efe8cf", moon[0] - wide + sin(t * 0.7 + index) * (2 + deep * 10), y, wide * 2, 0.7 + deep * 1.7, 1));
      }
      for (let index = 0; index < 40; index++) {
        const y = SEA + 4 + chance(index, 6) ** 1.6 * 98;
        const wide = 5 + ((y - SEA) / 100) * 26;
        fade(pen, 0.1 + 0.1 * sin(t * 1.4 + index * 2), () => bar(pen, blend("#9fd0d2", "#ffd2b0", dawn), ((chance(index) * 460 + t * (1 + (y - SEA) * 0.03)) % 460) - 30, y, wide, 0.8, 0.4));
      }
      const wet = SEA + 34;
      // A lamp on the water, as well as over it.
      const aboard = 1 - ease(80, 82, t) + ease(203, 205, t);
      lit(pen, () => {
        for (let index = 0; index < 8; index++) fade(pen, 0.34 * aboard, () => bar(pen, "#ff9f43", x - 26 - (3 + index) + sin(t * 2.2 + index * 1.4) * 2, wet + 5 + index * 4, 6 + index * 2, 1.2, 0.6));
        lay(pen, lampLight, x - 24, wet - 17 + bob, 0.9 * aboard);
        lay(pen, lampLight, x - 24, wet + 14, 0.8 * (1 - aboard) * (1 - ease(84, 100, t)));
        // On the way home there's another light, under hers.
        const home = ease(204, 212, t);
        for (let index = 0; index < 46; index++) spot(pen)("#8ff5dc", x - 60 + chance(index, 1) * 150, wet + 13 + chance(index, 2) * 26, 0.5 + chance(index, 3), home * (0.2 + 0.8 * (0.5 + 0.5 * sin(t * 1.7 - index * 0.4))) * 0.8);
      });
      // It comes up to breathe. Once.
      const rise = during(t, 197, 207, 2.4);
      if (rise > 0) {
        draw(pen, "#06131b", `M286 ${SEA + 17}C300 ${SEA + 17 - rise * 13} 344 ${SEA + 17 - rise * 15} 384 ${SEA + 17}Z`);
        const blow = ease(198, 200, t) * (1 - ease(200.5, 206, t));
        for (let index = 0; index < 22; index++) {
          const up = ((index * 0.37 + (t - 198) * 0.5) % 1) * ease(198, 199.6, t);
          at(pen, 306 + sin(index * 5) * 13 * up ** 1.4, SEA + 6 - up * 50, 0, 0.12 + up * 0.34, () => lay(pen, breath, 0, 0, blow * 0.42 * (1 - up * 0.6)));
        }
      }
      fade(pen, 0.4, () => disc(pen, "#02080c", x, wet + 4, 42, 3.4));
      at(pen, x, wet + bob, sin(t * 0.85) * 0.03, 1, () => boat(pen, t, aboard));
      pen.restore();
    }
    if (down > 0) {
      // Under it. What it comes to look at, and it, are in front of a title.
      const top = max(0, surface + 106);
      const deep = ease(60, 236, down);
      const [behind, before] = [part !== "front", part !== "back"];
      if (behind) {
        wash(pen, [[0, blend("#1a5563", "#06222c", deep)], [0.55, blend("#0a2f3a", "#031218", deep)], [1, "#01070a"]], top - 6, DOWN + 10);
        if (top > 0) {
          const skin = new Path2D();
          for (let place = -6; place <= ACROSS + 6; place += 8) skin.lineTo(place, top - 5 + sin(place * 0.06 + t) * 1.6);
          line(pen, "rgb(214 240 232 / 0.6)", 1.2, skin);
        }
        lit(pen, () => {
          for (let index = 0; index < 6; index++) {
            const from = 60 + index * 34 + sin(t * 0.3 + index) * 12;
            fade(pen, (1 - deep * 0.72) * (0.05 + 0.03 * sin(t * 0.8 + index * 2)), () => cut(pen, "#bfeee0", [[from, top - 6], [from + 12 + index * 2, top - 6], [from + 80 + index * 10, DOWN + 10], [from + 34, DOWN + 10]]));
          }
        });
      }
      const lampY = SEA + 40 + lamp - down;
      const near = during(t, 132, 186, 8);
      const swim = swimAt(t);
      const tug = during(t, 170, 184, 2) * sin(t * 9) * 3;
      const here = boatAt(t) - 24 + sin(t * 0.6) * 4 + tug;
      // Small ones, who go the moment it comes.
      const gone = ease(124, 132, t) - ease(186, 196, t);
      if (behind) for (let index = 0; index < 34; index++) {
        const around = t * (0.5 + chance(index) * 0.25) + index * 2.4;
        const [fx, fy] = [here + cos(around) * (46 + chance(index, 2) * 70) * (1 + gone * 4), lampY + 8 + sin(around * 1.3) * (22 + chance(index, 3) * 30)];
        const way = -Math.sign(sin(around)) || 1;
        fade(pen, ease(100, 112, t) * (1 - gone * 0.8) * 0.8, () => at(pen, fx, fy, 0, way * (0.7 + chance(index, 5) * 0.5), () => draw(pen, blend("#0d3a44", "#ffcf8a", 0.34), "M-5 0C-2-2.4 3-2.2 5 0C3 2.2-2 2.4-5 0ZM-4.4 0L-8-2.4V2.4Z")));
      }
      if (before) {
        if (t > 124 && t < 192) at(pen, swim, 96 + sin(t * 0.4) * 5, -0.03 + sin(t * 0.35) * 0.02, 1, () => whale(pen, t, near * 0.8, ease(144, 147, t) * (1 - 0.94 * max(during(t, 152.2, 152.7, 0.2), during(t, 161, 161.5, 0.2))), spot(pen)));
        line(pen, "#1c3a40", 0.8, `M${here - tug} ${max(-4, surface + 30)}Q${here + sin(t) * 3} ${lampY * 0.5} ${here} ${lampY - 6}`);
        lit(pen, () => {
          lay(pen, deepLight, here, lampY, 0.62);
          lay(pen, lampLight, here, lampY, 1);
        });
        bar(pen, "#0a1416", here - 3.4, lampY - 5.4, 6.8, 1.6, 0.6);
        bar(pen, "#ffe0a0", here - 2.7, lampY - 4, 5.4, 7, 1.8);
        bar(pen, "#0a1416", here - 3.4, lampY + 2.8, 6.8, 1.6, 0.6);
        for (let index = 0; index < 60; index++) {
          const [px, py] = [(chance(index) * 420 + sin(t * 0.3 + index) * 10 + t * 1.2) % 420 - 10, (((chance(index, 2) * 260 - t * (1.4 + chance(index, 7) * 2) - down * 0.9) % 230) + 230) % 230 - 14];
          if (py < top) continue;
          const reach = max(0, 1 - Math.hypot(px - here, py - lampY) / 130);
          fade(pen, 0.16 + reach * 0.7, () => disc(pen, reach > 0.2 ? "#ffe2b0" : "#8fc9c4", px, py, 0.4 + chance(index, 4) * 0.6));
        }
      }
    }
    if (part !== "back" && surface > -DOWN) {
      // The swell right in front of you.
      const front = 1 - ease(0, 60, down);
      for (const [y, tall, long, speed, colour] of [[168, 3.4, 52, 0.7, "#06202b"], [186, 5, 74, 0.9, "#03131b"]] as const) {
        const crest = new Path2D();
        for (let place = -8; place <= ACROSS + 8; place += 8) crest.lineTo(place, y - down + tall * sin(place / long + t * speed) + tall * 0.4 * sin(place / (long * 0.4) - t * speed));
        fade(pen, 0.34 * front, () => line(pen, blend("#a8d6d2", "#ffd2b0", dawn), 0.8, crest));
        crest.lineTo(ACROSS + 8, y - down + 60);
        crest.lineTo(-8, y - down + 60);
        fade(pen, 0.92 * front, () => {
          pen.fillStyle = blend(colour, "#21414f", dawn * 0.6);
          pen.fill(crest);
        });
      }
    }
  };
};

/** The lights along it don't stop at the edge of the picture. */
export const reach = (): Reach => {
  const [near, far] = [glow(2, "#8ff5dc", 6, 0.6), glow(2, "#5fd8c8", 6, 0.3)];
  const sparks = (pen: Pen, t: number, { width, picture }: Room, [top, tall]: [number, number], size: number, seed: number) => {
    const much = during(t, 124, 193, 7);
    if (much <= 0) return;
    const [scale, nose] = [picture.width / ACROSS, swimAt(t)];
    for (let index = 0; index < 34; index++) {
      const x = ((((chance(index, seed) * 1.2 * width - t * (9 + chance(index, seed + 2) * 16)) % (width * 1.2)) + width * 1.2) % (width * 1.2)) - width * 0.1;
      const y = top + tall * chance(index, seed + 1) + sin(t * 0.5 + index * 1.7) * 12;
      // Only as far as it is long.
      const along = (x - picture.left) / scale - nose;
      const here = ease(-90, 40, along) * (1 - ease(430, 620, along));
      const radius = size * (0.6 + chance(index, seed + 3));
      fade(pen, much * here * (0.3 + 0.7 * (0.5 + 0.5 * sin(t * 1.3 - index * 0.9))), () => pen.drawImage((index % 3 ? near : far).image, x - radius, y - radius, radius * 2, radius * 2));
    }
  };
  return {
    rims: (t, { picture }) => [{ x: picture.left + (swimAt(t) + 90) * (picture.width / ACROSS), wide: picture.width * 0.3, much: 0.5 * during(t, 126, 190, 6), ink: [120, 226, 206] }],
    wall: (pen, t, room) => sparks(pen, t, room, [0, room.height * 0.8], 26, 3),
    over: (pen, t, room) => sparks(pen, t, room, [room.rows + 8, (room.height - room.rows) * 0.5], 11, 9),
  };
};
