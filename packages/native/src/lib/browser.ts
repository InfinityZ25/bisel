import { Platform } from "react-native";

/** The little of a browser this asks for, in react-native-web. The library is typed for a phone, which has none of it. */
type Focusable = { isConnected: boolean; focus?: (options: { preventScroll: boolean }) => void };
type Element = { textContent: string | null; isConnected: boolean; style: { cssText: string }; setAttribute: (name: string, value: string) => void; remove: () => void };
type Media = { matches: boolean; addEventListener: (type: "change", listener: () => void) => void };

export const browser = globalThis as unknown as {
  document?: { createElement: (tag: string) => Element; body: Focusable & { append: (element: Element) => void }; activeElement: Focusable | null };
  matchMedia?: (query: string) => Media;
};

const web = Platform.OS === "web";
/**
 * For the options of a gesture that goes from side to side. In a browser a
 * finger on whatever has a gesture doesn't scroll the page any more, unless
 * it's told that up and down is still the page's: a list of switches would be
 * a list nobody could scroll. A phone asks failOffsetY.
 */
export const sideways: object = web ? { touchAction: "pan-y" } : {};
/** The same for one that goes up and down, in a page that might scroll across. */
export const upright: object = web ? { touchAction: "pan-x" } : {};
