/* What the parts of the kit owe whoever builds on them. */
import { act, render, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";

import { Checkbox, Field, fold, IconButton, Input, parseAmount, Press, springTo, Switch, ToggleButton } from "@bisel/native";
import { X } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

test("a nudge moves something that's already where it's going, and it comes back", async () => {
  let x: SharedValue<number>;
  function Thing() {
    x = useSharedValue(0);
    return <Animated.View style={useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))} />;
  }
  await render(<Thing />);
  const done = jest.fn();
  await act(() => void (x!.value = springTo(0, { velocity: 600, response: 0.3 }, done)));
  let furthest = 0;
  for (let at = 0; at < 600; at += 16) {
    await act(() => jest.advanceTimersByTime(16));
    furthest = Math.max(furthest, x!.value);
  }
  expect(furthest).toBeGreaterThan(5);
  expect(x!.value).toBe(0);
  expect(done.mock.calls).toEqual([[true]]);
});

test("a press can be left out for a screen reader", async () => {
  await draw(<Press testID="handle" accessible={false}><Text>Handle</Text></Press>);
  expect(screen.getByTestId("handle").props.accessible).toBe(false);
});

test("an iPhone hears whether something's on, and a figure for a switch is what it knows", async () => {
  await draw(
    <>
      <Switch checked aria-label="Lights" testID="on" />
      <Switch aria-label="Horn" testID="off" />
      <Checkbox checked label="At the pier" testID="tick" />
      <Press aria-expanded testID="menu"><Text>Menu</Text></Press>
      <ToggleButton pressed onPressedChange={() => {}} testID="toggle">On deck</ToggleButton>
    </>,
  );
  expect(screen.getByTestId("on").props.accessibilityValue).toEqual({ text: "1" });
  expect(screen.getByTestId("off").props.accessibilityValue).toEqual({ text: "0" });
  expect(screen.getByTestId("tick").props.accessibilityState).toMatchObject({ checked: true, selected: true });
  expect(screen.getByTestId("menu").props.accessibilityValue).toEqual({ text: "Open" });
  expect(screen.getByTestId("toggle").props.accessibilityState).toMatchObject({ selected: true });
});

test("what else can be done with a press is heard on an iPhone, whose button keeps it back", async () => {
  const [press, act] = [jest.fn(), jest.fn()];
  await draw(<Press aria-label="The 07:15" onPress={press} accessibilityActions={[{ name: "archive", label: "Archive" }]} onAccessibilityAction={act} style={{ margin: 8, padding: 4 }} testID="row"><Text>07:15</Text></Press>);
  const all = screen.getByRole("button", { name: "The 07:15" });
  expect(all.props.accessibilityActions).toEqual([{ name: "archive", label: "Archive" }]);
  expect(all).toHaveStyle({ margin: 8 });
  expect(all).not.toHaveStyle({ padding: 4 });
  // The button in it is still what a finger finds, and nobody's told of it twice.
  expect(screen.getByTestId("row").props).toMatchObject({ accessible: false });
  expect(screen.getByTestId("row")).toHaveStyle({ padding: 4 });
  expect(screen.getByTestId("row").props.accessibilityLabel).toBeUndefined();
  all.props.onAccessibilityTap();
  expect(press).toHaveBeenCalledTimes(1);
  await hand().press(screen.getByText("07:15"));
  expect(press).toHaveBeenCalledTimes(2);
});

test("an icon's button takes a colour for a ground of its own", async () => {
  const drawn = jest.fn((_: { color?: string }) => <View />);
  await draw(<IconButton icon={drawn} label="Close" color="#123456" />);
  expect(drawn.mock.calls[0]![0].color).toBe("#123456");
  await draw(<IconButton icon={X} label="Close" />);
});

test("an amount is read the way it's typed", () => {
  expect(parseAmount("1,250.50")).toBe(1250.5);
  expect(parseAmount("1.250,5", "es")).toBe(1250.5);
  expect(parseAmount("1250.5", "es")).toBe(1250.5);
  expect(parseAmount("£ 1 200")).toBe(1200);
  expect(parseAmount("(40)")).toBe(-40);
  expect(parseAmount("forty")).toBeNull();
  expect(fold("José Ñandú")).toBe("jose nandu");
});

test("a press on the label of a field goes to its switch, and what's wrong is said once", async () => {
  const goes = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {});
  const says = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const { rerender } = await draw(<Field label="Tell me when she's late"><Switch /></Field>);
  await hand().press(screen.getByText("Tell me when she's late"));
  expect(goes).toHaveBeenCalledTimes(1);
  await rerender(<Field label="Name" error="Write a name"><Input /></Field>);
  await pass(50);
  expect(says.mock.calls).toEqual([["Write a name"]]);
  jest.restoreAllMocks();
});
