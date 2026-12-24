/* A window, a cat, and the house across the street, from six in the evening until the sun gets round to it. */
import { at, bar, blend, cut, disc, draw, ease, line, mix, PI, sin, type Pen } from "../posters/press.js";
import { along, chance, clouds, during, fade, glow, inks, lay, lit, track, wash, type MakeScene, type Reach } from "./kit.js";

const high = inks([0, "#3a3f78"], [36, "#1d2450"], [84, "#0e1330"], [160, "#0b1028"], [182, "#3b3f78"], [200, "#7d9ed0"], [210, "#8fb8e0"]);
const low = inks([0, "#f08a5a"], [30, "#a4536a"], [84, "#1f2a55"], [160, "#1a2349"], [182, "#e58c78"], [200, "#ffd59a"], [210, "#ffe9bf"]);
const towers = inks([0, "#4a3560"], [40, "#1b1c40"], [160, "#11142e"], [184, "#6a4f74"], [210, "#8b86a8"]);
const brick = inks([0, "#6b3c46"], [40, "#2c2138"], [84, "#1b1830"], [160, "#161429"], [186, "#6d4550"], [210, "#b0705c"]);
const wall = inks([0, "#2b1c26"], [40, "#150f18"], [160, "#0c0a12"], [190, "#2f1f28"], [210, "#6e4a40"]);

/** Who lives opposite: when their light is on, and what they do with it. Three floors of four. */
type Neighbour = { on: [from: number, to: number][]; ink: string; what: (pen: Pen, t: number) => void };
const person = (pen: Pen, ink: string, x: number, tall = 17, wide = 5.4) => {
  draw(pen, ink, `M${x - wide} 26V${26 - tall + 9}C${x - wide} ${26 - tall + 4} ${x + wide} ${26 - tall + 4} ${x + wide} ${26 - tall + 9}V26Z`);
  disc(pen, ink, x, 26 - tall + 1, 3.2, 3.7);
};
const dark = "#3a1f22";
const neighbours: Neighbour[] = [
  { on: [[6, 108]], ink: "#ffcf7d", what: (pen, t) => { // A trumpet, badly, then less badly.
    const blow = sin(t * 5) * 0.5;
    person(pen, dark, 14, 18);
    line(pen, "#c98a2b", 1.5, `M17 ${9 + blow}H27`);
    cut(pen, "#c98a2b", [[26, 9 + blow], [31, 5.6 + blow], [31, 12.4 + blow]]);
    line(pen, dark, 2.4, `M17 15L22 ${10 + blow}`);
  } },
  { on: [[20, 78]], ink: "#ffe0a1", what: (pen, t) => { // Soup for two.
    person(pen, dark, 9, 14 + sin(t * 1.6) * 0.5);
    person(pen, dark, 28, 14 + sin(t * 1.3 + 1) * 0.5);
    bar(pen, "#8a4a35", 4, 20, 30, 2.4);
    for (const x of [13, 24]) draw(pen, "#fff3da", `M${x - 3} 17H${x + 3}C${x + 3} 20 ${x - 3} 20 ${x - 3} 17Z`);
    line(pen, "rgb(255 255 255 / 0.5)", 0.7, `M13 15q${sin(t * 2) * 2}-3 0-6M24 15q${sin(t * 2 + 1) * 2}-3 0-6`);
    line(pen, "#8a4a35", 0.7, "M18.5-1V3");
    draw(pen, "#d8562f", "M14 7C14 3 23 3 23 7Z");
  } },
  { on: [[84, 170]], ink: "#7fa7e8", what: (pen, t) => { // Asleep in front of it.
    const flicker = 0.55 + 0.3 * chance(Math.floor(t * 2.5)) + 0.1 * sin(t * 7);
    fade(pen, 1 - flicker, () => bar(pen, "#16203f", 0, 0, 38, 28));
    draw(pen, "#0e1530", "M2 28V17C2 12 20 12 20 17V28Z");
    at(pen, 11, 15, 0.35 + sin(t * 0.9) * 0.05, 1, () => disc(pen, "#0e1530", 0, -3, 3.4, 3.8));
    bar(pen, "#0e1530", 30, 12, 2.6, 11, 1);
  } },
  { on: [[52, 122], [186, 210]], ink: "#ffd9b0", what: (pen, t) => { // The man with the plant. He tells it things.
    draw(pen, "#8a4a35", "M24 26V20H33V26Z");
    for (const [index, lean] of [-0.7, -0.25, 0.2, 0.65].entries()) at(pen, 28.5, 20, lean + sin(t * 0.8 + index) * 0.05, 1, () => draw(pen, "#3f7a4a", "M0 0C-3-5-3-11 0-15C3-11 3-5 0 0Z"));
    person(pen, dark, 11 + sin(t * 0.4) * 1.5, 18);
    line(pen, dark, 2.4, `M${13 + sin(t * 0.4) * 1.5} 14L20 ${11 + sin(t * 1.2)}`);
  } },
  { on: [[92, 128]], ink: "#ffb3a0", what: (pen, t) => { // Dancing, because nobody can see.
    const beat = t * 4.4;
    at(pen, 19 + sin(beat * 0.5) * 7, 0, sin(beat * 0.5) * 0.14, 1, () => {
      person(pen, dark, 0, 18 + Math.abs(sin(beat)) * 1.4, 4.4);
      line(pen, dark, 2.2, `M-3 13L${-9 - sin(beat) * 2} ${5 - Math.abs(sin(beat)) * 3}M3 13L${9 - sin(beat) * 2} ${5 - Math.abs(sin(beat + 0.6)) * 3}`);
    });
  } },
  { on: [[118, 176]], ink: "#e8c98d", what: (pen, t) => { // A torch, under the covers, with a book.
    bar(pen, "#141330", 0, 0, 38, 28);
    lit(pen, () => disc(pen, `rgb(255 205 120 / ${0.5 + sin(t * 1.4) * 0.04})`, 20, 19, 12, 9));
    draw(pen, "#4a3a66", "M4 28C6 17 14 11 21 11C29 11 34 18 36 28Z");
    lit(pen, () => disc(pen, "rgb(255 205 120 / 0.55)", 20, 21, 9, 6));
  } },
];

export const make: MakeScene = (scale) => {
  const warm = glow(scale, "#ffc070", 46);
  const moonlight = glow(scale, "#dfe8ff", 70, 4);
  const sun = glow(scale, "#ffd9a0", 190, 8);
  const cloud = clouds(scale, "#8a6a90", [640, 60], 22, 12, 40);
  const frame = (pen: Pen, t: number) => {
    // The room is only ever as light as what comes in.
    const ink = wall(t);
    bar(pen, ink, -10, -10, 36, 220);
    bar(pen, ink, 376, -10, 40, 220);
    bar(pen, ink, -10, -10, 420, 21);
    const wood = blend(ink, "#e9d9c4", 0.12 + ease(180, 206, t) * 0.5);
    const edge = blend(ink, "#e9d9c4", 0.3 + ease(180, 206, t) * 0.5);
    bar(pen, wood, 20, 6, 362, 6);
    bar(pen, wood, 20, 6, 7, 168);
    bar(pen, wood, 375, 6, 7, 168);
    bar(pen, wood, 197, 8, 6, 166);
    bar(pen, edge, 27, 12, 1, 160);
    bar(pen, edge, 203, 12, 1, 160);
    bar(pen, ink, -10, 171, 420, 40);
    bar(pen, wood, 8, 170, 386, 7, 1);
    bar(pen, edge, 8, 170, 386, 1);
    bar(pen, blend(ink, "#000000", 0.35), 12, 177, 378, 3);
  };

  /** Sitting, lying down, or somewhere between: a cat has every one of them. */
  const cat = (pen: Pen, t: number) => {
    const down = track([0, 0], [126, 0], [132, 1], [188, 1], [193, 0], [210, 0])(t);
    const ink = blend("#0a0810", "#3a2620", ease(186, 208, t) * 0.7);
    // It follows whatever is worth following.
    const look = track([0, 0], [10, -5], [24, -5], [30, 4], [56, 4], [62, -6], [84, -2], [96, 5], [122, 0], [192, 0], [198, -7], [210, -7])(t);
    at(pen, 312, 171, 0, 1.28, () => {
      const breath = sin(t * 1.5) * 0.4;
      const [wide, tall] = [mix(12.5, 21, down), mix(31, 14, down) + breath];
      draw(pen, ink, `M${-wide} 0C${-wide - 3} ${-tall * 0.55} ${-wide * 0.55} ${-tall} ${mix(0, 5, down)} ${-tall}C${wide * 0.6} ${-tall} ${wide + 3} ${-tall * 0.55} ${wide} 0Z`);
      const swish = sin(t * 1.3) * 5 + sin(t * 3.1) * 2;
      line(pen, ink, 4.2, down > 0.5 ? `M${wide - 3}-2.4C${wide + 9} -2 ${wide + 8} 3 ${wide + 1} 2C${wide - 10} 1.4 ${wide - 20} 1 ${wide - 26} 0` : `M10-3C21-2 23 7 ${19 + swish * 0.4} 16C${17 + swish * 0.7} 22 ${19 + swish} 27 ${23 + swish} 26`);
      at(pen, mix(look * 0.5, -13, down), mix(-33, -11, down) + breath, mix(look * 0.02, -0.12, down), 1, () => {
        draw(pen, ink, `M-8.6 1C-9.4-7-8.8-12-7.4-15L-2.6-10.4H2.6L7.4-15C8.8-12 9.4-7 8.6 1C6 7-6 7-8.6 1Z`);
        if (down < 0.3) line(pen, blend(ink, "#ffffff", 0.12), 0.4, `M-2 1L-14 ${-1 + look * 0.1}M-2 2L-13 4M2 1L14 ${-1 - look * 0.1}M2 2L13 4`);
      });
      // The light from the street, along its back.
      fade(pen, 0.4, () => line(pen, blend("#ffb36a", "#ffe3b0", ease(186, 206, t)), 0.6, `M${-wide - 1.4} ${-tall * 0.4}C${-wide * 0.95} ${-tall * 0.8} ${-wide * 0.55} ${-tall} ${mix(-3, 2, down)} ${-tall - 0.2}`));
    });
  };

  return (pen, t, part) => {
    const dawn = ease(178, 208, t);
    if (part !== "front") {
      wash(pen, [[0, high(t)], [1, low(t)]], 0, 176);
      for (let index = 0; index < 46; index++) fade(pen, during(t, 50 + chance(index, 3) * 30, 178, 12) * (0.5 + 0.4 * sin(t * 2 + index)), () => disc(pen, "#eef2ff", 30 + chance(index) * 340, 14 + chance(index, 7) * 74, 0.35 + chance(index, 5) * 0.45));
      along(pen, cloud, t * 1.6, 22, 0.32 + 0.3 * (1 - ease(20, 60, t)) + dawn * 0.3);
      // The moon goes over from one side to the other, taking its time.
      const over = (t - 60) / 120;
      if (over > 0 && over < 1) {
        const [x, y] = [mix(214, 372, over), 92 - sin(over * PI) * 66];
        lit(pen, () => lay(pen, moonlight, x, y, 0.6));
        disc(pen, "#f3efdc", x, y, 10);
        disc(pen, "#dcd6c0", x - 3, y - 2, 2.4);
        disc(pen, "#dcd6c0", x + 3.4, y + 3, 1.7);
      }
      const up = ease(184, 210, t);
      if (up > 0) {
        lay(pen, sun, 262, 132 - up * 40, up);
        disc(pen, "#fff6dc", 262, 132 - up * 40, 11);
      }
    }
    if (part !== "back") {
      // The far end of town, and who's still up there.
      const far = towers(t);
      const roofs = [[196, 84, 20], [214, 62, 17], [230, 96, 26], [255, 78, 15], [269, 104, 24], [292, 58, 19], [310, 88, 22], [331, 72, 16], [346, 100, 32]];
      for (const [x, y, wide] of roofs) bar(pen, blend(far, low(t), 0.36), x, y, wide, 120);
      line(pen, blend(far, low(t), 0.36), 1, "M222 62V46M301 58V50");
      fade(pen, 0.5 + 0.5 * sin(t * 3), () => disc(pen, "#ff5c4a", 222, 45, 1));
      for (const [x, y, wide] of [[204, 118, 34], [240, 128, 22], [264, 122, 40], [306, 116, 28], [336, 126, 44]]) bar(pen, far, x, y, wide, 70);
      for (const [index, [x, y, wide]] of [...roofs, [204, 118, 34], [264, 122, 40], [306, 116, 28], [336, 126, 44]].entries())
        for (let row = 0; y + 5 + row * 7 < 158; row++) for (let column = 0; 3 + column * 5 < wide - 3; column++) {
          const [who, off] = [index * 97 + row * 13 + column, chance(index * 97 + row * 13 + column, 4)];
          const wake = 4 + chance(who, 2) * 70;
          const sleep = 60 + off * 110;
          if (chance(who, 9) < 0.42 || t < wake || (t > sleep && t < 178 + off * 24)) continue;
          if (chance(who, 11) < ease(190, 208, t)) continue;
          pen.fillStyle = chance(who, 6) > 0.86 ? "#9fc1ff" : "#ffcb75";
          pen.fillRect(x + 3 + column * 5, y + 5 + row * 7, 2.2, 3);
        }
      // Somebody going somewhere.
      const plane = (t % 70) / 34;
      if (plane < 1 && t > 40 && t < 180) {
        disc(pen, "#f3efdc", mix(380, 190, plane), 30 + plane * 10, 0.6);
        fade(pen, sin(t * 6) > 0.4 ? 1 : 0.1, () => disc(pen, "#ff5c4a", mix(380, 190, plane) + 2, 30 + plane * 10, 0.7));
      }

      // Opposite.
      const house = brick(t);
      bar(pen, house, 20, 19, 158, 160);
      bar(pen, blend(house, "#000000", 0.25), 170, 19, 8, 160);
      bar(pen, blend(house, low(t), 0.3), 16, 15, 166, 5, 1);
      for (let row = 0; row < 3; row++) bar(pen, blend(house, "#000000", 0.18), 20, 64 + row * 46, 158, 1.4);
      line(pen, blend(house, "#000000", 0.35), 1.2, "M150 15V4H156V15");
      const homes = [[0, 1], [2, 3], [4, 5]];
      for (const [row, two] of homes.entries()) for (const [column, who] of two.entries()) {
        const { on, ink, what } = neighbours[who];
        const [x, y] = [column ? 104 : 42, 26 + row * 46];
        const bright = on.reduce((most, [from, to]) => Math.max(most, ease(from, from + 0.3, t) * (1 - ease(to, to + 0.3, t))), 0);
        bar(pen, blend(house, "#000000", 0.4), x - 2, y - 2, 42, 32, 1);
        bar(pen, blend(blend(house, "#0a0c1e", 0.7), low(t), dawn * 0.5), x, y, 38, 28);
        lit(pen, () => lay(pen, warm, x + 19, y + 14, 0.4 * bright * (1 - dawn)));
        if (bright > 0) fade(pen, bright, () => {
          pen.save();
          pen.beginPath();
          pen.rect(x, y, 38, 28);
          pen.clip();
          bar(pen, ink, x, y, 38, 28);
          at(pen, x, y, 0, 1, () => what(pen, t));
          pen.restore();
        });
        bar(pen, blend(house, "#e9d9c4", 0.24), x + 18.3, y, 1.4, 28);
        bar(pen, blend(house, "#e9d9c4", 0.24), x - 3, y + 28, 44, 2);
      }
      frame(pen, t);
      // A curtain, breathing.
      const breeze = sin(t * 0.7) * 3 + sin(t * 1.9) * 1.2;
      const cloth = blend(wall(t), "#d98a5a", 0.22 + dawn * 0.3);
      draw(pen, cloth, `M352 4H392V186C${380 + breeze} 178 ${366 + breeze * 1.6} 188 ${352 + breeze * 2} 180C${360 + breeze} 120 354 60 352 4Z`);
      for (const x of [361, 370, 379]) line(pen, blend(cloth, "#000000", 0.2), 0.8, `M${x} 6C${x + 1} 60 ${x + 3 + breeze * 0.6} 120 ${x + breeze} 180`);
      // Something green that has been here longer than the cat.
      draw(pen, blend(wall(t), "#c5653c", 0.3 + dawn * 0.4), "M187 171L184 153H210L207 171Z");
      for (const [index, lean] of [-1, -0.62, -0.28, 0.06, 0.4, 0.8].entries()) at(pen, 197, 154, lean + sin(t * 0.6 + index) * 0.03, 1, () => {
        const long = 24 + chance(index, 3) * 16;
        draw(pen, blend(wall(t), "#4d8a55", 0.34 + dawn * 0.4), `M0 0C-6 ${-long * 0.4} -4 ${-long * 0.8} 0 ${-long}C5 ${-long * 0.8} 6 ${-long * 0.4} 0 0Z`);
      });
      cat(pen, t);
      // The sun comes in as far as it can.
      if (dawn > 0) lit(pen, () => fade(pen, dawn * 0.34, () => {
        cut(pen, "#ffcf8a", [[30, 170], [194, 170], [120, 210], [-60, 210]]);
        cut(pen, "#ffcf8a", [[206, 170], [370, 170], [310, 210], [140, 210]]);
      }));
      for (let index = 0; index < 18; index++) fade(pen, dawn * (0.4 + 0.4 * sin(t + index * 2)), () => disc(pen, "#ffe9c0", (chance(index) * 300 + t * 3) % 380, 90 + chance(index, 4) * 90 + sin(t * 0.6 + index) * 6, 0.7));
    }
  };
};

/** The moon goes over the seats as it goes over the town, and at the end of the night the morning comes in and gets as far as you. */
export const reach = (): Reach => ({
  rims(t, { picture }) {
    const over = (t - 60) / 120;
    return over > 0 && over < 1 ? [{ x: picture.left + (picture.width * mix(214, 372, over)) / 400, wide: picture.width * 0.16, much: 0.5 * sin(over * PI), ink: [176, 196, 246] }] : [];
  },
  wall(pen, t, { width, height, picture }) {
    const dawn = ease(184, 209, t);
    if (!dawn) return;
    const up = pen.createLinearGradient(0, height, 0, mix(height, picture.top * 0.4, dawn));
    up.addColorStop(0, `rgb(255 176 104 / ${0.42 * dawn})`);
    up.addColorStop(1, "rgb(255 176 104 / 0)");
    pen.fillStyle = up;
    pen.fillRect(0, 0, width, height);
  },
  over(pen, t, { width, height, rows, picture }) {
    const dawn = ease(184, 209, t);
    if (!dawn) return;
    const [top, tall] = [rows, height - rows];
    const reached = mix(0.1, 1, dawn) * tall;
    const light = pen.createLinearGradient(0, top, 0, top + reached);
    light.addColorStop(0, `rgb(255 206 140 / ${0.5 * dawn})`);
    light.addColorStop(0.7, `rgb(255 190 118 / ${0.3 * dawn})`);
    light.addColorStop(1, "rgb(255 190 118 / 0)");
    pen.globalCompositeOperation = "source-atop";
    // Two panes of it, and the bar between them.
    const from = picture.left + picture.width * 0.5;
    for (const side of [-1, 1]) {
      const [near, far] = [from + side * width * 0.016, from + side * picture.width * 0.4];
      cut(pen, light, [[near, top], [far, top], [far - width * 0.16, top + reached], [near - width * 0.1, top + reached]]);
    }
    pen.globalCompositeOperation = "source-over";
  },
});
