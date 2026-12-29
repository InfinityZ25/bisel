import { screen, userEvent } from "@testing-library/react-native";
import { View } from "react-native";

import { Button, IconButton, makeTheme, ToggleButton } from "@bisel/native";
import { Plus } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

test("is a button by its words, and does what it says once", async () => {
  const onPress = jest.fn();
  await draw(<Button onPress={onPress}>Save it</Button>);
  await hand().press(screen.getByRole("button", { name: "Save it" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("does nothing when it's off, and says it's off", async () => {
  const onPress = jest.fn();
  await draw(<Button disabled onPress={onPress}>Save it</Button>);
  const button = screen.getByRole("button", { name: "Save it" });
  await hand().press(button);
  expect(button).toBeDisabled();
  expect(onPress).not.toHaveBeenCalled();
});

test("while it works it says so, and takes no more presses", async () => {
  const onPress = jest.fn();
  const { rerender } = await draw(<Button onPress={onPress}>Send</Button>);
  await rerender(<Button loading onPress={onPress}>Sending…</Button>);
  const button = screen.getByRole("button", { name: /Sending…/ });
  expect(button).toBeBusy();
  await hand().press(button);
  expect(onPress).not.toHaveBeenCalled();
  await rerender(<Button onPress={onPress}>Sent</Button>);
  // The old words are seen to go, and nobody hears them meanwhile.
  await pass(500);
  expect(screen.getByRole("button", { name: "Sent" })).toBeTruthy();
  expect(screen.queryByText("Sending…", { includeHiddenElements: true })).toBeNull();
});

test("the system sinks it, as deep as it's told, and it holds still for whoever asked for that", async () => {
  const { rerender } = await draw(<Button testID="save">Save it</Button>);
  expect(screen.getByTestId("save").props).toMatchObject({ activeScale: 0.96, tapAnimationInDuration: 75, tapAnimationOutDuration: 150 });
  await rerender(<Button wide testID="save">Save it</Button>);
  expect(screen.getByTestId("save").props.activeScale).toBe(0.985);
  await draw(<Button testID="still">Save it</Button>, { prefers: { reducedMotion: true } });
  expect(screen.getByTestId("still").props.activeScale).toBe(1);
  // Then its colour answers alone.
  expect(screen.getByTestId("still").props.activeUnderlayOpacity).toBe(1);
});

test("a pressed one never looks like one at rest", () => {
  for (const scheme of ["light", "dark"] as const) {
    const { colors } = makeTheme(scheme);
    expect(scheme === "light" ? colors.surface3 : colors.controlHover).not.toBe(colors.control);
  }
});

test("gives its icon the colour of its words, a size and a stroke", async () => {
  const drawn = jest.fn((_: { size?: number; color?: string; strokeWidth?: number }) => <View testID="icon" />);
  await draw(<Button variant="primary" icon={drawn}>Save it</Button>, { scheme: "dark", look: { hue: 20 } });
  expect(screen.getByTestId("icon", { includeHiddenElements: true })).toBeTruthy();
  expect(drawn.mock.calls[0]![0]).toEqual({ color: makeTheme("dark", { hue: 20 }).colors.onAccent, size: 16, strokeWidth: 1.75 });
});

test("is never less than 44 tall, and has no height, so larger letters fit", async () => {
  await draw(<Button size="sm" testID="small">Save it</Button>);
  expect(screen.getByTestId("small")).toHaveStyle({ minHeight: 44 });
  expect(screen.getByTestId("small")).not.toHaveStyle({ height: 44 });
});

test("an icon by itself has a name, and the smallest is still found by a finger", async () => {
  const onPress = jest.fn();
  await draw(<IconButton size="xs" icon={Plus} label="Add a crossing" onPress={onPress} />);
  const button = screen.getByRole("button", { name: "Add a crossing" });
  expect(button.props.gestureHitSlop).toEqual({ top: 10, bottom: 10, left: 10, right: 10 });
  await hand().press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("a toggle says whether it's on, and asks for the other", async () => {
  const change = jest.fn();
  await draw(<ToggleButton pressed onPressedChange={change}>On deck</ToggleButton>);
  const button = screen.getByRole("button", { name: "On deck" });
  expect(button).toBeSelected();
  await hand().press(button);
  expect(change).toHaveBeenCalledWith(false);
});

test("the hand is told when it's a press that decides something, and only then", async () => {
  const haptics = jest.fn();
  await draw(<><Button>Save it</Button><Button felt="thud">Launch it</Button></>, { haptics });
  await hand().press(screen.getByRole("button", { name: "Save it" }));
  expect(haptics).not.toHaveBeenCalled();
  await hand().press(screen.getByRole("button", { name: "Launch it" }));
  expect(haptics.mock.calls).toEqual([["thud"]]);
});
