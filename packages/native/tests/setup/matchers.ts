import { setUpTests } from "react-native-reanimated";

/* toHaveAnimatedStyle, and animations that jest.advanceTimersByTime moves along. */
setUpTests();

declare global {
  // Reanimated only says these in its native half, which TypeScript doesn't read.
  namespace jest {
    interface Matchers<R> {
      toHaveAnimatedStyle(style: Record<string, unknown>, config?: { shouldMatchAllProps?: boolean }): R;
    }
  }
}
