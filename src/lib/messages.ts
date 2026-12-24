import * as say from "./say.js";

/** Something said in both languages: English, then Spanish. */
export type Both<Said = string> = readonly [Said, Said];
/** Every word the components say themselves. Everything else is yours to pass in. */
export type Messages = { [Key in keyof typeof say]: (typeof say)[Key] extends Both<infer Said> ? Said : never };

const all = (language: 0 | 1) => Object.fromEntries(Object.entries(say).map(([name, both]) => [name, both[language]])) as Messages;
/** All of it in one language, to change some and give the rest back. A provider doesn't need them: each component brings its own. */
export const en: Messages = all(0);
export const es: Messages = all(1);
