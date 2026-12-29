/**
 * Data in markup, for a prop that takes rows, series or anything else that
 * isn't one word: JSON, in the attribute of its name. A few of them take a
 * word as well, such as a tone or a day, and that's written as it is.
 */
export function readData(value: string, prop: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    if (!/^\s*[[{]/.test(value)) return value;
    // [object Object] is what a framework writes for data it was given on a server, or before the elements were there.
    if (!/^\[object /.test(value)) console.warn(`Bisel: "${prop}" isn't JSON: ${value.slice(0, 60)}`);
    return undefined;
  }
}
