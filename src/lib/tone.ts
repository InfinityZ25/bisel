/** A colour of the theme by what it means, or any other colour as CSS writes it. */
export type LightTone = "accent" | "highlight" | "third" | "good" | "warn" | "bad" | "ink" | "white" | (string & {});

const named: Record<string, string> = {
  accent: "var(--bisel-lamp-accent)",
  highlight: "var(--bisel-lamp-highlight)",
  third: "var(--bisel-lamp-third)",
  good: "var(--bisel-lamp-good)",
  warn: "var(--bisel-lamp-warn)",
  bad: "var(--bisel-lamp-bad)",
  ink: "var(--bisel-ink)",
  white: "white",
};

/** The colour of a tone when it's light and not paint: brighter and stronger than what's printed in it. */
export const lampColor = (tone: LightTone = "accent"): string => named[tone] ?? tone;

export type Rgb = [red: number, green: number, blue: number];
const known = new Map<string, Rgb>();

/** A tone as three figures up to 255, for what's drawn and not styled. As it looks where the element is: an island of dark has lights of its own. */
export function toneRgb(tone: LightTone, near: Element = document.body): Rgb {
  const look = getComputedStyle(near);
  const color = lampColor(tone).replace(/^var\((.*)\)$/, (_, name: string) => look.getPropertyValue(name));
  // Left to the system, the scheme is called "light dark" by day and by night.
  const key = `${look.colorScheme} ${matchMedia("(prefers-color-scheme: dark)").matches} ${color}`;
  let rgb = known.get(key);
  if (!rgb) {
    const probe = document.createElement("i");
    // Mixed with itself it's the same colour, and it comes back as figures, whatever it was written in. Painting it and looking at it would hold the page.
    probe.style.cssText = `position:fixed;forced-color-adjust:none;color-scheme:${look.colorScheme};color:color-mix(in srgb, ${color}, ${color})`;
    document.body.append(probe);
    const said = getComputedStyle(probe).color;
    probe.remove();
    rgb = (/^color\(srgb (\S+) (\S+) ([^\s)]+)/.exec(said)?.slice(1) ?? [1, 1, 1]).map((part) => Math.round(Math.min(1, Math.max(0, Number(part) || 0)) * 255)) as Rgb;
    if (known.size > 400) known.clear();
    known.set(key, rgb);
  }
  return rgb;
}

/** One colour some of the way to another. */
export const blend = (one: Rgb, other: Rgb, share: number) => one.map((value, index) => Math.round(value + (other[index] - value) * share)) as Rgb;
export const css = ([red, green, blue]: Rgb, alpha = 1) => `rgb(${red} ${green} ${blue} / ${Math.round(alpha * 1000) / 1000})`;

const straight = (value: number) => (value / 255) ** 2.2;
/** How bright a colour is, from 0 to 1, as the eye has it. */
export const brightness = ([red, green, blue]: Rgb) => 0.2126 * straight(red) + 0.7152 * straight(green) + 0.0722 * straight(blue);
/** Whether the page is dark there, whatever made it so. */
export const isDark = (near?: Element) => brightness(toneRgb("var(--bisel-canvas)", near)) < 0.2;

/** How much of a colour's light is red. From 0.8 a flash of it is dangerous, whatever its size. */
export const redness = ([red, green, blue]: Rgb) => straight(red) / (straight(red) + straight(green) + straight(blue) || 1);
/** Red that may fill a screen: as warm as a stove, and never as pure as a traffic light. */
export function safeRed(rgb: Rgb): Rgb {
  for (let share = 0; ; share += 0.05) {
    const safe = blend(rgb, [255, 214, 170], share);
    if (redness(safe) <= 0.62 || share >= 1) return safe;
  }
}
