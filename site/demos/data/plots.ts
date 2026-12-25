import { bell, once, seeded } from "./random.js";

/* Who grows what, and which alarms went off together. */

export const CROPS = ["Potatoes", "Beans", "Squash", "Sweetcorn", "Tomatoes", "Basil", "Fennel", "Garlic"];
/** Two thousand six hundred gardens, a bit for each crop. Beans, squash and sweetcorn help each other and are sown as one; fennel gets on with nobody. */
export const gardens = once(() => {
  const random = seeded(1312);
  const often = [0.46, 0.3, 0.2, 0.16, 0.4, 0.17, 0.13, 0.26];
  return Uint16Array.from({ length: 2600 }, () => {
    let mask = 0;
    often.forEach((share, crop) => {
      if (random() < share) mask |= 1 << crop;
    });
    if (random() < 0.1) mask = 0b1110 | (random() < 0.3 ? 1 : 0);
    if (mask & 0b10000 && random() < 0.42) mask |= 0b100000;
    // Beside fennel tomatoes do badly, and people learn.
    if (mask & 0b1000000 && mask & 0b10000 && random() < 0.86) mask &= ~0b1000000;
    return mask || 1;
  });
});

export const ALARMS = ["Pump", "Pressure", "Heat", "Steam", "Belt", "Door", "Dust"];
/** Eleven thousand times something rang at a paper mill, with the hour it did and how long everything stood still. */
export const alarms = once(() => {
  const random = seeded(88);
  const near = bell(random);
  const count = 11_000;
  const [rang, hour, stood] = [new Uint8Array(count), new Float32Array(count), new Float32Array(count)];
  for (let each = 0; each < count; each += 1) {
    const what = random();
    hour[each] = random() * 24;
    if (what < 0.13) {
      // The one behind it all: the pump stops, and what hangs on it rings one after the other. It's when the night shift starts.
      rang[each] = random() < 0.8 ? 0b0001111 : 0b0000111;
      hour[each] = (22.6 + near() * 2.2 + 24) % 24;
      stood[each] = Math.max(6, 52 + near() * 34);
    } else if (what < 0.21) {
      rang[each] = 0b1010000;
      stood[each] = Math.max(2, 17 + near() * 12);
    } else {
      [0.1, 0.12, 0.16, 0.08, 0.3, 0.38, 0.2].forEach((share, alarm) => {
        if (random() < share) rang[each] |= 1 << alarm;
      });
      rang[each] ||= 0b0100000;
      stood[each] = Math.max(1, 7 + near() * 6);
    }
  }
  return { rang, hour, stood };
});
