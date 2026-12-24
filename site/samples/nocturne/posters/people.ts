/* Out on loan: the ones with somebody in them. */
import { abs, at, bar, blend, cos, credit, cut, disc, draw, ease, floor, ground, letters, line, mix, PI, raised, seeded, sin, TAU, type Poster } from "./press.js";

/** From above, in the rain. One of them isn't from round here. */
export const umbrellas: Poster = (pen, t) => {
  ground(pen, "#d8d2c3");
  const next = seeded(5);
  for (let index = 0; index < 90; index++) bar(pen, "#bdb6a5", next() * 200, (next() * 300 + t * 50) % 300, 0.9, 5 + next() * 6, 1);
  const radius = 21.6;
  let index = 0;
  for (const [column, count] of [3, 4, 5, 4, 3].entries())
    for (let row = 0; row < count; row++, index++) {
      const [x, y] = [100 + (column - 2) * radius * 1.76, 122 + (row - (count - 1) / 2) * radius * 2.03];
      const red = index === 12;
      const turn = next() * TAU + t * (0.1 + next() * 0.16) * (index % 2 ? 1 : -1);
      const spoke = (corner: number, far = radius): [number, number] => [cos((corner / 8) * TAU) * far, sin((corner / 8) * TAU) * far];
      disc(pen, "rgb(60 50 36 / 0.2)", x + 3, y + 5, radius * 0.95);
      at(pen, x, y, turn, 1, () => {
        for (let corner = 0; corner < 8; corner++) {
          const [from, middle, to] = [spoke(corner), spoke(corner + 0.5, radius * 0.86), spoke(corner + 1)];
          pen.fillStyle = blend(red ? "#e23b2b" : "#17171a", red ? "#a81d18" : "#3a3a40", 0.5 + 0.5 * sin(((corner + 0.5) / 8) * TAU + turn));
          pen.beginPath();
          pen.moveTo(0, 0);
          pen.lineTo(...from);
          pen.quadraticCurveTo(...middle, ...to);
          pen.fill();
        }
        for (let corner = 0; corner < 4; corner++) line(pen, red ? "#ffb9a6" : "#8b8a8c", 0.55, `M${spoke(corner).join(" ")}L${spoke(corner + 4).join(" ")}`);
        disc(pen, red ? "#ffe3d8" : "#d8d2c3", 0, 0, 1.7);
      });
    }
  letters(pen, "#17171a", "Nineteen\nUmbrellas", 13, 262, 26);
};

/** Too tall for the paper. */
export const tall: Poster = (pen, t) => {
  ground(pen, "#f0c23b");
  bar(pen, "#4f8f63", -400, 268, 1000, 60);
  const [hide, spot, dark] = ["#f7ead0", "#b4552a", "#3a1c17"];
  const spots = (seed: number, box: [number, number, number, number], size: number, count: number) => {
    const next = seeded(seed);
    for (let index = 0; index < count; index++) {
      const [x, y] = [box[0] + ((index % 2) + 0.5 + (next() - 0.5) * 0.4) * (box[2] / 2), box[1] + ((index + 0.5) / count) * box[3]];
      const corners = Array.from({ length: 6 }, (_, corner) => [x + cos((corner / 6) * TAU + next() * 0.6) * size * (0.75 + next() * 0.4), y + sin((corner / 6) * TAU + next() * 0.6) * size * (0.75 + next() * 0.45)] as [number, number]);
      cut(pen, spot, corners);
    }
  };
  const clipped = (path: string, what: () => void) => {
    pen.save();
    draw(pen, hide, path);
    pen.clip(new Path2D(path));
    what();
    pen.restore();
  };
  for (const x of [28, 44, 74, 90]) {
    bar(pen, hide, x, 214, 9, 62, 2);
    bar(pen, dark, x, 270, 9, 8, 1.4);
  }
  line(pen, dark, 1.8, `M22 184C12 196 ${13 + sin(t * 2) * 3} 214 ${16 + sin(t * 2) * 5} 226`);
  clipped("M22 184C24 172 46 170 62 158L64-10H100L103 196C103 226 86 232 62 232C36 232 20 214 22 184Z", () => {
    spots(3, [64, -14, 38, 196], 9, 15);
    spots(9, [22, 178, 80, 52], 12, 8);
  });
  // It comes back in to see what it says.
  const nod = sin(t * 1.3) * 4;
  at(pen, 152, nod, 0, 1, () => {
    clipped("M-15-20H15L16 60L-16 60Z", () => spots(21, [-16, -20, 32, 78], 7, 7));
    for (const side of [-1, 1]) {
      at(pen, side * 16, 52, side * 0.35, 1, () => draw(pen, hide, `M0-6C${side * 14}-10 ${side * 22} 0 ${side * 25} 5C${side * 14} 10 ${side * 4} 8 0 5Z`));
      line(pen, hide, 5, `M${side * 7} 50L${side * 10} 32`);
      disc(pen, dark, side * 10.4, 31, 4);
    }
    draw(pen, hide, "M-19 52C-19 40 19 40 19 52C20 72 15 82 14 96C13 112-13 112-14 96C-15 82-20 72-19 52Z");
    draw(pen, spot, "M-14 92C-12 86 12 86 14 92C15 114-15 114-14 92Z");
    for (const side of [-1, 1]) {
      disc(pen, dark, side * 13, 63, 4, 5);
      line(pen, dark, 1.2, `M${side * 16} 60L${side * 21} 57`);
      disc(pen, "#fff", side * 12, 61.4, 1.3);
      disc(pen, dark, side * 4.6, 98, 1.5, 2);
    }
  });
  letters(pen, "#3a1c17", "Tall\nfor His\nAge", 186, 152, 27, { align: "right" });
  credit(pen, "#f7ead0", "Head shown separately.", 186, 288, "right");
};

/** The water comes undone behind her. */
export const length: Poster = (pen, t) => {
  ground(pen, "#17a9ad");
  for (const x of [9, 191]) for (let y = -20; y < 320; y += 9) bar(pen, floor((y + 20) / 27) % 2 ? "#f4f0e2" : "#ef4f3a", x - 2.6, y, 5.2, 7.4, 2.4);
  const next = seeded(17);
  for (let index = 0; index < 26; index++) line(pen, "#3cc0bf", 1.5, `M${40 + next() * 96} ${next() * 290}q8-4 16 0t14 0`);
  const y = 118 - sin(t * 0.8) * 5;
  // Open below, closed above.
  const gap = (down: number) => 88 * ease(0, 226, down);
  pen.fillStyle = "#0b2c45";
  pen.beginPath();
  for (let down = 0; down < 210; down += 6) pen.lineTo(100 - gap(down), y + 22 + down);
  for (let down = 204; down >= 0; down -= 6) pen.lineTo(100 + gap(down), y + 22 + down);
  pen.fill();
  for (let down = 2; down < 210; down += 6.4) for (const side of [-1, 1]) at(pen, 100 + side * gap(down + (side > 0 ? 3.2 : 0)), y + 22 + down + (side > 0 ? 3.2 : 0), side * 0.24, 1, () => bar(pen, "#f7e7b0", side > 0 ? -5.4 : -1.4, -1.6, 6.8, 3.2, 1));
  for (let up = y - 30, index = 0; up > -10; up -= 3.2, index++) bar(pen, "#f7e7b0", index % 2 ? 98.6 : 94.6, up, 6.8, 3.2, 1);
  at(pen, 100, y, sin(t * 1.6) * 0.03, 1, () => {
    const pull = sin(t * 2.2) * 5;
    line(pen, "#f2b48c", 7, `M-8-2C-17-14-13-30-5 ${-39 - pull}`);
    line(pen, "#f2b48c", 7, `M8-2C19-10 24 2 ${20 - pull} 18`);
    line(pen, "#f2b48c", 7.6, `M-4 20L-6 ${50 + pull}`);
    line(pen, "#f2b48c", 7.6, `M4 20L6 ${50 - pull}`);
    draw(pen, "#ef4f3a", "M-11-4C-9-9 9-9 11-4C10 8 9 18 8 25H-8C-9 18-10 8-11-4Z");
    disc(pen, "#f2b48c", 0, -13, 5);
    disc(pen, "#fdf6e0", 0, -17, 8.6, 9.4);
    line(pen, "#ef4f3a", 1.4, "M-8-18C-4-15 4-15 8-18");
  });
  letters(pen, "#fdf6e0", "Length\nForty", 100, 266, 24, { align: "center", line: 0.92 });
};

/** They took two halves of different evenings. */
export const menders: Poster = (pen, t) => {
  const tear = (off: number, seed: number) => {
    const next = seeded(seed);
    return Array.from({ length: 41 }, (_, index) => [100 + off + (next() - 0.5) * 7 + sin(index * 0.7) * 3, index * 8 - 10] as [number, number]);
  };
  ground(pen, "#24485c");
  disc(pen, "#f1d9a4", 100, 126, 58);
  disc(pen, "#24485c", 100, 126, 44);
  disc(pen, "#f1d9a4", 100, 126, 40);
  const pull = 2 * sin(t * 1.2) * ease(0, 1, t);
  raised(pen, 3, () => {
    cut(pen, "#f6efe0", [[-300, -10], ...tear(4 + pull, 3), [-300, 320]]);
  });
  pen.save();
  pen.beginPath();
  [[-300, -10], ...tear(0 + pull, 8), [-300, 320]].forEach(([x, y]) => pen.lineTo(x, y));
  pen.clip();
  ground(pen, "#cd5b3e");
  disc(pen, "#f1d9a4", 100 + pull, 146, 58);
  disc(pen, "#cd5b3e", 100 + pull, 146, 44);
  disc(pen, "#f1d9a4", 100 + pull, 146, 40);
  pen.restore();
  for (let index = 0; index < 9; index++) {
    const y = 34 + index * 23;
    line(pen, "#141d28", 2.2, `M${86 + pull} ${y}L${113} ${y + 9}`);
    if (index < 8) line(pen, "rgb(20 29 40 / 0.35)", 1.1, `M113 ${y + 9}L${86 + pull} ${y + 23}`);
    for (const [x, down] of [[86 + pull, y], [113, y + 9]]) disc(pen, "#141d28", x, down, 1.7);
  }
  line(pen, "#141d28", 2, `M113 227C132 240 150 232 ${152 + pull} 248`);
  at(pen, 152 + pull, 248, 0.5, 1, () => {
    draw(pen, "#fdf6e4", "M-2-6C-2-9 2-9 2-6L1 34L0 40L-1 34Z");
    bar(pen, "#141d28", -0.7, -5, 1.4, 6, 0.7);
  });
  letters(pen, "#fdf6e4", "The\nMen-\nders", 13, 236, 27);
};

/** Nought, and nought. */
export const nil: Poster = (pen, t) => {
  for (let index = -4; index < 12; index++) bar(pen, index % 2 ? "#23733f" : "#2a8249", -400, index * 30, 1000, 30.5);
  const chalk = "#f3f1e2";
  line(pen, chalk, 2.4, "M16 150H86M114 150H184M0-20V320M16-10V310M184-10V310", "butt");
  for (const [y, turn] of [[76, 0], [224, 0]] as const) at(pen, 100, y, turn, 1, () => {
    pen.lineWidth = 19;
    pen.strokeStyle = chalk;
    pen.beginPath();
    pen.ellipse(0, 0, 39, 50, 0, 0, TAU);
    pen.stroke();
  });
  line(pen, chalk, 14, "M84 150H116", "butt");
  // He's had nothing to do for eighty minutes.
  const step = sin(t * 1.1) * 7;
  disc(pen, "rgb(6 30 16 / 0.35)", 104 + step, 88, 12, 4);
  at(pen, 100 + step, 76, 0, 1, () => {
    line(pen, "#14231a", 4.4, "M-3 0L-5 11M3 0L5 11");
    bar(pen, "#f0b429", -7, -17, 14, 18, 4);
    line(pen, "#f0b429", 4, "M-6-13L-13-5M6-13L13-5");
    for (const x of [-14, 14]) disc(pen, "#f6f3e6", x, -4, 3.2);
    disc(pen, "#8a5638", 0, -23, 5.4);
    draw(pen, "#14231a", "M-5.6-23C-6-31 6-31 5.6-23C3-26-3-26-5.6-23Z");
  });
  const roll = t * 0.4;
  disc(pen, "rgb(6 30 16 / 0.35)", 104, 240, 13, 5);
  disc(pen, "#fbfaf2", 100, 228, 12);
  at(pen, 100, 228, roll, 1, () => {
    const five = (x: number, y: number, size: number, turn: number) => cut(pen, "#14231a", Array.from({ length: 5 }, (_, corner) => [x + cos((corner / 5) * TAU + turn) * size, y + sin((corner / 5) * TAU + turn) * size] as [number, number]));
    five(0, 0, 4, -PI / 2);
    for (let index = 0; index < 5; index++) {
      const angle = (index / 5) * TAU - PI / 2;
      line(pen, "#14231a", 0.8, `M${cos(angle) * 4} ${sin(angle) * 4}L${cos(angle) * 8} ${sin(angle) * 8}`);
      five(cos(angle) * 10, sin(angle) * 10, 2.4, angle);
    }
  });
  letters(pen, chalk, "Nil", 24, 24, 22);
  letters(pen, chalk, "All", 177, 291, 22, { align: "right" });
};

/** Nobody saw it. Two people heard it purr. */
export const cat: Poster = (pen, t) => {
  ground(pen, "#df3f27");
  const ink = "#120d0f";
  draw(pen, ink, "M-6 320V170C-6 130 4 104 16 92L22 34C24 26 30 26 34 32L70 68C88 62 112 62 130 68L166 32C170 26 176 26 178 34L184 92C196 104 206 130 206 170V320Z");
  draw(pen, "#7a1b16", "M30 74L32 48L54 70Z");
  draw(pen, "#7a1b16", "M170 74L168 48L146 70Z");
  // It blinks when it thinks you've looked away.
  const shut = t > 1 ? ease(0.86, 1, abs(cos(t * 0.9))) : 0;
  const look = sin(t * 0.7) * 5 * ease(0, 1, t);
  for (const x of [62, 138]) at(pen, x, 136, x < 100 ? 0.12 : -0.12, 1, () => {
    pen.save();
    pen.scale(1, Math.max(0.06, 1 - shut));
    draw(pen, "#f9d648", "M-29 2C-18-22 16-24 29-4C18 18-14 20-29 2Z");
    disc(pen, ink, look, -3, 5.4, 16);
    disc(pen, "#fffbe4", look + 4, -10, 3.2);
    pen.restore();
  });
  cut(pen, "#e98a74", [[94, 170], [106, 170], [100, 177]]);
  for (const side of [-1, 1]) for (const [index, y] of [174, 181, 188].entries()) line(pen, "#8f8784", 0.8, `M${100 + side * 24} ${y}C${100 + side * 50} ${y - 6 + index * 3} ${100 + side * 70} ${y - 5 + index * 6} ${100 + side * 88} ${y - 8 + index * 10}`);
  for (let index = 0; index <= 16; index++) {
    const along = index / 16;
    const [x, y] = [mix(66, 134, along), 184 + sin(along * PI) * 25];
    const size = 2.5 + sin(along * PI) * 2.4;
    disc(pen, "#efe6d6", x, y, size);
    disc(pen, "#ffffff", x - size * 0.3, y - size * 0.34, size * 0.36);
  }
  letters(pen, "#efe6d6", "The Cat\nDid It", 100, 252, 30, { align: "center" });
};
