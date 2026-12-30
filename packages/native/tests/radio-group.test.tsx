import { fireEvent, screen, userEvent } from "@testing-library/react-native";

import { Field, RadioGroup, type RadioGroupProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

type Place = "deck" | "shared" | "own";
const options = [
  { value: "deck", label: "On deck", description: "Bring a hat" },
  { value: "shared", label: "In a cabin for four" },
  { value: "own", label: "In a cabin of your own", disabled: true },
] as const;
const Cabins = (props: Partial<RadioGroupProps<Place>>) => <RadioGroup label="Where will you sleep?" options={options} {...props} />;

test("one is chosen, the last one is let go, and the hand is told", async () => {
  const change = jest.fn();
  const haptics = jest.fn();
  await draw(<Cabins defaultValue="shared" onValueChange={change} />, { haptics });
  expect(screen.getByLabelText("Where will you sleep?").props.role).toBe("radiogroup");
  await hand().press(screen.getByText("Bring a hat"));
  expect(change.mock.calls).toEqual([["deck"]]);
  expect(screen.getByRole("radio", { name: "On deck" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "In a cabin for four" })).not.toBeChecked();
  // Pressed again, there's nothing to choose.
  await hand().press(screen.getByRole("radio", { name: "On deck" }));
  expect(change).toHaveBeenCalledTimes(1);
  expect(haptics.mock.calls).toEqual([["tick"]]);
});

test("one that's off can't be chosen, nor any when all of them are", async () => {
  const change = jest.fn();
  const { rerender } = await draw(<Cabins onValueChange={change} />);
  await hand().press(screen.getByRole("radio", { name: "In a cabin of your own" }));
  expect(screen.getByRole("radio", { name: "In a cabin of your own" })).toBeDisabled();
  await rerender(<Cabins disabled onValueChange={change} />);
  await hand().press(screen.getByRole("radio", { name: "On deck" }));
  expect(change).not.toHaveBeenCalled();
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<Cabins value="deck" onValueChange={change} />);
  await hand().press(screen.getByRole("radio", { name: "In a cabin for four" }));
  expect(change).toHaveBeenCalledWith("shared");
  expect(screen.getByRole("radio", { name: "On deck" })).toBeChecked();
});

test("in a Field, that says what's being chosen and what's wrong", async () => {
  await draw(<Field label="Where will you sleep?" error="Choose one"><RadioGroup options={options} /></Field>);
  const group = screen.getByLabelText("Where will you sleep?");
  expect(group.props.role).toBe("radiogroup");
  expect(group.props.accessibilityHint).toBe("Choose one");
  expect(group.props["aria-invalid"]).toBe(true);
});

test("on cards the selection slides from one to the next", async () => {
  await draw(<Cabins variant="cards" defaultValue="deck" />);
  const cards = screen.getAllByRole("radio").map((radio) => radio.parent!.parent!);
  for (const [at, card] of cards.entries()) await fireEvent(card, "layout", { nativeEvent: { layout: { x: 0, y: at * 80, width: 300, height: 72 } } });
  await pass(500);
  /** How far down the selection is. */
  const down = () => screen.container.queryAll((each) => typeof each.type === "string" && each.props.jestAnimatedStyle?.value?.height === 72)[0]!.props.jestAnimatedStyle.value.transform[1].translateY as number;
  expect(down()).toBe(0);
  await hand().press(screen.getByRole("radio", { name: "In a cabin for four" }));
  await pass(50);
  expect(down()).toBeGreaterThan(0);
  await pass(600);
  expect(down()).toBe(80);
});
