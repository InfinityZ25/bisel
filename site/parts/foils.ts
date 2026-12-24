/* What's stamped in foil on the example cards: drawings in one colour, where the foil goes. 250 by 350, as the cards are. */
const round = (value: number) => Math.round(value * 100) / 100;
const at = (x: number, y: number, far: number, turn: number) => `${round(x + far * Math.sin(turn))} ${round(y - far * Math.cos(turn))}`;
const all = (count: number, each: (index: number) => string) => Array.from({ length: count }, (_, index) => each(index)).join("");
const image = (inside: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350" preserveAspectRatio="none" fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`)}")`;

/** Four points, drawn in towards the middle. */
const star = (x: number, y: number, size: number) => `<path fill="#000" stroke="none" d="M${x} ${y - size}Q${x} ${y} ${x + size} ${y}Q${x} ${y} ${x} ${y + size}Q${x} ${y} ${x - size} ${y}Q${x} ${y} ${x} ${y - size}z"/>`;
/** Two lines round the edge, with the corners cut out for a star each. */
const frame = `<path stroke-width="1.6" d="M30 11H220Q220 30 239 30V320Q220 320 220 339H30Q30 320 11 320V30Q30 30 30 11z"/><path stroke-width=".7" d="M34 16H216Q217 33 234 34V316Q217 317 216 334H34Q33 317 16 316V34Q33 33 34 16z"/>${[[19, 19], [231, 19], [19, 331], [231, 331]].map(([x, y]) => star(x, y, 6)).join("")}`;

/** One wave of the old pattern: rings, as far down as the two waves in front of it leave them in sight. */
const scale = (x: number, y: number) =>
  [16.5, 12.6, 8.7, 4.8]
    .map((size) => {
      let turn = 0;
      while (turn < Math.PI && Math.hypot(16.5 - size * Math.sin(turn), 14 + size * Math.cos(turn)) > 16.5) turn += 0.02;
      return `<path stroke-width="${size > 16 ? 1.3 : 0.8}" d="M${at(x, y, size, -turn)}A${size} ${size} 0 ${turn > Math.PI / 2 ? 1 : 0} 1 ${at(x, y, size, turn - 0.001)}"/>`;
    })
    .join("");

/** A lamp, with light all round it. */
export const lampFoil = image(
  frame +
    all(48, (index) => {
      const turn = (index / 48) * 2 * Math.PI;
      const far = index % 4 === 0 ? 100 : index % 2 ? 70 : 84;
      const wide = index % 4 === 0 ? 0.03 : 0.016;
      return `<path fill="#000" stroke="none" d="M${at(125, 158, 52, turn - wide)}L${at(125, 158, far, turn)}L${at(125, 158, 52, turn + wide)}z"/>`;
    }) +
    '<circle cx="125" cy="158" r="46"/><circle cx="125" cy="158" r="42.5" stroke-width=".7"/>' +
    '<path stroke-width="1.6" d="M115 182C115 174 104 168 104 152A21 21 0 0 1 146 152C146 168 135 174 135 182z"/><path d="M115 186h20M116 190h18M118 194h14"/><path fill="#000" d="M121 198h8l-2 3h-4z"/>' +
    '<path d="M119 182 116 156q3-7 6 0t6 0 6 0L131 182" stroke-width="1"/>' +
    [[40, 66, 5], [210, 66, 5], [46, 252, 4], [204, 252, 4], [66, 44, 3], [184, 44, 3], [30, 160, 3], [220, 160, 3]].map(([x, y, size]) => star(x, y, size)).join("") +
    '<path d="M40 271H210M40 274.5H210" stroke-width=".7"/>',
);

/** Only the picture in the card, and not its frame. */
export const windowFoil = image('<rect fill="#000" stroke="none" x="17" y="40" width="216" height="232" rx="7"/>');

/** The moon over water, and how it pulls. */
export const tideFoil = image(
  frame +
    '<path fill="#000" stroke="none" d="M148 82A43 43 0 1 0 160 140A36 36 0 1 1 148 82z"/>' +
    all(3, (index) => `<circle cx="125" cy="118" r="${50 + index * 7}" stroke-width="${index ? 0.8 : 1.4}" stroke-dasharray="${index % 2 ? "0.1 5" : "none"}"/>`) +
    `<clipPath id="w"><path d="M22 190H228V258H22z"/></clipPath><g clip-path="url(#w)">${all(6, (row) => all(9, (index) => scale(index * 33 + (row % 2 ? 9.5 : 26) - 33, 206 + row * 14)))}</g>` +
    [[40, 60, 5], [206, 74, 4], [48, 150, 3], [212, 162, 4], [186, 42, 3], [74, 40, 3]].map(([x, y, size]) => star(x, y, size)).join("") +
    '<path d="M40 262H210M40 265.5H210" stroke-width=".7"/>',
);

/** A flower laid in mother-of-pearl: every petal a piece of its own, with the lacquer showing between them. */
export const inlayFoil = image(
  `<path stroke-width="1.6" d="M22 11H228Q239 11 239 22V328Q239 339 228 339H22Q11 339 11 328V22Q11 11 22 11z"/><g fill="#000" stroke="none">${[[8, 26, 9, 5.4], [13, 50, 24, 5.6], [18, 76, 46, 6], [24, 100, 71, 5.6]].map(([count, far, near, wide], ring) =>
    all(count, (index) => {
      const turn = ((index + (ring % 2) / 2) / count) * 2 * Math.PI;
      const petal = (out: number, across: number) => `${round(125 + out * Math.sin(turn) + across * Math.cos(turn))} ${round(150 - out * Math.cos(turn) + across * Math.sin(turn))}`;
      return `<path d="M${petal(near, 0)}C${petal(near + 5, -wide * 1.5)} ${petal(far - 6, -wide * 1.7)} ${petal(far, 0)}C${petal(far - 6, wide * 1.7)} ${petal(near + 5, wide * 1.5)} ${petal(near, 0)}z"/>`;
    }),
  ).join("")}<circle cx="125" cy="150" r="6"/>${[[42, 44], [208, 44], [42, 262], [208, 262]].map(([x, y]) => all(5, (index) => {
    const turn = (index / 5) * 2 * Math.PI;
    return `<ellipse cx="${x}" cy="${y - 7}" rx="3.4" ry="5.4" transform="rotate(${round((turn * 180) / Math.PI)} ${x} ${y})"/>`;
  })).join("")}</g>`,
);
