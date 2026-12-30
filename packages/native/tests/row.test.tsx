import { act, screen, userEvent, within } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { IconButton, Row, RowGroup } from "@bisel/native";
import { Pencil } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

test("it's pressed as one, wherever the finger lands, and says all it has", async () => {
  const press = jest.fn();
  await draw(<Row title="Signing in" description="On this phone" value="With a finger" chevron onPress={press} />);
  const row = screen.getByRole("button", { name: /Signing in/ });
  for (const words of ["Signing in", "On this phone", "With a finger"]) expect(within(row).getByText(words)).toBeTruthy();
  await hand().press(screen.getByText("With a finger"));
  expect(press).toHaveBeenCalledTimes(1);
});

test("with nothing to do it's only there to be read", async () => {
  await draw(<Row title="Boat" value="Heron" />);
  expect(screen.getByText("Heron")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

test("off, or at work, it does nothing, and says which", async () => {
  const press = jest.fn();
  await draw(<><Row title="Ask for the weather" loading onPress={press} /><Row title="Rate it" disabled onPress={press} /></>);
  const [asks, rates] = [screen.getByRole("button", { name: "Ask for the weather" }), screen.getByRole("button", { name: "Rate it" })];
  await hand().press(asks);
  await hand().press(rates);
  expect(press).not.toHaveBeenCalled();
  expect(asks).toBeBusy();
  expect(rates).toBeDisabled();
});

test("as a switch the whole row turns it, and a screen reader finds one switch and not two", async () => {
  const change = jest.fn();
  const haptics = jest.fn();
  await draw(<Row title="The ferry is late" description="As soon as the skipper knows" defaultChecked={false} onCheckedChange={change} />, { haptics });
  const row = screen.getByRole("switch", { name: "The ferry is late" });
  expect(screen.getAllByRole("switch")).toHaveLength(1);
  expect(row).not.toBeChecked();
  expect(row.props.accessibilityHint).toBe("As soon as the skipper knows");
  await hand().press(row);
  expect(change.mock.calls).toEqual([[true]]);
  expect(row).toBeChecked();
  expect(haptics.mock.calls).toEqual([["tap"]]);
});

test("its thumb can be taken across, and the row says so", async () => {
  const change = jest.fn();
  await draw(<Row testID="late" title="The ferry is late" onCheckedChange={change} />);
  const thumb = createGestureController("late-thumb");
  await act(async () => {
    thumb.begin();
    thumb.activate({ translationX: 0 });
    thumb.update({ translationX: 12 });
    thumb.end({ translationX: 12, velocityX: 0 });
  });
  await pass(500);
  expect(change.mock.calls).toEqual([[true]]);
  expect(screen.getByRole("switch")).toBeChecked();
});

test("kept by the app, the switch is what the app says", async () => {
  const change = jest.fn();
  await draw(<Row title="Calls" checked={false} onCheckedChange={change} />);
  await hand().press(screen.getByRole("switch"));
  expect(change).toHaveBeenCalledWith(true);
  expect(screen.getByRole("switch")).not.toBeChecked();
});

test("one of several says whether it's the one", async () => {
  const choose = jest.fn();
  await draw(
    <RowGroup title="Where the boat waits" role="radiogroup">
      <Row title="North pier" selected onPress={() => choose("north")} />
      <Row title="Boatyard" selected={false} onPress={() => choose("yard")} />
    </RowGroup>,
  );
  expect(screen.getByRole("heading", { name: "Where the boat waits" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "North pier" })).toBeChecked();
  const other = screen.getByRole("radio", { name: "Boatyard" });
  expect(other).not.toBeChecked();
  await hand().press(other);
  expect(choose).toHaveBeenCalledWith("yard");
});

test("what's at its end is pressed by itself, and both can be found", async () => {
  const [open, edit] = [jest.fn(), jest.fn()];
  await draw(<Row title="Ines Marrow" description="Skipper" value="On duty" onPress={open} control={<IconButton icon={Pencil} label="Edit her" onPress={edit} />} />);
  await hand().press(screen.getByRole("button", { name: "Edit her" }));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
  await hand().press(screen.getByRole("button", { name: "Ines Marrow, On duty" }));
  expect(open).toHaveBeenCalledTimes(1);
});
