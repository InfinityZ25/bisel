"use client";

import { createContext, use, useEffect, useMemo, type ReactNode } from "react";
import { I18nManager, useColorScheme } from "react-native";

import { setHaptics, type Haptics } from "../lib/haptics";
import { Host } from "../lib/host";
import { useDevicePrefers, type Prefers } from "../lib/prefers";
import type { Both } from "../lib/say";
import type * as say from "../lib/say";

import type { Look, Scheme } from "./look";
import { makeTheme, type Fonts, type Theme } from "./theme";

/** Every word the components say themselves. */
export type Messages = { [Key in keyof typeof say]: (typeof say)[Key] extends Both<infer Said> ? Said : never };
export type Direction = "ltr" | "rtl";

type Settings = {
  locale: string;
  messages?: Partial<Messages>;
  direction: Direction;
  prefers?: Partial<Prefers>;
  textScale?: number;
};
const device: Direction = I18nManager.getConstants().isRTL ? "rtl" : "ltr";
const ThemeContext = createContext<Theme | null>(null);
const SettingsContext = createContext<Settings>({ locale: "en", direction: device });

export type BiselProviderProps = {
  /** Light or dark. "system", or nothing, is as the phone is. */
  scheme?: Scheme | "system";
  /** What the theme is, where it isn't Bisel's own: a hue, an edge, how things move. */
  look?: Look;
  /**
   * How an edge is drawn. "few" is a border and three shadows, which is what a
   * phone gets, and "full" is the web's six: for an app with few buttons on a
   * screen and nothing but new phones. In a browser it's "full".
   */
  detail?: "full" | "few";
  /** The app's own letters, once they've loaded. */
  fonts?: Partial<Fonts>;
  /** A BCP 47 tag, like "en-GB" or "es-EC". Everything the components say is in English or in Spanish. */
  locale?: string;
  /** Your own words in place of some of the built-in ones. */
  messages?: Partial<Messages>;
  /** What makes it felt in the hand: a function of yours that's given a name, "tick" or "good". The readme has one for expo-haptics. false turns it off. */
  haptics?: Haptics | false;
  /** Where it reads from. Left out, it's what the phone says. */
  direction?: Direction;
  /** What someone has asked your app for, in place of what they asked their phone: less motion, more contrast, bolder letters. */
  prefers?: Partial<Prefers>;
  /** How large the letters are, in an app that has a setting for it. Left out, they're as large as the phone's. */
  textScale?: number;
  children: ReactNode;
};

/**
 * The look, the language and the touch of all that's inside. One goes round the
 * app. Another inside it, with a `scheme` or a `look`, is an island of its own
 * that keeps the rest. Without any, everything is Bisel's own, in English.
 */
export function BiselProvider({ scheme, look, detail, fonts, locale, messages, haptics, direction, prefers, textScale, children }: BiselProviderProps) {
  const outer = use(SettingsContext);
  const around = use(ThemeContext);
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const phone = useDevicePrefers();
  const settings = useMemo<Settings>(
    () => ({ locale: locale ?? outer.locale, messages: messages ?? outer.messages, direction: direction ?? outer.direction, prefers: prefers ?? outer.prefers, textScale: textScale ?? outer.textScale }),
    [locale, messages, direction, prefers, textScale, outer],
  );
  const shown = scheme === "system" ? system : (scheme ?? around?.scheme ?? system);
  // The same choices are the same theme, so nothing below is drawn again for an object that's only new.
  const theme = makeTheme(shown, { ...around?.from, ...look, ...(fonts && { fonts }), ...(detail && { detail }), contrast: settings.prefers?.moreContrast ?? phone.moreContrast });
  useEffect(() => {
    if (haptics !== undefined) setHaptics(haptics || null);
  }, [haptics]);
  return (
    <SettingsContext value={settings}>
      <ThemeContext value={theme}>
        {children}
        {!around && <Host />}
      </ThemeContext>
    </SettingsContext>
  );
}

/** The colours, edges, corners, letters and springs of where this is. For styles, makeStyles. */
export function useTheme(): Theme {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  return use(ThemeContext) ?? makeTheme(system);
}

/** What someone has asked for: the app's answer if it has one, and the phone's if not. */
export function usePrefers(): Prefers {
  const device = useDevicePrefers();
  const own = use(SettingsContext).prefers;
  return useMemo(() => ({ ...device, ...own }), [device, own]);
}
/** Whether to hold still. Ask it before anything moves: what would have moved fades. */
export const useStill = () => {
  const own = use(SettingsContext).prefers?.reducedMotion;
  const device = useDevicePrefers().reducedMotion;
  return own ?? device;
};

/** The language, for dates and figures of your own. */
export const useLocale = () => use(SettingsContext).locale;
/** 1 where it reads from left to right, and -1 where it reads the other way: what a step forward is multiplied by. */
export const useForward = () => (use(SettingsContext).direction === "rtl" ? -1 : 1);
export const useDirection = () => use(SettingsContext).direction;
/** The size of letters an app has set for itself, or undefined when it's the phone's to say. */
export const useOwnTextScale = () => use(SettingsContext).textScale;

/** What a component says, in the reader's language. Each lists its own: `const words = { close: say.close }`, outside of the component. */
export function useWords<Key extends keyof Messages>(own: { [Each in Key]: Both<Messages[Each]> }): Pick<Messages, Key> {
  const { locale, messages } = use(SettingsContext);
  const language = /^es\b/i.test(locale) ? 1 : 0;
  return useMemo(() => {
    const said = {} as Pick<Messages, Key>;
    for (const each in own) said[each] = messages?.[each] ?? own[each][language];
    return said;
  }, [own, messages, language]);
}
