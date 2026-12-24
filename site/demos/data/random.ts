/** Numbers from 0 to 1 in an order that's always the same: invented data has to be the same on the server and in the browser, and tomorrow. */
export function seeded(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
/** The same round zero, most of them near it: three in a row are bell enough. */
export const bell = (random: () => number) => () => (random() + random() + random()) / 1.5 - 1;
/** Made the first time it's asked for, and kept. */
export function once<T>(make: () => T): () => T {
  let made: { it: T } | null = null;
  return () => (made ??= { it: make() }).it;
}
