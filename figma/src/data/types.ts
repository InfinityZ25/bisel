/* What scripts/data.ts writes, and what the plugin reads. */

export interface PaletteRow {
  name: string;
  hex: string;
  order: [family: string, light: number, clear: number];
}

export interface ColourRow {
  /** The token's own name, which is the last part of the variable's. */
  name: string;
  folder: string;
  /** What it may be used for: see SCOPES in foundations/variables.ts. */
  scopes: string;
  /** The raw colours it points at. */
  light: string;
  dark: string;
  says: string;
  web?: string;
  native?: string;
  /** Only here, made from what a depth is drawn with: there's no token of that name. */
  own?: boolean;
}

export interface Layer {
  inset: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  colour: string;
}

/** A depth or a face: what it's called, what the kit calls it, and what it's for. */
export interface Named {
  name: string;
  key: string;
  says: string;
}
export interface Look {
  /** Under the light. */
  colour?: string;
  /** From the top to the bottom. One without a colour is the other's, gone. */
  stops: { at: number; colour?: string }[];
}
export interface DepthRow extends Named {
  /** The first on top, as in CSS. */
  layers: Layer[];
}
export interface FaceRow extends Named, Look {}

export interface NumberRow {
  collection: "Shape" | "Size";
  name: string;
  scopes: string;
  value: number;
  /** Under a finger, where it's another. */
  finger?: number;
  says: string;
  web?: string;
  native?: string;
}

export interface TypeRow {
  name: string;
  size: number;
  line: number;
  weight: number;
  /** Per cent of the size. */
  spacing: number;
  says: string;
}

export interface IconRow {
  name: string;
  /** On a square of 24. */
  d: string;
  x: number;
  y: number;
  /** Other names the code knows it by. */
  also?: string[];
}

export interface CatalogEntry {
  slug: string;
  name: string;
  group: string;
  about: string;
  exports: string[];
  keys?: [string, string][];
}
