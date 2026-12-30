import { act, screen } from "@testing-library/react-native";
import { createRef, Profiler } from "react";
import { StyleSheet } from "react-native";
import { makeMutable } from "react-native-reanimated";

import { Level, type LevelHandle, type LevelProps } from "@bisel/native";

import { layOut } from "./setup/lay";
import { draw, pass, styleOf } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const deck = (value?: LevelProps["value"], more: Partial<LevelProps> = {}) => <Level testID="deck" label="Bow, how loud" value={value} {...more} />;
/** How much of it is lit, from 0 to 1: a window of 170 points slides up and down over lamps that always are. */
const lit = (id = "deck-lit", long = 170) => {
  const [move] = styleOf(id).transform as [{ translateY?: number; translateX?: number }];
  return 1 - Math.abs(move.translateY ?? move.translateX ?? 0) / long;
};

test("it says what it's the level of, and how much, in the app's words", async () => {
  await draw(<>{deck(72, { format: (value) => `${value} %` })}<Level label="Radio" value={7.25} max={10} /></>, { locale: "es" });
  expect(screen.getByRole("meter", { name: "Bow, how loud" })).toHaveAccessibilityValue({ min: 0, max: 100, now: 72, text: "72 %" });
  expect(screen.getByRole("meter", { name: "Radio" })).toHaveAccessibilityValue({ max: 10, text: "7,3" });
});

test("up it goes at once, and down slowly, so the eye can follow", async () => {
  const { rerender } = await draw(deck(0, { look: "bar" }));
  await rerender(deck(100, { look: "bar" }));
  await pass(20);
  expect(lit()).toBe(1);
  await rerender(deck(0, { look: "bar" }));
  await pass(550);
  expect(lit()).toBeGreaterThan(0.4);
  expect(lit()).toBeLessThan(0.6);
  await pass(650);
  expect(lit()).toBe(0);
});

test("a lamp is on or off, and comes on when the level is a good third of the way up it", async () => {
  const { rerender } = await draw(deck(0, { lamps: 10 }));
  const show = async (value: number) => {
    await rerender(deck(value, { lamps: 10, fall: 0 }));
    await pass(20);
    return Math.round(lit() * 100) / 100;
  };
  expect(await show(33)).toBe(0.3);
  expect(await show(36)).toBe(0.4);
  expect(await show(3)).toBe(0);
  expect(await show(100)).toBe(1);
});

test("the highest lamp stays lit for a moment, and then falls", async () => {
  const { rerender } = await draw(deck(100, { peak: true, fall: 0 }));
  await rerender(deck(25, { peak: true, fall: 0 }));
  await pass(900);
  expect(lit()).toBe(0.25);
  expect(lit("deck-high")).toBe(1);
  await pass(1600);
  expect(lit("deck-high")).toBe(0.25);
});

test("moved by itself or by hand, nothing is drawn again but what's read aloud, once a second", async () => {
  const [level, drawn, handle] = [makeMutable(0), jest.fn(), createRef<LevelHandle>()];
  await draw(<><Profiler id="desk" onRender={drawn}>{deck(level, { look: "bar" })}</Profiler><Level testID="pier" look="bar" label="Pier" ref={handle} /></>);
  await pass(300);
  drawn.mockClear();
  for (let step = 1; step <= 40; step++) {
    level.value = step * 2;
    await act(async () => handle.current!.set(step));
    await pass(20);
  }
  expect(lit()).toBeCloseTo(0.8);
  expect(lit("pier-lit")).toBeCloseTo(0.4);
  expect(drawn.mock.calls.length).toBeLessThanOrEqual(1);
  await pass(1200);
  expect(screen.getByRole("meter", { name: "Pier" })).toHaveAccessibilityValue({ now: 40 });
  expect(screen.getByRole("meter", { name: "Bow, how loud" })).toHaveAccessibilityValue({ now: 80 });
});

test("lying down it's as wide as its place, and fills from where the line starts", async () => {
  await draw(<Level testID="radio" orientation="horizontal" look="bar" label="Radio" value={25} />, { direction: "rtl" });
  // Until it has been told how wide it is, there's nothing to draw.
  expect(screen.queryByTestId("radio-lit", { includeHiddenElements: true })).toBeNull();
  await layOut(screen.getByRole("meter"), 206, 18);
  expect(lit("radio-lit", 200)).toBeCloseTo(0.25);
  const track = screen.getByTestId("radio-lit", { includeHiddenElements: true }).parent!;
  expect(StyleSheet.flatten(track.props.style).transform).toEqual([{ scaleX: -1 }]);
});

test("for whoever asked for less motion it's there at once, both ways", async () => {
  const { rerender } = await draw(deck(100, { look: "bar" }), { prefers: { reducedMotion: true } });
  await rerender(deck(10, { look: "bar" }));
  await pass(20);
  expect(lit()).toBeCloseTo(0.1);
});
