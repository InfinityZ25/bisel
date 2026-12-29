import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { ContextMenu, IconButton, Menu, MenuItem, MenuSeparator, Row, Submenu, type BiselProviderProps } from "@bisel/native";
import { MoreHorizontal } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
/** Twice, because React only draws what has changed once a test lets go. */
const settle = async () => {
  await pass(500);
  await pass(500);
};
const crew = ["Ines Marrow", "Tomas Reed"];

/** A crossing with things to do, and one of them that holds more. */
async function board(look: Omit<BiselProviderProps, "children"> = {}) {
  const did = jest.fn();
  function Page() {
    const [who, setWho] = useState(crew[0]!);
    return (
      <Menu testID="crossing" label="Crossing at 07:15" onOpenChange={(open) => did(open ? "opened" : "closed")} trigger={<IconButton label="What to do with it" icon={MoreHorizontal} onPress={() => did("pressed")} />}>
        <MenuItem onSelect={() => did("edit")}>Edit</MenuItem>
        <Submenu label="Hand over to" value={who}>
          {crew.map((name) => <MenuItem key={name} keepOpen checked={name === who} onSelect={() => setWho(name)}>{name}</MenuItem>)}
        </Submenu>
        <MenuItem disabled onSelect={() => did("rate")}>Rate it</MenuItem>
        <MenuSeparator />
        <MenuItem tone="bad" onSelect={() => did("cancel")}>Cancel it…</MenuItem>
      </Menu>
    );
  }
  await draw(<Page />, look);
  await hand().press(screen.getByRole("button", { name: "What to do with it" }));
  await settle();
  return did;
}
const goIn = async () => {
  await hand().press(screen.getByRole("menuitem", { name: /Hand over to/ }));
  await settle();
};
async function across(translationX: number, velocityX = 0) {
  const finger = createGestureController("crossing-pages");
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
    finger.update({ translationX });
    finger.end({ translationX, velocityX });
  });
  await settle();
}
const onFirst = () => screen.queryByRole("menuitem", { name: "Edit" }) !== null;

test("its button opens it, and says so. What's chosen closes it, then acts", async () => {
  const did = await board();
  expect(did.mock.calls).toEqual([["pressed"], ["opened"]]);
  expect(screen.getByRole("heading", { name: "Crossing at 07:15" })).toBeTruthy();
  await hand().press(screen.getByRole("menuitem", { name: "Cancel it…" }));
  await settle();
  expect(did.mock.calls.slice(2)).toEqual([["closed"], ["cancel"]]);
  expect(screen.queryByText("Cancel it…", { includeHiddenElements: true })).toBeNull();
  expect(screen.getByRole("button", { name: "What to do with it" })).toBeCollapsed();
});

test("an entry that's off does nothing, and leaves it open", async () => {
  const did = await board();
  await hand().press(screen.getByRole("menuitem", { name: "Rate it" }));
  await settle();
  expect(did).not.toHaveBeenCalledWith("rate");
  expect(onFirst()).toBe(true);
});

test("a submenu is a second page: the first is out of the way until its first row takes it back", async () => {
  await board();
  await goIn();
  expect(onFirst()).toBe(false);
  expect(screen.getByRole("checkbox", { name: "Ines Marrow" })).toBeChecked();
  await hand().press(screen.getByRole("button", { name: "Back, Hand over to" }));
  await settle();
  expect(onFirst()).toBe(true);
  expect(screen.queryByText("Tomas Reed", { includeHiddenElements: true })).toBeNull();
});

test("what it holds keeps up with the app while it's in view, and it can stay for another choice", async () => {
  await board();
  await goIn();
  await hand().press(screen.getByRole("checkbox", { name: "Tomas Reed" }));
  await settle();
  expect(screen.getByRole("checkbox", { name: "Tomas Reed" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Ines Marrow" })).not.toBeChecked();
});

test("a finger takes the second page back, by far enough or by a throw", async () => {
  const haptics = jest.fn();
  await board({ haptics });
  await goIn();
  await across(40);
  expect(onFirst()).toBe(false);
  expect(haptics).not.toHaveBeenCalled();
  await across(400);
  expect(onFirst()).toBe(true);
  expect(haptics.mock.calls).toEqual([["tap"]]);
  await goIn();
  await across(40, 1800);
  expect(onFirst()).toBe(true);
});

test("a finger taken away by something else changes nothing", async () => {
  await board();
  await goIn();
  const finger = createGestureController("crossing-pages");
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
    finger.update({ translationX: 600 });
    finger.cancel({ translationX: 600, velocityX: 2000 });
  });
  await settle();
  expect(onFirst()).toBe(false);
});

test("caught on its way out, it can be taken in again", async () => {
  await board();
  await goIn();
  await hand().press(screen.getByRole("button", { name: "Back, Hand over to" }));
  const finger = createGestureController("crossing-pages");
  await act(async () => {
    finger.begin();
    finger.activate({ translationX: 0 });
    finger.update({ translationX: -300 });
    finger.end({ translationX: -300, velocityX: 0 });
  });
  await settle();
  expect(onFirst()).toBe(false);
  await across(400);
  expect(onFirst()).toBe(true);
  expect(screen.queryByText("Tomas Reed", { includeHiddenElements: true })).toBeNull();
});

test("from right to left, back is the other way", async () => {
  await board({ direction: "rtl" });
  await goIn();
  await across(400);
  expect(onFirst()).toBe(false);
  await across(-400);
  expect(onFirst()).toBe(true);
});

test("with less motion it still gets there", async () => {
  await board({ prefers: { reducedMotion: true } });
  await goIn();
  expect(onFirst()).toBe(false);
  await hand().press(screen.getByRole("button", { name: "Back, Hand over to" }));
  await settle();
  expect(onFirst()).toBe(true);
});

test("it brings a button of its own, and is open when the app says so", async () => {
  const change = jest.fn();
  await draw(<Menu label="Columnas" open={false} onOpenChange={change}><MenuItem>Barco</MenuItem></Menu>, { locale: "es" });
  await hand().press(screen.getByRole("button", { name: "Columnas" }));
  await settle();
  expect(change.mock.calls).toEqual([[true]]);
  expect(screen.queryByText("Barco")).toBeNull();
});

test("something that's held has a menu, and pressed it does what it did", async () => {
  const [open, follow, haptics] = [jest.fn(), jest.fn(), jest.fn()];
  await draw(<ContextMenu testID="vessary" label="08:40, Vessary" menu={<MenuItem onSelect={follow}>Follow it</MenuItem>}><Row title="Vessary" onPress={open} /></ContextMenu>, { haptics });
  await hand().press(screen.getByRole("button", { name: "Vessary" }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Follow it")).toBeNull();
  const finger = createGestureController("vessary");
  await act(async () => {
    finger.begin();
    finger.activate();
    finger.end();
  });
  await settle();
  expect(haptics.mock.calls).toEqual([["press"]]);
  await hand().press(screen.getByRole("menuitem", { name: "Follow it" }));
  await settle();
  expect(follow).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(1);
});

test("a screen reader finds what's held among the actions, called what the reader calls it", async () => {
  const other = jest.fn();
  await draw(
    <ContextMenu label="08:40, Vessary" menu={<MenuItem>Seguirla</MenuItem>}>
      <Row title="Vessary" onPress={() => {}} accessibilityActions={[{ name: "share", label: "Compartir" }]} onAccessibilityAction={() => other()} />
    </ContextMenu>,
    { locale: "es" },
  );
  const row = screen.getByRole("button", { name: "Vessary" });
  expect(row.props.accessibilityActions).toEqual([{ name: "share", label: "Compartir" }, { name: "longpress", label: "Acciones" }]);
  await fireEvent(row, "accessibilityAction", { nativeEvent: { actionName: "share" } });
  expect(other).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Seguirla")).toBeNull();
  await fireEvent(row, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
  await settle();
  expect(screen.getByRole("menuitem", { name: "Seguirla" })).toBeTruthy();
});
