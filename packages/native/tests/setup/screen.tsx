import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { BiselProvider, type BiselProviderProps } from "@bisel/native";

/** Draws something as an app would: gestures have a root, and it's all inside of a provider. The letters are as large as they come, where React Native's own tests have them at twice that. */
export const draw = (element: ReactElement, look: Omit<BiselProviderProps, "children"> = {}) =>
  render(element, {
    wrapper: ({ children }) => (
      <GestureHandlerRootView>
        <BiselProvider textScale={1} {...look}>{children}</BiselProvider>
      </GestureHandlerRootView>
    ),
  });

/** What something looks like now, and what moves is where it is: Reanimated's own toHaveAnimatedStyle stops at a style that's a list with a gap in it, and most of ours are. */
export function styleOf(testID: string): Record<string, unknown> {
  const { style, jestAnimatedStyle } = screen.getByTestId(testID, { includeHiddenElements: true }).props as { style?: object; jestAnimatedStyle?: { value: object } };
  return { ...StyleSheet.flatten(style), ...jestAnimatedStyle?.value };
}

/** Lets this many milliseconds go by, for what moves and for what waits. */
export const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
