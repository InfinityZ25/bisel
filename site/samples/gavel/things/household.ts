import type { Thing } from "../light.js";

export const teapot: Thing = {
  marks: [[67, 190], [200, 121], [200, 312]],
  draw: ({ turned, form, rod, line, flat, ball, close, words, tone, ring }) => {
    const spout = "M270 246C300 240 312 214 322 184C326 172 334 164 344 160L352 170C346 178 342 190 338 206C328 244 308 274 268 282Z";
    const spray = (x: number, y: number, way: 1 | -1) => line(`M${x} ${y}c${way * 14}-16 ${way * 30}-18 ${way * 42}-10`, tone("navy", 2), 2.4) + [[12, -15], [26, -20], [38, -14]].map(([dx, dy]) => `<ellipse cx="${x + way * dx}" cy="${y + dy}" rx="7" ry="3.4" fill="${tone("navy", 2)}" transform="rotate(${way * -40} ${x + way * dx} ${y + dy})"/>`).join("") + `<circle cx="${x + way * 46}" cy="${y - 10}" r="6.5" fill="${tone("wine", 2)}"/><circle cx="${x + way * 46}" cy="${y - 10}" r="2.4" fill="${tone("ochre", 1)}"/>`;
    return (
      rod("M168 156C164 96 236 96 232 156", "walnut", 11) +
      form(spout, "bone", { rim: 3, shade: 8 }) +
      `<g transform="matrix(-1 0 0 1 400 0)">${flat(spout, tone("bone", 3))}${flat("M270 246C300 240 312 214 322 184C326 172 334 164 344 160L347 164C336 172 331 182 326 200C316 236 300 254 268 262Z", tone("bone", 2))}</g>` +
      turned(200, [[52, 178, 1], [84, 200], [92, 240], [76, 284], [50, 300], [44, 306, 1], [52, 312, 1]], "bone", {
        over: spray(196, 262, 1) + spray(204, 262, -1) + line("M200 268v-34", tone("navy", 2), 2.4) + `<circle cx="200" cy="228" r="9" fill="${tone("wine", 2)}"/><circle cx="200" cy="228" r="3.4" fill="${tone("ochre", 1)}"/>` + flat("M100 192Q200 214 300 192V199Q200 221 100 199Z", tone("navy", 2)),
      }) +
      turned(200, [[9, 134, 1], [14, 142], [34, 158], [54, 168], [57, 176, 1]], "bone") +
      ball(200, 125, 10.5, "navy") +
      flat("M66 160l7 3 1 8-9-2z", tone("bone", 0)) +
      close(flat("M205 116l5 1.5-1 3-4.5-1.5z", tone("bone", 0)) + words(200, 311, "E.M. ♥ T.M.", 4.6, tone("bone", 4)) + line("M203 309.8l5 -3.2", tone("bone", 4), 0.5) + ring(200, 171, 56, 1.4, "navy", { gleam: false, cap: false }))
    );
  },
};

export const stool: Thing = {
  marks: [[268, 256], [206, 172], [282, 312]],
  draw: ({ rod, turned, close, words, tone, flat, box, line, oval }) =>
    rod("M226 190L246 296", "oak", 13, { base: 3 }) +
    rod("M158 190L132 314", "oak", 15) +
    rod("M206 194L206 320", "oak", 15) +
    // The keen one: turned, painted, and from somewhere else altogether.
    rod("M258 188L276 306", "bottle", 12) + turned(268, [[9, 238, 1], [13, 246], [9, 254, 1]], "bottle") + turned(273, [[8, 276, 1], [11, 282], [8, 288, 1]], "bottle") +
    line("M148 252L268 246", tone("oak", 3), 7) + line("M148 250.5L268 244.5", tone("oak", 1), 2.5) +
    turned(206, [[88, 170, 1], [92, 176], [90, 188], [82, 196, 1]], "oak") +
    oval(206, 170, 74, 9.5, tone("oak", 1)) + oval(198, 171.5, 52, 6, tone("oak", 0), 'opacity=".5"') +
    box(258, 312, 38, 4, "paper", { depth: 14 }) +
    close(line("M150 168q50 -7 108 0M160 172q48 -5 92 0M172 175q34 -3 70 0", tone("oak", 3), 0.7) + words(277, 315.4, "Doris 4417", 3, tone("navy", 2)) + flat("M264 268h9v5h-9z", tone("paper", 1), 'transform="rotate(8 268 270)"') + words(268.5, 272.2, "GAVEL 12", 2, tone("wine", 2), 'transform="rotate(8 268 270)"')),
};

export const umbrella: Thing = {
  marks: [[150, 150], [214, 300], [200, 66]],
  draw: ({ flat, rod, line, form, close, oval, tone, ball }) => {
    // Eight ribs, and between them lace that hangs in scallops.
    const ribs = [-128, -92, -46, 0, 46, 92, 128];
    const y = (x: number) => 206 + (Math.abs(x) / 128) ** 2 * 8;
    const top = "M200 78";
    const canopy = `${top}C126 82 78 138 72 ${y(-128)}${ribs.slice(1).map((x, index) => `Q${200 + (ribs[index] + x) / 2} ${(y(ribs[index]) + y(x)) / 2 - 22} ${200 + x} ${y(x)}`).join("")}C322 138 274 82 200 78Z`;
    const rib = (x: number) => `M200 78C${200 + x * 0.72} ${84 + Math.abs(x) * 0.1} ${200 + x} ${150} ${200 + x} ${y(x)}`;
    const holes = [0.34, 0.52, 0.7, 0.86].flatMap((share, row) => ribs.slice(1).flatMap((x, index) => {
      const middle = (ribs[index] + x) / 2;
      return [-0.24, 0.24].slice(0, row ? 2 : 1).map((off) => oval(200 + (middle + (row ? off * (x - ribs[index]) : 0)) * Math.sin(share * 1.5), 82 + share * 112 - (1 - Math.abs(middle) / 128) * 3, 2.6 + row * 0.7, 4 + row * 0.9, tone("rose", 3)));
    })).join("");
    return (
      rod("M200 84V300", "ink", 6) + rod("M200 296C200 326 232 326 232 304", "walnut", 11) + ball(232, 301, 6.5, "steel") +
      form(canopy, "bone", { rim: 3, shade: 26, also: holes }) +
      ribs.slice(1, -1).map((x) => line(rib(x), tone("bone", x < -20 ? 4 : 3), 1.6)).join("") +
      ribs.slice(1).map((x, index) => line(`M${200 + ribs[index]} ${y(ribs[index]) + 1}Q${200 + (ribs[index] + x) / 2} ${(y(ribs[index]) + y(x)) / 2 - 21} ${200 + x} ${y(x) + 1}`, tone("rose", x < 0 ? 3 : 2), 4, 'stroke-dasharray="0.5 6"')).join("") +
      rod("M200 80V62", "ink", 5) +
      close(line("M197.5 72h5M197.5 68.5h5", tone("steel", 0), 1) + [[208, 312], [213, 316.5], [219, 319]].map(([cx, cy]) => oval(cx, cy, 1.4, 0.9, tone("walnut", 4))).join("") + [0, 1, 2, 3, 4, 5, 6, 7].map((index) => line(`M${120 + index * 9} ${128 + (index % 2) * 8}q5 -6 10 0t10 0`, tone("rose", 2), 0.7)).join("") + flat("M148 148l4-4 4 4-4 5z", tone("wine", 2)))
    );
  },
};

export const candle: Thing = {
  marks: [[72, 182], [140, 194], [206, 300]],
  draw: ({ turned, form, flat, line, close, tone, oval, rod }) => {
    const flame = (x: number, y: number, way: 1 | -1, out = false) => (out ? line(`M${x} ${y}q${way * -8} -18 2 -34t-6 -34q-6 -14 4 -26`, tone("steel", 1), 3, 'opacity=".55"') : flat(`M${x} ${y + 9}C${x + 18} ${y + 8} ${x + 19} ${y - 14} ${x + 4} ${y - 44}C${x + 2} ${y - 26} ${x - 16} ${y - 14} ${x} ${y + 9}Z`, "var(--g-flame-1)") + flat(`M${x + 1} ${y + 8}C${x + 10} ${y + 6} ${x + 11} ${y - 6} ${x + 3} ${y - 22}C${x} ${y - 12} ${x - 7} ${y - 4} ${x + 1} ${y + 8}Z`, "var(--g-flame-0)"));
    return (
      turned(200, [[10, 226, 1], [13, 236], [7, 250], [16, 262], [9, 274], [14, 288], [50, 304], [62, 310, 1], [62, 316, 1]], "brass") +
      line("M84 194L68 180", tone("ink", 2), 3) + line("M316 194L330 178", tone("ink", 2), 3) +
      form("M84 184H316A10 13 0 0 1 316 212H84A10 13 0 0 1 84 184Z", "bone", { rim: 4, shade: 0, also: flat("M60 203H340V230H60Z", tone("bone", 3)) }) +
      form("M94 206c4 0 4 26 9 26s3-26 9-26zM286 206c5 0 4 34 10 34s4-34 9-34z", "bone", { rim: 2, shade: 3 }) +
      oval(84, 198, 5, 14, tone("bone", 3)) +
      form("M180 188h42l4 32a26 8 0 0 1-50 0z", "brass", { rim: 3, shade: 9 }) +
      flame(66, 178, -1, true) + flame(332, 176, 1) +
      rod("M238 300C262 292 268 268 250 262", "brass", 6) +
      close(line("M150 190q5 -4 9 0q3 5 -1 9M152 193q3 -2.5 5 0q2 3 -1 6M147 188q8 -7 15 1", tone("bone", 4), 0.7) + line("M126 192h16M126 194h16M126 196h16M126 198h16", tone("bone", 4), 0.3) + oval(130, 196.5, 1.2, 0.9, tone("bone", 4)) + oval(136, 194, 1.2, 0.9, tone("bone", 4)) + line("M131 196v-5M137 193.5v-5", tone("bone", 4), 0.4) + flat("M196 309l8-1 3 3-10 1z", tone("steel", 1)))
    );
  },
};

export const safe: Thing = {
  marks: [[188, 236], [142, 280], [188, 196]],
  draw: ({ box, form, turned, line, close, words, tone, flat, oval, ring, ball }) =>
    box(134, 174, 108, 128, "bottle", { depth: 34 }) +
    [[144, 302], [214, 302]].map(([x]) => ring(x + 8, 300, 9, 12, "brass")).join("") + ring(258, 290, 7, 11, "brass") +
    form("M144 184H232V292H144Z", "bottle", { rim: 2.5, shade: 5 }) +
    form("M148 206h-9v14h9zM148 256h-9v14h9z", "brass", { rim: 1.5, shade: 3 }) +
    oval(188, 238, 26, 26, tone("brass", 3)) + oval(189.5, 236.5, 24, 24, tone("brass", 2)) + oval(188, 238, 18, 18, tone("ink", 2)) +
    Array.from({ length: 20 }, (_, index) => { const angle = (index / 20) * Math.PI * 2; return line(`M${188 + Math.cos(angle) * 14} ${238 + Math.sin(angle) * 14}L${188 + Math.cos(angle) * 17} ${238 + Math.sin(angle) * 17}`, tone("bone", 1), index % 5 ? 0.7 : 1.6); }).join("") +
    ball(188, 238, 7.5, "brass") + turned(214, [[4, 252, 1], [4, 276, 1]], "brass") + ball(214, 252, 6, "brass") +
    form("M168 192h40v11h-40z", "brass", { rim: 1, shade: 2 }) +
    turned(196, [[5, 160, 1], [9, 163], [5, 167, 1]], "brass", { gleam: false }) + line("M176 170C178 150 214 150 216 168", tone("brass", 3), 6) + line("M177 169C180 152 213 151 216.5 167", tone("brass", 1), 2) +
    close(words(188, 199.8, "No 1 of 1", 5.5, tone("ink", 2)) + words(188, 227.5, "1", 4, tone("bone", 0)) + words(199, 240, "2", 4, tone("bone", 0)) + words(188, 253, "3", 4, tone("bone", 0)) + line("M141 262l6 12M143 260l3 8", tone("steel", 0), 0.7) + flat("M139 276l12-3 1 2-11 4z", tone("steel", 1))),
};

export const bell: Thing = {
  marks: [[172, 296], [200, 128], [218, 190]],
  draw: ({ turned, ball, close, words, tone, line, ring, oval }) =>
    ball(200, 306, 11, "iron") +
    turned(200, [[12, 178, 1], [30, 184], [46, 208], [52, 246], [66, 282], [84, 296, 1], [84, 303, 1]], "brass") +
    ring(200, 262, 57.5, 3, "brass", { base: 3, gleam: false, cap: false }) + ring(200, 214, 48, 2.5, "brass", { base: 3, gleam: false, cap: false }) +
    ring(200, 172, 14, 8, "brass") +
    turned(200, [[7, 78, 1], [13, 86], [15, 104], [10, 122], [13, 146], [9, 164], [11, 172, 1]], "walnut") + ball(200, 74, 9, "brass") +
    oval(200, 118, 0, 0, "none") +
    close(words(172, 300.5, "“Coming!”", 6, tone("brass", 4), 'transform="rotate(4 172 300)"') + line("M216 184l3 6-3 4 4 8", tone("brass", 4), 0.9) + line("M192 110q6 3 14 0M191 116q8 3 16 0M192 140q6 3 14 0", tone("walnut", 4), 0.6)),
};
