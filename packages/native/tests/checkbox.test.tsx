import { screen, userEvent } from "@testing-library/react-native";
import { createRef, useState, type ComponentRef } from "react";
import type { View } from "react-native";

import { Checkbox, Field } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

test("a press on its words ticks it, and the hand is told", async () => {
  const change = jest.fn();
  const haptics = jest.fn();
  await draw(<Checkbox label="A dog is coming with me" description="On a lead, and out on deck" onCheckedChange={change} />, { haptics });
  const box = screen.getByRole("checkbox", { name: "A dog is coming with me" });
  expect(box).not.toBeChecked();
  expect(box.props.accessibilityHint).toBe("On a lead, and out on deck");
  await hand().press(screen.getByText("On a lead, and out on deck"));
  expect(box).toBeChecked();
  await pass(300);
  await hand().press(box);
  expect(change.mock.calls).toEqual([[true], [false]]);
  expect(haptics.mock.calls).toEqual([["tap"], ["tap"]]);
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<Checkbox label="Dinner on board" checked={false} onCheckedChange={change} />);
  await hand().press(screen.getByRole("checkbox"));
  expect(change).toHaveBeenCalledWith(true);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});

test("one that stands for others says it's some of them, and a press ticks them all", async () => {
  function Checks() {
    const [done, setDone] = useState(["Jackets"]);
    const all = ["Jackets", "Radio"];
    return (
      <>
        <Checkbox label="Everything" checked={done.length === 2} indeterminate={done.length === 1} onCheckedChange={(on) => setDone(on ? all : [])} />
        {all.map((each) => <Checkbox key={each} label={each} checked={done.includes(each)} onCheckedChange={(on) => setDone(on ? [...done, each] : done.filter((one) => one !== each))} />)}
      </>
    );
  }
  await draw(<Checks />);
  const all = screen.getByRole("checkbox", { name: "Everything" });
  expect(all).toBePartiallyChecked();
  await hand().press(all);
  expect(all).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Radio" })).toBeChecked();
  await hand().press(screen.getByRole("checkbox", { name: "Jackets" }));
  expect(all).toBePartiallyChecked();
});

/** Each stroke of the tick: how much of it is drawn, and how it's turned. */
const strokes = () =>
  screen.container
    .queryAll((each) => typeof each.type === "string" && Array.isArray(each.props.jestAnimatedStyle?.value?.transform) && each.props.jestAnimatedStyle.value.transform.length === 5)
    .map((each) => {
      const [, , { rotate }, , { scaleX }] = each.props.jestAnimatedStyle.value.transform as [object, object, { rotate: string }, object, { scaleX: number }];
      return { turned: Number.parseFloat(rotate), drawn: scaleX };
    });

test("the tick is drawn, the short stroke and then the long one", async () => {
  await draw(<Checkbox label="A bicycle" />);
  expect(strokes()).toEqual([]);
  await hand().press(screen.getByRole("checkbox"));
  await pass(60);
  const [short, long] = strokes();
  expect(short!.drawn).toBeGreaterThan(0);
  expect(short!.drawn).toBeLessThan(1);
  expect(long!.drawn).toBe(0);
  await pass(400);
  expect(strokes().map(({ turned, drawn }) => [turned, Math.round(drawn * 100) / 100])).toEqual([[45, 1], [-45, 1]]);
});

test("between some and all it swings about its corner, and for whoever asked for less motion it's there at once", async () => {
  const { rerender } = await draw(<Checkbox label="Everything" indeterminate />);
  expect(strokes().map(({ turned }) => Math.abs(turned))).toEqual([0, 0]);
  await rerender(<Checkbox label="Everything" checked />);
  await pass(60);
  expect(strokes()[0]!.turned).toBeGreaterThan(1);
  expect(strokes()[0]!.turned).toBeLessThan(44);
  await pass(600);
  expect(strokes().map(({ turned }) => turned)).toEqual([45, -45]);
  await rerender(<></>);
  await draw(<Checkbox label="A bicycle" />, { prefers: { reducedMotion: true } });
  await hand().press(screen.getByRole("checkbox"));
  await pass(20);
  expect(strokes().map(({ drawn }) => drawn)).toEqual([1, 1]);
});

test("off, it isn't ticked", async () => {
  const change = jest.fn();
  await draw(<Checkbox label="Dinner on board" disabled onCheckedChange={change} />);
  await hand().press(screen.getByRole("checkbox"));
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("checkbox")).toBeDisabled();
});

test("in a Field it takes its name and what's wrong with it, and by itself a finger still has 44 points", async () => {
  const ref = createRef<ComponentRef<typeof View>>();
  await draw(<Field label="Will you be there?" error="Say whether you'll be there"><Checkbox ref={ref} /></Field>);
  const box = screen.getByRole("checkbox", { name: "Will you be there?" });
  expect(box.props.accessibilityHint).toBe("Say whether you'll be there");
  expect(box.props["aria-invalid"]).toBe(true);
  expect(box.props.gestureHitSlop).toEqual({ top: 13, bottom: 13, left: 13, right: 13 });
  expect(ref.current).toBeTruthy();
});
