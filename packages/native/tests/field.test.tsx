import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { Field, Input, makeTheme, SearchInput, Textarea } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

test("a field gives its control a name and what's said about it", async () => {
  await draw(<Field label="Name on the ticket" hint="As it is on your papers"><Input /></Field>);
  const input = screen.getByLabelText("Name on the ticket");
  expect(input.props.accessibilityHint).toBe("As it is on your papers");
});

test("what's wrong takes the hint's place, and is said aloud when it comes", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const { rerender } = await draw(<Field label="Name" hint="As it is on your papers"><Input testID="name" /></Field>, { scheme: "light" });
  await rerender(<Field label="Name" hint="As it is on your papers" error="Write the name of whoever is sailing"><Input testID="name" /></Field>);
  expect(said.mock.calls).toEqual([["Write the name of whoever is sailing"]]);
  expect(screen.getByLabelText("Name").props.accessibilityHint).toBe("Write the name of whoever is sailing");
  await pass(500);
  expect(screen.getByText("Write the name of whoever is sailing")).toBeTruthy();
  expect(screen.queryByText("As it is on your papers", { includeHiddenElements: true })).toBeNull();
  // Put right, it closes up.
  await rerender(<Field label="Name"><Input testID="name" /></Field>);
  await pass(500);
  expect(screen.queryByText("Write the name of whoever is sailing", { includeHiddenElements: true })).toBeNull();
  said.mockRestore();
});

test("wrong from the start, nobody is interrupted", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  await draw(<Field label="Booking" error="There's no booking with that number"><Input /></Field>);
  expect(said).not.toHaveBeenCalled();
  said.mockRestore();
});

test("says it's optional, in the reader's language", async () => {
  await draw(<Field label="Teléfono" optional><Input /></Field>, { locale: "es" });
  expect(screen.getByText("opcional")).toBeTruthy();
  expect(screen.getByLabelText("Teléfono, opcional")).toBeTruthy();
});

test("its edge turns while it's typed in, and says what's wrong", async () => {
  const { edges } = makeTheme("light");
  const { rerender } = await draw(<Input testID="name" />, { scheme: "light" });
  const frame = () => screen.getByTestId("name").parent!;
  expect(frame()).toHaveStyle(edges.field as object);
  await fireEvent(screen.getByTestId("name"), "focus");
  expect(frame()).toHaveStyle(edges.fieldFocus as object);
  await rerender(<Input testID="name" invalid />);
  expect(frame()).toHaveStyle(edges.fieldBadFocus as object);
  await fireEvent(screen.getByTestId("name"), "blur");
  expect(frame()).toHaveStyle(edges.fieldBad as object);
});

test("takes what's typed, unless it's off or only to be read", async () => {
  const change = jest.fn();
  await draw(<><Input testID="on" onChangeText={change} /><Input testID="off" disabled onChangeText={change} /><Input testID="read" readOnly value="North" onChangeText={change} /></>);
  await hand().type(screen.getByTestId("on"), "Ines");
  expect(change).toHaveBeenLastCalledWith("Ines");
  change.mockClear();
  expect(screen.getByTestId("off").props.editable).toBe(false);
  expect(screen.getByTestId("read").props.editable).toBe(false);
  await hand().type(screen.getByTestId("off"), "x");
  expect(change).not.toHaveBeenCalled();
});

test("its letters are 16, or an iPhone would come closer", async () => {
  await draw(<><Input testID="one" /><Textarea testID="many" rows={4} /></>);
  expect(screen.getByTestId("one")).toHaveStyle({ fontSize: 16 });
  expect(screen.getByTestId("many")).toHaveStyle({ fontSize: 16, minHeight: 4 * 20 + 16 });
  expect(screen.getByTestId("many").props.multiline).toBe(true);
});

test("a search has a cross once there's something to clear", async () => {
  const change = jest.fn();
  await draw(<SearchInput onChangeText={change} placeholder="Search the crossings" />);
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  await hand().type(screen.getByLabelText("Search the crossings"), "Low");
  await hand().press(screen.getByRole("button", { name: "Clear" }));
  expect(change).toHaveBeenLastCalledWith("");
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});
