"use client";

import { createContext, useContext, useMemo, type ComponentProps, type ComponentType, type ReactNode } from "react";

import { en, messagesFor, type Messages } from "../lib/messages.js";

/** Any router's link that takes an `href`: Next's fits as it is. */
export type LinkComponent = ComponentType<Omit<ComponentProps<"a">, "href"> & { href: string }>;

type Settings = { locale: string; t: Messages; Link: LinkComponent };

const Anchor: LinkComponent = (props) => <a {...props} />;
const Context = createContext<Settings>({ locale: "en", t: en, Link: Anchor });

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
  const value = useMemo<Settings>(() => ({ locale, t: { ...messagesFor(locale), ...messages }, Link: link }), [locale, messages, link]);
  return <Context value={value}>{children}</Context>;
}

/** The locale, the words and the link the components are using. */
export const useBisel = () => useContext(Context);
