/*
 * Formatters, kept once they're made: making one takes a hundred times as long
 * as using it, and a page has the same few everywhere.
 */
const kept = new Map<string, unknown>();

function once<Made>(kind: string, make: new (locale: string, options?: never) => Made) {
  return (locale: string, options?: object): Made => {
    const key = `${kind} ${locale} ${options ? JSON.stringify(options) : ""}`;
    let made = kept.get(key) as Made | undefined;
    if (!made) kept.set(key, (made = new make(locale, options as never)));
    return made;
  };
}

export const numberFormat: (locale: string, options?: Intl.NumberFormatOptions) => Intl.NumberFormat = once("number", Intl.NumberFormat);
export const dateFormat: (locale: string, options?: Intl.DateTimeFormatOptions) => Intl.DateTimeFormat = once("date", Intl.DateTimeFormat);
export const relativeFormat: (locale: string, options?: Intl.RelativeTimeFormatOptions) => Intl.RelativeTimeFormat = once("relative", Intl.RelativeTimeFormat);
export const collator: (locale: string, options?: Intl.CollatorOptions) => Intl.Collator = once("order", Intl.Collator);

/** What something is for each locale, worked out the first time it's asked. */
export function perLocale<T>(work: (locale: string) => T): (locale: string) => T {
  const known = new Map<string, T>();
  return (locale) => {
    if (!known.has(locale)) known.set(locale, work(locale));
    return known.get(locale)!;
  };
}
