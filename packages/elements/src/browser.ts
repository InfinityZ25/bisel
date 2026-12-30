/*
 * What's missing on a server. Importing an element there does nothing and
 * breaks nothing, so a page's code can be the same in both places.
 */
export const inBrowser = typeof HTMLElement !== "undefined";
export const Base = (inBrowser ? HTMLElement : class {}) as typeof HTMLElement;

/** On an element that has been drawn, with the words it was given. The styles go by it, and so does a copy of the page. */
export const DRAWN = "data-bisel";
/** The attributes that were taken off it and given to what's drawn, for a copy to know. */
export const TOOK = "data-bisel-took";
