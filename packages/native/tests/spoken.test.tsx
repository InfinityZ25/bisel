/*
 * A phone never hears an `aria-` name. React Native's own View translates them,
 * and Gesture Handler's button and react-native-svg's Svg aren't one. A screen
 * reader found every icon button without a name, and no test had, because
 * getByRole reads both. So this looks at what's sent.
 */
import { screen } from "@testing-library/react-native";

import { IconButton, Stage, Switch } from "@bisel/native";
import { X } from "@bisel/native/icons";

import { draw } from "./setup/screen";

const names = (element: { props: Record<string, unknown> }) => Object.keys(element.props).filter((name) => name.startsWith("aria-"));

test("a button with only an icon sends its name the way a phone knows it", async () => {
  await draw(<IconButton icon={X} label="Close" disabled testID="cross" />);
  const cross = screen.getByTestId("cross");
  expect(names(cross)).toEqual([]);
  expect(cross.props).toMatchObject({ accessibilityLabel: "Close", accessibilityState: { disabled: true } });
});

test("a switch says whether it's on", async () => {
  await draw(<Switch checked aria-label="Lights" testID="lights" />);
  const lights = screen.getByTestId("lights");
  expect(names(lights)).toEqual([]);
  expect(lights.props).toMatchObject({ accessibilityLabel: "Lights", accessibilityState: { checked: true } });
});

test("what's drawn, with something to say, says it", async () => {
  await draw(<Stage progress={0.5} label="Half-way" testID="stage" />);
  expect(screen.getByLabelText("Half-way").props).toMatchObject({ accessible: true, accessibilityLabel: "Half-way" });
});
