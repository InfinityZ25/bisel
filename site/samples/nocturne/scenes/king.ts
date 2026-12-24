/* A play on a kitchen table. Everything is card, stands in front of something else, and is moved by somebody you can't quite see. */
import { at, bar, blend, cos, cut, disc, draw, ease, line, max, min, mix, PI, raised, sin, TAU, type Pen } from "../posters/press.js";
import { chance, during, fade, glow, lay, lit, plate, track, wash, type MakeScene, type Reach } from "./kit.js";

const [LEFT, RIGHT, TOP, STAGE] = [46, 354, 26, 168];
/** How far the curtain is open: at the start of each act, and shut for good. */
const open = track([0, 0], [17, 0], [23, 1], [74, 1], [77, 0], [79, 0], [83, 1], [122, 1], [125, 0], [127, 0], [131, 1], [182, 1], [186, 0], [189, 0], [193, 1], [208, 1], [214, 0], [225, 0]);

export const make: MakeScene = (scale) => {
  const sharp = scale * 1.15;
  /** A piece of card: its shape, and the shadow it throws on whatever is behind. */
  const card = (box: [number, number, number, number], paint: (pen: Pen) => void, high = 2.6) => plate(sharp, box, (pen) => raised(pen, high, () => {
    // The shadow is the whole piece's, and not one for every part of it.
    const flat = plate(sharp, box, paint);
    pen.drawImage(flat.image, box[0], box[1], box[2], box[3]);
  }, "rgb(24 6 10 / 0.55)"));

  const wave = (ink: string, light: string, size: number) => card([-40, -14, 500, 74], (pen) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(-34, 54);
    for (let x = -34; x < 440; x += size) {
      pen.lineTo(x, 6);
      pen.quadraticCurveTo(x + size * 0.36, 7, x + size * 0.56, -6);
      pen.quadraticCurveTo(x + size * 0.9, -8, x + size * 0.8, 1);
      pen.quadraticCurveTo(x + size * 0.86, 6, x + size, 6);
    }
    pen.lineTo(440, 54);
    pen.fill();
    for (let x = -34; x < 440; x += size) line(pen, light, 1.2, `M${x + size * 0.1} 13Q${x + size * 0.5} 11 ${x + size * 0.86} 13M${x + size * 0.4} 22Q${x + size * 0.8} 20 ${x + size * 1.1} 22`);
  });
  const waves = [wave("#2b6f86", "#4a93a6", 34), wave("#1f5870", "#3a7e93", 42), wave("#17455c", "#2c6a80", 52)];
  const stormy = [wave("#3b4a6b", "#5a6b8f", 34), wave("#2c3855", "#465678", 42), wave("#1f2942", "#364462", 52)];
  const ship = card([-52, -84, 108, 100], (pen) => {
    line(pen, "#6b4226", 2.4, "M0 0V-76M-26 0V-52");
    draw(pen, "#fbf1dc", "M3-72C26-62 28-34 4-24Z");
    draw(pen, "#fbf1dc", "M-3-66C-22-56-20-34-3-28Z");
    draw(pen, "#e6d6b6", "M-28-49C-44-40-42-22-28-18Z");
    disc(pen, "#c9303f", 12, -47, 5.4);
    draw(pen, "#c9303f", "M0-76H15L10-72.6L15-69H0Z");
    draw(pen, "#b5713a", "M-46-13C-24-7 22-7 48-18L36 11H-34Z");
    draw(pen, "#8f5426", "M-41-3C-22 2 24 2 42-5L40-1C24 6-24 6-40 0Z");
    for (const x of [-22, -6, 10, 26]) disc(pen, "#5a3016", x, -4.6, 2.2);
  });
  const king = card([-26, -66, 52, 70], (pen) => {
    draw(pen, "#a81e2f", "M-11-34H11L19 0H-19Z");
    for (const x of [-15, -7.6, 0, 7.6, 15]) disc(pen, "#fffaf0", x, -1.4, 3.8);
    draw(pen, "#f4b731", "M-3-34H3L4.6-6H-4.6Z");
    line(pen, "#a81e2f", 5.4, "M-10-31L-19-18M10-31L20-24");
    disc(pen, "#dda768", -19.4, -16.6, 2.8);
    disc(pen, "#dda768", 20.6, -24.6, 2.8);
    line(pen, "#8f5426", 1.4, "M21-38V-8");
    disc(pen, "#f4b731", 21, -39.6, 2.8);
    draw(pen, "#dda768", "M-8.6-51H8.6V-43C8.6-31-8.6-31-8.6-43Z");
    draw(pen, "#fffaf0", "M-9.4-43C-4-46.4 4-46.4 9.4-43C10-33 5-26 0-23C-5-26-10-33-9.4-43Z");
    for (const x of [-3.7, 3.7]) {
      disc(pen, "#3a1218", x, -46.4, 1.2, 1.5);
      disc(pen, "#e07a52", x * 1.7, -43.2, 1.5);
    }
    cut(pen, "#f4b731", [[-10.4, -50], [-11.6, -63], [-6, -57], [0, -65], [6, -57], [11.6, -63], [10.4, -50]]);
    for (const [x, y] of [[-11.6, -63], [0, -65], [11.6, -63]]) disc(pen, "#c9303f", x, y, 1.6);
  }, 2);
  const sun = card([-34, -34, 68, 68], (pen) => {
    for (let index = 0; index < 14; index++) at(pen, 0, 0, (index / 14) * TAU, 1, () => cut(pen, "#ef9b2d", [[-5, -17], [5, -17], [0, -30]]));
    disc(pen, "#ffce4a", 0, 0, 18.6);
    line(pen, "#a8541a", 1.3, "M-8-3C-7-5-4-5-3-3M3-3C4-5 7-5 8-3M-6 5C-3 9 3 9 6 5");
    for (const x of [-10, 10]) disc(pen, "#f0964a", x, 2.4, 2.6);
  });
  const moon = card([-24, -24, 48, 48], (pen) => {
    draw(pen, "#f3ead0", "M6-20C-10-19-20-8-19 4C-17 16-4 22 8 18C-2 13-6 5-5-3C-4-11 0-17 6-20Z");
    line(pen, "#a59b7c", 1.1, "M-12-1C-11-3-9-3-8-1.4M-11 6C-9 8-7 8-5 6.6");
  });
  const cloud = (ink: string) => card([-44, -24, 88, 44], (pen) => {
    pen.fillStyle = ink;
    pen.beginPath();
    for (const [x, y, size] of [[-24, 4, 12], [-8, -4, 15], [12, -2, 14], [26, 5, 10.6]]) {
      pen.moveTo(x + size, y);
      pen.arc(x, y, size, 0, TAU);
    }
    pen.roundRect(-34, 4, 70, 11.6, 5);
    pen.fill();
  });
  const [fair, foul] = [cloud("#fdf3e0"), cloud("#59607f")];
  const bolt = card([-14, -26, 28, 52], (pen) => cut(pen, "#ffd23f", [[4, -22], [-9, 3], [-1, 3], [-6, 22], [10, -5], [1, -5], [8, -22]]), 1.6);
  const castle = card([-62, -92, 124, 96], (pen) => {
    for (const [x, wide, tall, ink] of [[-34, 26, 54, "#8d7bb0"], [30, 26, 60, "#8d7bb0"], [-4, 44, 46, "#a391c4"], [-2, 18, 72, "#8d7bb0"]] as const) {
      bar(pen, ink, x - wide / 2, -tall, wide, tall + 2);
      for (let step = 0; step * 6.4 < wide - 2; step++) bar(pen, ink, x - wide / 2 + step * 6.4, -tall - 4, 4, 5);
    }
    for (const [x, tall] of [[-34, 58], [30, 64], [-2, 76]]) {
      cut(pen, "#c9303f", [[x - 12, -tall], [x + 12, -tall], [x, -tall - 14]]);
    }
    draw(pen, "#4b3f69", "M-12 2V-14C-12-28 6-28 6-14V2Z");
    for (const [x, y] of [[-34, -34], [30, -40], [-2, -54], [16, -30]]) bar(pen, "#ffd873", x - 2.4, y, 4.8, 7, [2.4, 2.4, 0, 0]);
  });
  const [jaw, head] = [
    card([-60, -10, 130, 46], (pen) => {
      draw(pen, "#d9582f", "M-52 0C-30 26 20 30 62 6L58-2Z");
      for (let x = -40; x < 34; x += 11) cut(pen, "#fffaf0", [[x, 6.4 + 7 * sin(((x + 52) / 116) * PI) - 6], [x + 9, 6.4 + 7 * sin(((x + 58) / 116) * PI) - 6], [x + 4, -6]]);
    }),
    card([-64, -60, 190, 100], (pen) => {
      draw(pen, "#ef7a3c", "M-54 2C-50-34-10-54 40-46C74-40 92-20 100-4L122-28C126-8 124 14 114 32L98 12C84 26 60 26 58 4Z");
      draw(pen, "#d9582f", "M2-49C14-66 42-62 52-44Z");
      for (let row = 0; row < 3; row++) for (let index = 0; index < 5; index++) line(pen, "#d9582f", 1.6, `M${26 + index * 13 + row * 5} ${-32 + row * 13}q6 5 0 10`);
      for (let x = -42; x < 40; x += 12) cut(pen, "#fffaf0", [[x, 1], [x + 9, 1], [x + 4.6, 11]]);
      disc(pen, "#fffaf0", -14, -25, 10.4);
      disc(pen, "#3a1218", -17, -23.6, 5);
      disc(pen, "#fffaf0", -18.6, -25.6, 1.6);
    }),
  ];
  const crab = card([-16, -14, 32, 26], (pen) => {
    line(pen, "#c9303f", 2, "M-9 2L-13 8M-5 4L-8 9M9 2L13 8M5 4L8 9M-9-2L-13-8M9-2L13-8");
    disc(pen, "#e2483f", 0, 0, 10, 6.6);
    for (const x of [-13, 13]) disc(pen, "#e2483f", x, -9, 3.4);
    for (const x of [-3, 3]) disc(pen, "#fffaf0", x, -5.6, 2.2);
    for (const x of [-3, 3]) disc(pen, "#3a1218", x, -5.6, 1);
  }, 1.6);
  const rose = card([-8, -10, 16, 24], (pen) => {
    line(pen, "#3f7a4a", 1.6, "M0-2V12");
    disc(pen, "#d9303f", 0, -4, 4.6);
    disc(pen, "#a81e2f", 0.6, -4.4, 2.2);
  }, 1.4);

  const fold = card([-6, TOP - 12, (RIGHT - LEFT) / 2 + 14, STAGE - TOP + 26], (pen) => {
    const wide = (RIGHT - LEFT) / 2 + 2;
    for (let index = 0; index < 11; index++) {
      const x = (index / 11) * wide;
      const fall = pen.createLinearGradient(x, 0, x + wide / 11, 0);
      fall.addColorStop(0, "#7d1224");
      fall.addColorStop(0.45, "#c42a3c");
      fall.addColorStop(1, "#8a1629");
      pen.fillStyle = fall;
      pen.fillRect(x, TOP - 8, wide / 11 + 0.5, STAGE - TOP + 12 + sin(index * 1.7) * 1.6);
      bar(pen, "#e9b23c", x, STAGE - 5 + sin(index * 1.7) * 1.6, wide / 11 + 0.4, 5, 0.6);
    }
  }, 4);
  const house = plate(scale, [-4, -4, 408, 208], (pen) => raised(pen, 5, () => {
    const flat = plate(scale, [-4, -4, 408, 208], (inner) => {
      bar(inner, "#5a1420", -4, -4, 408, 208);
      // The arch, in three thicknesses of card.
      for (const [out, ink] of [[14, "#7d2130"], [8, "#d99a2b"], [4, "#f2bf4c"]] as const) {
        bar(inner, ink, LEFT - out, TOP - out, RIGHT - LEFT + out * 2, 200, [26 + out, 26 + out, 0, 0]);
      }
      for (const x of [22, 378]) for (let y = 40; y < 180; y += 26) {
        disc(inner, "#7d2130", x, y, 8.6);
        disc(inner, "#d99a2b", x, y, 4.6);
      }
      for (let index = 0; index < 13; index++) disc(inner, "#fff3cf", LEFT - 6 + (index / 12) * (RIGHT - LEFT + 12), 13 - sin((index / 12) * PI) * 4, 2);
      bar(inner, "#d99a2b", -4, STAGE + 6, 408, 3);
      bar(inner, "#6e1a28", -4, STAGE + 9, 408, 40);
      inner.globalCompositeOperation = "destination-out";
      bar(inner, "#000", LEFT, TOP, RIGHT - LEFT, STAGE - TOP + 6, [26, 26, 0, 0]);
    });
    pen.drawImage(flat.image, -4, -4, 408, 208);
  }, "rgb(14 2 6 / 0.75)"));
  const shell = card([-12, -14, 24, 20], (pen) => {
    draw(pen, "#d99a2b", "M-10 2C-11-12 11-12 10 2Z");
    for (const lean of [-0.7, -0.35, 0, 0.35, 0.7]) line(pen, "#a86a16", 0.8, `M0 2L${sin(lean) * 11} ${-cos(lean) * 9}`);
  }, 2);
  const [foot, spotlight] = [glow(scale, "#ffcf7d", 70), glow(scale, "#ffe9bd", 120, 10)];

  const string = (pen: Pen, x: number, y: number) => line(pen, "rgb(255 244 220 / 0.55)", 0.5, `M${x} ${TOP - 6}V${y}`);

  return (pen, t, part) => {
    const storm = during(t, 78, 131, 2);
    const deep = during(t, 126, 187, 2);
    const parted = open(t);
    /** Somebody turns the handle, and not quite evenly. */
    const handle = t * 1.7 + sin(t * 2.3) * 0.2;
    const rough = 1 + storm * 1.6;
    const swing = (seed: number) => sin(t * 1.1 + seed) * (2 + storm * 5);
    /** Clouds, on strings. The first of them is nearer than a title. */
    const clouds = [[96, 58, 2], [200, 46, 3], [252, 74, 6]];
    const hang = (some: number[][]) => {
      if (deep && !storm) return;
      for (const [x, y, seed] of some) {
        const place = LEFT - 40 + ((x + t * (3 + storm * 8)) % 390);
        string(pen, place, y - 14 + swing(seed) * 0.4);
        lay(pen, storm > 0.5 ? foul : fair, place, y + swing(seed) * 0.4);
      }
    };
    if (part !== "front") {
      const sky = blend(blend("#8ec5cf", "#3a4166", storm), "#1d3a5e", deep);
      wash(pen, [[0, blend(sky, "#ffffff", 0.05)], [1, blend(blend("#f6e0b4", "#5a5f86", storm), "#2f6d86", deep)]], TOP - 6, STAGE + 8);
      pen.save();
      pen.beginPath();
      pen.rect(LEFT - 2, TOP - 2, RIGHT - LEFT + 4, STAGE - TOP + 10);
      pen.clip();

      // What hangs from the ceiling.
      const sunDown = mix(-40, 68, ease(24, 31, t)) + ease(74, 80, t) * -120 + ease(189, 196, t) * 130;
      if (sunDown > -40) {
        string(pen, 292 + swing(1), sunDown - 26);
        at(pen, 292 + swing(1), sunDown, sin(t * 0.8) * 0.12, 1, () => lay(pen, sun));
      }
      const moonDown = mix(-40, 60, ease(128, 136, t)) - ease(180, 186, t) * 120;
      if (moonDown > -30) {
        string(pen, 104 + swing(4), moonDown - 18);
        at(pen, 104 + swing(4), moonDown, sin(t) * 0.06, 1, () => lay(pen, moon));
      }
      hang(clouds.slice(part ? 1 : 0));
      if (storm > 0.4) for (const [index, when] of [88, 93.4, 101.2, 108, 113.6].entries()) {
        const fallen = ease(when, when + 0.4, t) - ease(when + 1.6, when + 2.2, t);
        if (fallen <= 0) continue;
        const x = [120, 262, 178, 300, 140][index];
        string(pen, x, mix(-30, 66, fallen) - 20);
        at(pen, x, mix(-30, 66, fallen) + 4, sin(t * 6) * 0.08, 1, () => lay(pen, bolt));
      }
      // Rain is tinsel. Everybody knows it's tinsel.
      if (storm > 0) fade(pen, storm * 0.55, () => { for (let index = 0; index < 44; index++) bar(pen, "#e8eef6", LEFT + ((index * 7.3 + chance(index) * 5) % 306), TOP + ((chance(index, 2) * 150 + t * 120) % 150) - 10, 0.7, 11); });

      // Fish country, for the third act.
      if (deep > 0.01) fade(pen, deep, () => { for (let index = 0; index < 5; index++) {
        const x = 74 + index * 62;
        pen.fillStyle = blend("#1f5a50", "#3f8f74", chance(index, 3));
        pen.beginPath();
        pen.moveTo(x - 6, STAGE + 4);
        for (let up = 0; up < 60 + chance(index) * 30; up += 8) pen.lineTo(x - 4 + sin(up * 0.12 + t * 1.3 + index) * 5, STAGE - up);
        for (let up = 60 + chance(index) * 30; up > 0; up -= 8) pen.lineTo(x + 4 + sin(up * 0.12 + t * 1.3 + index) * 5, STAGE - up);
        pen.fill();
      } });

      const castleUp = ease(56, 66, t) - ease(74, 77, t) + ease(189, 192, t);
      lay(pen, castle, 104, STAGE + 98 - castleUp * 118);
      const set = storm > 0.5 ? stormy : waves;
      const roll = (index: number) => [sin(handle + index * 2.1) * (9 + index * 3) * rough, cos(handle * 0.9 + index * 1.4) * 2.6 * rough];
      const level = 134 + deep * 10;
      lay(pen, set[0], LEFT - 10 + roll(0)[0], level + roll(0)[1]);

      // The ship goes over, comes back without a mast to speak of, and is eaten.
      const sail = t < 78 ? mix(-60, 186, ease(30, 56, t)) : t < 128 ? mix(20, 210, ease(80, 104, t)) : 170;
      const sinks = ease(116, 123, t) * 90 + (deep > 0.5 ? 130 : 0) - ease(187, 190, t) * 130 - ease(187, 190, t) * 90;
      const pitch = sin(handle) * 0.07 * rough + ease(114, 120, t) * 0.7 * (1 - ease(186, 190, t));
      at(pen, LEFT + sail, level + 8 + sinks + cos(handle) * 2.4 * rough, pitch, 0.92, () => {
        if (t < 116 || t > 186) at(pen, 33, -7, 0, 0.84, () => lay(pen, king));
        lay(pen, ship);
      });
      lay(pen, set[1], LEFT - 26 + roll(1)[0], level + 13 + roll(1)[1]);

      // Act three. He would like it known that he isn't afraid.
      if (deep > 0.3 || (t > 125 && t < 190)) {
        const walk = mix(110, 214, ease(134, 146, t));
        const held = ease(158, 161, t);
        const comes = mix(520, 268, ease(140, 157, t)) - 16 * during(t, 156, 164, 1.4) + ease(170, 182, t) * 320;
        const mouth = 0.1 + 0.42 * during(t, 148, 160.4, 1.4) + 0.05 * sin(t * 3) + 0.34 * during(t, 166, 172, 0.7);
        const spat = ease(167.4, 169.4, t);
        const inside = held * (1 - spat);
        if (inside < 0.98) at(pen, LEFT + walk - 46 - spat * 74, STAGE + 2 - Math.abs(sin(t * 4)) * 2.2 * (1 - held) - sin(spat * PI) * 54, sin(t * 4) * 0.06 * (1 - held) - spat * TAU, 1, () => fade(pen, 1 - inside, () => lay(pen, king)));
        at(pen, comes, 118 + sin(t * 1.3) * 5, sin(t * 0.9) * 0.05, 1.06, () => {
          at(pen, 34, 4, -mouth, 1, () => lay(pen, jaw, -34, 0));
          at(pen, 34, 0, mouth * 0.5, 1, () => lay(pen, head, -34, 0));
        });
        string(pen, comes + 20, 74);
        for (let index = 0; index < 9; index++) fade(pen, deep * 0.7, () => disc(pen, "#d6f0ee", comes - 60 + sin(index * 3 + t) * 7, 130 - ((t * 16 + index * 15) % 110), 1.4 + (index % 3)));
      }
      lay(pen, set[2], LEFT - 40 + roll(2)[0], level + 26 + roll(2)[1]);
      const scuttle = LEFT + 30 + ((t * 9) % 420);
      if (t > 60 && t < 74) at(pen, scuttle - 90, STAGE - 1 - Math.abs(sin(t * 9)) * 1.6, sin(t * 9) * 0.1, 0.9, () => lay(pen, crab));

      // Everybody, for the bow.
      if (t > 188) {
        const bow = max(during(t, 195, 198.5, 1), during(t, 202, 205.5, 1));
        for (const [index, one] of [crab, king].entries()) at(pen, 168 + index * 52, STAGE + 1, bow * 0.5 * (index ? 1 : -1), index ? 1.05 : 1.2, () => lay(pen, one));
        for (let index = 0; index < 9; index++) {
          const when = 196 + index * 1.05;
          const flight = min(1, max(0, (t - when) / 1.1));
          if (flight > 0) at(pen, mix(120 + index * 30, 128 + index * 17, flight), mix(214, STAGE - 1, flight) - sin(flight * PI) * 70, flight * 5 + index, 0.9, () => lay(pen, rose));
        }
      }
      // Light from the front, where the audience is.
      lit(pen, () => {
        const one = ease(6, 9, t) * (1 - ease(17, 22, t));
        lay(pen, spotlight, 200, 132, one * 0.6);
      });
      pen.restore();
    }
    if (part !== "back") {
      pen.save();
      pen.beginPath();
      pen.rect(LEFT - 2, TOP - 14, RIGHT - LEFT + 4, STAGE - TOP + 22);
      pen.clip();
      if (part) hang(clouds.slice(0, 1));
      const drawn = 1 - parted * 0.86;
      const stir = sin(t * 2.2) * 0.008 * (1 - parted);
      for (const side of [1, -1]) {
        pen.save();
        pen.translate(side > 0 ? LEFT : RIGHT, 0);
        pen.scale(side * (drawn + stir), 1);
        lay(pen, fold);
        pen.restore();
      }
      // Somebody's shoes.
      fade(pen, 1 - ease(16, 19, t), () => { for (const x of [212, 222]) draw(pen, "#1a0a0e", `M${x - 4} ${STAGE + 4}C${x - 4} ${STAGE - 3} ${x + 1} ${STAGE - 3} ${x + 1} ${STAGE - 1}C${x + 6} ${STAGE - 1} ${x + 7} ${STAGE + 2} ${x + 7} ${STAGE + 4}Z`); });
      lit(pen, () => lay(pen, spotlight, 200, 104, ease(5, 8, t) * (1 - ease(17, 22, t)) * 0.55 + during(t, 214, 224, 2) * 0.4));
      pen.restore();
      lay(pen, house);
      const lights = 0.55 + 0.45 * parted - storm * 0.3;
      for (let index = 0; index < 6; index++) {
        const x = 70 + index * 52;
        lit(pen, () => lay(pen, foot, x, STAGE + 10, 0.3 * lights));
        lay(pen, shell, x, STAGE + 14);
      }
      // One lamp, and the kitchen it's in.
      const dim = pen.createRadialGradient(200, 100, 90, 200, 100, 250);
      dim.addColorStop(0, "transparent");
      dim.addColorStop(1, "rgb(10 2 6 / 0.72)");
      pen.fillStyle = dim;
      pen.fillRect(-4, -4, 408, 208);
    }
  };
};

/** The weather is thrown by hand, and some of it goes over the edge of the stage. So does what's thrown back. */
export const reach = (): Reach => ({
  over(pen, t, { width, height, rows }) {
    const [storm, bow] = [during(t, 84, 130, 3), during(t, 193, 213, 2)];
    const inks = bow > storm ? ["#d9303f", "#f4b731", "#fffaf0", "#3f8f74", "#d9303f"] : ["#e8eef6", "#aebfe0", "#e8eef6", "#ffd23f"];
    const [tall, many] = [height - rows + 40, Math.round(min(34, width / 28))];
    fade(pen, max(storm, bow), () => {
      for (let index = 0; index < many; index++) {
        const pace = 34 + chance(index, 4) * 40;
        const down = (chance(index, 2) * tall + t * pace) % tall;
        const x = chance(index) * width + sin(t * 1.3 + index * 2) * 16;
        // It comes out of the dark, and doesn't quite reach the floor.
        fade(pen, ease(0, 44, down) * (1 - ease(tall * 0.7, tall * 0.95, down)) * 0.92, () => at(pen, x, rows - 20 + down, sin(t * 0.9 + index) * 0.7 + index, 1, () => {
          pen.scale(1, cos(t * (1.6 + chance(index, 7) * 1.8) + index * 3));
          bar(pen, inks[index % inks.length], -6, -3.6, 12, 7.2, 0.6);
        }));
      }
    });
  },
});
