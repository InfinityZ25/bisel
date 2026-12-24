"use client";

import { createContext, useContext, useMemo, type ComponentProps, type ComponentType, type ReactNode } from "react";

import * as say from "../lib/say.js";
import type { Both, Messages } from "../lib/messages.js";

/** Any router's link that takes an `href`: Next's fits as it is. */
export type LinkComponent = ComponentType<Omit<ComponentProps<"a">, "href"> & { href: string }>;

/** `t` has what isn't said in Bisel's words. */
type Settings = { locale: string; t?: Partial<Messages>; Link: LinkComponent };

const Anchor: LinkComponent = (props) => <a {...props} />;
const Context = createContext<Settings>({ locale: "en", Link: Anchor });

export type BiselProviderProps = {
  /** A BCP 47 tag, like "en", "en-GB" or "es-EC". Sets the components' words, and how dates and amounts are written and read. */
  locale?: string;
  /** Your own words in place of some of the built-in ones. */
  messages?: Partial<Messages>;
  /** Your router's link, used by every component that navigates. */
  link?: LinkComponent;
  children: ReactNode;
};

/** Language and links for everything inside it. Optional: without one, Bisel speaks English and uses plain anchors. */
export function BiselProvider({ locale = "en", messages, link = Anchor, children }: BiselProviderProps) {
  const value = useMemo<Settings>(() => ({ locale, t: messages, Link: link }), [locale, messages, link]);
  return <Context value={value}>{children}</Context>;
}

/** The locale and the link the components are using, for a component of your own. */
export function useSettings(): { locale: string; Link: LinkComponent } {
  return useContext(Context);
}

/** What a component says, in the reader's language. It brings its own words, and only those. */
export function useWords<Key extends keyof Messages>(own: { [Each in Key]: Both<Messages[Each]> }): Pick<Messages, Key> {
  const { locale, t } = useContext(Context);
  const language = /^es\b/i.test(locale) ? 1 : 0;
  return useMemo(() => {
    const said = {} as Pick<Messages, Key>;
    for (const each in own) said[each] = t?.[each] ?? own[each][language];
    return said;
  }, [own, t, language]);
}

/** The same, and every word the components say. They all come with it, in both languages: without them, useSettings is lighter. */
export function useBisel(): { locale: string; t: Messages; Link: LinkComponent } {
  return { ...useSettings(), t: useWords(say) };
}
