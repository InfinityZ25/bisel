/* What there is to paint with. The numbers are what the graphics card knows them by. */
export const PAINT = {
  enamel: 0, stripe: 1, metal: 2, foil: 3, cells: 4, suit: 5, rubber: 6, visor: 7, quilt: 8, panel: 9, lamp: 10, sign: 11, cut: 12, brass: 13, leaf: 14, flag: 15, crate: 16, rock: 17, ground: 18, chute: 19, bell: 20, red: 21, cloth: 22, yellow: 23, sea: 24, picture: 25, shield: 26, hull: 27, teal: 28, soil: 29, water: 30, glass: 31, pale: 32, green: 33, print: 34, crystal: 35, leafy: 36, bloom: 37, fur: 38, frost: 39, slime: 40, bolt: 41,
} as const;
export type Paint = (typeof PAINT)[keyof typeof PAINT];
