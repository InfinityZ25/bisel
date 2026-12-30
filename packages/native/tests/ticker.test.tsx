import { screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { BiselProvider, Ticker } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const hidden = { includeHiddenElements: true } as const;
const till = (words: string | number, more = {}) => <Ticker testID="till" {...more}>{words}</Ticker>;
/** How many pieces it's in: one when it stands still, and one for each place while it turns. */
const pieces = () => screen.getByTestId("till", hidden).children.length;

test("it's read as it's written, and standing still it's plain text", async () => {
  await draw(till("38 h 15 min"));
  expect(screen.getByLabelText("38 h 15 min")).toBe(screen.getByTestId("till"));
  expect(pieces()).toBe(1);
  expect(screen.getByText("38 h 15 min", hidden)).toBeTruthy();
});

test("changed, each place turns by itself, and then it's text again", async () => {
  const { rerender } = await draw(till("$1,240.50"));
  await rerender(till("$1,625.75"));
  expect(screen.getByLabelText("$1,625.75")).toBeTruthy();
  expect(pieces()).toBe("$1,625.75".length);
  await pass(700);
  expect(pieces()).toBe(1);
});

test("changed again half-way, it still ends where it was last sent", async () => {
  const { rerender } = await draw(till("9"));
  await rerender(till("12"));
  await pass(200);
  await rerender(till("7"));
  await pass(200);
  await rerender(till("104"));
  expect(screen.getByLabelText("104")).toBeTruthy();
  await pass(700);
  expect(screen.getByText("104", hidden)).toBeTruthy();
  expect(pieces()).toBe(1);
});

test("following a hand it keeps up, and nothing rolls", async () => {
  const { rerender } = await draw(till("20"));
  await rerender(till("21"));
  for (const now of ["22", "23", "24"]) {
    await pass(50);
    await rerender(till(now));
  }
  expect(pieces()).toBe(1);
  expect(screen.getByText("24", hidden)).toBeTruthy();
});

test("for whoever asked for less motion it's simply the new one", async () => {
  const still = (words: string) => <BiselProvider prefers={{ reducedMotion: true }}>{till(words)}</BiselProvider>;
  const { rerender } = await draw(still("20"));
  await rerender(still("90"));
  expect(pieces()).toBe(1);
});

test("a large one is as large as it's asked for, and grows with everyone's letters", async () => {
  await draw(till("$96", { size: 40 }), { textScale: 2 });
  expect(StyleSheet.flatten(screen.getByText("$96", hidden).props.style)).toMatchObject({ fontSize: 80 });
});

test("inside of something that says it already, it says nothing", async () => {
  await draw(till("12", { "aria-hidden": true }));
  expect(screen.queryByLabelText("12")).toBeNull();
  expect(screen.queryByTestId("till")).toBeNull();
});
