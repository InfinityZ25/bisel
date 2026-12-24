import type { Thing } from "../light.js";

export const boots: Thing = {
  marks: [[131, 309], [170, 183], [262, 300]],
  draw: ({ form, flat, line, oval, tone, close, move, words }) => {
    const boot = (what: "walnut" | "ink", wire: boolean) =>
      form("M176 104C196 98 230 98 250 104C246 150 250 190 258 226C264 254 266 276 264 296H176C158 298 136 298 112 296C92 294 84 282 88 270C96 252 126 250 150 232C172 214 180 186 178 160Z", what, { rim: 3.4, shade: 15 }) +
      oval(213, 104, 37, 7, tone(what, 4)) + flat("M176 104C196 98 230 98 250 104L249 116C230 110 196 110 177 116Z", tone(what, 1), 'opacity=".5"') +
      form("M84 288C108 300 140 299 170 296H266V304H204L198 312H92C82 306 80 296 84 288Z", "ink", { rim: 1.6, shade: 0 }) + form("M206 300h62v18h-62z", "ink", { rim: 2, shade: 5 }) +
      line("M150 232C170 240 188 262 190 294M258 228C240 232 222 246 214 270", tone(what, 3), 2.2) + line("M152 229C172 237 190 259 193 292", tone(what, 1), 1, 'opacity=".7"') +
      [128, 146, 164, 182, 200].map((y, index) => line(`M${181 - index * 2.6} ${y}L${197 - index * 4.4} ${y + 9}`, tone(wire ? "steel" : "sand", wire ? 1 : 2), wire ? 2 : 3.6) + oval(198 - index * 4.4, y + 9, 2.6, 2.6, tone("brass", 1))).join("") +
      line("M182 128q-26 -2 -30 14t10 14q12 -4 20 -28M182 128q-34 8 -44 -2", tone(wire ? "steel" : "sand", wire ? 1 : 2), wire ? 2 : 3.2);
    return (
      move(boot("walnut", false), "translate(62 -14)") + move(boot("walnut", true), "translate(-14 0)") +
      close(Array.from({ length: 9 }, (_, index) => oval(96 + index * 9, 308 + (index % 2) * 1.6, 1, 1, tone("steel", 0))).join("") + words(140, 311, "£ 4  7  6", 3, tone("steel", 0)) + line("M246 300v17", tone("steel", 1), 0.6) + oval(249.5, 309, 1, 1.6, tone("brass", 1)))
    );
  },
};

export const pigeon: Thing = {
  marks: [[128, 112], [161, 101], [196, 272]],
  draw: ({ form, flat, line, oval, tone, close, turned, rod, words, ball }) =>
    turned(206, [[70, 286, 1], [70, 294], [78, 302, 1], [78, 316, 1]], "walnut") + form("M176 302h60v11h-60z", "brass", { rim: 1, shade: 2 }) + words(206, 311, "Eagle", 9, tone("ink", 2)) +
    // The far wing, thrown up for grandeur.
    form("M216 176C240 130 282 92 334 74C330 92 324 100 316 108C328 106 334 108 338 112C326 122 316 128 304 132C314 134 318 136 322 142C300 156 268 184 236 206Z", "steel", { rim: 3, shade: 16, base: 3 }) +
    rod("M194 250L190 284", "rose", 7) + rod("M216 250L220 284", "rose", 7) + line("M174 286h26M208 286h26", tone("rose", 3), 5) +
    form("M254 214C286 226 306 244 318 264C298 266 262 262 236 246Z", "iron", { rim: 2.4, shade: 5 }) +
    form("M158 78C184 72 200 88 200 110C200 124 206 134 220 146C254 170 268 196 262 224C252 254 214 262 184 252C156 242 140 214 142 184C144 160 154 148 154 130C146 124 140 114 142 100C143 88 148 80 158 78Z", "steel", { rim: 4, shade: 20 }) +
    flat("M154 130C156 122 178 126 202 116C202 126 208 136 220 146C206 160 170 160 146 164C151 150 154 142 154 130Z", tone("bottle", 1)) + flat("M146 164C170 160 206 160 220 146C224 149 228 152 232 156C212 172 172 174 143 178Z", tone("rose", 2)) + flat("M154 130C156 122 166 124 174 123C166 136 160 150 158 163L146 164C151 150 154 142 154 130Z", tone("bottle", 3)) +
    form("M206 168C246 160 284 184 296 230C276 236 236 236 214 222C200 212 196 186 206 168Z", "steel", { rim: 3, shade: 10 }) + flat("M218 214C240 222 270 224 292 218L294 226C270 232 238 230 222 222ZM214 196C240 204 266 204 286 198L289 206C266 212 236 212 216 204Z", tone("iron", 2)) +
    form("M143 96C128 96 116 104 112 124C120 118 130 116 143 116Z", "ochre", { rim: 1.6, shade: 4 }) + oval(146, 100, 5, 7, tone("bone", 1)) +
    ball(162, 101, 6.4, "wine") + oval(162, 101, 3, 3, tone("ink", 3)) + oval(164, 99, 1.4, 1.4, "#fffdf6") + line("M150 90l20 3", tone("iron", 3), 3) +
    line("M188 268l7 1", tone("brass", 1), 5) +
    close(line("M128 100v16", tone("ochre", 3), 0.6) + [0, 1, 2, 3].map((index) => oval(131 + (index % 2) * 2, 102 + index * 3, 0.5, 0.5, tone("bone", 0))).join("") + words(192, 269.7, "N.POCOCK", 1.5, tone("ink", 3)) + flat("M159.5 103a3 3 0 0 0 5 1z", tone("sky", 0))),
};

export const spectacles: Thing = {
  marks: [[72, 170], [200, 215], [258, 236]],
  draw: ({ line, inside, flat, form, tone, rod, close, words, ball, oval }) => {
    const round = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
    const eye = (cx: number) => flat(round(cx, 252, 50), tone("rose", 0), 'opacity=".55"') + inside(round(cx, 252, 50), flat(`M${cx - 60} 300L${cx + 10} 190h26L${cx - 26} 310ZM${cx - 8} 310L${cx + 50} 210h9L${cx + 6} 310Z`, "var(--g-glass-0)")) + rod(round(cx, 252, 52), "brass", 10);
    const mirror = (cx: number, side: string) => form(round(cx, 164, 27), "brass", { rim: 3, shade: 7 }) + inside(round(cx, 164, 21), flat(`M${cx - 30} 130h60v60h-60z`, tone("sky", 1)) + flat(`M${cx - 30} 172h60v30h-60z`, tone("sky", 3)) + side + flat(`M${cx - 4} 200L${cx + 16} 130h10L${cx + 8} 200Z`, "var(--g-glass-0)"));
    return (
      rod("M94 226C74 214 66 204 70 188", "brass", 6) + rod("M308 226C328 214 334 204 330 188", "brass", 6) +
      line("M96 250C104 288 140 306 176 302", tone("brass", 4), 5) + line("M306 250C298 288 262 306 226 302", tone("brass", 3), 5) +
      rod("M184 232C188 210 214 210 218 232", "brass", 8) + eye(144) + eye(258) +
      mirror(70, flat("M46 174l8-12h10v-8h12v10h8v10z", tone("navy", 2))) + mirror(330, flat("M308 176q10 -14 22 -4t22 0v14h-44z", tone("leaf", 2))) + ball(94, 228, 6, "brass") + ball(308, 228, 6, "brass") +
      close([[56, 168], [60, 168], [70, 160], [78, 170]].map(([x, y]) => flat(`M${x} ${y}h2v3h-2z`, tone("ochre", 1))).join("") + flat("M66 174h3v-5h-3z", tone("wine", 1)) + oval(67.5, 171, 0.5, 0.5, tone("brass", 0)) + line("M194 214q12 -5 12 1t-11 1q-5 3 1 5t10 -1", tone("steel", 0), 1.2) + words(258, 238, "plain", 4, tone("rose", 3)))
    );
  },
};

export const trophy: Thing = {
  marks: [[200, 168], [212, 257], [196, 302]],
  draw: ({ turned, form, rod, words, close, tone, ring, line, oval, flat }) =>
    rod("M150 118C70 82 44 156 92 190C116 206 146 204 164 196", "steel", 13) + rod("M250 118C330 82 356 156 308 190C284 206 254 204 236 196", "steel", 13) +
    turned(200, [[76, 100, 1], [70, 108], [66, 150], [54, 190], [26, 216], [12, 226, 1], [10, 244], [16, 254], [34, 264, 1], [34, 270, 1]], "steel", { open: true }) + ring(200, 108, 72, 5, "brass", { cap: false }) + turned(200, [[13, 232, 1], [17, 237], [13, 242, 1]], "brass", { cap: false }) +
    turned(200, [[42, 268, 1], [42, 280], [56, 288, 1], [56, 316, 1]], "walnut") + form("M170 296h60v15h-60z", "steel", { rim: 1, shade: 3 }) +
    words(196, 176, "2", 54, tone("steel", 4), 'opacity=".8"') + words(197.5, 177.5, "2", 54, tone("steel", 0), 'opacity=".5"') + words(196, 176, "2", 54, tone("steel", 3)) + words(230, 146, "nd", 0, "none") +
    line("M164 192C176 204 222 204 236 192", tone("steel", 3), 1.6) +
    close(words(196, 188, "“Nearly.”", 7, tone("steel", 4)) + [0, 1, 2].map((index) => flat(`M${204 + index * 6} 255h4.5v5h-4.5z`, tone("steel", 4))).join("") + oval(218.3, 257.4, 1.6, 1.6, tone("steel", 0)) + words(200, 302, "Uncle · Uncle · Uncle · Uncle", 3.2, tone("ink", 2)) + words(200, 306.5, "Uncle · Uncle · Uncle · Uncle · Unlce", 2.8, tone("ink", 2)) + line("M216 255v5", tone("steel", 0), 0.3)),
};

export const birdcage: Thing = {
  marks: [[238, 238], [190, 196], [190, 284]],
  draw: ({ rod, turned, line, ring, tone, ball, form, close, words, flat, oval }) => {
    const wire = (f: number, base: 2 | 3) => rod(`M200 78C${200 + f * 60} 84 ${200 + f * 82} 120 ${200 + f * 82} 160V286`, "brass", 3.4, { base });
    return (
      line("M200 56a13 13 0 1 1 -0.1 0", tone("brass", 3), 6) + line("M201 55a13 13 0 1 1 -0.1 0", tone("brass", 1), 2) + ball(200, 78, 8, "brass") +
      [-0.86, -0.5, 0, 0.5, 0.86].map((f) => `<g opacity=".5">${wire(f, 3)}</g>`).join("") +
      oval(200, 288, 78, 11, tone("bone", 2)) + flat("M140 288l56-9 62 8-54 11z", tone("paper", 1)) + line("M150 288l46 -7M160 290l44 -7M196 291l44 -4", tone("ink", 1), 1, 'opacity=".6"') +
      line("M160 86V196M240 88V188", tone("steel", 2), 1.6) + `<g transform="rotate(-3.5 200 192)">${rod("M156 192H244", "oak", 7)}</g>` +
      [-1, -0.68, -0.24, 0.24, 0.68, 1].map((f) => wire(f, 2)).join("") + ring(200, 160, 82, 4, "brass", { cap: false }) + ring(200, 226, 82, 3, "brass", { cap: false }) +
      turned(200, [[86, 286, 1], [90, 294], [84, 306], [92, 312, 1], [92, 318, 1]], "walnut", { cap: false }) + ring(200, 285, 84, 5, "brass", { cap: false }) +
      form("M222 220h30v34h-30z", "steel", { rim: 2, shade: 5 }) + oval(237, 233, 4, 4, tone("ink", 3)) + flat("M235 233h4v10h-4z", tone("ink", 3)) + line("M228 220v-6a9 9 0 0 1 18 0v6", tone("steel", 3), 3) +
      close(line("M237 236q-8 4 -14 0M223 236a3 3 0 1 1 -0.1 0", tone("brass", 0), 1.4) + words(200, 194, "Tuesday", 4.4, tone("oak", 4), 'transform="rotate(-3.5 200 192)"') + words(190, 288, "To let: ledge, sea view", 3.4, tone("ink", 2), 'transform="rotate(-7 190 288)"') + line("M170 291q20 -8 40 -4q4 5 -18 6t-22 -2", tone("wine", 2), 0.8))
    );
  },
};

export const portrait: Thing = {
  marks: [[166, 157], [246, 240], [270, 108]],
  draw: ({ form, flat, inside, line, tone, close, words, rod }) => {
    const hole = "M126 86H274V256H126Z";
    return (
      rod("M200 60L176 316", "walnut", 7, { base: 3 }) + rod("M132 250L104 318", "walnut", 9) + rod("M268 250L296 318", "walnut", 9) + rod("M100 276H300", "walnut", 10) +
      form(`M100 60H300V282H100Z${hole}`, "brass", { rim: 4, shade: 6 }) + form(`M112 72H288V270H112Z${hole}`, "brass", { rim: 2, shade: 5, base: 3 }) +
      [[106, 66], [294, 66], [106, 276], [294, 276]].map(([x, y]) => form(`M${x - 13} ${y}q0 -13 13 -13t13 13t-13 13t-13 -13z`, "brass", { rim: 2.4, shade: 4 })).join("") +
      inside(hole, flat("M120 80H280V262H120Z", tone("bottle", 3)) + flat("M280 80V262H190C230 210 250 130 240 80Z", tone("bottle", 2)) +
        form("M120 262C124 224 152 210 176 206H222C250 212 274 226 280 262Z", "ink", { rim: 3, shade: 12 }) + form("M172 212C182 204 218 204 228 212L226 200H176Z", "bone", { rim: 1.6, shade: 6 }) +
        form("M178 176H222V208C210 214 190 214 178 208Z", "rose", { rim: 2.4, shade: 12 }) +
        form("M152 154C146 150 146 138 152 138C154 104 178 94 202 96C230 98 246 116 246 146C246 174 232 194 202 194C172 194 156 178 152 154Z", "walnut", { rim: 3.6, shade: 16 }) +
        form("M166 146C158 144 154 152 158 162C161 171 168 174 172 168Z", "rose", { rim: 1.6, shade: 3 }) + line("M196 106C186 122 188 150 196 176M214 104C222 124 222 152 214 178M178 112C172 126 172 140 176 150", tone("walnut", 3), 2)) +
      flat("M126 86H274L262 92H132V256H126Z", tone("ink", 4), 'opacity=".45"') +
      close(line("M162 152q4 2 3 8t4 6M165 158q3 -2 3 3", tone("rose", 4), 0.9) + words(250, 250, "A. Nobody", 5, tone("ochre", 1), 'transform="rotate(-5 250 250)"') + line("M236 248l28 -3", tone("ochre", 1), 0.6) + words(246, 244, "Somebody", 6, tone("ochre", 2), 'transform="rotate(-5 246 244)" opacity=".7"') + flat("M268 100h12v18h-12z", tone("bone", 1)) + line("M268 100v18", tone("brass", 3), 0.8))
    );
  },
};
