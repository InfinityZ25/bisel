import type { Thing } from "../light.js";

const around = (cx: number, cy: number, r: number, share: number): [number, number] => [cx + Math.sin(share * Math.PI * 2) * r, cy - Math.cos(share * Math.PI * 2) * r];

export const telephone: Thing = {
  marks: [[92, 296], [226, 214], [138, 262]],
  draw: ({ form, rod, line, oval, flat, words, tone, close, inside, ball }) =>
    form("M168 292C172 236 192 184 210 176H274C292 184 312 236 316 292Z", "wine", { rim: 4, shade: 16 }) + form("M160 290H324V304C324 312 320 316 312 316H172C164 316 160 312 160 304Z", "wine", { rim: 2.4, shade: 8, base: 3 }) +
    // Nothing on it. It has been like that since the spring.
    rod("M208 180V166C208 156 194 156 192 148M276 180V166C276 156 290 156 292 148M208 168H276", "steel", 6) +
    oval(242, 236, 46, 46, tone("wine", 4)) + oval(243, 235, 43, 43, tone("steel", 1)) + inside("M200 235a43 43 0 1 1 86 0a43 43 0 1 1 -86 0Z", flat("M180 190h60L200 290h-30z", tone("steel", 2))) +
    Array.from({ length: 9 }, (_, index) => { const [x, y] = around(243, 235, 31, 0.1 + index * 0.082); return oval(x, y, 7, 7, tone("ink", 3)) + oval(x + 0.8, y + 0.8, 5.6, 5.6, tone("bone", 1)) + words(Math.round(x * 10) / 10 + 0.8, Math.round(y * 10) / 10 + 4, String(index + 1), 8, tone("ink", 2)); }).join("") +
    oval(...around(243, 235, 31, 0.83), 7, 7, tone("ink", 4)) + oval(243, 235, 17, 17, tone("steel", 3)) + oval(244, 234, 15, 15, tone("bone", 1)) + words(244, 237, "Merrin 40", 5.5, tone("ink", 2)) + ball(290, 262, 3, "steel") +
    // It lies where she put it.
    line("M160 300C140 306 128 292 136 278S158 262 150 246 126 250 122 262", tone("ink", 3), 5) + line("M160 299C140 305 129 292 137 278S159 262 151 246 127 250 123 262", tone("ink", 1), 1.6, 'stroke-dasharray="2 3"') +
    form("M56 312C44 300 48 276 66 268C78 263 90 268 92 278L132 262C130 252 138 244 150 246C168 250 170 276 156 288C148 294 138 292 134 284L98 300C100 312 84 324 68 319C62 317 58 315 56 312Z", "wine", { rim: 3, shade: 6 }) + oval(66, 294, 7, 13, tone("wine", 4), 'transform="rotate(-20 66 294)"') +
    close([0, 1, 2, 3, 4].map((index) => oval(63 + (index % 2) * 5, 287 + index * 3.4, 0.9, 1.1, tone("ink", 4))).join("") + line("M100 290q-3 -3 0 -6M104 289q-4 -5 0 -10M108 288q-5 -7 0 -14", tone("bone", 1), 0.7) + line("M136 274l6 -3M134 270l6 -2", tone("bone", 1), 0.8)),
};

export const hourglass: Thing = {
  marks: [[226, 158], [200, 280], [206, 314]],
  draw: ({ turned, glass, inside, flat, line, tone, close, words, oval, rod }) => {
    const bulbs = "M150 84C146 134 188 164 194 188C190 214 146 244 150 298H250C254 244 210 214 206 188C212 164 254 134 250 84Z";
    const post = (x: number) => turned(x, [[6, 82, 1], [4, 96], [7, 132], [4, 176], [7, 190], [4, 204], [7, 250], [4, 288], [6, 300, 1]], "walnut");
    return (
      turned(200, [[78, 298, 1], [84, 304], [80, 316, 1]], "walnut") + rod("M200 84V296", "walnut", 7, { base: 3 }) +
      inside(bulbs, flat("M100 60H300V320H100Z", tone("sky", 1), 'opacity=".35"') + flat("M140 146Q200 158 260 146L206 190H194Z", tone("sand", 2)) + flat("M140 146Q200 158 260 146Q200 136 140 146Z", tone("sand", 1)) + flat("M140 146Q170 152 190 153L200 190H194Z", tone("sand", 3)) + flat("M140 302C150 290 184 254 200 250C216 254 250 290 260 302Z", tone("sand", 2)) + flat("M140 302C150 290 184 254 200 250C188 270 178 288 176 302Z", tone("sand", 3)) + line("M200 186V252", tone("sand", 2), 2.4)) +
      glass(bulbs, 6) + line("M236 96C236 126 220 146 212 160M212 218C224 232 236 252 238 280", "var(--g-glass-0)", 5) +
      post(130) + post(270) + turned(200, [[78, 74, 1], [84, 80], [80, 90, 1]], "walnut") +
      oval(224, 160, 5, 3.6, tone("rose", 2), 'transform="rotate(-50 224 160)"') +
      close(line("M222 159q2 1 3 3M224 157q2 1 2 3", tone("rose", 4), 0.5) + ["Sorry", "sorry", "Sorry.", "sorry"].map((text, index) => words(162 + index * 25, 311 + (index % 2) * 1.5, text, 5 - (index % 2), tone("walnut", 4), `transform="rotate(${(index % 3) * 4 - 4} ${162 + index * 25} 311)"`)).join("") + flat("M198 278l2-3 2 3v3l-1.2-1-0.8 1.5-0.8-1.5-1.2 1z", tone("bone", 0)))
    );
  },
};

export const trumpet: Thing = {
  marks: [[196, 150], [48, 170], [330, 196]],
  draw: ({ rod, turned, ring, oval, flat, tone, close, move, line, box }) => {
    const tube = (d: string) => rod(d, "brass", 13);
    return (
      box(96, 292, 196, 22, "walnut", { depth: 22 }) + rod("M120 294V206M256 292V228", "walnut", 9) + rod("M107 196a13 13 0 0 0 26 0M243 216a13 13 0 0 0 26 0", "walnut", 7) +
      // The knot, laid over itself in the order it was tied.
      tube("M238 172C262 150 262 104 222 96C176 88 152 122 160 156") + tube("M66 172H150C196 172 226 160 232 130") + tube("M160 152C168 206 220 226 262 212") + tube("M232 134C238 104 208 100 194 120C176 146 206 180 238 172") + tube("M150 172C172 172 190 168 204 160") +
      tube("M254 214C290 202 300 196 318 196") +
      move(turned(0, [[8, 0, 1], [9, 14], [16, 34], [44, 52, 1], [46, 56, 1]], "brass"), "matrix(0 -1 1 0 296 196)") + oval(352, 196, 8, 46, tone("brass", 1)) + oval(352, 196, 6, 41, tone("brass", 4)) + oval(354, 206, 4, 26, tone("brass", 3)) +
      turned(98, [[8, 132, 1], [8, 188, 1]], "brass") + turned(120, [[8, 132, 1], [8, 194, 1]], "brass") + turned(142, [[8, 132, 1], [8, 188, 1]], "brass") + [98, 120, 142].map((x, index) => rod(`M${x} 130V${118 - (index === 1 ? 0 : 6)}`, "steel", 4) + ring(x, 106 + (index === 1 ? 7 : 0), 9, 6, "bone")).join("") + tube("M74 188H150") + rod("M72 174C54 176 54 188 74 188", "brass", 11) +
      move(turned(0, [[9, 0, 1], [6, 6], [4, 20], [6, 30, 1]], "steel"), "matrix(0 -1 1 0 36 172)") +
      close(line("M186 146q8 6 16 2M190 141q8 5 14 2", tone("brass", 4), 0.6) + flat("M349 214c4 -8 8 -6 9 0l1 14c-4 6 -10 4 -10 0z", tone("wine", 2)) + line("M349 220h10", tone("bone", 0), 2) + line("M46 167v10M49 168v8", tone("steel", 4), 0.6))
    );
  },
};

export const clock: Thing = {
  marks: [[246, 196], [196, 176], [200, 280]],
  draw: ({ form, turned, flat, line, oval, words, tone, close, ring, inside, ball }) => {
    const [cx, cy, r] = [200, 184, 62];
    const hand = (share: number, length: number, width: number) => { const [x, y] = around(cx, cy, length, share); const [a, b] = around(cx, cy, width, share + 0.25); const [c, d] = around(cx, cy, width, share - 0.25); const [e, f] = around(cx, cy, 14, share + 0.5); return flat(`M${a.toFixed(1)} ${b.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}L${e.toFixed(1)} ${f.toFixed(1)}Z`, tone("ink", 2)); };
    return (
      ball(200, 72, 9, "brass") + turned(200, [[8, 80, 1], [14, 92, 1]], "brass") +
      form("M96 304V206C96 132 142 90 200 90C258 90 304 132 304 206V304Z", "walnut", { rim: 5, shade: 18 }) + form("M110 296V208C110 142 150 104 200 104C250 104 290 142 290 208V296Z", "walnut", { rim: 0, shade: 0, base: 3 }) +
      form("M80 300H320L326 316H74Z", "walnut", { rim: 3, shade: 12 }) + [92, 308].map((x) => ring(x, 312, 11, 7, "brass")).join("") +
      oval(cx, cy, r + 9, r + 9, tone("brass", 4)) + oval(cx + 1.5, cy - 1.5, r + 7, r + 7, tone("brass", 1)) + oval(cx, cy, r + 2, r + 2, tone("brass", 3)) + oval(cx, cy, r, r, tone("bone", 1)) +
      inside(`M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`, flat(`M${cx - 70} ${cy - 70}H${cx + 10}L${cx - 50} ${cy + 80}H${cx - 80}Z`, tone("bone", 2))) +
      Array.from({ length: 13 }, (_, index) => { const [x, y] = around(cx, cy, 49, index / 13); const odd = index === 3; return words(Math.round(x * 10) / 10, Math.round((y + 4.5) * 10) / 10, String(index === 0 ? 12 : index < 3 ? index : index === 3 ? 13 : index - 1), 12.5, tone(odd ? "wine" : "ink", 2)); }).join("") +
      Array.from({ length: 65 }, (_, index) => { const [x, y] = around(cx, cy, 60, index / 65); return oval(x, y, index % 5 ? 0.5 : 1.2, index % 5 ? 0.5 : 1.2, tone("ink", 2)); }).join("") +
      hand(0.215, 30, 4) + hand(0.93, 46, 3) + ball(cx, cy, 4.5, "brass") +
      form("M168 262H232V288H168Z", "brass", { rim: 1.6, shade: 4 }) + oval(200, 275, 9, 9, tone("ink", 4)) + oval(200, 275, 5, 8, tone("brass", 2)) +
      close(flat("M240 211h10v3h-10z", tone("walnut", 2)) + flat("M241 208h8v3h-8z", tone("sky", 1)) + oval(242.5, 208.5, 1.4, 1, tone("bone", 0)) + line("M240 208v7M250 210v5", tone("walnut", 3), 0.7) + words(200, 286.5, "Finished at last. What time is it?", 3.4, tone("ink", 3)) + line("M182 158l3 -1", tone("steel", 0), 0.7))
    );
  },
};

export const gramophone: Thing = {
  marks: [[214, 232], [176, 246], [196, 118]],
  draw: ({ box, form, turned, rod, oval, flat, line, words, tone, close, inside, ring, ball }) => {
    const mouth = "M96 128a92 62 0 1 1 184 0a92 62 0 1 1 -184 0Z";
    return (
      box(108, 306, 170, 10, "oak", { depth: 38 }) + box(116, 256, 152, 50, "oak", { depth: 34 }) + form("M128 266H256V297H128Z", "oak", { rim: 2, shade: 4, base: 3 }) + ball(192, 282, 5, "brass") +
      rod("M300 282h22v-24", "steel", 6) + ball(322, 254, 7, "walnut") +
      oval(196, 246, 60, 12, tone("ink", 4)) + oval(196, 243, 60, 12, tone("ink", 2)) + oval(196, 243, 44, 8.5, tone("ink", 3)) + oval(196, 243, 40, 7.6, tone("ink", 2)) + oval(196, 243, 18, 4, tone("wine", 2)) + flat("M196 243L250 236A60 12 0 0 1 256 242Z", tone("ink", 0), 'opacity=".5"') +
      // The horn: a neck, and a flower that leans towards whoever's listening.
      rod("M286 244C300 214 280 196 254 178", "brass", 13) + form("M264 196C236 190 200 176 150 172L250 92C262 128 270 160 278 184Z", "bottle", { rim: 4, shade: 10 }) +
      form(mouth, "bottle", { rim: 0, shade: 0, base: 1 }) + inside(mouth, oval(200, 134, 84, 56, tone("bottle", 3)) + oval(212, 142, 56, 36, tone("bottle", 4)) + oval(224, 150, 24, 15, tone("ink", 4)) + Array.from({ length: 11 }, (_, index) => { const [x, y] = around(188, 128, 120, index / 11 + 0.02); return line(`M224 150L${x.toFixed(0)} ${(128 + (y - 128) * 0.68).toFixed(0)}`, tone("bottle", index > 1 && index < 7 ? 1 : 2), 1.6); }).join("")) + line("M97 128a92 62 0 1 1 182 0", tone("brass", 1), 4) + line("M97 128a92 62 0 0 0 182 0", tone("brass", 2), 5) +
      rod("M284 244H226", "steel", 5) + form("M208 226h20v18h-20z", "steel", { rim: 1.6, shade: 4 }) + line("M214 243v-1.5", tone("steel", 0), 1.4) + turned(286, [[9, 238, 1], [11, 254, 1]], "brass") + ring(286, 236, 9, 3, "brass") +
      close(line("M214 236v5.5", tone("steel", 0), 0.9) + words(190, 243.8, "Oh well", 3.6, tone("bone", 1)) + words(190, 246.3, "(reprise)", 1.9, tone("bone", 1)) + line("M206 122q-14 -4 -22 4M202 114q-18 -6 -30 6M200 105q-24 -6 -38 10", tone("bone", 1), 0.9, 'opacity=".8"'))
    );
  },
};

export const violin: Thing = {
  marks: [[174, 130], [208, 236], [170, 288]],
  draw: ({ form, line, rod, tone, close, words, oval, box, move, inside }) => {
    const body = "M184 162C158 158 142 172 146 194C148 206 156 210 158 218C158 226 142 232 140 254C138 288 160 304 184 304C208 304 230 288 228 254C226 232 210 226 210 218C212 210 220 206 222 194C226 172 210 158 184 162Z";
    return (
      box(136, 300, 112, 14, "walnut", { depth: 26 }) +
      rod("M290 70L262 312", "walnut", 5) + line("M297 84L272 306", tone("bone", 0), 2.4) + form("M262 300l14 1-1 14-14-2z", "ink", { rim: 1.4, shade: 2 }) + line("M289 72l9 10", tone("walnut", 1), 3) +
      move(
        form(body, "copper", { rim: 5, shade: 15 }) + inside(body, line("M184 158C160 154 136 170 141 194C143 208 153 212 153 218C153 226 136 230 135 254C132 292 158 309 184 309", tone("copper", 4), 7) ) +
          form("M176 86H192V176H176Z", "walnut", { rim: 2, shade: 3 }) + form("M178 96H190L196 238H172Z", "ink", { rim: 1.8, shade: 3 }) +
          form("M172 88C166 74 172 58 186 58C198 58 202 70 196 78C192 83 186 80 187 75", "walnut", { rim: 2, shade: 4 }) + rod("M168 94h-10M196 84h12M168 80h-9M196 98h12", "ink", 5) +
          form("M170 248h28v6l-3 6h-22l-3-6z", "bone", { rim: 1.2, shade: 3 }) + form("M174 266h20l-4 32h-12z", "ink", { rim: 1.6, shade: 3 }) + form("M150 282c10-8 24-4 26 4c0 10-20 16-30 6z", "ink", { rim: 1.6, shade: 4 }) +
          line("M160 224q-8 4 -4 16t-4 18M208 224q8 4 4 16t4 18", tone("ink", 4), 3) + oval(160, 223, 2.6, 2.6, tone("ink", 4)) + oval(208, 223, 2.6, 2.6, tone("ink", 4)) +
          line("M184 82V268", tone("bone", 0), 1.6),
        "rotate(-4 184 304)",
      ) +
      close(line("M180 104v30", tone("bone", 0), 0.3) + words(206, 214, "Master", 3, tone("bone", 1), 'transform="rotate(8 206 214)"') + words(212, 219, "all right, it was me", 2.2, tone("bone", 0), 'transform="rotate(8 212 219)"') + line("M154 288q8 -4 16 -1", tone("steel", 1), 0.8))
    );
  },
};
