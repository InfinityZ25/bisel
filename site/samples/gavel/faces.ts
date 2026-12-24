/*
 * The eight of them, seen from the auctioneer's side: heads and shoulders, cut
 * from the same paper as the lots and lit by the same window. No mouths and
 * hardly an eye: it's how they sit that says it.
 */
import type { BidderId } from "./bidders.js";
import type { Pen, Stuff } from "./light.js";

type Face = (pen: Pen) => string;

/** Shoulders in a square of 160, down to its foot. */
const coat = ({ form }: Pen, what: Stuff, width = 60, top = 104, more = {}) => form(`M${80 - width} 200C${80 - width} ${top + 26} ${80 - width * 0.62} ${top + 6} ${80 - 15} ${top}H${80 + 15}C${80 + width * 0.62} ${top + 6} ${80 + width} ${top + 26} ${80 + width} 200Z`, what, { rim: 3, shade: 13, ...more });
const neck = ({ form }: Pen, what: Stuff, top = 78, width = 11) => form(`M${80 - width} ${top}H${80 + width}V112Q80 122 ${80 - width} 112Z`, what, { rim: 0, shade: 9, base: 3 });
const head = ({ form }: Pen, what: Stuff, { y = 60, wide = 22, tall = 28, jaw = 0 } = {}) => form(`M${80 - wide} ${y - 4}C${80 - wide} ${y - tall} ${80 + wide} ${y - tall} ${80 + wide} ${y - 4}C${80 + wide + jaw} ${y + tall * 0.6} ${80 + wide * 0.5} ${y + tall} 80 ${y + tall}C${80 - wide * 0.5} ${y + tall} ${80 - wide - jaw} ${y + tall * 0.6} ${80 - wide} ${y - 4}Z`, what, { rim: 2, shade: 11 });

export const faces: Record<BidderId, Face> = {
  quill: (pen) => {
    const { form, line, tone, oval, rod, flat } = pen;
    return (
      coat(pen, "leaf", 50) + neck(pen, "rose") + form("M58 104Q80 128 102 104L98 118Q80 134 62 118Z", "bone", { rim: 2, shade: 5 }) + head(pen, "rose", { wide: 20, tall: 27 }) +
      form("M57 62C52 34 70 24 82 24C98 24 108 38 103 62C99 50 92 46 80 46S61 50 57 62Z", "steel", { rim: 2, shade: 8 }) + form("M50 40C64 30 98 30 112 38L106 46C92 40 68 40 54 48Z", "wine", { rim: 2, shade: 5 }) + form("M66 36C66 20 96 20 96 35Q80 30 66 36Z", "wine", { rim: 2, shade: 6 }) +
      line("M94 30C104 14 120 8 134 10", tone("walnut", 3), 1.4) + form("M96 28C102 10 118 4 136 8C130 20 116 28 98 30Z", "ochre", { rim: 1.6, shade: 5 }) +
      line("M66 62h10M84 62h10M76 62h8", tone("brass", 3), 1.4) + oval(71, 64, 6, 5, "var(--g-glass-0)", 'opacity=".5"') + oval(89, 64, 6, 5, "var(--g-glass-0)", 'opacity=".6"') +
      // The knitting, and it's always the same knitting.
      form("M54 132H106L100 162H60Z", "wine", { rim: 2, shade: 7 }) + [138, 145, 152].map((y) => line(`M58 ${y}h44`, tone("wine", 3), 1.6, 'stroke-dasharray="2.4 2.4"')).join("") + rod("M46 122L92 140", "steel", 2.4) + rod("M114 122L68 140", "steel", 2.4) + flat("M0 0h0", "none")
    );
  },
  struth: (pen) => {
    const { form, line, tone, flat, ball } = pen;
    return (
      coat(pen, "navy", 66, 102) + form("M62 102L80 128L98 102L92 98H68Z", "bone", { rim: 1.6, shade: 4 }) + form("M76 110h9l4 26-8 8-8-8z", "wine", { rim: 1.6, shade: 3 }) + form("M56 100L78 134L62 146L46 108ZM104 100L82 134L98 146L114 108Z", "navy", { rim: 2.4, shade: 4, base: 1 }) +
      neck(pen, "wine", 80, 14) + head(pen, "rose", { wide: 25, tall: 28, jaw: 3 }) + flat("M55 66C56 76 66 82 74 80L70 70ZM105 66C104 76 94 82 86 80L90 70Z", tone("wine", 1), 'opacity=".6"') +
      form("M54 58C50 40 60 34 66 36C60 42 58 50 58 62ZM106 58C110 40 100 34 94 36C100 42 102 50 102 62Z", "steel", { rim: 1.4, shade: 3 }) +
      form("M80 72C72 68 60 70 48 82C42 88 36 84 36 78C36 90 48 96 60 92C70 90 76 84 80 80C84 84 90 90 100 92C112 96 124 90 124 78C124 84 118 88 112 82C100 70 88 68 80 72Z", "steel", { rim: 2, shade: 4, base: 1 }) +
      line("M62 56q6 -5 12 0M86 56q6 -5 12 0", tone("steel", 3), 4) +
      [0, 1, 2].map((index) => form(`M${100 + index * 9} 138h7v9h-7z`, index === 1 ? "ochre" : "wine", { rim: 1, shade: 2 }) + ball(103.5 + index * 9, 151, 4, "brass")).join("")
    );
  },
  pell: (pen) => {
    const { form, line, tone, oval, inside } = pen;
    const glass = (cx: number) => oval(cx, 62, 11, 11, "var(--g-glass-0)", 'opacity=".75"') + line(`M${cx - 11} 62a11 11 0 1 1 22 0a11 11 0 1 1 -22 0`, tone("ink", 2), 2.4);
    return (
      coat(pen, "steel", 46, 108) + form("M68 106L80 122L92 106L88 102H72Z", "bone", { rim: 1.4, shade: 3 }) + form("M77 112h7l3 30-7 7-6-7z", "bottle", { rim: 1.4, shade: 3 }) +
      neck(pen, "bone", 80, 8) + head(pen, "bone", { wide: 17, tall: 31 }) + form("M60 54C60 46 62 42 66 40H94C98 42 100 46 100 54L96 48H64Z", "walnut", { rim: 1.2, shade: 3 }) +
      form("M57 40C57 12 103 12 103 40Z", "ink", { rim: 2.4, shade: 8 }) + form("M46 40C60 34 100 34 114 40C104 48 56 48 46 40Z", "ink", { rim: 2, shade: 4 }) + inside("M50 30H110V38H50Z", line("M56 35Q80 30 104 35", tone("steel", 1), 3)) +
      glass(70) + glass(90) + line("M79 62h2", tone("ink", 2), 2.4) + oval(74, 63, 2, 2, tone("ink", 3)) + oval(94, 63, 2, 2, tone("ink", 3))
    );
  },
  crumb: (pen) => {
    const { form, ball, line, tone, turned, flat } = pen;
    return (
      coat(pen, "rose", 70, 104) + [54, 64, 74, 85, 96, 106].map((x, index) => ball(x, 112 + Math.sin(((index + 0.5) / 6) * Math.PI) * 9, 5, "bone")).join("") +
      neck(pen, "bone", 82, 15) + head(pen, "bone", { wide: 27, tall: 27, y: 64, jaw: 4 }) +
      form("M50 66C44 44 56 34 70 36C74 30 90 30 94 36C108 34 118 46 110 68C108 54 98 48 80 48S54 52 50 66Z", "steel", { rim: 2.4, shade: 10, base: 1 }) + form("M58 34C50 18 66 8 80 10C96 6 110 18 102 34C94 42 66 42 58 34Z", "steel", { rim: 2.4, shade: 10, base: 1 }) +
      line("M62 24q18 10 36 0M66 32q14 6 28 0M56 52q8 -10 20 -12M104 54q-8 -12 -20 -14", tone("steel", 3), 1.4) +
      // Asleep. Nearly always.
      line("M62 68q6 4 12 0M86 68q6 4 12 0", tone("walnut", 3), 2.2) + ball(52, 80, 3, "brass") + ball(108, 80, 3, "brass") +
      turned(80, [[15, 136, 1], [14, 146], [7, 154, 1]], "bone", { open: true }) + line("M94 139q8 0 7 6t-9 4", tone("bone", 1), 2.6) + flat("M62 156q18 6 36 0l-4 5H66z", tone("bone", 1))
    );
  },
  nephew: (pen) => {
    const { form, line, tone, flat } = pen;
    return (
      coat(pen, "ochre", 54, 106) + form("M52 104C66 118 96 120 110 102L112 116C98 132 64 130 50 118Z", "sky", { rim: 2.4, shade: 6 }) + form("M92 118l14-3 8 40-15 3z", "sky", { rim: 2, shade: 5 }) + line("M96 128l14 -3M98 138l14 -3M100 148l14 -3", tone("navy", 2), 2.4) +
      neck(pen, "copper", 80, 10) + head(pen, "copper", { wide: 19, tall: 29 }) +
      form("M56 60C44 30 70 16 88 20C110 22 114 42 104 62C104 50 100 44 92 42C82 54 66 52 60 48Z", "ink", { rim: 2.8, shade: 9 }) + form("M88 22C74 24 54 34 50 56C58 48 78 52 94 40Z", "ink", { rim: 2.4, shade: 5, base: 1 }) +
      form("M58 58H102V62C102 74 86 74 82 64H78C74 74 58 74 58 62Z", "ink", { rim: 1.8, shade: 3 }) + flat("M88 60h9l-6 9h-4zM66 60h8l-6 8h-3z", "var(--g-glass-1)")
    );
  },
  lunt: (pen) => {
    const { form, line, tone, oval, turned, rod } = pen;
    return (
      coat(pen, "bottle", 52, 106) + form("M58 104L80 140L102 104L112 114L82 158H78L48 114Z", "bottle", { rim: 2.4, shade: 4, base: 1 }) + form("M66 82H94V112Q80 120 66 112Z", "ink", { rim: 1.6, shade: 4 }) +
      form("M50 88C42 50 54 22 80 22S118 50 110 88L98 92V50H62V92Z", "bone", { rim: 3, shade: 9 }) + head(pen, "walnut", { wide: 20, tall: 28 }) + form("M58 60C56 34 76 26 98 34C106 40 104 54 102 62C98 50 88 44 78 44C68 46 62 50 58 60Z", "bone", { rim: 2, shade: 6 }) +
      oval(70, 64, 2.2, 2.6, tone("ink", 3)) + line("M65 57q5 -3 10 0", tone("bone", 3), 2) +
      // The loupe, which she sleeps in.
      turned(91, [[8, 58, 1], [7, 66], [9, 72, 1]], "brass", { cap: false }) + oval(91, 58, 8, 7, tone("ink", 3)) + oval(92.5, 57, 6, 5, tone("sky", 1)) + rod("M99 60C108 58 110 54 109 48", "brass", 1.8)
    );
  },
  phone: (pen) => {
    const { form, line, tone, oval, rod, ball } = pen;
    return (
      coat(pen, "ink", 54, 108) + form("M66 106L80 130L94 106L88 102H72Z", "bone", { rim: 1.4, shade: 3 }) + form("M66 112l14 6 14-6v12l-14-6-14 6z", "wine", { rim: 1.6, shade: 3 }) +
      neck(pen, "sand", 82, 9) + head(pen, "sand", { wide: 19, tall: 28, y: 62 }) + form("M60 58C56 34 72 28 82 28C98 28 106 40 100 58C98 48 90 46 78 46C70 46 62 50 60 58Z", "walnut", { rim: 2, shade: 6 }) +
      line("M66 60q5 -5 10 -1M86 58q5 -4 10 1", tone("walnut", 3), 2.2) + oval(71, 66, 2, 2, tone("ink", 3)) + oval(91, 66, 2, 2, tone("ink", 3)) +
      form("M36 190C36 140 34 118 46 102L58 108C52 122 56 146 58 190Z", "ink", { rim: 2, shade: 7, base: 1 }) + form("M44 104C40 96 44 88 52 88L60 92C62 100 60 108 54 110Z", "sand", { rim: 1.6, shade: 4 }) +
      rod("M52 54V94", "wine", 9) + ball(54, 54, 9, "wine") + ball(55, 95, 9, "wine") + line("M52 104C46 122 62 130 54 146S66 158 62 170", tone("ink", 0), 2, 'stroke-dasharray="3 2"')
    );
  },
  drake: (pen) => {
    const { form, line, tone, oval, inside, flat, ball } = pen;
    const brim = "M22 52C36 34 122 26 140 40C146 50 120 60 84 62C52 64 18 64 22 52Z";
    return (
      coat(pen, "wine", 48, 108) + neck(pen, "rose", 80, 9) + form("M66 108C74 118 88 118 94 108L104 114C92 134 68 134 56 114Z", "ink", { rim: 2, shade: 4 }) + head(pen, "rose", { wide: 18, tall: 30 }) + form("M60 60C56 82 60 96 68 98C62 84 64 70 66 60ZM100 60C104 82 100 94 94 98C98 84 96 70 94 60Z", "copper", { rim: 1.6, shade: 4 }) +
      form("M52 48C50 18 72 10 84 12C104 12 110 28 110 44Z", "ink", { rim: 2.8, shade: 9 }) + inside("M40 36H124V48H40Z", flat("M40 42Q80 32 124 36V48H40Z", tone("wine", 2))) + form(brim, "ink", { rim: 2.8, shade: 6 }) +
      oval(80, 81, 5, 2.2, tone("wine", 2)) + ball(104, 34, 7, "wine") +
      // A fan, for hiding behind.
      form("M96 168L70 128C84 112 120 110 136 126L108 168Z", "bone", { rim: 2.4, shade: 6 }) + [0, 1, 2, 3, 4].map((index) => line(`M102 166L${78 + index * 13} ${121 - Math.sin((index / 4) * Math.PI) * 6}`, tone("bone", 3), 1.4)).join("")
    );
  },
};
