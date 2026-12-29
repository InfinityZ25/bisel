import { use, useEffect } from "react";
import { Keyboard, Platform } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { easeTo } from "./spring";

const none = { top: 0, right: 0, bottom: 0, left: 0 };
/** What the phone keeps for itself at each side. Without react-native-safe-area-context's provider round the app, nothing. */
export const useEdges = () => use(SafeAreaInsetsContext) ?? none;

/**
 * How much of the bottom of the screen the keyboard covers, on its way there and
 * back. An iPhone says so as it sets off, and how long it'll take. An Android
 * says it once it's there, and counts from above the bar at the foot of the
 * screen, which the keyboard covers as well.
 */
export function useKeyboard() {
  const covers = useSharedValue(0);
  const { bottom } = useEdges();
  const uncounted = Platform.OS === "android" ? bottom : 0;
  useEffect(() => {
    if (Platform.OS === "web") return;
    const early = Platform.OS === "ios";
    const shows = Keyboard.addListener(early ? "keyboardWillShow" : "keyboardDidShow", ({ endCoordinates, duration }) => (covers.value = easeTo(endCoordinates.height + uncounted, duration || 180, "drawer")));
    const hides = Keyboard.addListener(early ? "keyboardWillHide" : "keyboardDidHide", ({ duration }) => (covers.value = easeTo(0, duration || 180, "drawer")));
    return () => {
      shows.remove();
      hides.remove();
    };
  }, [covers, uncounted]);
  return covers;
}
