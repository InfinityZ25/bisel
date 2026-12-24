import type { Thing } from "../light.js";

export const key: Thing = {
  marks: [[246, 262], [200, 112], [148, 206]],
  draw: ({ form, turned, line, tone, close, words, flat, ring, box }) =>
    box(148, 292, 92, 24, "walnut", { depth: 26 }) +
    form("M200 58C176 58 166 76 172 92C152 88 138 100 140 118C142 136 158 142 174 136C172 150 184 160 200 160C216 160 228 150 226 136C242 142 258 136 260 118C262 100 248 88 228 92C234 76 224 58 200 58ZM200 72C210 72 214 80 211 88L200 104L189 88C186 80 190 72 200 72ZM156 116C156 108 164 104 172 108L186 116L174 124C166 128 156 124 156 116ZM244 116C244 124 234 128 226 124L214 116L228 108C236 104 244 108 244 116ZM200 128L210 138C212 146 206 148 200 148C194 148 188 146 190 138Z", "iron", { rim: 3, shade: 6 }) +
    ring(200, 160, 15, 9, "iron") + turned(200, [[9, 168, 1], [9, 296, 1]], "iron", { cap: false }) + ring(200, 182, 13, 5, "iron", { cap: false }) + ring(200, 226, 12, 5, "iron", { cap: false }) +
    form("M208 238H262V290H246V276H236V290H208ZM222 250V262H248V250Z", "iron", { rim: 2.6, shade: 5 }) +
    line("M190 152C176 166 160 164 152 184", tone("sand", 3), 1.8) + form("M134 182l28 4-6 44-28-4z", "paper", { rim: 1.6, shade: 3 }) + form("M148 187a3 3 0 1 0 .1 0z", "ink", { rim: 0, shade: 0 }) +
    close(words(145, 210, "Not that", 5, tone("ink", 2), 'transform="rotate(8 145 210)"') + words(144, 216, "one.", 5, tone("ink", 2), 'transform="rotate(8 144 216)"') + flat("M192 118l5-2 2 3-4 2zM203 121l3-1 1 2-3 1zM196 124l3 0 0 2-3 0z", tone("copper", 2)) + line("M238 254v6M242 254v6M246 254v6", tone("steel", 0), 0.7)),
};

export const crown: Thing = {
  marks: [[204, 214], [262, 246], [128, 236]],
  draw: ({ form, flat, line, oval, ball, tone, close, words, inside, turned }) => {
    const front = "M112 258L104 148L140 196L164 128L200 188L238 126L260 196L298 146L288 258C250 274 150 274 112 258Z";
    return (
      form("M66 296C60 272 74 262 96 266C140 256 262 256 306 266C328 262 340 274 334 296C338 312 322 320 304 314C250 322 150 322 96 314C78 320 62 312 66 296Z", "wine", { rim: 4, shade: 12 }) + line("M96 268q-14 22 0 44M304 268q14 22 0 44", tone("wine", 3), 2) + turned(70, [[5, 306, 1], [9, 316, 1]], "ochre") + turned(330, [[5, 306, 1], [9, 316, 1]], "ochre") +
      flat("M112 256L118 172L150 206L176 156L206 204L236 158L256 206L284 170L288 256C250 244 150 244 112 256Z", tone("ochre", 4)) +
      form(front, "ochre", { rim: 3.6, shade: 12, also: line("M118 246C156 260 246 260 284 246", tone("wine", 2), 6) + line("M112 214l18 8M120 226l14 6M268 222l18 -8M240 170l4 40M160 170l-6 30", tone("ochre", 3), 2) }) +
      [[104, 146], [164, 126], [238, 124], [298, 144]].map(([x, y]) => ball(x, y, 8, "bone")).join("") +
      form("M204 196C218 196 226 206 226 218S216 238 204 238S182 230 182 218S190 196 204 196Z", "wine", { rim: 3, shade: 8 }) + oval(211, 207, 4, 3, tone("wine", 0)) + form("M146 210l14 8v14l-14 8-12-8v-14z", "bottle", { rim: 2.4, shade: 5 }) + form("M260 206l12 10-6 16h-16l-4-16z", "navy", { rim: 2.4, shade: 5 }) +
      inside(front, flat("M120 200L136 198L142 262L124 260Z", "var(--g-glass-1)") + flat("M120 200L124 199.6L130 262H124Z", "var(--g-glass-0)")) +
      close(line("M196 226q3 4 8 3M195 230q4 4 10 3M212 228q4 0 6 -4", tone("wine", 0), 0.9) + words(256, 251.5, "property of ME", 4.2, tone("bone", 0), 'transform="rotate(-7 256 251)"') + line("M127 210q6 2 10 -1M128 224q6 2 11 -1M130 240q5 2 9 -1", "var(--g-glass-0)", 0.7))
    );
  },
};

export const globe: Thing = {
  marks: [[166, 178], [210, 304], [192, 243]],
  draw: ({ turned, ball, inside, flat, line, rod, tone, close, words, oval, ring }) => {
    const [cx, cy, r] = [196, 164, 88];
    const sphere = `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
    const land = (step: 1 | 2 | 3) => flat("M214 92C236 84 262 96 270 118C262 126 250 122 246 134C252 146 236 156 226 146C218 136 206 134 204 120C200 108 204 96 214 92ZM238 172C256 164 274 172 280 188C278 208 262 226 250 232C240 222 244 206 236 196C230 188 230 176 238 172ZM126 112C140 96 158 88 176 86C182 96 170 104 160 108C154 120 138 128 124 126Z", tone("leaf", step)) + flat("M150 162C158 146 184 146 194 160C206 168 200 186 188 190C184 204 164 208 154 196C140 190 142 174 150 162Z", tone("rose", step)) + flat("M160 232C178 226 206 228 220 236C214 246 196 252 184 252C172 248 162 242 160 232Z", tone("bone", step));
    const crescent = `M-300-300H700V700H-300Z${sphere}`;
    return (
      turned(200, [[9, 262, 1], [12, 272], [8, 282], [18, 292], [58, 302, 1], [64, 316, 1]], "walnut") +
      rod(`M${cx - 50} ${cy - 87}A100 100 0 0 0 ${cx + 50} ${cy + 87}`, "brass", 9) + rod("M154 91L140 66M238 237L252 262", "brass", 6) + ball(138, 62, 6.5, "brass") +
      ball(cx, cy, r, "sky", { gleam: false }) + inside(sphere, land(2) + flat(crescent, "var(--g-shade)", `fill-rule="evenodd" transform="translate(37 -26)"`) + line(`M${cx - 88} ${cy}Q${cx} ${cy + 34} ${cx + 88} ${cy}M${cx - 76} ${cy - 44}Q${cx} ${cy - 18} ${cx + 76} ${cy - 44}M${cx - 74} ${cy + 46}Q${cx} ${cy + 78} ${cx + 74} ${cy + 46}M${cx} ${cy - 88}Q${cx - 60} ${cy} ${cx} ${cy + 88}M${cx} ${cy - 88}Q${cx + 50} ${cy} ${cx} ${cy + 88}`, tone("bone", 0), 0.8, 'opacity=".7"')) +
      oval(cx + 38, cy - 42, 17, 10, tone("bone", 0), `transform="rotate(38 ${cx + 38} ${cy - 42})" opacity=".85"`) + ring(200, 256, 11, 5, "brass") +
      close(oval(168, 176, 1.6, 1.6, tone("wine", 2)) + words(178, 183, "Elsie", 6, tone("wine", 3)) + line("M158 168q6 4 4 10t4 14M190 164q-4 6 -10 4", tone("navy", 2), 0.6) + words(190, 244, "Here be more of the same.", 3.2, tone("ink", 2)) + line("M203 268l3 8-2 9 3 9 4 8", tone("bone", 1), 0.9, 'stroke-dasharray="1.5 1.2"') + words(212, 310, "✕", 5, tone("bone", 0)) + words(212, 316, "arrived", 3, tone("bone", 1)))
    );
  },
};

export const goldfish: Thing = {
  marks: [[196, 88], [192, 138], [262, 122]],
  draw: ({ form, flat, line, oval, inside, glass, tone, close, ball, rod }) => {
    const body = "M122 128C140 98 184 84 226 92C258 98 282 112 292 128C280 148 254 164 222 168C182 172 142 158 122 128Z";
    const bowl = "M158 214C132 226 118 246 118 268C118 292 138 312 168 317H232C262 312 282 292 282 268C282 246 268 226 242 214Z";
    const scales = [0, 1, 2, 3, 4, 5, 6].flatMap((column) => [0, 1, 2, 3, 4, 5].map((row) => line(`M${150 + column * 14 + (row % 2) * 7} ${98 + row * 12}a7.5 7.5 0 0 1 0 13`, tone("copper", 3), 1.5))).join("");
    return (
      inside(bowl, flat("M100 236H300V330H100Z", tone("sky", 1), 'opacity=".75"') + oval(200, 238, 74, 9, tone("sky", 0)) + flat("M130 300q14 -10 26 0t26 -2t26 2t26 -2t36 4v24H130z", tone("sand", 2)) + line("M160 302q-8 -16 2 -28t-2 -22M172 302q6 -12 -2 -22", tone("leaf", 3), 4)) + glass(bowl, 6) + line("M262 246q10 14 6 34", "var(--g-glass-0)", 6) + oval(200, 214, 42, 6.5, "var(--g-glass-3)") + oval(200, 215.5, 40, 5, "var(--g-glass-0)", 'opacity=".6"') + line("M158 214a42 6.5 0 0 0 84 0", "var(--g-glass-0)", 2) +
      form("M134 128C112 118 100 96 84 88C88 106 92 116 96 128C90 142 86 154 80 170C100 162 116 142 134 128Z", "copper", { rim: 2.4, shade: 8, base: 1 }) + line("M126 128L94 102M126 128L98 128M126 129L92 154", tone("copper", 3), 1.4) +
      form("M184 94C190 74 214 66 238 74C232 80 236 88 240 96Z", "copper", { rim: 2.4, shade: 6, base: 1 }) + form("M196 164C190 176 192 188 204 194C206 184 216 176 224 166Z", "copper", { rim: 2, shade: 5, base: 1 }) +
      form(body, "copper", { rim: 5, shade: 0, also: scales + flat("M100 128C140 176 240 176 300 128V190H100Z", tone("copper", 4), 'opacity=".45"') }) + form("M250 100C274 106 286 118 292 128C284 142 272 150 256 158C246 140 244 118 250 100Z", "copper", { rim: 3, shade: 6, base: 1 }) + form("M216 134C204 138 198 148 204 158C216 156 226 148 228 138Z", "copper", { rim: 2, shade: 4, base: 1 }) +
      ball(266, 122, 8.5, "bone") + oval(268, 122, 5, 5, tone("ink", 3)) + oval(270, 120, 1.8, 1.8, "#fffdf6") + line("M290 130q-6 4 -12 3", tone("copper", 4), 2) +
      rod("M194 92V70", "brass", 5) + form("M194 72C178 74 168 62 174 52C180 44 192 50 194 60C196 50 208 44 214 52C220 62 210 74 194 72Z", "brass", { rim: 2.4, shade: 4 }) +
      close([0, 1, 2, 3, 4, 5].map((index) => { const x = 160 + (index % 3) * 14 + (index > 2 ? 7 : 0); const y = index > 2 ? 129 : 117; return oval(x + 2, y, 0.7, 0.9, tone("copper", 4)) + oval(x + 5, y, 0.7, 0.9, tone("copper", 4)) + line(`M${x + 1.5} ${y + 3}q2 ${index % 2 ? -1.5 : 1.6} 4 0`, tone("copper", 4), 0.6); }).join("") + oval(269.5, 124, 1, 1, tone("sky", 0)))
    );
  },
};

export const king: Thing = {
  marks: [[88, 258], [334, 272], [172, 262]],
  draw: ({ turned, ball, move, form, close, line, words, tone, flat, box, oval, ring }) => {
    // Turned standing up, and then laid down. The light stays where it was.
    const piece =
      turned(0, [[8, -12, 1], [28, -5, 1], [32, -1, 1], [30, 16], [22, 39, 1], [32, 39, 1], [32, 48, 1], [21, 48, 1], [15, 84], [17, 124], [28, 158, 1], [38, 158, 1], [38, 180, 1], [44, 184, 1], [44, 206, 1]], "ink", { cap: false }) +
      ring(0, 41, 33, 5, "brass", { cap: false }) + ring(0, 166, 39, 5, "brass", { cap: false }) + ball(0, -17, 8, "ink") + form("M-4 -25h8v-9h9v-8h-9v-9h-8v9h-9v8h9z", "brass", { rim: 1.6, shade: 2 });
    return (
      box(40, 306, 300, 10, "oak", { depth: 34 }) + [0, 1, 2, 3, 4, 5, 6].map((index) => (index % 2 ? "" : flat(`M${40 + index * 42.9} 306l34 -14.3h42.9l-34 14.3z`, tone("walnut", 2)) + flat(`M${40 + index * 42.9} 306h42.9v10h-42.9z`, tone("walnut", 3)))).join("") +
      move(piece, "translate(128 262) rotate(2) matrix(0 -1 1 0 0 0)") + oval(334, 269, 6.5, 43, tone("wine", 3), 'transform="rotate(2 334 269)"') + oval(335, 268, 5, 39, tone("wine", 2), 'transform="rotate(2 335 268)"') +
      close(line("M280 236q3 14 -2 26t3 20", tone("sand", 1), 1) + words(334, 272, "1–0", 4, tone("bone", 0), 'transform="rotate(92 334 272)"') + flat("M74 257l3 1v5l-3 1z", tone("brass", 0)))
    );
  },
};

export const hammer: Thing = {
  marks: [[106, 214], [173, 224], [310, 266]],
  draw: ({ turned, move, ring, tone, close, words, line, oval }) => {
    const head = turned(0, [[46, -78, 1], [50, -74, 1], [50, -56, 1], [45, -56, 1], [42, -38], [45, -20, 1], [45, 20, 1], [42, 38], [45, 56, 1], [50, 56, 1], [50, 74, 1], [46, 78, 1]], "walnut") + ring(0, -10, 46.5, 20, "brass", { cap: false });
    const handle = turned(0, [[8, 0, 1], [8, 36], [11, 80], [14, 130], [15, 160], [8, 184, 1]], "walnut");
    return (
      turned(150, [[92, 282, 1], [96, 288], [90, 296], [98, 306, 1], [98, 316, 1]], "walnut") + ring(150, 299, 95, 3, "brass", { cap: false }) +
      move(handle, "translate(196 232) rotate(15) matrix(0 -1 1 0 0 0)") + move(head, "translate(168 226) rotate(-12) matrix(0 -1 1 0 0 0)") +
      close([[100, 200, 5], [108, 218, 7], [98, 226, 4], [110, 236, 5]].map(([x, y, r]) => line(`M${x} ${y}a${r} ${r * 1.6} 0 0 1 2 ${r * 2}`, tone("walnut", 4), 0.8)).join("") + oval(104, 213, 1.2, 1.8, tone("walnut", 4)) + words(173, 226, "Sold!", 6.4, tone("brass", 4), 'transform="rotate(-14 173 226)"') + words(306, 268, "A.T.", 5.5, tone("bone", 1), 'transform="rotate(15 306 268)"'))
    );
  },
};
