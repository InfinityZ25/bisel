/*
 * What all of Bisel's elements have in common. The rest of these types are made
 * from the components' own by scripts/types.mjs, and use these words.
 */

/**
 * What an element can draw: words, a figure, an element of your own, or several of them. An element goes to where it's
 * drawn, so give each place one of its own. In markup it's an attribute for words, and `<bisel-part slot="…">` for the rest.
 */
export type Drawable = string | number | bigint | boolean | null | undefined | Element | Text | readonly Drawable[];

/** Yes or no, as a page may write it: `loading`, `loading=""`, `loading="false"`. */
export type Flag = boolean | "" | "true" | "false";

/** A figure, as a page may write it: `min={0}`, `min="0"`. */
export type Numeric = number | `${number}`;

/** What's given to a part that Bisel draws by itself, when it's to have more than that. */
export interface PartProps {
  id?: string;
  className?: string;
  [data: `data-${string}`]: string | undefined;
}

/** Some style, by its names in a script: `backgroundColor`, `--bisel-hue`. `Object.assign(element.style, …)` puts on all but those with dashes, which take `setProperty`. */
export type Styles = { [property: string]: string | number | undefined };

/**
 * Something happened in an element of Bisel's. `detail` is the new value, or what it happened to. It doesn't bubble, and
 * `preventDefault()` leaves the value as it was.
 */
export interface BiselEvent<Detail = undefined, Args extends readonly unknown[] = readonly unknown[]> extends CustomEvent<Detail> {
  /** All there was to say, where `detail` is only the first of it. */
  readonly args: Args;
}

/** One that waits for an answer. Give it as the event is heard, a promise if it takes a while. */
export interface BiselAsk<Detail = undefined, Answer = unknown> extends BiselEvent<Detail> {
  answer?: Answer;
}

/** What every element of Bisel's is, beside an HTMLElement. It has no box of its own: where it is and how big, it answers for what's drawn in it. */
export interface BiselElement extends HTMLElement {
  /** The control, the dialog or whatever else it is, as it's drawn. null until it's on the page. */
  readonly control: Element | null;
  /** Resolves once everything it has been told so far can be seen. */
  readonly drawn: Promise<void>;
}

/** `<bisel-part slot="footer">`: stays where it's written, while what's in it is drawn in that place of the element it's in. Without a slot, one of several that are laid out one by one. */
export interface BiselPartElement extends HTMLElement {}

declare global {
  interface HTMLElementTagNameMap {
    "bisel-part": BiselPartElement;
  }
}
