import { bell, once, seeded } from "./random.js";

/** The same, so that two in three are within one of the middle. */
const about = (random: () => number) => {
  const near = bell(random);
  return () => near() * 3;
};

/** Eleven thousand finish times of a marathon, in minutes. Nobody wants to be a minute over a round one: some who'd have been hurry, and get there just before. */
export const marathon = once(() => {
  const random = seeded(4207);
  const off = about(random);
  const times = new Float32Array(11_340);
  for (let index = 0; index < times.length; index += 1) {
    // Most are out for the day, and one in nine has trained for it all year.
    let time = random() < 0.11 ? 192 + off() * 17 : 252 + off() * 34 + Math.max(0, off()) * 26;
    for (const [round, pull] of [[180, 0.55], [210, 0.4], [240, 0.62], [270, 0.36], [300, 0.42]] as const) {
      const over = time - round;
      if (over > 0 && over < 9 && random() < pull * (1 - over / 9)) time = round - 0.05 - random() ** 1.6 * 4.5;
    }
    times[index] = Math.max(134 + random() * 4, Math.min(time, 419));
  }
  return times;
});
/** The same time as people say it: 3:58. */
export const clock = (minutes: number) => `${Math.floor(minutes / 60 + 1e-6)}:${String(Math.round(minutes) % 60).padStart(2, "0")}`;

/** How long people waited at the nine counters of a town, in minutes, one spring. At two of them those with an appointment go straight through, and the rest wait twice as long. */
export const counters = once(() => {
  const random = seeded(918);
  const off = about(random);
  const one = (name: string, count: number, middle: number, wide: number, straight = 0) => ({
    name,
    values: Float32Array.from({ length: count }, () => Math.max(0.3, random() < straight ? 3.4 + off() * 1.3 : middle * Math.exp(off() * wide))),
  });
  return [
    one("Parking permits", 880, 6, 0.42),
    one("Lost and found", 240, 7.5, 0.5),
    one("Library cards", 610, 8.4, 0.34),
    one("Moving house", 940, 11, 0.38),
    one("Passports", 1420, 21, 0.17, 0.46),
    one("Weddings", 190, 14, 0.3),
    one("Dogs and other animals", 330, 15.5, 0.4),
    one("Building work", 720, 24, 0.14, 0.38),
    one("Taxes", 1130, 22, 0.36),
  ];
});

/** Loaves that should weigh 800 grams, as they left the old divider and the new one. */
export const loaves = once(() => {
  const random = seeded(77);
  const off = about(random);
  const weigh = (middle: number, wide: number) => Float32Array.from({ length: 1800 }, () => Math.round((middle + off() * wide) * 10) / 10);
  return [{ name: "Old divider", values: weigh(811, 13.5) }, { name: "New divider", values: weigh(806, 3.1) }];
});
