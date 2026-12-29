import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";

import { detent, project, Reveal, rubberband, snap, springTo, Ticker, undetent, unrubberband } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

let x: SharedValue<number>;
function Thing() {
  x = useSharedValue(0);
  return <Animated.View style={useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))} />;
}
/** Where it is every frame, for as long as it's asked. */
async function follow(ms: number) {
  const seen: number[] = [];
  for (let at = 0; at < ms; at += 16) {
    await act(() => jest.advanceTimersByTime(16));
    seen.push(x.value);
  }
  return seen;
}

test("a spring with a damping of 1 arrives and never goes past", async () => {
  await render(<Thing />);
  await act(() => void (x.value = springTo(100, { response: 0.3 })));
  const seen = await follow(700);
  expect(Math.max(...seen)).toBe(100);
  expect(seen.at(-1)).toBe(100);
  // As fast as the web's: 82 parts of 100 by a third of its time.
  expect(seen[Math.round(150 / 16)]).toBeGreaterThan(75);
});

test("one with less goes past and comes back", async () => {
  await render(<Thing />);
  await act(() => void (x.value = springTo(100, { response: 0.3, damping: 0.6 })));
  const seen = await follow(900);
  expect(Math.max(...seen)).toBeGreaterThan(105);
  expect(seen.at(-1)).toBe(100);
});

test("what's thrown away from where it's going goes on a little and then turns", async () => {
  await render(<Thing />);
  await act(() => void (x.value = springTo(-100, { response: 0.4, velocity: 2000 })));
  const seen = await follow(1200);
  expect(Math.max(...seen)).toBeGreaterThan(20);
  expect(seen.at(-1)).toBe(-100);
});

test("sent somewhere else on its way, it keeps the speed it had", async () => {
  await render(<Thing />);
  await act(() => void (x.value = springTo(100, { response: 0.4 })));
  const [before, now] = (await follow(64)).slice(-2) as [number, number];
  await act(() => void (x.value = springTo(-100, { response: 0.4 })));
  const [next] = (await follow(16)) as [number];
  // It hasn't turned on the spot.
  expect(next).toBeGreaterThan(now);
  expect(now).toBeGreaterThan(before);
});

test("for whoever asked for less motion it's there at once", async () => {
  await render(<Thing />);
  await act(() => void (x.value = springTo(100, { still: true })));
  expect((await follow(32)).at(-1)).toBe(100);
});

test("the sums of a hand are the web's", () => {
  expect(project(1000)).toBeCloseTo(499, 0);
  expect(rubberband(100, 48)).toBeCloseTo((100 * 48 * 0.55) / (48 + 55), 6);
  expect(unrubberband(rubberband(30, 48), 48)).toBeCloseTo(30, 6);
  expect(undetent(detent(0.3))).toBeCloseTo(0.3, 6);
  expect(snap(0.31, 0, 1, 0.1)).toBe(0.3);
  expect(snap(1000, 0, 30, 1)).toBe(30);
});

test("a figure is read as it's written, while it turns as well", async () => {
  const { rerender } = await draw(<Ticker testID="fare">$1,248.50</Ticker>);
  expect(screen.getByLabelText("$1,248.50")).toBeTruthy();
  await rerender(<Ticker testID="fare">$1,613.50</Ticker>);
  expect(screen.getByLabelText("$1,613.50")).toBeTruthy();
  await pass(700);
  expect(screen.getByText("$1,613.50", { includeHiddenElements: true })).toBeTruthy();
});

test("what's inside of a Reveal is only there while it's open", async () => {
  const { rerender } = await draw(<Reveal open={false}><Text>The notes</Text></Reveal>);
  expect(screen.queryByText("The notes", { includeHiddenElements: true })).toBeNull();
  await rerender(<Reveal open><Text>The notes</Text></Reveal>);
  expect(screen.getByText("The notes")).toBeTruthy();
  await rerender(<Reveal open={false}><Text>The notes</Text></Reveal>);
  // It's seen to go, and nobody can reach it meanwhile.
  expect(screen.queryByText("The notes")).toBeNull();
  await pass(400);
  expect(screen.queryByText("The notes", { includeHiddenElements: true })).toBeNull();
});
