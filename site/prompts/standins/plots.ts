export const CROPS = ["Potatoes", "Beans", "Squash", "Sweetcorn", "Tomatoes", "Basil", "Fennel", "Garlic"];
/** What's in each garden, a bit for each crop: 0b1110 is beans, squash and sweetcorn. */
const grown = Uint16Array.from({ length: 2600 }, (_, at) => (at % 9 ? 1 << ((at * 5) % 8) | (at % 4 ? 0 : 1 << ((at * 3) % 8)) : 0b1110));
export const gardens = () => grown;
export const ALARMS = ["Pump", "Pressure", "Heat", "Steam", "Belt", "Door", "Dust"];
/** A column for each thing that's known: which rang, at what hour, and how many minutes it all stood still. */
const all = {
  rang: Uint8Array.from({ length: 5000 }, (_, at) => (at % 8 ? 1 << ((at * 3) % 7) : 0b1111)),
  hour: Float32Array.from({ length: 5000 }, (_, at) => (at % 8 ? (at * 7) % 24 : 21 + ((at / 8) % 5) / 2)),
  stood: Float32Array.from({ length: 5000 }, (_, at) => (at % 8 ? 2 + (at % 11) : 40 + (at % 37))),
};
export const alarms = () => all;
