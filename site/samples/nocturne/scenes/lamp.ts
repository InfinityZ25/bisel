/* An empty flat, a lamp somebody forgot, and what two shadows get up to. */
import { at, bar, blend, cos, cut, disc, draw, ease, line, max, mix, sin, type Pen } from "../posters/press.js";
import { ACROSS, chance, DOWN, during, fade, inks, lay, plate, track, wash, type MakeScene, type Reach } from "./kit.js";

/** Where the shadows stand. */
const FLOOR = 168;
/** One bar of a waltz, in seconds. */
export const BAR = 1.74;
const wall = inks([0, "#8a3a1e"], [40, "#96421f"], [84, "#a5402a"], [122, "#8f3d24"], [131, "#1a2236"], [158, "#1c263c"], [170, "#6d5a50"], [184, "#cdb797"], [204, "#dcc8a8"]);
const pool = inks([0, "#f0a244"], [40, "#f5ad4c"], [84, "#f7a25c"], [122, "#f2a04a"], [131, "#5f7fae"], [158, "#6787b6"], [170, "#d8c6a4"], [204, "#f6ead2"]);
const ink = inks([0, "#341412"], [84, "#3b1218"], [131, "#0a101e"], [158, "#0b1222"], [172, "#6a5344"], [204, "#8c755e"]);

type Joint = readonly [number, number];
const limb = (pen: Pen, colour: string, thick: number, from: Joint, elbow: Joint, to: Joint) => line(pen, colour, thick, `M${from.join(" ")}Q${elbow.join(" ")} ${to.join(" ")}`);

/** A coat stand that has been standing up for a very long time. `alive` is how much of him is a person. */
function him(pen: Pen, colour: string, t: number, alive: number, step: number, turn: number, reach: Joint, back: Joint) {
  const rise = Math.abs(sin(step * Math.PI)) * 2 * alive;
  const wide = mix(1, 0.72 + 0.28 * Math.abs(cos(turn)), alive);
  const foot = sin(step * Math.PI * 2) * 9 * alive;
  if (alive < 0.98) fade(pen, 1 - alive, () => {
    line(pen, colour, 3, "M0-62V0");
    line(pen, colour, 3, "M0-8L-12 0M0-8L12 0");
  });
  fade(pen, alive, () => {
    limb(pen, colour, 6.4, [-3, -44 - rise], [-4 - foot * 0.4, -22], [-5 - foot, -1]);
    limb(pen, colour, 6.4, [3, -44 - rise], [5 + foot * 0.4, -22], [5 + foot, -1]);
    line(pen, colour, 4, `M${-5 - foot}-1.4h${5 * Math.sign(cos(turn) || 1)}M${5 + foot}-1.4h${5 * Math.sign(cos(turn) || 1)}`);
  });
  at(pen, 0, -rise, 0, 1, () => {
    pen.save();
    pen.scale(wide, 1);
    // The coat, with nobody in it at first.
    const flare = sin(turn * 2) * 3 * alive;
    draw(pen, colour, `M-11-78C-6-83 6-83 11-78L${mix(15, 11, alive)}-56L${mix(13, 14, alive) + flare} ${mix(-24, -30, alive)}C6 ${mix(-22, -27, alive)} -6 ${mix(-22, -27, alive)} ${-mix(13, 14, alive) + flare} ${mix(-24, -30, alive)}L${-mix(15, 11, alive)}-56Z`);
    pen.restore();
    // Sleeves hang until there's somebody to hold.
    const [near, off]: [Joint, Joint] = [[mix(15, reach[0], alive), mix(-44, reach[1] + rise, alive)], [mix(-15, back[0], alive), mix(-44, back[1] + rise, alive)]];
    limb(pen, colour, 5.6, [9 * wide, -76], [mix(16, (reach[0] + 9) / 2, alive), mix(-60, max(reach[1] + 14, -74), alive)], near);
    limb(pen, colour, 5.6, [-9 * wide, -76], [mix(-16, (back[0] - 9) / 2, alive), mix(-60, max(back[1] + 14, -72), alive)], off);
    line(pen, colour, 4.4, "M0-80V-88");
    at(pen, 0, -92, sin(t * 1.8) * 0.06 * alive, 1, () => {
      disc(pen, colour, 0, 0, mix(4.6, 6.6, alive), mix(5, 7.8, alive));
      draw(pen, colour, "M-7-4C-7-15 7-15 7-4L12-3.4C12-1.6-12-1.6-12-3.4Z");
    });
  });
}
/** A standard lamp, who has always been the brightest one in the room. */
function her(pen: Pen, colour: string, alive: number, step: number, turn: number, spin: number, reach: Joint, back: Joint) {
  const rise = Math.abs(sin(step * Math.PI)) * 2.4 * alive;
  const foot = sin(step * Math.PI * 2 + 0.5) * 8 * alive;
  fade(pen, 1 - alive, () => {
    line(pen, colour, 2.4, "M0-60V-1");
    draw(pen, colour, "M-11 0C-8-5 8-5 11 0Z");
  });
  fade(pen, alive, () => {
    limb(pen, colour, 4.6, [-2, -40 - rise], [-3 - foot * 0.3, -18], [-3 - foot, -1]);
    limb(pen, colour, 4.6, [2, -40 - rise], [4 + foot * 0.3, -18], [4 + foot, -1]);
  });
  at(pen, 0, -rise, 0, 1, () => {
    // The shade is the skirt. The faster she turns the more of it there is.
    const [wide, lean, hem] = [22 + spin * 11, sin(turn) * 5 * alive, 3 + spin * 2];
    const low = mix(-52, -24 - spin * 5, alive);
    const top = mix(-84, -62, alive);
    draw(pen, colour, `M-7 ${top}H7C9 ${mix(top, low, 0.45)} ${wide * 0.7 + lean} ${mix(top, low, 0.8)} ${wide + lean} ${low}C${wide * 0.5 + lean} ${low + hem} ${wide * 0.2 + lean} ${low - hem * 0.4} ${lean} ${low + hem}C${-wide * 0.3 + lean} ${low - hem * 0.4} ${-wide * 0.6 + lean} ${low + hem} ${-wide + lean} ${low}C${-wide * 0.7 + lean} ${mix(top, low, 0.8)} -9 ${mix(top, low, 0.45)} -7 ${top}Z`);
    if (alive > 0) fade(pen, alive, () => {
      draw(pen, colour, "M-6.4-61C-6-68-8-72-8-80C-5-83 5-83 8-80C8-72 6-68 6.4-61Z");
      limb(pen, colour, 3.9, [7, -79], [(reach[0] + 7) / 2, max(reach[1] + rise + 12, -76)], [reach[0], reach[1] + rise]);
      limb(pen, colour, 3.9, [-7, -79], [(back[0] - 7) / 2, max(back[1] + rise + 12, -74)], [back[0], back[1] + rise]);
      line(pen, colour, 3.6, "M0-81V-88");
      at(pen, 0, -93, -0.1 + sin(turn) * 0.14, 1, () => {
        disc(pen, colour, 0, 0, 5.6, 6.8);
        disc(pen, colour, -4.6, -6, 3.6);
        line(pen, colour, 1.6, `M-6-3C-12-1 ${-14 - spin * 5} ${3 - spin * 5} ${-13 - spin * 9} ${8 - spin * 9}`);
      });
    });
  });
}

export const make: MakeScene = (scale) => {
  // Shadows have no edges. Drawn small and put down large, neither have these.
  const small = document.createElement("canvas");
  const size = Math.min(1.1, scale * 0.5);
  [small.width, small.height] = [Math.ceil(ACROSS * size), Math.ceil(DOWN * size)];
  const soft = small.getContext("2d")!;
  const lights = new Map<string, HTMLCanvasElement>();
  const paper = plate(scale, [0, 0, ACROSS, DOWN], (pen) => {
    for (let x = 0; x < ACROSS; x += 16) bar(pen, "rgb(0 0 0 / 0.05)", x, 0, 8, 162);
    for (let row = 0; row < 11; row++) for (let column = 0; column < 26; column++) {
      const [x, y] = [column * 16 + 4, row * 16 + (column % 2) * 8];
      draw(pen, "rgb(0 0 0 / 0.07)", `M${x} ${y}C${x + 4} ${y - 5} ${x + 4} ${y - 8} ${x} ${y - 10}C${x - 4} ${y - 8} ${x - 4} ${y - 5} ${x} ${y}Z`);
    }
  });
  const poolOf = (colour: string) => {
    let one = lights.get(colour);
    if (!one) {
      if (lights.size > 40) lights.clear();
      const [red, green, blue] = colour.slice(4, -1).split(" ");
      one = document.createElement("canvas");
      one.width = one.height = 128;
      const pen = one.getContext("2d")!;
      const round = pen.createRadialGradient(64, 64, 4, 64, 64, 64);
      for (const [stop, much] of [[0, 1], [0.3, 0.94], [0.55, 0.7], [0.78, 0.3], [1, 0]]) round.addColorStop(stop, `rgb(${red} ${green} ${blue} / ${much})`);
      pen.fillStyle = round;
      pen.fillRect(0, 0, 128, 128);
      lights.set(colour, one);
    }
    return one;
  };

  return (pen, t, part) => {
    // The bulb goes, comes back, thinks about it, and goes.
    const out = ease(126, 128.6, t) - 0.72 * during(t, 128.8, 130.4, 0.5);
    const bright = 1 - out * (1 - ease(160, 172, t));
    const moon = during(t, 128.5, 170, 3);
    const day = ease(162, 184, t);
    const swing = sin(t * 1.24) * mix(6, 2, ease(30, 60, t)) * (1 - day);
    const alive = track([0, 0], [14, 0], [22, 0.25], [28, 0.1], [36, 0.2], [44, 1], [166, 1], [171, 0], [204, 0])(t);
    const colour = ink(t);

    const back = wall(t);
    const strong = max(bright * 0.94, moon * 0.86);
    /** What the lamp throws on the wall: drawn small, and put down large. */
    const shadows = (which: () => void) => {
      soft.setTransform(1, 0, 0, 1, 0, 0);
      soft.clearRect(0, 0, small.width, small.height);
      soft.setTransform(size, 0, 0, size, 0, 0);
      which();
      pen.imageSmoothingEnabled = true;
      fade(pen, mix(strong, 0.34, day), () => pen.drawImage(small, 0, 0, ACROSS, DOWN));
    };
    const bars = t / BAR;
    const dancing = track([0, 0], [44, 0], [50, 1], [128, 1], [138, 0.55], [160, 0.5], [167, 0])(t);
    const step = bars * 3 * 0.5;
    const couple = () => {
      const turn = track([0, 0], [44, 0], [52, 1.6], [84, 13], [122, 30], [140, 34], [166, 38], [204, 38])(t);
      const spin = dancing * track([0, 0], [50, 0.2], [84, 0.55], [104, 1], [122, 0.7], [140, 0.25], [204, 0])(t);
      // They go round each other, and round the room, and get larger when they come near the lamp.
      const [homeHim, homeHer] = [108, 300];
      const meet = ease(36, 46, t) * (1 - ease(163, 171, t));
      const roam = sin(turn * 0.31) * 62 * dancing;
      const near = 1 + 0.16 * sin(turn * 0.31 + 1.2) * dancing + spin * 0.06;
      const apart = 17;
      const [facing, depth] = [cos(turn), sin(turn)];
      const centre = 204 + roam;
      const [xHim, xHer] = [mix(homeHim, centre - apart * facing * near, meet), mix(homeHer, centre + apart * facing * near, meet)];
      const way = facing >= 0 ? 1 : -1;
      // One pair of hands is held out to the side and up. The others are behind a back.
      const handOfHim: Joint = [(xHer - xHim) / near / 2 + depth * 34, -84 + 8 * Math.abs(facing)];
      const handOfHer: Joint = [handOfHim[0] + (xHim - xHer) / near, handOfHim[1]];
      const lean = swing * 0.004;
      const drawHim = () => at(soft, xHim, FLOOR, lean + sin(step * Math.PI) * 0.02 * dancing, near, () => him(soft, colour, t, alive, step, turn, mixed(alive, meet, handOfHim, [20, -58]), mixed(alive, meet, [(xHer - xHim) / near - 5 * way, -62], [-19, -56])));
      const drawHer = () => at(soft, xHer, FLOOR, lean - sin(step * Math.PI) * 0.02 * dancing, near, () => her(soft, colour, alive, step, turn, spin, mixed(alive, meet, handOfHer, [-22, -60]), mixed(alive, meet, [(xHim - xHer) / near + 6 * way, -76], [18, -52])));
      if (depth > 0) (drawHim(), drawHer());
      else (drawHer(), drawHim());
    };
    // The chairs are only chairs. They keep time.
    const chairs = () => {
      for (const [x, much] of [[40, 1], [366, -1]]) at(soft, x, FLOOR, sin(step * Math.PI * 2) * 0.035 * dancing * much, 1, () => {
        soft.scale(much, 1);
        line(soft, colour, 3.4, "M-10 0V-62M12 0V-26M-10-27H12");
        line(soft, colour, 2.4, "M-10-60C-4-64-4-64-10-60M-10-50H-9");
        bar(soft, colour, -12, -64, 5, 40, 2);
        bar(soft, colour, -11, -30, 25, 4, 1.4);
      });
    };

    if (part !== "front") {
      bar(pen, back, -10, -10, 420, 220);
      const middle = 206 + swing;
      fade(pen, max(bright, moon * 0.25, day), () => pen.drawImage(poolOf(pool(t)), middle - 210, 92 - 152, 420, 304));
      if (moon > 0) fade(pen, moon * 0.62, () => {
        // The window, now there's nothing to stop it.
        for (const [column, row] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cut(pen, "#a9c6ee", [[118 + column * 66, 26 + row * 62 - column * 9], [178 + column * 66, 18 + row * 62 - column * 9], [178 + column * 66, 74 + row * 62 - column * 9], [118 + column * 66, 82 + row * 62 - column * 9]]);
      });
      lay(pen, paper);

      shadows(() => {
        if (!part) couple();
        chairs();
      });

      // The skirting, and the floor it stands on.
      wash(pen, [[0, blend(back, "#1c0d0c", 0.55)], [1, blend(back, "#0c0608", 0.82)]], 168, DOWN);
      bar(pen, blend(back, "#ffe2b0", 0.12 * bright + day * 0.3), -10, 163, 420, 5.4);
      bar(pen, blend(back, "#000000", 0.3), -10, 168, 420, 1);
      fade(pen, bright * (1 - day) * 0.34, () => pen.drawImage(poolOf(pool(t)), middle - 170, 166, 340, 44));
    }
    if (part !== "back") {
      // With a title on the wall, they dance in front of it: down to the skirting, which is behind them both.
      if (part) {
        pen.save();
        pen.beginPath();
        pen.rect(0, 0, ACROSS, 165);
        pen.clip();
        shadows(couple);
        pen.restore();
      }
      // What throws them, a good deal smaller, and quite still.
      const thing = blend(blend("#170b0c", wall(t), 0.08), "#3a2a22", day);
      const rim = blend("#ffb65a", "#8fb0e0", moon);
      at(pen, 74, 200, 0, 0.86, () => {
        line(pen, thing, 3, "M0-66V-2M0-6L-10 0M0-6L10 0");
        draw(pen, thing, "M-9-62C-5-66 5-66 9-62L13-22C6-20-6-20-13-22Z");
        disc(pen, thing, 0, -72, 4, 4);
        draw(pen, thing, "M-6-72C-6-81 6-81 6-72L10-71.4C10-70-10-70-10-71.4Z");
        fade(pen, 0.6 * max(bright, moon) * (1 - day * 0.5), () => line(pen, rim, 0.7, "M9-62L13-22M10-71.4L6-72C6-81 0-79.4-2-79"));
      });
      at(pen, 338, 200, 0, 0.8, () => {
        line(pen, thing, 2.4, "M0-60V-2");
        draw(pen, thing, "M-11 0C-8-5 8-5 11 0Z");
        draw(pen, blend(thing, "#f2dfb8", day * 0.7), "M-8-88H8C10-74 16-64 23-56C10-52-10-52-23-56C-16-64-10-74-8-88Z");
        fade(pen, 0.6 * max(bright, moon) * (1 - day * 0.5), () => line(pen, rim, 0.7, "M-8-88C-10-74-16-64-23-56"));
      });
      // The lamp that was left on.
      const on = max(0, bright - day);
      bar(pen, thing, 172, 186, 66, 5, 1);
      line(pen, thing, 3, "M180 190V212M230 190V212");
      at(pen, 205 + swing * 0.2, 186, 0, 1, () => {
        draw(pen, thing, "M-9 0C-6-4-3-5-2-14H2C3-5 6-4 9 0Z");
        draw(pen, blend(thing, "#ffdf9c", on * 0.95), "M-8-31H8L15-13H-15Z");
        if (on > 0) fade(pen, on * 0.62, () => pen.drawImage(poolOf("rgb(255 226 160)"), -34, -56, 68, 68));
        if (on > 0) fade(pen, on, () => draw(pen, "#fffbe6", "M-7.4-30H7.4L13.6-14H-13.6Z"));
      });
      // Somebody's home. A stripe of the landing across the floor.
      const door = ease(166.5, 169, t);
      if (door > 0) fade(pen, door * (1 - ease(180, 196, t)), () => cut(pen, "#ffe7bd", [[400, 168], [400, 206], [mix(400, 290, door), 206], [mix(400, 346, door), 168]]));
      for (let index = 0; index < 16; index++) fade(pen, max(on * 0.5, day * 0.4) * (0.5 + 0.5 * sin(t * 0.8 + index * 2)), () => disc(pen, "#ffdca0", 130 + chance(index) * 150 + sin(t * 0.4 + index) * 9, 60 + chance(index, 3) * 110 - ((t * 1.4 + index * 7) % 20), 0.6));
    }
  };
};
/** Where a hand is: held out before they've met, and in the other's after. */
const mixed = (alive: number, meet: number, together: Joint, alone: Joint): Joint => [mix(alone[0], together[0], alive * meet), mix(alone[1], together[1], alive * meet)];

/** When they leave the picture, and which way: over the wall of the room, right round it, a good deal larger. */
const outings = [[62, 76, 1], [90, 103, -1], [108, 121, 1], [142, 157, -1]] as const;
export const reach = (): Reach => ({
  wall(pen, t, { width, height, picture }) {
    const outing = outings.find(([from, to]) => t > from && t < to);
    if (!outing) return;
    const [from, to, way] = outing;
    const along = (t - from) / (to - from);
    const much = ease(0, 0.12, along) * (1 - ease(0.88, 1, along));
    const moon = ease(128, 132, t);
    // There has to be some light on the wall for there to be a shadow.
    const middle = picture.left + picture.width / 2;
    const wall = pen.createRadialGradient(middle, picture.top + picture.height / 2, picture.height * 0.3, middle, picture.top + picture.height / 2, width * 0.66);
    const [red, green, blue] = [mix(214, 96, moon), mix(120, 128, moon), mix(48, 186, moon)];
    wall.addColorStop(0, `rgb(${red} ${green} ${blue} / ${0.34 * much})`);
    wall.addColorStop(1, `rgb(${red} ${green} ${blue} / ${0.12 * much})`);
    pen.fillStyle = wall;
    pen.fillRect(0, 0, width, height);
    const x = mix(-0.16, 1.16, way > 0 ? along : 1 - along) * width;
    const step = (t / BAR) * 1.5;
    const turn = t * 0.9 * way;
    const size = height / 112;
    const [dark, facing] = ["rgb(14 6 8)", cos(turn) >= 0 ? 1 : -1];
    const [apart, held] = [17 * facing, -80] as const;
    fade(pen, 0.72 * much, () => {
      at(pen, x - apart * size, height * 0.94, 0, size, () => him(pen, dark, t, 1, step, turn, [apart + 26, held], [apart * 2 - 5 * facing, -62]));
      at(pen, x + apart * size, height * 0.94, 0, size, () => her(pen, dark, 1, step, turn, 0.5, [26 - apart, held], [-apart * 2 + 6 * facing, -76]));
    });
  },
});
