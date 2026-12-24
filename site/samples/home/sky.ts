/* What the sun does over a day in October, and the colours it gives things. */
export type Colour = readonly [number, number, number];
export const rgb = ([red, green, blue]: Colour, alpha = 1) => `rgb(${Math.round(red)} ${Math.round(green)} ${Math.round(blue)}${alpha === 1 ? "" : ` / ${alpha.toFixed(3)}`})`;
export const mix = (from: Colour, to: Colour, share: number): Colour => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
export const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
/** From 0 to 1 as the value goes from one edge to the other, easing at both. */
export const ramp = (value: number, from: number, to: number) => {
  const share = between((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
};

export const DAY = 24 * 60;
const NOON = 13 * 60;
const HIGHEST = 46;
/** 1 at noon, 0 as it crosses the horizon, -1 in the middle of the night. */
export const sunHeight = (minute: number) => Math.cos((2 * Math.PI * (minute - NOON)) / DAY);

export type Sky = {
  /** Which way its light travels over the plan. */
  way: readonly [number, number];
  /** How far a metre of height throws its light along the floor. */
  throws: number;
  /** How strong the sun itself is, and the light of the sky around it. */
  sun: number;
  day: number;
  sunColour: Colour;
  skyColour: Colour;
  /** The least there is, in the far corner of a room. */
  indoors: Colour;
  outdoors: Colour;
  top: Colour;
  low: Colour;
};

export function skyAt(minute: number): Sky {
  const height = sunHeight(minute);
  const degrees = height * HIGHEST;
  const day = ramp(degrees, -9, 17);
  // It rises in the east, on the left, and sets on the right.
  const turn = (2 * Math.PI * (minute - NOON)) / DAY;
  const low = ramp(degrees, 26, 3) * ramp(degrees, -12, 0);
  const evening = minute > NOON;
  return {
    way: [-Math.sin(turn), Math.max(0, Math.cos(turn))],
    throws: 1 / Math.tan((Math.max(degrees, 4) * Math.PI) / 180),
    sun: ramp(degrees, 0.5, 11),
    day,
    sunColour: mix([255, 238, 208], evening ? [255, 158, 84] : [255, 186, 118], low),
    skyColour: mix(mix([86, 102, 170], [226, 232, 238], day), evening ? [214, 158, 150] : [222, 186, 168], low * 0.5),
    indoors: mix([41, 45, 66], [202, 202, 201], day),
    outdoors: mix(mix([44, 52, 84], [236, 238, 240], day), [236, 190, 160], low * 0.55),
    top: mix(mix([14, 20, 42], [112, 164, 206], day), [92, 104, 160], low * 0.75),
    low: mix(mix([38, 48, 82], [206, 226, 234], day), evening ? [250, 164, 104] : [252, 198, 150], low),
  };
}

/** The colour of a lamp, from candle to daylight, in kelvin. */
const whites: [number, Colour][] = [[2000, [255, 146, 66]], [2700, [255, 186, 118]], [3500, [255, 212, 166]], [5000, [255, 238, 222]], [6000, [240, 243, 255]]];
export function lampColour(kelvin: number): Colour {
  const next = Math.max(1, whites.findIndex(([at]) => at >= kelvin));
  const [[from, a], [to, b]] = [whites[next - 1], whites[next]];
  return mix(a, b, (kelvin - from) / (to - from));
}

export const clock = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(Math.round(minute) % 60).padStart(2, "0")}`;
