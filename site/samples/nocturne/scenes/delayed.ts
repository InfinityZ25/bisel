/* A train through a storm. The train stays where it is and everything else is on its way past. */
import { at, bar, blend, cut, disc, draw, ease, line, max, min, mix, PI, seeded, sin, TAU, type Pen } from "../posters/press.js";
import { ACROSS, along, chance, clouds, DOWN, during, fade, glow, inks, lay, lit, plate, track, wash, type MakeScene, type Reach } from "./kit.js";

const RAIL = 158;
/** How far it has gone. It waits at the platform, gets up speed, and runs down again at the end. */
const gone = (() => {
  const speed = track([0, 0], [37, 0], [58, 150], [118, 190], [128, 120], [166, 130], [176, 170], [204, 90], [219, 0]);
  const steps = [0];
  for (let index = 1; index <= 2300; index++) steps.push(steps[index - 1] + speed(index / 10) / 10);
  return (seconds: number) => {
    const at = Math.max(0, min(2299, seconds * 10));
    return mix(steps[at | 0], steps[(at | 0) + 1], at % 1);
  };
})();
const strikes = [84.2, 97.4, 112.6, 129.2, 141.4, 153.8];
const flashOf = (seconds: number) => strikes.reduce((most, when) => Math.max(most, seconds < when ? 0 : ease(0, 0.07, seconds - when) * Math.exp(-(seconds - when) * 3.4)), 0);

const high = inks([0, "#0b1830"], [78, "#091225"], [124, "#0a1023"], [172, "#17244a"], [198, "#4e6396"], [220, "#86a9cc"]);
const low = inks([0, "#27466f"], [78, "#1b3355"], [124, "#25304f"], [172, "#5b5078"], [198, "#f0a477"], [220, "#ffe0b0"]);
const far = inks([0, "#142a49"], [124, "#111f38"], [172, "#2b2c4d"], [198, "#7c6280"], [220, "#8d8fa6"]);
const near = inks([0, "#0c1c33"], [124, "#0a1526"], [172, "#161c33"], [198, "#3b3650"], [220, "#4c5a66"]);
const ground = inks([0, "#081223"], [124, "#070d1b"], [172, "#0c1122"], [198, "#1d1f30"], [220, "#26343a"]);
const rain = track([0, 0.6], [60, 0.7], [86, 1], [160, 1], [190, 0.25], [200, 0]);

/** Two people in a window. They start as far apart as the seat lets them. */
function couple(pen: Pen, t: number) {
  const closer = track([0, 0], [92, 0.1], [116, 0.5], [150, 0.7], [186, 1])(t);
  const ink = "#1a1420";
  const asleep = ease(180, 188, t);
  const sway = sin(t * 2.3) * 0.25;
  // Her, on the left, with her hair up.
  at(pen, mix(5.4, 9.2, closer) + sway, 17, asleep * 0.12, 1, () => {
    draw(pen, ink, "M-5 0C-5-6-3-8 0-8C3-8 5-6 5 0Z");
    at(pen, 0, -8, asleep * 0.35, 1, () => {
      disc(pen, ink, 0.4, -3, 2.7, 3.1);
      disc(pen, ink, -1.7, -5.8, 1.6);
    });
  });
  // Him, behind a newspaper until the lights go.
  at(pen, mix(20.4, 16, closer) - sway, 17, 0, 1, () => {
    draw(pen, ink, "M-5.6 0C-5.6-7-3-8.6 0-8.6C3-8.6 5.6-7 5.6 0Z");
    disc(pen, ink, -0.3, -11.6, 2.8, 3.2);
    draw(pen, ink, "M-3.6-13C-3.6-16 3-16 3.2-13L5-12.6H-4.6Z");
    fade(pen, 1 - ease(96, 98, t), () => cut(pen, "#e9dfc8", [[-8.6, -9], [-4, -8], [-4, -1], [-8.6, -2]]));
  });
  // A flask, and two cups from the second chapter on.
  bar(pen, "#8a4a2a", 12, 14.6, 2, 2.6, 0.5);
  if (t > 110) bar(pen, "#e9dfc8", 14.6, 15.8, 1.3, 1.3, 0.3);
}

export const make: MakeScene = (scale) => {
  const warm = glow(scale, "#ffc766", 60);
  const cold = glow(scale, "#9fc3ff", 120);
  const sun = glow(scale, "#ffc27a", 120, 4);
  const [over, under] = [clouds(scale, "#38557f", [700, 110], 46, 3, 52), clouds(scale, "#0b1628", [620, 100], 40, 8, 60)];
  // What a row of windows throws on the ground: brightest at the wall, gone before it gets to you.
  const spill = plate(Math.min(scale, 1.5), [-26, 0, 200, 46], (pen) => {
    for (let index = 0; index < 5; index++) {
      const x = 25 + index * 30;
      cut(pen, "rgb(255 190 88 / 0.8)", [[x, 0], [x + 21, 0], [x + 10, 46], [x - 26, 46]]);
    }
    pen.globalCompositeOperation = "destination-in";
    const down = pen.createLinearGradient(0, 0, 0, 46);
    down.addColorStop(0, "rgb(0 0 0 / 0.6)");
    down.addColorStop(1, "transparent");
    pen.fillStyle = down;
    pen.fillRect(-26, 0, 200, 46);
  });
  const drops = (count: number, long: number, thin: number, much: number, seed: number) =>
    plate(scale, [0, 0, 200, 200], (pen) => {
      const next = seeded(seed);
      for (let index = 0; index < count; index++) {
        const [x, y, size] = [next() * 200, next() * 200, long * (0.6 + next() * 0.8)];
        for (const up of [0, -200]) bar(pen, `rgb(190 214 245 / ${(much * (0.5 + next() * 0.5)).toFixed(2)})`, x, y + up, thin, size, thin / 2);
      }
    });
  const [fine, heavy] = [drops(90, 13, 0.42, 0.34, 2), drops(34, 24, 0.7, 0.42, 6)];

  const carriage = plate(scale * 1.7, [-2, -4, 196, 56], (pen) => {
    bar(pen, "#0b1524", 0, 40, 192, 6, 2);
    for (const x of [16, 34, 146, 164]) {
      disc(pen, "#050a13", x + 6, 45, 5.6);
      disc(pen, "#2a3a52", x + 6, 45, 2.2);
    }
    draw(pen, "#1d3a5c", "M4 40V7C4 2 8 0 14 0H178C184 0 188 2 188 7V40Z");
    draw(pen, "#2d5480", "M4 10V7C4 2 8 0 14 0H178C184 0 188 2 188 7V10C188 4 184 3 178 3H14C8 3 4 4 4 10Z");
    bar(pen, "#142b47", 4, 33, 184, 7);
    bar(pen, "#d8432f", 4, 30.4, 184, 2);
    bar(pen, "#142b47", 7, 6, 11, 32, 1);
    bar(pen, "#142b47", 174, 6, 11, 32, 1);
    bar(pen, "#ffcf74", 9, 9, 7, 10, 1);
    bar(pen, "#ffcf74", 176, 9, 7, 10, 1);
    // Cut right through, so that what's inside can be drawn first.
    pen.globalCompositeOperation = "destination-out";
    for (let index = 0; index < 5; index++) bar(pen, "#000", 23 + index * 30, 7.5, 25.6, 18.6, 2.6);
  });
  const inside = (pen: Pen, x: number, y: number, seed: number, t: number) => {
    for (let index = 0; index < 5; index++) {
      const middle = seed === 1 && index === 2;
      const dark = !middle && chance(seed * 10 + index) < 0.24;
      at(pen, x + 23 + index * 30, y + 7.5, 0, 1, () => {
        bar(pen, dark ? "#1b2536" : middle ? "#ffd98a" : "#f5bd5c", -1, -1, 28, 21);
        if (middle) return couple(pen, t);
        if (dark) return;
        bar(pen, "#e09d42", -1, 15, 28, 5);
        const [who, seat] = [chance(seed * 7 + index, 4), 5 + chance(seed + index, 9) * 14];
        if (who > 0.42) {
          draw(pen, "#54301f", `M${seat - 5} 20C${seat - 5} 10 ${seat + 5} 10 ${seat + 5} 20Z`);
          disc(pen, "#54301f", seat + sin(t * 1.1 + index) * 0.3, 8, 2.9, 3.3);
        }
      });
    }
  };

  const ridge = (pen: Pen, ink: string, moved: number, base: number, tall: number, seed: number, wide: number) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(-4, DOWN);
    for (let x = -4; x <= ACROSS + 8; x += 8) {
      const place = (x + moved) / wide;
      pen.lineTo(x, base - tall * (0.5 + 0.3 * sin(place + seed) + 0.2 * sin(place * 2.3 + seed * 2) + 0.07 * sin(place * 6.1)));
    }
    pen.lineTo(ACROSS + 8, DOWN);
    pen.fill();
  };

  const station = (pen: Pen, x: number, t: number) => {
    // The roof, the lamps and somebody who has only come to wave.
    bar(pen, "#0a1526", x - 260, 52, 640, 7);
    bar(pen, "#173153", x - 260, 50, 640, 2.4);
    for (let index = -2; index < 4; index++) {
      const post = x + index * 116 + 34;
      if (post < -60 || post > ACROSS + 60) continue;
      bar(pen, "#0a1526", post - 2, 56, 4, 104);
      cut(pen, "#0a1526", [[post, 76], [post - 16, 59], [post + 16, 59]]);
      lit(pen, () => lay(pen, warm, post + 40, 70, 0.75));
      bar(pen, "#ffe7b0", post + 34, 66, 12, 3, 1.5);
      line(pen, "#0a1526", 1, `M${post + 40} 59V66`);
    }
    const [clock, minute] = [x + 250, t / 60 + 50];
    disc(pen, "#0a1526", clock, 78, 13);
    disc(pen, "#fff3d6", clock, 78, 11.2);
    line(pen, "#0a1526", 0.8, `M${clock} 59V66`);
    for (const [angle, long, thin] of [[(23 + minute / 60) / 12, 5.6, 1.5], [minute / 60, 8.8, 1]]) line(pen, "#1a1420", thin, `M${clock} 78L${clock + sin(angle * TAU) * long} ${78 - Math.cos(angle * TAU) * long}`);
  };

  return (pen, t, part) => {
    const moved = gone(t);
    const flash = flashOf(t);
    const storm = track([60, 0.2], [84, 1], [160, 1], [192, 0])(t);
    const valley = during(t, 126, 167, 5);
    const dawn = ease(176, 214, t);
    const speed = min(1, (gone(t + 0.1) - gone(t)) / 15);
    // Closer, for the part that isn't about the weather; and up, for the part that's about how far it is down.
    const near2 = ease(98, 106, t) * (1 - ease(119, 125, t)) + 0.5 * ease(176, 184, t) * (1 - ease(196, 204, t));
    const zoom = 1 + near2 * 1.35;
    const [jolt, sway] = [sin(t * 21) * 0.18 * speed + sin(t * 5.3) * 0.3 * speed, sin(t * 1.7) * 0.2 * speed];

    pen.save();
    pen.translate(mix(0, 200, min(1, near2 * 2)) - 0, 100);
    pen.scale(zoom, zoom);
    pen.translate(-mix(0, 117, min(1, near2 * 2)), -mix(100, 122, min(1, near2 * 2)) - valley * 44);

    if (part !== "front") {
      wash(pen, [[0, high(t)], [1, low(t)]], 0, 150);
      fade(pen, dawn, () => {
        lay(pen, sun, 286, 100 - dawn * 26, 0.85);
        disc(pen, "#fff4d8", 286, 100 - dawn * 26, 10);
      });
      along(pen, over, moved * 0.02 + t * 2, 6, 0.5 * storm + 0.18);
      along(pen, under, moved * 0.035 + t * 3, -18, storm);
      if (flash > 0.01) {
        // It lights the clouds from inside, and only that part of the sky.
        const [when, which] = strikes.map((one, index) => [one, index]).findLast(([one]) => t >= one)!;
        const x = 60 + chance(which, 3) * 280;
        lit(pen, () => lay(pen, cold, x, 46, flash * 0.95));
        if (t - when < 0.24) {
          const bolt = new Path2D();
          let [across, down] = [x, 20];
          bolt.moveTo(across, down);
          for (let step = 0; step < 8; step++) bolt.lineTo((across += (chance(step + which * 9) - 0.5) * 22), (down += 12));
          fade(pen, 1 - (t - when) / 0.24, () => line(pen, "#eaf2ff", 1.1, bolt));
        }
      }
      ridge(pen, blend(far(t), "#4d6d9e", flash * 0.6), moved * 0.03, 132 + dawn * 20, 58, 1, 90);
      ridge(pen, blend(near(t), "#38557f", flash * 0.4), moved * 0.1, 146, 30, 4, 60);
      // Other people's kitchens, a long way off.
      for (let index = Math.floor((moved * 0.1) / 30); index < (moved * 0.1 + ACROSS) / 30; index++) if (chance(index, 5) > 0.55) bar(pen, "#ffce7a", index * 30 - moved * 0.1 + chance(index, 8) * 20, 135 + chance(index, 2) * 9, 1.4, 1.4);
      // At the end of it there's the sea.
      fade(pen, ease(180, 196, t), () => {
        bar(pen, blend("#565b78", "#7fa6bd", dawn), -10, 94, 420, 70);
        for (let index = 0; index < 13; index++) bar(pen, "#fff0cf", 286 - (3 + index * 1.7) * (0.6 + 0.4 * sin(t * 2 + index * 1.7)), 95 + index * 1.5, (6 + index * 3.4) * (0.6 + 0.4 * sin(t * 2 + index * 1.7)), 0.8, 0.4);
      });
      if (moved < 700) fade(pen, 1, () => station(pen, 60 - moved, t));

      // The bank it runs on, and under the arches a long way down.
      const floor = mix(RAIL + 2, DOWN + 70, valley);
      if (valley > 0.01) {
        wash(pen, [[0, blend(near(t), low(t), 0.25)], [1, blend(ground(t), "#2b4a78", 0.35)]], 146, DOWN + 50);
        lit(pen, () => {
          for (let index = 0; index < 11; index++) bar(pen, "rgb(140 180 235 / 0.22)", 170 + sin(t + index * 2) * 6 - index * 9, 214 + index * 2.8, 70 + index * 18, 0.9);
        });
        const from = -((moved * 0.55) % 54);
        fade(pen, ease(0.2, 0.8, valley), () => {
          for (let x = from - 54; x < ACROSS + 54; x += 54) {
            bar(pen, blend("#0b1322", "#41577c", flash * 0.5), x - 5, RAIL + 4, 10, 100);
            bar(pen, blend("#1c2d49", "#6c86b0", flash * 0.5), x - 5, RAIL + 4, 1.6, 100);
          }
          pen.fillStyle = "#0b1322";
          pen.beginPath();
          pen.moveTo(from - 60, RAIL);
          for (let x = from - 54; x < ACROSS + 54; x += 54) {
            pen.lineTo(x + 5, RAIL + 30);
            pen.arc(x + 27, RAIL + 30, 22, PI, 0);
          }
          pen.lineTo(ACROSS + 60, RAIL);
          pen.fill();
        });
      }
      bar(pen, ground(t), -10, floor, 420, 90);
      bar(pen, "#0c1626", -10, RAIL + 1, 420, 3.6);
      bar(pen, blend("#3b5275", "#ffd9a0", dawn * 0.8), -10, RAIL, 420, 0.9);
      if (moved < 700) {
        bar(pen, "#1b2f4c", -200 - moved, RAIL + 7, 720, 40);
        bar(pen, "#e8dcc0", -200 - moved, RAIL + 7, 720, 1.4);
      }

      lit(pen, () => lay(pen, warm, 116, RAIL - 34, 0.5 * (1 - dawn)));
      for (const [index, x] of [-172, 20, 212, 404].entries()) {
        const down = RAIL - 49 + jolt * (index % 2 ? 1 : 0.7);
        inside(pen, x + sway, down, index, t);
        lay(pen, carriage, x + sway, down);
        bar(pen, "#0b1524", x + 188 + sway, down + 8, 6, 30);
      }
      // What the windows throw on the ground.
      lit(pen, () => {
        for (const x of [-172, 20, 212, 404]) lay(pen, spill, x, RAIL + 5, (1 - dawn) * (1 - valley) * 0.5);
      });
      if (flash > 0.02) fade(pen, flash * 0.16, () => bar(pen, "#cfe0ff", 0, 0, ACROSS, DOWN));
      fade(pen, rain(t), () => {
        pen.save();
        pen.transform(1, 0, -0.2 - speed * 0.5, 1, 60, 0);
        for (let x = -((t * speed * 160) % 200) - 200; x < ACROSS + 300; x += 200) for (let y = ((t * 330) % 200) - 200; y < DOWN + 60; y += 200) lay(pen, fine, x, y);
        pen.restore();
      });
    }
    if (part !== "back") {
      // Poles and long grass, close enough to touch.
      if (moved > 260) {
        const step = 230;
        for (let index = Math.floor((moved * 1.5) / step) - 1; index <= (moved * 1.5 + ACROSS) / step + 1; index++) {
          const x = index * step - moved * 1.5;
          if (index * step < 760) continue;
          fade(pen, 1 - valley, () => {
            bar(pen, "#040912", x, 22, 4.4, 180);
            bar(pen, "#040912", x - 13, 31, 30, 3);
            bar(pen, "#040912", x - 9, 41, 22, 2.6);
          });
        }
        const wires = new Path2D();
        for (let index = Math.floor((moved * 1.5) / step) - 1; index <= (moved * 1.5 + ACROSS) / step + 1; index++) {
          if (index * step < 760) continue;
          const x = index * step - moved * 1.5;
          for (const [off, down] of [[-12, 30], [15, 30], [-8, 40]]) {
            wires.moveTo(x + off, down);
            wires.quadraticCurveTo(x + off + step / 2, down + 26, x + off + step, down);
          }
        }
        fade(pen, (1 - valley) * 0.8, () => line(pen, "#040912", 0.7, wires));
      }
      if (moved > 420) {
        pen.fillStyle = "#040a14";
        pen.beginPath();
        pen.moveTo(-6, DOWN + 6);
        for (let x = -6; x <= ACROSS + 8; x += 5) {
          const place = Math.round((x + moved * 1.9) / 5);
          pen.lineTo(place * 5 - moved * 1.9, DOWN + valley * 90 - 4 - 10 * chance(place) * (0.6 + 0.4 * sin(place * 0.07)) * min(1, (moved - 420) / 400));
        }
        pen.lineTo(ACROSS + 8, DOWN + 6);
        if (valley < 0.6) pen.fill();
      }
      fade(pen, rain(t), () => {
        pen.save();
        pen.transform(1, 0, -0.24 - speed * 0.56, 1, 70, 0);
        for (let x = -((t * speed * 260) % 200) - 200; x < ACROSS + 300; x += 200) for (let y = ((t * 460) % 200) - 200; y < DOWN; y += 200) lay(pen, heavy, x, y);
        pen.restore();
      });
    }
    pen.restore();
  };
};

/** Its windows go over the seats as they do over the ground, one after the other, for as long as it's going anywhere. */
export const reach = (): Reach => {
  const windows = (pen: Pen, t: number, width: number, top: number, tall: number, much: number) => {
    const each = max(150, width * 0.17);
    const from = -((gone(t) * width * 0.0021) % each);
    const down = pen.createLinearGradient(0, top, 0, top + tall);
    down.addColorStop(0, `rgb(255 196 104 / ${much})`);
    down.addColorStop(1, "rgb(255 170 80 / 0)");
    for (let x = from - each; x < width + each; x += each) cut(pen, down, [[x, top], [x + each * 0.62, top], [x + each * 0.34, top + tall], [x - each * 0.34, top + tall]]);
  };
  const bright = (t: number) => ease(44, 62, t) * (1 - ease(196, 214, t)) * (1 - 0.8 * during(t, 126, 167, 5));
  return {
    rims: (t, { width }) => [{ x: width / 2, wide: width, much: flashOf(t) * 0.55, ink: [186, 212, 255] }],
    wall: (pen, t, { width, picture }) => windows(pen, t, width, picture.top + picture.height * 0.62, picture.height * 0.5, 0.2 * bright(t)),
    over(pen, t, { width, height, rows }) {
      // Only on what's there to be lit.
      pen.globalCompositeOperation = "source-atop";
      windows(pen, t, width, rows, (height - rows) * 0.9, 0.3 * bright(t));
      pen.globalCompositeOperation = "source-over";
    },
  };
};
