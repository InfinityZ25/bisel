/* The six that are in the building. */
import { at, bar, credit, cut, disc, draw, ease, floor, ground, letters, line, max, PI, raised, seeded, sin, type Pen, type Poster } from "./press.js";

/** Everything goes the way the rain does, and the train goes against it. */
export const delayed: Poster = (pen, t) => {
  ground(pen, "#14305a");
  at(pen, 96, 158, -PI * 0.318, 1, () => {
    const next = seeded(12);
    for (let index = 0; index < 118; index++) {
      const [long, thin] = [18 + next() * 90, 0.6 + next() ** 2 * 3.2];
      const x = ((next() * 620 - t * (90 + thin * 60)) % 620 + 620) % 620 - 310;
      bar(pen, ["#2a5a99", "#3a74b8", "#1f4a83", "#e9dfc6"][index % 10 === 0 ? 3 : index % 3], x, index * 3.6 - 212, long, thin, 2);
    }
    cut(pen, "#f7d774", [[128, -3], [420, -62], [420, 74], [128, 9]]);
    bar(pen, "#0a1628", -340, -21, 474, 46, 11);
    bar(pen, "#d9452f", -340, 13, 470, 3.4);
    for (let index = 0; index < 20; index++) {
      const x = 92 - index * 24 + ((t * 9) % 24);
      if (x < 108) bar(pen, index === 7 ? "#f0a03a" : index === 1 ? "#1b2c46" : "#ffd35c", x, -11, 15.5, 16, 2.6);
    }
    // Someone in the third window is wondering what he left on.
    const seat = 92 - 3 * 24 + ((t * 9) % 24);
    disc(pen, "#0a1628", seat + 7.6, -3.4, 3.1);
    draw(pen, "#0a1628", `M${seat + 2.4} 5C${seat + 3} -1 ${seat + 12} -1 ${seat + 12.8} 5Z`);
  });
  letters(pen, "#f3ead4", "The\n23:10,", 13, 37, 31);
  letters(pen, "#f3ead4", "Delayed", 188, 284, 31, { align: "right" });
};

type Hour = [sky: string, far: string, near: string, window: string];
const hours: Hour[] = [
  ["#f7b9a1", "#dd8d86", "#8d4c62", "#f9c9b2"],
  ["#c3e2e6", "#8dbbc8", "#3a788f", "#eef6f3"],
  ["#f28b3b", "#c14c2e", "#561c2a", "#ffcf5e"],
  ["#1a2c54", "#101c3a", "#070d1d", "#ffcf5e"],
];
/** One street in four panes, and a quarter of the day in each. */
export const east: Poster = (pen, t) => {
  ground(pen, "#3a2836");
  bar(pen, "#241720", 18, 25, 164, 206, 1);
  bar(pen, "#f1e6d2", 21, 28, 158, 203);
  const view = (hour: number) => {
    const [sky, far, near, lit] = hours[hour];
    bar(pen, sky, 26, 33, 148, 192);
    if (hour === 0) disc(pen, "#fdeccb", 66, 122, 25);
    if (hour === 1) disc(pen, "#fffdf2", 142, 62, 12);
    if (hour === 2) disc(pen, "#ffe08a", 131, 158, 34);
    if (hour === 3) {
      disc(pen, "#f7ecd0", 66, 156, 13);
      disc(pen, sky, 72, 152, 12);
    }
    cut(pen, far, [[20, 230], [20, 128], [44, 128], [44, 108], [60, 108], [60, 138], [96, 138], [96, 96], [103, 84], [110, 96], [110, 142], [150, 142], [150, 118], [180, 118], [180, 230]]);
    cut(pen, near, [[20, 230], [20, 168], [36, 168], [36, 158], [50, 158], [50, 172], [72, 172], [72, 78], [84, 78], [84, 66], [87, 66], [87, 78], [98, 78], [98, 182], [122, 182], [122, 164], [160, 164], [160, 190], [180, 190], [180, 230]]);
    const next = seeded(7);
    for (let row = 0; row < 15; row++) for (let column = 0; column < 3; column++) if (next() < (hour === 3 ? 0.62 : hour === 2 ? 0.5 : 0.8)) bar(pen, lit, 75.5 + column * 7.4, 84 + row * 9.4, 4.4, 5.6);
    for (let index = 0; index < 22; index++) if (next() < 0.5) bar(pen, lit, 127 + (index % 5) * 6.6, 170 + floor(index / 5) * 10, 3.6, 5.2);
    for (let index = 0; index < 12; index++) if (next() < 0.5) bar(pen, lit, 24 + (index % 4) * 6.6, 176 + floor(index / 4) * 10, 3.6, 5.2);
  };
  // The hours go round, one pane after another.
  const turns = floor(t / 3);
  const next = ease(0, 1.4, t % 3);
  const panes = [[26, 33], [103, 33], [103, 132], [26, 132]];
  panes.forEach(([x, y], pane) => {
    pen.save();
    pen.beginPath();
    pen.rect(x, y, 71, 93);
    pen.clip();
    view((pane + turns) % 4);
    if (t && next) {
      pen.globalAlpha = next;
      view((pane + turns + 1) % 4);
    }
    pen.restore();
  });
  bar(pen, "#f1e6d2", 13, 231, 174, 7, 1);
  bar(pen, "#241720", 16, 238, 168, 2.4);
  at(pen, 143, 231, 0, 1.06, () => {
    draw(pen, "#0c0a10", "M-15 0C-19-14-14-30-7-38C-9-45-9-52-8-57L-3-52C-1-53 3-53 5-52L10-57C11-51 11-45 8-39C15-30 19-14 15 0Z");
    line(pen, "#0c0a10", 4.6, `M12-3C22-1 ${23 + sin(t * 1.4) * 3} 9 ${19 + sin(t * 1.4) * 5} 20C17 26 ${20 + sin(t * 1.4) * 5} 30 ${24 + sin(t * 1.4) * 4} 29`);
  });
  letters(pen, "#f1e6d2", "Fourth Floor,\nFacing East", 14, 264, 21);
};

/** The bands of the tower go on down, and then they're the sea. */
export const keeper: Poster = (pen, t) => {
  ground(pen, "#f1e4c6");
  const middle = 146;
  cut(pen, "#f6c23f", [[middle, 62], [460, -91], [460, 240]]);
  cut(pen, "#f6c23f", [[middle, 60], [-260, 172], [-260, 363], [middle, 70]]);
  const wide = (y: number) => {
    const half = 12.5 + (y - 80) * 0.052 + 270 * ease(188, 300, y) ** 1.7;
    // Past the edge of the sheet the sea goes on.
    return half + max(0, half - middle) * 3;
  };
  const edge = (y: number, x: number, index: number) => y + ease(176, 240, y) * 7.5 * sin(x * 0.062 + index * 0.9 + t * 1.5) + (1 - ease(170, 215, y)) * 2.6 * (1 - ((x - middle) / wide(y)) ** 2);
  let y = 80;
  for (let index = 0; y < 330; index++) {
    const next = y + 15.5 + ease(180, 300, y) * 6;
    pen.fillStyle = index % 2 ? "#fdf8ea" : ["#d83f2c", "#d83f2c", "#d83f2c", "#d83f2c", "#c63a35", "#17406b", "#123357", "#0d2744"][floor(index / 2)] ?? "#0d2744";
    pen.beginPath();
    for (let x = -wide(y); x <= wide(y); x += 2) pen.lineTo(middle + x, edge(y, middle + x, index));
    for (let x = wide(next); x >= -wide(next); x -= 2) pen.lineTo(middle + x, edge(next, middle + x, index + 1));
    pen.fill();
    y = next;
  }
  bar(pen, "#122036", middle - 17, 76, 34, 5, 1);
  bar(pen, "#122036", middle - 10, 54, 20, 22);
  bar(pen, "#fff3bd", middle - 7, 57, 14, 16);
  disc(pen, "#fffdf0", middle, 65, 6.5);
  draw(pen, "#122036", `M${middle - 14} 55C${middle - 10} 44 ${middle + 10} 44 ${middle + 14} 55Z`);
  bar(pen, "#122036", middle - 0.8, 38, 1.6, 10);
  letters(pen, "#122036", "The\nKeeper’s\nArithmetic", 13, 32, 22);
};

/** What gets up to things when nobody's in, and what they do it by. Her skirt is its shade. */
export const lamp: Poster = (pen, t) => {
  const [dark, light] = ["#2b0d12", "#fff0c4"];
  ground(pen, "#8d2f1b");
  bar(pen, "#521710", -400, 279, 1000, 320);
  // As much of the wall as the lamp gets to: up out of its shade, and down onto what it stands on.
  const beam = (ink: string, wide: number) => cut(pen, ink, [[86, 236], [86 - 440 * wide, -204], [114 + 440 * wide, -204], [114, 236]]);
  beam("#e5822d", 0.8);
  beam("#f2a93f", 0.56);
  cut(pen, "#e5822d", [[74, 262], [126, 262], [146, 279], [54, 279]]);
  const shade = (x: number, y: number, ink: string, wide: number, turn = 0) => at(pen, x, y, turn, 1, () => {
    pen.scale(wide, 1);
    draw(pen, ink, "M-10-27H10C13-13 21-3 31 4C13 10-13 10-31 4C-21-3-13-13-10-27Z");
  });
  const [step, sway] = [t * 1.8, sin(t * 1.8)];
  at(pen, 104, 219, 0, 1, () => {
    // He holds a hand up, and she goes round under it.
    const lift = max(0, sin(step * 2)) * 1.6;
    const held = `${-1 + sway * 2} ${-149 - lift}`;
    line(pen, dark, 8, "M-33-61C-34-40-34-22-36-3");
    line(pen, dark, 8, "M-25-61C-21-42-18-24-14-4");
    line(pen, dark, 5, "M-36-2.4H-28M-14-3L-6-2.2");
    draw(pen, dark, "M-42-111C-36-117-22-117-17-111C-14-96-15-82-13-54C-20-50-37-50-45-54C-42-78-44-94-42-111Z");
    line(pen, dark, 7, `M-20-109Q-6-122 ${held}`);
    line(pen, dark, 7, "M-39-108Q-58-98-46-82");
    line(pen, dark, 5.5, "M-29-114V-122");
    at(pen, -29, -127, 0.06 + sway * 0.05, 1, () => {
      disc(pen, dark, 0.4, 1, 6.6, 8);
      draw(pen, dark, "M-7.6-4L-6.6-13C-4-15.6-1.6-13.4 0-13.2C1.8-13.6 4-15.6 6.6-13L7.6-4C11-3.8 14-3.6 16.4-2.8C14-0.6 7 0.4 0 0.4C-7 0.4-14-0.6-16.4-2.8C-14-3.6-11-3.8-7.6-4Z");
    });
    at(pen, 24, -lift, sway * 0.03, 1, () => {
      line(pen, dark, 6, "M0-62C1-42 0-22 0-3");
      line(pen, dark, 5.4, "M4-60C24-52 26-42 10-34");
      shade(0, -60, dark, 1.14 + sway * 0.08, sway * 0.05);
      draw(pen, dark, "M-9-82C-8-90-11-96-11-105C-6-109 6-109 11-105C11-96 8-90 9-82Z");
      line(pen, dark, 5, `M-8-103Q-24-116 ${-25 + sway * 2}-148`);
      line(pen, dark, 5, `M8-103Q26-104 ${32 + sway * 3}-91`);
      line(pen, dark, 4.6, "M0-104V-114");
      at(pen, 1, -119, 0.12 + sway * 0.06, 1, () => {
        disc(pen, dark, 0, 0, 6.8, 8.2);
        disc(pen, dark, 5.4, -7.4, 4.4);
      });
    });
  });
  line(pen, "#1a080b", 3, "M100 262V284");
  draw(pen, "#1a080b", "M83 289C87 281 113 281 117 289Z");
  shade(100, 258, light, 1);
  letters(pen, dark, "The Lamp\nWas Left On", 100, 31, 25, { align: "center" });
  credit(pen, "#e8a35c", "Nobody was in.", 13, 290);
  credit(pen, "#e8a35c", "Several saw it.", 187, 290, "right");
};

/** The moon comes down its own ladder. */
export const water: Poster = (pen, t) => {
  ground(pen, "#0b2229");
  bar(pen, "#0f2d35", -400, 158, 1000, 180);
  disc(pen, "#f4ecd5", 100, 88, 62);
  letters(pen, "#0b2229", "Low\nWater", 100, 86, 35, { align: "center", line: 0.92 });
  const next = seeded(31);
  let y = 163;
  for (let index = 0; index < 15; index++) {
    const deep = index / 14;
    const wide = (index < 7 ? 56 - index * 6 : 20 + (index - 7) * 7.4) * (0.86 + next() * 0.28);
    const x = 100 + (next() - 0.5) * 14 * (0.4 + deep) + sin(t * 1.3 + index * 0.8) * (1 + deep * 5) * ease(0, 1, t);
    const tall = 1.8 + deep * 5;
    bar(pen, index % 5 === 3 ? "#8fb7ae" : "#f4ecd5", x - wide, y, wide * 2, tall, tall / 2);
    if (index === 6) boat(pen, 100, y + 25 + sin(t * 1.1) * 1.2, sin(t * 0.9) * 0.05);
    y += tall + 2.2 + deep * 1.6 + (index === 6 ? 24 : 0);
  }
};
function boat(pen: Pen, x: number, y: number, lean: number) {
  at(pen, x, y, lean, 1.25, () => {
    draw(pen, "#040d10", "M-34-6C-22-1 20-1 35-9C31 5-25 7-34-6Z");
    draw(pen, "#040d10", "M-6-3C-8-14-5-18 0-18C5-18 8-12 8-3Z");
    disc(pen, "#040d10", 1, -21.4, 3.9);
    line(pen, "#040d10", 1.7, "M3-12L15-9L-14 9");
    line(pen, "#040d10", 1.2, "M-26-4V-18H-21");
    disc(pen, "#f08a35", -20.6, -13.4, 3.2, 4.2);
  });
}

/** Cut out, folded and stuck down. */
export const king: Poster = (pen, t) => {
  ground(pen, "#a81e2f");
  // The curtain over the stage.
  for (const [row, ink] of [[1, "#7d1224"], [0, "#93182a"]] as const)
    raised(pen, 3, () => {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.moveTo(-500, -20);
      for (let index = -9; index < 13; index++) pen.arc(row * 25 + index * 50, 5 + row * 13, 25, PI, 0, true);
      pen.lineTo(700, -20);
      pen.fill();
    });
  const nod = sin(t * 1.7) * 0.035;
  at(pen, 100, 262, nod, 1, () => {
    pen.translate(-100, -262);
    const fringe = (y: number, wide: number, count: number, ink: string) =>
      raised(pen, 2.6, () => {
        pen.fillStyle = ink;
        pen.beginPath();
        pen.moveTo(100 - wide, y - 30);
        const step = (wide * 2) / count;
        for (let index = 0; index < count; index++) {
          const fall = 13 * sin(((index + 0.5) / count) * PI);
          pen.lineTo(100 - wide + index * step, y + fall);
          pen.arc(100 - wide + (index + 0.5) * step, y + fall, step / 2, PI, 0, true);
        }
        pen.lineTo(100 + wide, y - 30);
        pen.fill();
      });
    fringe(238, 34, 4, "#efe2c8");
    fringe(222, 43, 5, "#f7edd9");
    raised(pen, 3, () => draw(pen, "#dda768", "M57 118H143V186C143 214 122 224 100 224C78 224 57 214 57 186Z"));
    fringe(204, 46, 6, "#fffaf0");
    for (const x of [79, 121]) {
      disc(pen, "#4a0d18", x, 158, 6, 7.4);
      disc(pen, "#fffaf0", x + 1.8, 155.4, 1.9);
      disc(pen, "#e07a52", x + (x < 100 ? -9 : 9), 175, 7.4);
    }
    cut(pen, "#efbf83", [[100, 156], [100, 186], [90, 184]]);
    cut(pen, "#b9803f", [[100, 156], [100, 186], [110, 184]]);
    raised(pen, 2, () => draw(pen, "#fffaf0", "M100 187C91 181 74 184 66 197C80 200 93 198 100 191C107 198 120 200 134 197C126 184 109 181 100 187Z"));
    // The crown is a strip with its top cut in points.
    raised(pen, 4, () => cut(pen, "#f4b731", [[44, 134], [40, 76], [62, 102], [72, 62], [88, 96], [100, 50], [112, 96], [128, 62], [138, 102], [160, 76], [156, 134]]));
    cut(pen, "#d99a1c", [[44, 134], [43, 124], [157, 124], [156, 134]]);
    for (const [x, y] of [[40, 76], [72, 62], [100, 50], [128, 62], [160, 76]]) raised(pen, 1.6, () => disc(pen, "#fffaf0", x, y, 5.4));
    for (const x of [64, 100, 136]) disc(pen, "#a81e2f", x, 113, x === 100 ? 6 : 4.4);
  });
  letters(pen, "#ffe9c2", "The Cardboard King", 100, 288, 20, { align: "center" });
};
