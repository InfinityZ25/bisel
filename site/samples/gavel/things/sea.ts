import type { Thing } from "../light.js";

export const anchor: Thing = {
  marks: [[226, 176], [152, 288], [200, 78]],
  draw: ({ rod, flat, line, close, words, tone, oval, form, turned }) => {
    const arms = "M108 226C112 276 150 300 200 300C250 300 286 274 288 238";
    const seam = (d: string) => line(d, tone("ochre", 3), 1.4, 'stroke-dasharray="4 4"');
    return (
      line("M200 58a18 18 0 1 1 -0.1 0", tone("iron", 3), 9) + line("M201 57a18 18 0 1 1 -0.1 0", tone("iron", 2), 6) + line("M206 59a17 17 0 0 1 11 13", tone("iron", 0), 1.8) +
      rod("M200 118V296", "ochre", 36) + rod(arms, "ochre", 36) + rod("M200 118V240", "ochre", 36) +
      form("M108 190C90 208 78 232 84 250C98 246 118 244 134 250C136 228 124 204 108 190Z", "ochre", { rim: 3, shade: 9 }) +
      // The other arm has gone soft.
      form("M286 212C304 220 326 244 324 262C310 252 288 252 270 262C266 242 274 222 286 212Z", "ochre", { rim: 3, shade: 9 }) +
      rod("M138 146H262", "ochre", 30) + oval(138, 146, 9, 15, tone("wine", 3)) + oval(264, 146, 9, 15, tone("wine", 1)) +
      [172, 200, 228].map((x) => line(`M${x - 6} 133q6 13 0 26`, tone("bone", x < 190 ? 2 : 1), 6)).join("") +
      seam("M192 176V276") + seam("M122 262C140 284 168 290 196 290") + line("M184 196q8 5 14 2M212 262q-10 4 -14 12M262 262q2 8 -4 14M150 276q8 0 10 8", tone("ochre", 3), 2) +
      form("M144 280l18-4 5 18-18 4z", "rose", { rim: 1.2, shade: 2 }) + turned(226, [[5, 170, 1], [7, 178], [5, 184, 1]], "bone") +
      close(line("M150 283l10 10M160 281l-8 13", tone("rose", 3), 1) + flat("M151 285q4 -4 8 0q3 4 -1 6q-4 3 -7 -1q-2 -2 0 -5z", tone("wine", 2)) + oval(153.5, 285, 0.8, 1.2, tone("bone", 0)) + oval(156.6, 284.7, 0.8, 1.2, tone("bone", 0)) + words(226, 191, "BLOW HERE", 2.8, tone("ochre", 4)) + words(226, 194.4, "IN AN EMERGENCY", 2, tone("ochre", 4)))
    );
  },
};

export const fog: Thing = {
  marks: [[196, 250], [204, 131], [232, 200]],
  draw: ({ turned, glass, inside, flat, line, form, words, close, tone, rod, ring }) => {
    const jar = "M142 154C128 164 124 180 124 196V294C124 308 134 316 152 318C180 323 220 323 248 318C266 316 276 308 276 294V196C276 180 272 164 258 154Z";
    const bank = (y: number, step: 0 | 1 | 2, more: string) => flat(`M100 ${y}q20 -26 44 -10q12 -24 40 -12q20 -22 46 -2q22 -14 36 6q24 -6 40 18V330H100Z`, tone("bone", step), more);
    return (
      inside(jar, flat("M100 140H300V330H100Z", tone("sky", 2), 'opacity=".45"') + bank(196, 2, 'opacity=".7"') + bank(222, 1, 'opacity=".75" transform="translate(-14 0)"') + bank(248, 0, 'opacity=".8" transform="translate(10 0)"') + bank(280, 1, 'transform="translate(-20 0)"') + close(line("M236 214v-26M229 194h14M231 201h11M236 188l-8 18M236 188l8 18", tone("navy", 3), 1, 'opacity=".55"'))) +
      glass(jar, 7) + line("M258 176q8 8 8 22v70", "var(--g-glass-0)", 5) +
      rod("M136 170V132C136 96 264 96 264 132V170", "steel", 4) +
      turned(200, [[60, 146, 1], [61, 156, 1]], "wine") + turned(200, [[56, 128, 1], [62, 134], [62, 146, 1]], "bone") + turned(200, [[13, 116, 1], [17, 126, 1]], "bone") +
      rod("M260 172h8v22", "steel", 3.4) + ring(200, 168, 72, 2.4, "steel", { gleam: false, cap: false }) +
      form("M158 226h76v48h-76z", "paper", { rim: 1.4, shade: 0 }) + words(196, 247, "Fog", 17, tone("ink", 2)) + line("M168 254h56M168 262h30", tone("ink", 1), 1, 'opacity=".6"') +
      close(words(196, 253, "best", 4, tone("ink", 2)) + words(182, 260.6, "Use by:", 4, tone("ink", 2)) + flat("M190 133q8 5 20 3l6 8q-14 6 -26 2z", tone("wine", 1)) + line("M196 148q0 8 3 10t0 7", tone("wine", 3), 2.4))
    );
  },
};

export const bottle: Thing = {
  marks: [[152, 214], [340, 228], [218, 262]],
  draw: ({ glass, inside, flat, form, rod, line, tone, close, oval }) => {
    const body = "M106 172C78 174 66 200 66 229C66 258 78 284 106 286H232C258 284 268 262 288 252H326C330 252 330 206 326 206H288C268 196 258 174 232 172Z";
    const sea = (y: number, fill: string) => flat(`M50 ${y}q12 -9 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0V300H50Z`, fill);
    // She goes down by the head: the stern is the last thing up.
    const ship = `<g transform="translate(176 236) rotate(34) scale(.6) translate(-150 -226)">` + form("M108 218H206V230C204 248 190 254 172 254H132C116 250 108 238 108 218Z", "walnut", { rim: 2, shade: 5 }) + form("M104 206h26v14h-26z", "wine", { rim: 1.6, shade: 3 }) + flat("M106 226h100v4H107z", tone("ochre", 2)) + line("M144 218V146M180 218V156", tone("walnut", 3), 3.4) + form("M146 152C166 158 168 178 162 196C152 190 148 190 142 192Z", "bone", { rim: 1.6, shade: 6 }) + form("M181 164C196 170 198 186 192 202C186 196 182 196 178 198Z", "bone", { rim: 1.6, shade: 5 }) + line("M144 146L106 206M180 156L208 216M144 150L180 160", tone("ink", 2), 0.8) + flat("M144 146h-14l4 4-4 4h14z", tone("wine", 2)) + `</g>`;
    return (
      form("M92 280C92 300 100 304 116 304H132V318H84V300ZM224 280C224 300 216 304 200 304H192V318H236V300Z", "walnut", { rim: 2.4, shade: 6 }) + rod("M108 306H216", "walnut", 9) +
      inside(body, flat("M40 160H340V300H40Z", tone("sky", 1), 'opacity=".5"') + sea(226, tone("navy", 1)) + ship + sea(238, tone("navy", 2)) + sea(256, tone("navy", 3)) + line("M150 244q8 -6 16 0t16 0M196 262q8 -6 16 0t16 0M100 266q8 -6 16 0t16 0", tone("bone", 0), 2) + oval(188, 241, 20, 3, tone("bone", 0))) +
      glass(body, 6) + flat("M108 180H228C240 180 246 184 252 190H110C98 190 100 180 108 180Z", "var(--g-glass-0)") +
      form("M322 200h12v58h-12z", "sky", { rim: 2, shade: 3 }) + form("M334 212l22 3v28l-22 3z", "oak", { rim: 2, shade: 5 }) +
      close(`<g transform="translate(16 40)">` + oval(130, 164.6, 1.1, 1.1, tone("rose", 1)) + line("M130 166v4.6M130 167l3 -3.4M130 167l-2.6 1.6M130 170.6l1.4 3M130 170.6l-1.4 3", tone("ink", 3), 0.8) + `</g>` + [0, 1, 2, 3, 4, 5].map((index) => line(`M${196 + index * 7} 258q6 4 2 12t2 12`, tone("navy", 4), 0.6)).join("") + oval(344, 222, 1.4, 1.8, tone("oak", 4)) + oval(350, 232, 1.2, 1.6, tone("oak", 4)) + oval(341, 236, 1, 1.4, tone("oak", 4)))
    );
  },
};

export const map: Thing = {
  marks: [[277, 216], [170, 206], [118, 292]],
  draw: ({ form, flat, line, turned, close, words, tone, oval }) => {
    const sheet = "M96 104H284l-8 12 7 14-9 16 8 15-7 17 8 14-9 16 7 15-8 16 8 17-7 14 6 16-7 14 5 18H96Z";
    return (
      form(sheet, "paper", {
        rim: 3, shade: 0,
        also:
          flat("M60 90H150C132 120 158 140 140 166C126 190 150 214 138 236C128 262 160 286 146 330H60Z", tone("sky", 1)) + flat("M150 90C132 120 158 140 140 166C126 190 150 214 138 236C128 262 160 286 146 330h7C167 286 135 262 145 236C157 214 133 190 147 166C165 140 139 120 157 90Z", tone("sky", 2)) +
          [128, 150, 226, 252].map((y, index) => line(`M${106 + (index % 2) * 6} ${y}q4 -4 8 0t8 0`, tone("sky", 3), 1.4)).join("") +
          flat("M176 120l12 -22 12 22zM196 124l10 -18 10 18z", tone("sand", 3)) + flat("M188 98l12 22h-8zM206 106l10 18h-6z", tone("sand", 1)) +
          line("M172 214q-3 -16 4 -30", tone("walnut", 2), 4) + ["M176 184q-16 -8 -22 4", "M176 184q-10 -18 -22 -12", "M176 184q8 -20 20 -12", "M176 184q16 -8 22 6"].map((d) => line(d, tone("leaf", 3), 4)).join("") +
          line("M176 222q30 26 62 22t60 -18", tone("wine", 2), 4, 'stroke-dasharray="9 8"') + flat("M236 194h22v-8l20 14-20 14v-8h-22z", tone("wine", 2)) +
          line("M160 268h64M160 276h48M160 284h56", tone("walnut", 3), 1.6, 'opacity=".6"') + flat("M88 100h30v222H88z", tone("paper", 3), 'opacity=".5"'),
      }) +
      turned(94, [[15, 98, 1], [15, 316, 1]], "paper", { open: true, gleam: false }) + oval(94, 98, 7, 2.2, tone("paper", 4)) +
      close(line("M168.5 199l8 -1.5M168 204l7 -1", tone("walnut", 4), 0.7) + words(250, 219, "60 paces", 5.5, tone("walnut", 3), 'transform="rotate(-6 250 219)"') + words(122, 291, "4/–", 5, tone("ink", 2), 'transform="rotate(-8 122 291)"') + words(122, 296, "gift shop", 3.4, tone("ink", 2), 'transform="rotate(-8 122 296)"') + line("M279 206l-6 9M283 222l-7 8M281 190l-6 7", tone("paper", 4), 0.6))
    );
  },
};

export const compass: Thing = {
  marks: [[186, 262], [200, 184], [178, 128]],
  draw: ({ form, flat, line, oval, words, tone, close, ball, inside, rod }) => {
    const disc = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0Z`;
    const [cx, cy] = [200, 245];
    return (
      rod("M262 92a15 15 0 1 1 -0.1 0", "brass", 5) +
      form(disc(200, 134, 74, 50), "brass", { rim: 3, shade: 12 }) + form(disc(200, 136, 62, 40), "brass", { rim: 0, shade: 0, base: 3 }) + inside(disc(200, 136, 62, 40), flat("M210 80L290 80L290 190L170 190Z", tone("brass", 2))) +
      ball(200, 178, 6, "brass") + form("M184 168h32v14h-32z", "brass", { rim: 1.6, shade: 4 }) +
      form(disc(cx, cy, 78, 74), "brass", { rim: 4, shade: 11 }) + oval(cx, cy, 64, 61, tone("brass", 4)) + oval(cx + 1.5, cy + 1, 62, 59, tone("bone", 1)) +
      inside(disc(cx + 1.5, cy + 1, 62, 59), flat("M120 170L230 170L150 320L120 320Z", tone("bone", 2))) +
      Array.from({ length: 32 }, (_, index) => { const angle = (index / 32) * Math.PI * 2; const [x, y] = [Math.sin(angle), -Math.cos(angle)]; const short = index % 4 ? 53 : 49; return line(`M${(cx + 1 + x * short).toFixed(1)} ${(cy + y * short * 0.95).toFixed(1)}L${(cx + 1 + x * 57).toFixed(1)} ${(cy + y * 57 * 0.95).toFixed(1)}`, tone("ink", 2), index % 4 ? 0.8 : 1.8); }).join("") +
      words(201, 212, "N", 15, tone("ink", 2)) + words(201, 291, "S", 13, tone("ink", 1)) + words(238, 250, "E", 13, tone("ink", 1)) + words(164, 250, "W", 13, tone("ink", 1)) +
      `<g transform="rotate(207 ${cx} ${cy})">${flat(`M${cx - 7} ${cy}L${cx} ${cy - 46}L${cx} ${cy}Z`, tone("wine", 2))}${flat(`M${cx + 7} ${cy}L${cx} ${cy - 46}L${cx} ${cy}Z`, tone("wine", 1))}${flat(`M${cx - 7} ${cy}L${cx} ${cy + 34}L${cx + 7} ${cy}Z`, tone("steel", 3))}</g>` + ball(cx, cy, 6, "brass") +
      flat("M214 192C244 200 256 220 258 240C246 222 232 208 208 198Z", "var(--g-glass-0)") +
      close(words(222, 201, "or don’t", 3.4, tone("ink", 3), 'transform="rotate(24 222 201)"') + words(181, 202, "or don’t", 3.4, tone("ink", 3), 'transform="rotate(-24 181 202)"') + flat("M168 122l18 2 1 8-17-1z", tone("brass", 4), 'opacity=".7"') + line("M169 122l17 2", tone("brass", 1), 1) + words(186, 283, "home", 3.2, tone("wine", 2)))
    );
  },
};

export const lighthouse: Thing = {
  marks: [[200, 186], [148, 262], [232, 296]],
  draw: ({ turned, ring, flat, line, rod, ball, close, tone, inside, oval, words, glass }) => {
    const lens = "M150 124C128 146 122 166 122 184C122 202 128 222 150 244H250C272 222 278 202 278 184C278 166 272 146 250 124Z";
    return (
      flat("M200 184L-40 96V272Z", "var(--g-beam)") + flat("M200 184L440 96V272Z", "var(--g-beam)") +
      inside(lens, flat("M100 110H300V260H100Z", tone("sky", 1), 'opacity=".7"') + oval(200, 184, 46, 60, "var(--g-flame-1)", 'opacity=".45"') + oval(200, 184, 26, 38, "var(--g-flame-1)") + oval(200, 186, 13, 24, "var(--g-flame-0)")) +
      inside(lens, [134, 146, 157, 211, 222, 234].map((y) => flat(`M110 ${y - 5}Q200 ${y + 8} 290 ${y - 5}V${y}Q200 ${y + 13} 110 ${y}Z`, "var(--g-glass-0)")).join("") + [134, 146, 157, 211, 222, 234].map((y) => line(`M110 ${y + 2}Q200 ${y + 15} 290 ${y + 2}`, "var(--g-glass-3)", 1.6)).join("") + line("M168 164a34 26 0 0 1 64 0M168 204a34 26 0 0 0 64 0", "var(--g-glass-0)", 3) + `<circle cx="200" cy="184" r="24" fill="none" stroke="var(--g-glass-0)" stroke-width="3"/>`) +
      glass(lens, 6) +
      [-1, -0.42, 0.42, 1].map((f) => rod(`M${200 + f * 50} 124C${200 + f * 74} 146 ${200 + f * 78} 166 ${200 + f * 78} 184C${200 + f * 78} 202 ${200 + f * 74} 222 ${200 + f * 50} 244`, "brass", 4.4)).join("") +
      turned(200, [[10, 66, 1], [18, 80], [52, 104], [62, 114, 1], [62, 124, 1]], "bottle") + ball(200, 60, 9, "brass") + ring(200, 112, 63, 5, "brass", { cap: false }) +
      turned(200, [[62, 242, 1], [62, 250, 1], [44, 254, 1], [40, 280], [52, 292], [70, 304, 1], [70, 314, 1]], "brass") +
      ring(200, 246, 74, 7, "bottle") + ring(200, 272, 42, 3, "brass", { base: 3, gleam: false, cap: false }) + turned(236, [[6, 286, 1], [8, 294], [6, 302, 1]], "copper") +
      close(Array.from({ length: 20 }, (_, index) => line(index % 5 === 4 ? `M${135 + index * 1.7 - 7} 259.5l6.5 -5` : `M${135 + index * 1.7} 254.5v5`, tone("bone", 1), 0.5)).join("") + words(236, 297, "417", 4, tone("ink", 3)))
    );
  },
};
