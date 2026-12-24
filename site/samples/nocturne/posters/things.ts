/* Out on loan: the ones about an object. */
import { at, bar, cos, credit, cut, disc, draw, ease, ground, letters, line, PI, seeded, sin, TAU, type Pen, type Poster } from "./press.js";

const handset = (pen: Pen, ink: string, shade: string) => {
  line(pen, ink, 13, "M-31 3C-24-15 24-15 31 3", "butt");
  line(pen, shade, 1.8, "M-26-6C-16-12 16-12 26-6");
  for (const side of [-1, 1]) at(pen, side * 33, 5, side * 0.35, 1, () => {
    draw(pen, ink, "M-11-8H11L14 5C14 10-14 10-14 5Z");
    draw(pen, shade, "M-14 5C-14 10 14 10 14 5L13.4 3H-13.4Z");
  });
};
/** Four hundred miles of not saying it. */
export const reverse: Poster = (pen, t) => {
  ground(pen, "#f2b5bf");
  const coil = new Path2D();
  const [from, one, two, to] = [[38, 80], [212, 70], [186, 76], [169, 231]];
  const along = (share: number, axis: number) => (1 - share) ** 3 * from[axis] + 3 * (1 - share) ** 2 * share * one[axis] + 3 * (1 - share) * share ** 2 * two[axis] + share ** 3 * to[axis];
  const loops = 27;
  for (let step = 0; step <= 1000; step++) {
    const share = step / 1000;
    const [x, y] = [along(share, 0), along(share, 1)];
    const [ahead, up] = [along(share + 0.002, 0) - x, along(share + 0.002, 1) - y];
    const long = Math.hypot(ahead, up);
    const angle = share * loops * TAU;
    // Something is said, and goes down the line.
    const swell = 7.4 * ease(0, 0.05, share) * ease(1, 0.95, share) * (1 + 0.55 * Math.exp(-(((share - ((t * 0.32) % 1.3)) * 16) ** 2)) * ease(0, 0.2, t));
    coil.lineTo(x + (cos(angle) * (ahead / long) * 0.6 - sin(angle) * (up / long)) * swell, y + (cos(angle) * (up / long) * 0.6 + sin(angle) * (ahead / long)) * swell);
  }
  line(pen, "#c9202c", 2.3, coil);
  at(pen, 62, 56, -0.28 + sin(t * 2) * 0.02, 1, () => handset(pen, "#c9202c", "#8f1420"));
  at(pen, 138, 248, PI - 0.28 + sin(t * 2 + 1) * 0.02, 1, () => handset(pen, "#c9202c", "#8f1420"));
  letters(pen, "#5a0f1c", "Reverse\nthe\nCharges", 13, 158, 29);
};

/** At dawn, back to back, three minutes each. */
export const pistols: Poster = (pen, t) => {
  ground(pen, "#f4703a");
  disc(pen, "#f98d4c", 100, 158, 92);
  disc(pen, "#ffd23f", 100, 158, 55);
  bar(pen, "#fff2d6", -400, 158, 1000, 170);
  const cup = (x: number, y: number, size: number, way: number, hurt: boolean) => {
    // Shadows run towards whoever's watching.
    cut(pen, "#e3a77a", [[x - 9 * size, y], [x + 9 * size, y], [x + (way * 44 + 22) * size, y + 78 * size], [x + (way * 44 - 22) * size, y + 78 * size]]);
    at(pen, x, y, t ? sin(t * 2.4 + way) * 0.03 : 0, size, () => {
      draw(pen, "#1d5a6b", "M-15 2C-15-3-6-4-4-9L-3.4-20H3.4L4-9C6-4 15-3 15 2Z");
      draw(pen, "#fffaf0", "M-20-44C-20-66-9-79 0-79C9-79 20-66 20-44Z");
      draw(pen, "#e8dcc4", "M6-78C14-73 20-60 20-44H12C14-58 12-70 6-78Z");
      if (hurt) line(pen, "#2b1410", 1.5, "M-17-60L-10-55L-5-62L2-55L8-61L17-56");
      draw(pen, "#2a7487", "M-23-46H23C22-28 12-17 0-17C-12-17-22-28-23-46Z");
      draw(pen, "#1d5a6b", "M8-46H23C22-28 12-17 0-17C10-24 10-36 8-46Z");
      bar(pen, "#fff2d6", -23, -40, 46, 2.4);
    });
  };
  cup(158, 194, 0.74, 1, false);
  cup(52, 226, 1.12, -1, true);
  // The seconds.
  for (const [x, turn] of [[97, -0.07], [113, 0.06]]) at(pen, x, 177, turn, 1.15, () => {
    draw(pen, "#8f4f1e", "M-5.6 0V-31C-8-37 8-37 5.6-31V0Z");
    draw(pen, "#f3c67c", "M-4 -1.4V-30C-5.4-34.4 5.4-34.4 4-30V-1.4Z");
    bar(pen, "#ffe9a8", -2.2, -24, 4.4, 8, 1.6);
  });
  letters(pen, "#3a120c", "Pistols\nand Toast", 13, 36, 29);
};

/** Struck once. */
export const insured: Poster = (pen, t) => {
  ground(pen, "#2453a6");
  bar(pen, "#3a2019", 168, -20, 60, 360);
  const next = seeded(77);
  for (let index = 0; index < 260; index++) disc(pen, "#6a4030", 170 + next() * 30, next() * 300, 0.7);
  cut(pen, "#1b418a", [[88, 124], [104, 124], [320, 330], [280, 330]]);
  draw(pen, "#e9c48b", "M78 118H95V330H78Z");
  draw(pen, "#c4935a", "M90 118H95V330H90Z");
  line(pen, "#c4935a", 0.8, "M82 150V210M85 226V290");
  // The head has a front door.
  draw(pen, "#d9341f", "M56 124V86L86.5 58L117 86V124C117 129 112 130 107 130H66C61 130 56 129 56 124Z");
  draw(pen, "#a82015", "M100 72L117 86V124C117 129 112 130 107 130H100Z");
  bar(pen, "#a82015", 100, 57, 9, 20);
  draw(pen, "#8f180f", "M50 90L86.5 54L123 90L117 92L86.5 63L56 92Z");
  bar(pen, "#ffd873", 65, 95, 13, 13);
  bar(pen, "#8f180f", 70.8, 95, 1.4, 13);
  bar(pen, "#8f180f", 65, 100.8, 13, 1.4);
  bar(pen, "#5a0f0a", 85, 101, 11, 29);
  disc(pen, "#ffd873", 93.4, 116, 1);
  const smoke = Array.from({ length: 24 }, (_, index) => `${index ? "L" : "M"}${(104.5 + sin(index * 0.6 - t * 2) * index * 0.3 + index * index * 0.09).toFixed(1)} ${54 - index * 3}`).join("");
  line(pen, "#dfe7f2", 2.6, smoke);
  const glow = 0.5 + 0.5 * sin(t * 9) * sin(t * 5.3);
  if (t > 1.4) at(pen, 71.5, 95, 0, ease(1.4, 3, t), () => draw(pen, `rgb(255 ${Math.round(150 + glow * 60)} 40)`, `M-8 0C-9-8-3-10 ${-2 + glow * 2} ${-19 - glow * 5}C4-12 9-8 7 0Z`));
  letters(pen, "#f6ecd6", "Fully\nInsured", 13, 33, 25);
  credit(pen, "#f6ecd6", "Strike away from home.", 13, 288);
};

/** Return to sender, if there was one. */
export const address: Poster = (pen, t) => {
  ground(pen, "#f4ecd9");
  pen.save();
  pen.beginPath();
  pen.rect(-400, -200, 1000, 700);
  pen.rect(188, 12, -176, 276);
  pen.clip();
  for (let index = -20; index < 50; index++) cut(pen, ["#d3342c", "#f4ecd9", "#285a9e", "#f4ecd9"][((index % 4) + 4) % 4], [[index * 13 - 60, -10], [index * 13 - 47, -10], [index * 13 - 247 + 13, 310], [index * 13 - 247, 310]]);
  pen.restore();
  bar(pen, "#a9cfd8", 12, 12, 176, 276);
  // The stamp is the sun, and it has been used.
  at(pen, 154, 49, 0.06, 1, () => {
    bar(pen, "#fffaf0", -19, -23, 38, 46);
    for (let index = 0; index < 7; index++) for (const [x, y] of [[-19 + index * 6.33, -23], [-19 + index * 6.33, 23]]) disc(pen, "#a9cfd8", x, y, 1.7);
    for (let index = 0; index < 8; index++) for (const x of [-19, 19]) disc(pen, "#a9cfd8", x, -23 + index * 6.57, 1.7);
    bar(pen, "#f3b13c", -15, -19, 30, 38);
    disc(pen, "#fff3c9", 0, 0, 9);
  });
  for (let index = 0; index < 4; index++) line(pen, "#2f3f52", 1.1, `M${112 + index} ${54 + index * 6}q7-5 14 0t14 0t14 0t6 0`);
  draw(pen, "#7fb28a", "M12 236C60 216 140 218 188 232V288H12Z");
  // An envelope the right way up is a house.
  bar(pen, "#e6d6b6", 38, 160, 124, 84);
  cut(pen, "#fffaf0", [[38, 160], [100, 210], [38, 244]]);
  cut(pen, "#fffaf0", [[162, 160], [100, 210], [162, 244]]);
  cut(pen, "#f7ecd4", [[38, 244], [100, 196], [162, 244]]);
  const lift = t ? 4 * sin(t * 1.2) : 0;
  cut(pen, "#d3342c", [[28, 164], [100, 96 - lift], [172, 164]]);
  cut(pen, "#b02620", [[100, 96 - lift], [172, 164], [136, 164]]);
  bar(pen, "#5b3a2a", 91, 214, 18, 30, [9, 9, 0, 0]);
  disc(pen, "#f3b13c", 105, 230, 1.4);
  disc(pen, "#8a1a18", 100, 143, 8);
  letters(pen, "#ffd9c9", "N", 100, 146.6, 10, { align: "center", weight: 700 });
  letters(pen, "#17324a", "No Such\nAddress", 23, 41, 25);
  credit(pen, "#17324a", "Four hundred letters. One reply.", 100, 274, "center");
};
