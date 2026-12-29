import { AccessibilityInfo, Platform } from "react-native";

import { browser } from "./browser";

let live: ReturnType<NonNullable<typeof browser.document>["createElement"]> | null = null;

/**
 * Says something aloud to whoever has a screen reader on, and nothing to anyone
 * else: what has just happened and can't be found by touching it. The same words
 * should be there to read.
 */
export function announce(text: string) {
  if (!text) return;
  if (Platform.OS !== "web") return AccessibilityInfo.announceForAccessibility(text);
  const page = browser.document;
  if (!page) return;
  if (!live?.isConnected) {
    live = page.createElement("div");
    live.setAttribute("aria-live", "polite");
    live.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
    page.body.append(live);
  }
  // The same words twice are said once, unless they've gone in between.
  live.textContent = "";
  const place = live;
  setTimeout(() => (place.textContent = text), 60);
}
