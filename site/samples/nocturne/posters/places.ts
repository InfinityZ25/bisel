/* Out on loan: the ones that are somewhere. */
import { abs, at, bar, blend, cos, credit, cut, disc, draw, ease, floor, ground, letters, line, mix, PI, seeded, sin, TAU, type Poster } from "./press.js";

/** An island with somebody's thumb all over it. */
export const surveyor: Poster = (pen, t) => {
  ground(pen, "#f1ecde");
  pen.save();
  pen.beginPath();
  pen.ellipse(100, 146, 77, 104, 0, 0, TAU);
  pen.clip();
  const next = seeded(23);
  pen.strokeStyle = "#1c3f86";
  pen.lineCap = "round";
  for (let index = 0; index < 27; index++) {
    const radius = 5 + index * 5.7;
    // The rings lean and open towards the bottom, the way a finger's do.
    const ring = new Path2D();
    let pressed = false;
    let left = 14 + next() * 40;
    for (let step = 0; step <= 150; step++) {
      const angle = (step / 150) * TAU + 1.2;
      const wave = 1 + 0.055 * sin(angle * 3 + index * 0.21) + 0.03 * sin(angle * 5 - index * 0.35);
      const [x, y] = [100 + cos(angle) * radius * 0.86 * wave + sin(index * 0.24) * 5, 124 + sin(angle) * radius * (sin(angle) > 0 ? 1.34 + index * 0.012 : 1.04) * wave];
      left -= 1;
      if (left < 0 && step < 144) {
        pressed = false;
        left = 14 + next() * 46;
        continue;
      }
      if (pressed) ring.lineTo(x, y);
      else ring.moveTo(x, y);
      pressed = true;
    }
    pen.lineWidth = 2.5 + sin(index * 1.7 - t * 2.4) * 0.5;
    pen.stroke(ring);
  }
  pen.restore();
  for (const [x, y, height] of [[131, 108, "120"], [58, 176, "80"], [118, 209, "40"]] as const) {
    bar(pen, "#f1ecde", x - 3, y - 6.6, 16, 9, 2);
    letters(pen, "#1c3f86", height, x - 1, y, 6.6, { weight: 560, track: 0 });
  }
  line(pen, "#141a2a", 1.8, "M100 126V88");
  const blow = sin(t * 3) * 2.4;
  draw(pen, "#e23c2a", `M100 88C108 ${84 + blow} 114 ${93 - blow} 125 ${89 + blow}V104C114 ${108 - blow} 108 ${99 + blow} 100 103Z`);
  disc(pen, "#141a2a", 100, 126, 2.6);
  letters(pen, "#1c3f86", "The Surveyor", 100, 280, 27, { align: "center" });
};

/** Look down, count, and look again. */
export const landing: Poster = (pen, t) => {
  ground(pen, "#f0792b");
  const [round, count, shrink] = [15, 92, 0.9655];
  const turn = TAU / round;
  const spin = t * 0.1;
  const far = (index: number) => 285 * shrink ** index;
  at(pen, 104, 116, spin, 1, () => {
    for (let index = -24; index < count; index++) {
      const [outer, inner, from, to] = [far(index), far(index + round), index * turn, (index + 1) * turn + 0.012];
      const deep = index / count;
      const step = blend(blend("#ffa04c", "#d1402a", ease(0, 0.34, deep)), "#1c0a14", ease(0.12, 0.68, deep) * 0.94);
      const shade = blend("#a92a1d", "#1c0a14", ease(0.06, 0.3, deep));
      const wedge = (start: number, end: number, fill: string) => {
        pen.fillStyle = fill;
        pen.beginPath();
        for (const [angle, radius] of [[start, outer], [end, outer], [end, inner], [start, inner]]) pen.lineTo(cos(angle) * radius, sin(angle) * radius);
        pen.fill();
      };
      wedge(from, to, step);
      // Each step throws a shadow on the next one down.
      wedge(from, from + turn * 0.42, blend(step, shade, 0.13 * (1 - deep)));
      wedge(from, from + turn * 0.09, blend(step, shade, mix(0.2, 0.5, ease(0.12, 0.24, deep)) * (1 - deep)));
    }
    const rail = new Path2D();
    for (let index = 28; index < count; index += 0.25) rail.lineTo(cos(index * turn) * far(index), sin(index * turn) * far(index));
    line(pen, "#ffe4b8", 1.9, rail);
    disc(pen, "#ffe4b8", cos(28 * turn) * far(28), sin(28 * turn) * far(28), 4.2);
    disc(pen, "#ffd66b", 0, 0, 7);
    // Somebody on the eleventh, going the other way.
    at(pen, cos(24.4 * turn) * far(24.8), sin(24.4 * turn) * far(24.8), -spin, 1, () => {
      disc(pen, "rgb(20 4 12 / 0.5)", 4, 5, 9, 5);
      disc(pen, "#fff3dc", 0, 0, 7.4, 5.4);
      disc(pen, "#20101a", 0, 0, 4);
    });
  });
  letters(pen, "#2a0b18", "The\nEleventh\nLanding", 13, 237, 26);
};

/** It has been snowing since the title. */
export const snowed: Poster = (pen, t) => {
  ground(pen, "#f5f4ef");
  draw(pen, "#e4e6e6", "M-400 262C-260 234-120 272-10 252C40 228 84 246 122 240C160 234 186 214 220 222C310 238 440 208 600 236V320H-400Z");
  bar(pen, "#b9402c", 66, 214, 25, 40);
  for (let row = 0; row < 5; row++) for (const x of [0, 1, 2]) bar(pen, "#8f2c1f", 66 + x * 10 - (row % 2 ? 5 : 0) + (x === 0 && row % 2 ? 5 : 0), 220 + row * 6.4, x === 0 && row % 2 ? 4 : 9, 0.9);
  bar(pen, "#8f2c1f", 63, 210, 31, 6, 1);
  draw(pen, "#f5f4ef", "M62 211C64 203 74 206 80 203C88 201 95 205 95 211Z");
  const smoke = Array.from({ length: 30 }, (_, index) => `${index ? "L" : "M"}${(78 + sin(index * 0.42 - t * 1.6) * (1 + index * 0.34) + index * 0.8).toFixed(1)} ${200 - index * 4.4}`).join("");
  line(pen, "#8c9296", 1.5, smoke);
  // The aerial, and a visitor.
  line(pen, "#2b2f33", 1.5, "M143 246V196M130 202H156M133 209H153");
  at(pen, 151, 197.6, 0, 1, () => {
    draw(pen, "#2b2f33", "M-7 0C-6-7 2-10 6-6L11-5L6-3C5 2-2 4-7 0L-13-3Z");
    line(pen, "#2b2f33", 0.9, "M-1 1V4.6M2 1V4.6");
  });
  draw(pen, "#fcfbf8", "M-400 244C-270 264-120 246-10 256C30 238 62 256 104 250C150 244 176 234 220 242C330 254 450 232 600 248V320H-400Z");
  line(pen, "#2f6d8f", 3.4, "M176 262L184 214");
  line(pen, "#2f6d8f", 3.4, "M178 211L191 213");
  draw(pen, "#fcfbf8", "M160 262C170 254 184 256 196 262V290H160Z");
  const next = seeded(3);
  for (let index = 0; index < (t ? 46 : 0); index++) disc(pen, "#dfe2e3", (next() * 200 + sin(t + index) * 8 + 200) % 200, (next() * 300 + t * (14 + next() * 16)) % 300, 0.8 + next() * 1.4);
  letters(pen, "#23272b", "Snowed In,\nAgain", 13, 34, 24);
};

/** What grows there grows a long way from a tap. */
export const garden: Poster = (pen, t) => {
  ground(pen, "#0e2f2a");
  const next = seeded(14);
  for (let index = 0; index < 60; index++) disc(pen, "#d9d2ad", next() * 200, next() * 220, 0.3 + next() * 0.65);
  for (let index = 0; index < 90; index++) disc(pen, "#d9d2ad", index % 2 ? 200 + next() * 220 : -next() * 220, next() * 300, 0.3 + next() * 0.65);
  disc(pen, "#dcd7c8", 100, 372, 158);
  pen.save();
  pen.beginPath();
  pen.arc(100, 372, 158, 0, TAU);
  pen.clip();
  disc(pen, "#c4beac", 60, 396, 158);
  for (const [x, y, size] of [[48, 262, 15], [152, 270, 21], [108, 291, 9]]) {
    disc(pen, "#a9a28f", x, y, size, size * 0.42);
    disc(pen, "#dcd7c8", x, y + size * 0.12, size, size * 0.36);
  }
  pen.restore();
  disc(pen, "#8f8874", 99, 222, 19, 6.4);
  disc(pen, "#4a4335", 99, 223.4, 15, 4.4);
  const sway = sin(t * 0.9) * 6;
  line(pen, "#7fbf6a", 3.6, `M99 223C98 184 ${70 + sway * 0.4} 164 ${78 + sway * 0.6} 134C${86 + sway} 98 ${128 + sway} 92 ${138 + sway} 118`);
  const leaf = (x: number, y: number, turn: number, size: number) => at(pen, x, y, turn, size, () => {
    draw(pen, "#7fbf6a", "M0 0C6-15 22-19 38-13C32 3 14 9 0 0Z");
    draw(pen, "#5a9c52", "M0 0C14 1 28-4 38-13C32 3 14 9 0 0Z");
  });
  leaf(92, 183, -0.25, 1);
  leaf(83, 168, PI + 0.55, 0.92);
  leaf(75 + sway * 0.5, 148, PI + 0.8, 0.76);
  leaf(80 + sway * 0.6, 128, -0.35, 0.7);
  // The fruit.
  at(pen, 138 + sway, 138, sway * 0.014, 1.1, () => {
    draw(pen, "#7fbf6a", "M-7-17C-3-23 3-23 7-17C3-14-3-14-7-17Z");
    disc(pen, "#2d7fc4", 0, 0, 18);
    pen.save();
    pen.beginPath();
    pen.arc(0, 0, 18, 0, TAU);
    pen.clip();
    pen.translate(((t * 3) % 60) - 0, 0);
    for (const off of [0, -60]) draw(pen, "#78b56a", `M${-14 + off}-12C${-4 + off}-16 ${4 + off}-8 ${-1 + off}-1C${-6 + off} 4 ${-15 + off} 0 ${-14 + off}-12ZM${3 + off} 3C${11 + off} 0 ${16 + off} 6 ${11 + off} 13C${4 + off} 16 ${0 + off} 9 ${3 + off} 3Z`);
    pen.translate(-((t * 3) % 60), 0);
    line(pen, "#f7f5ea", 2.4, "M-17-4C-8-8-2-2 7-6");
    line(pen, "#f7f5ea", 2.4, "M-9 9C-2 6 3 12 13 8");
    disc(pen, "rgb(4 24 34 / 0.32)", -9, 6, 21);
    pen.restore();
  });
  letters(pen, "#efe9d3", "Nobody\nWaters\nthe Moon", 13, 33, 24);
};

/** The black notes are let by the floor. */
export const floors: Poster = (pen, t) => {
  ground(pen, "#f0e7d1");
  disc(pen, "#e4562d", 142, 82, 21);
  const white = 200 / 7;
  for (let index = -7; index < 15; index++) bar(pen, "#8f846c", index * white - 0.5, -10, 1, 330);
  const next = seeded(40);
  for (const [index, note] of [1, 2, 4, 5, 6].entries()) {
    const [x, wide, top] = [note * white - 9.4, 18.8, 124];
    // Somebody plays, and the lights go on with it.
    const beat = t * 2.4;
    const down = t && floor(beat * 1.5 + index * 2.3) % 5 === index ? 3 : 0;
    bar(pen, "#141216", x, top + down, wide, 200, [2.4, 2.4, 0, 0]);
    bar(pen, "#3d3940", x + 2, top + down + 2, 1, 200);
    if (index === 2) line(pen, "#141216", 1.4, `M${x + 9.4} ${top + down}V${top + down - 17}`);
    for (let row = 0; row < 19; row++) for (let column = 0; column < 3; column++) {
      const lit = next();
      if (lit < 0.42 || (down && lit < 0.75)) bar(pen, index === 3 && row === 7 && column === 1 ? "#e4562d" : "#ffce52", x + 3.7 + column * 4.3, top + 8 + down + row * 9, 2.8, 4.6);
    }
  }
  letters(pen, "#141216", "Eighty-\nEight\nFloors", 13, 34, 31);
};

/** Ten of them stand still. */
export const birches: Poster = (pen, t) => {
  ground(pen, "#121512");
  bar(pen, "#26302a", -400, 202, 1000, 140);
  const next = seeded(66);
  // Somebody in a red coat, only ever between two trees.
  const walk = 132 + 9 * sin(t * 0.5);
  at(pen, walk, 206, 0, 1.25, () => {
    draw(pen, "#d8321f", "M0-34C8-34 11-26 11-18L15 8H-15L-11-18C-11-26-8-34 0-34Z");
    disc(pen, "#f1ddc3", 0.6, -21, 5, 6);
    draw(pen, "#1a0d0b", "M-5-22C-5-29 6-30 5.6-21C2-25-2-25-5-22Z");
    line(pen, "#121512", 3, "M-5 8V18M5 8V18");
  });
  const trees = [[-3, 15], [21, 9], [38, 17], [64, 8], [80, 12], [103, 20], [146, 22], [174, 9], [187, 14], [58, 5], [97, 4]];
  // The wood goes on past the edges of the sheet, and nobody has counted that.
  const beyond = seeded(12);
  const others = Array.from({ length: 22 }, (_, index) => [index % 2 ? 214 + index * 9.4 + beyond() * 8 : -24 - index * 9.4 - beyond() * 8, 4 + beyond() ** 2 * 19]);
  const grown = [...others, ...[...trees].sort((one, other) => one[1] - other[1])];
  for (const [index, [x, wide]] of grown.entries()) {
    const near = ease(5, 20, wide);
    const bark = blend("#6f766b", "#f2efe4", near);
    cut(pen, bark, [[x, -10], [x + wide * 0.9, -10], [x + wide, 200 + wide * 1.7], [x - wide * 0.1, 200 + wide * 1.7]]);
    pen.save();
    pen.beginPath();
    pen.rect(x - 1, -10, wide + 2, 210 + wide * 1.7);
    pen.clip();
    for (let y = next() * 20; y < 280; y += 9 + next() * 26) {
      const [side, long, tall] = [next() > 0.5, wide * (0.25 + next() * 0.6), 0.8 + next() ** 2 * 3.4];
      const [root, tip] = side ? [x + wide + 1, x + wide - long] : [x - 1, x + long];
      draw(pen, "#1d211d", `M${root} ${y - tall}Q${(root + tip) / 2} ${y - tall * 0.3} ${tip} ${y}Q${(root + tip) / 2} ${y + tall * 0.5} ${root} ${y + tall}Z`);
    }
    if (index === grown.length - 1) {
      // And one looks round.
      bar(pen, bark, x + 1, 84, wide - 2, 26);
      const shut = t > 1 && sin(t * 1.1) > 0.94 ? 0.1 : 1;
      at(pen, x + wide / 2, 97, 0, 1, () => {
        pen.scale(1, shut);
        draw(pen, "#121512", "M-10 0C-5-8 5-8 10 0C5 7-5 7-10 0Z");
        draw(pen, "#f7f3e4", "M-7.6 0C-4-5.6 4-5.6 7.6 0C4 5-4 5-7.6 0Z");
        disc(pen, "#d8321f", -2.4 + sin(t * 0.5 - PI / 2) * 1.6, 0, 4);
        disc(pen, "#121512", -2.4 + sin(t * 0.5 - PI / 2) * 1.6, 0, 1.9);
      });
    }
    pen.restore();
  }
  letters(pen, "#f2efe4", "Eleven\nBirches", 13, 261, 29);
};

/** It's very quiet, for a neighbour. */
export const volcano: Poster = (pen, t) => {
  ground(pen, "#f3b9a4");
  const puff = (x: number, y: number, size: number, ink: string, seed: number) => {
    for (let index = 0; index < 15; index++) {
      const along = (index + ((t * 0.8) % 1)) / 15;
      const swell = 6 + along * 19;
      disc(pen, ink, x + (sin(index * 2.2 + seed) * 7 * (0.4 + along) + along * along * 44) * size, y - along * 92 * size, swell * size * ease(0, 0.06, along));
    }
  };
  puff(108, 84, 1.15, "#fdf0de", 1);
  cut(pen, "#7c2136", [[-30, 262], [90, 84], [126, 84], [246, 262]]);
  cut(pen, "#5d162b", [[108, 84], [126, 84], [246, 262], [128, 262]]);
  draw(pen, "#f2683c", "M90 84H126C124 96 119 92 117 104C115 116 111 98 107 108C104 122 99 102 97 98C94 92 91 94 90 84Z");
  bar(pen, "#e9893f", -400, 246, 1000, 90);
  bar(pen, "#cf6d2d", -400, 246, 1000, 2);
  puff(67.5, 193, 0.34, "#fdf0de", 1);
  bar(pen, "#fdf0de", 40, 224, 44, 34);
  bar(pen, "#f2683c", 63, 192, 9, 16);
  cut(pen, "#f2683c", [[33, 226], [57, 199], [67, 199], [91, 226]]);
  cut(pen, "#d24b2a", [[62, 199], [67, 199], [91, 226], [70, 226]]);
  bar(pen, "#7c2136", 48, 238, 9, 20, [4.5, 4.5, 0, 0]);
  bar(pen, "#ffd062", 65, 233, 11, 10);
  // Monday is still washing day.
  line(pen, "#fdf0de", 0.9, "M86 228C116 238 140 238 160 226");
  line(pen, "#fdf0de", 2.2, "M160 222V258");
  const [flap, inks] = [sin(t * 2.6) * 0.14, ["#fdf0de", "#2f7f86", "#fdf0de"]];
  for (const [index, ink] of inks.entries()) at(pen, 106 + index * 17, 234 - abs(index - 1) * 1.4 + 1, flap * (1 + index * 0.4), 1, () => {
    if (index === 1) cut(pen, ink, [[-6, 0], [6, 0], [7, 5], [4, 6], [4, 16], [-4, 16], [-4, 6], [-7, 5]]);
    else bar(pen, ink, -5, 0, 10, 12 + index * 2, 1);
  });
  letters(pen, "#5d162b", "The Volcano\nNext Door", 13, 32, 23);
  credit(pen, "#5d162b", "He was here first.", 187, 290, "right");
};

/** The sun, the road, and a way in. */
export const spare: Poster = (pen, t) => {
  ground(pen, "#2a0f1f");
  bar(pen, "#3a1526", -400, 164, 1000, 180);
  const wide = (y: number) => mix(17, 60, (y - 164) / 94);
  disc(pen, "#ff8a3d", 100, 118, 52);
  disc(pen, "#ffc15e", 100, 118 + 0.001, 40);
  cut(pen, "#ffc15e", [[100 - wide(156), 156], [100 + wide(156), 156], [160, 258], [40, 258]]);
  // The road goes on under the door.
  for (let index = 0; index < 7; index++) {
    const along = ((index + ((t * 0.9) % 1)) / 7) ** 2;
    const y = mix(166, 258, along);
    const tall = 1 + along * 13;
    if (y + tall < 258) cut(pen, "#8f2f22", [[100 - 0.8 - along * 2.6, y], [100 + 0.8 + along * 2.6, y], [100 + 1 + along * 3.2, y + tall], [100 - 1 - along * 3.2, y + tall]]);
  }
  bar(pen, "#8f2f22", 83, 160, 34, 1.2);
  // A long way off, someone has one headlight.
  at(pen, 106, 161, 0, 1, () => {
    draw(pen, "#2a0f1f", "M-6 0V-3.4L-3.4-4L-2-7H3L5-4L6.6-3.4V0Z");
    disc(pen, "#fff6d8", -4.4, -2.2, 1.1);
  });
  const cactus = (x: number, y: number, size: number) => at(pen, x, y, 0, size, () => {
    line(pen, "#160610", 6, "M0 0V-34");
    line(pen, "#160610", 4.6, "M0-12H-9V-23M0-17H9V-28");
  });
  cactus(24, 226, 1);
  cactus(174, 204, 0.62);
  letters(pen, "#ffc15e", "Spare Key", 100, 288, 27, { align: "center" });
  credit(pen, "#ff8a3d", "It’s under the horizon.", 100, 24, "center");
};
