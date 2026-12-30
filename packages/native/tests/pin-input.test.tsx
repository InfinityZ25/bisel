import { act, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { AccessibilityInfo } from "react-native";

import { Button, Field, PinInput, type PinInputProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const field = () => screen.getByTestId("code");
const code = () => field().props.value as string;
/** What the phone's own field does: the text it has once this has been typed over what's selected. */
async function type(text: string) {
  for (const char of text) {
    const at = (field().props.selection ?? { start: code().length, end: code().length }) as { start: number; end: number };
    await fireEvent.changeText(field(), code().slice(0, at.start) + char + code().slice(at.end));
  }
}
const Code = (props: PinInputProps) => <PinInput testID="code" aria-label="The code we sent" length={4} {...props} />;

test("it fills itself, box by box, and says so once it's full", async () => {
  const change = jest.fn();
  const complete = jest.fn();
  await draw(<Code onValueChange={change} onComplete={complete} />);
  await fireEvent(field(), "focus");
  await type("24");
  // A letter isn't part of it.
  await type("x");
  expect(code()).toBe("24");
  await type("68");
  expect(change.mock.calls.flat()).toEqual(["2", "24", "246", "2468"]);
  expect(complete.mock.calls).toEqual([["2468"]]);
});

test("the code the phone was sent fills it all, and so does one that's pasted with spaces", async () => {
  const complete = jest.fn();
  await draw(<Code length={6} onComplete={complete} />);
  expect(field().props.autoComplete ?? field().props.textContentType).toMatch(/one-time-code|oneTimeCode|sms-otp/);
  await fireEvent.changeText(field(), "246 810");
  expect(code()).toBe("246810");
  expect(complete).toHaveBeenCalledWith("246810");
});

test("a press on a box goes back to it, and what's typed takes its place", async () => {
  await draw(<Code defaultValue="246" />);
  await fireEvent(field(), "focus");
  // The second box is from 52 to 96.
  await fireEvent.press(field(), { nativeEvent: { locationX: 60 } });
  expect(field().props.selection).toEqual({ start: 1, end: 2 });
  await type("9");
  expect(code()).toBe("296");
  // On to the next one, which is taken as well.
  expect(field().props.selection).toEqual({ start: 2, end: 3 });
  // Something that can't be in it leaves what was there.
  await type("x");
  expect(code()).toBe("296");
  // Past the end there's only the next one.
  await fireEvent.press(field(), { nativeEvent: { locationX: 190 } });
  await type("8");
  expect(code()).toBe("2968");
});

test("letters are written as capitals", async () => {
  await draw(<Code letters />);
  await type("qt7");
  expect(code()).toBe("QT7");
});

test("wrong, it shakes once and empties, and the hand is told", async () => {
  const haptics = jest.fn();
  await draw(<Code onComplete={(typed) => typed === "2468"} />, { haptics });
  await fireEvent(field(), "focus");
  await type("1111");
  expect(haptics.mock.calls).toEqual([["bad"]]);
  expect(field().props["aria-invalid"]).toBe(true);
  const shakes = () => Math.abs(screen.container.queryAll((each) => Boolean(each.props["aria-hidden"] && each.props.jestAnimatedStyle?.value?.transform))[0]!.props.jestAnimatedStyle.value.transform[0].translateX as number);
  await pass(50);
  expect(shakes()).toBeGreaterThan(1);
  // Still there, for as long as it takes to see which one it was.
  expect(code()).toBe("1111");
  await pass(1200);
  expect(code()).toBe("");
  expect(shakes()).toBe(0);
});

test("while it's being looked up nothing can be typed, and right, it settles", async () => {
  const haptics = jest.fn();
  let say: (right: boolean) => void = () => {};
  await draw(<Code onComplete={() => new Promise<boolean>((done) => (say = done))} />, { haptics });
  await type("2468");
  expect(field().props["aria-busy"] ?? field().props.accessibilityState?.busy).toBe(true);
  await fireEvent.changeText(field(), "246");
  expect(code()).toBe("2468");
  await act(async () => say(true));
  await pass(1500);
  expect(haptics.mock.calls).toEqual([["good"]]);
  expect(code()).toBe("2468");
});

test("an answer that comes late, about a code that has been taken away since, is nothing to it", async () => {
  const haptics = jest.fn();
  let say: (right: boolean) => void = () => {};
  function Kept() {
    const [typed, setTyped] = useState("");
    return (
      <>
        <Code value={typed} onValueChange={setTyped} onComplete={() => new Promise<boolean>((done) => (say = done))} />
        <Button onPress={() => setTyped("")}>Start again</Button>
      </>
    );
  }
  await draw(<Kept />, { haptics });
  await type("1111");
  await fireEvent.press(screen.getByRole("button"));
  expect(code()).toBe("");
  await type("24");
  await act(async () => say(false));
  await pass(1000);
  expect(code()).toBe("24");
  expect(haptics).not.toHaveBeenCalled();
});

test("an error from outside shakes it, and a screen reader hears it with the rest", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const haptics = jest.fn();
  const { rerender } = await draw(<Field label="The code" hint="It lasts ten minutes"><PinInput testID="code" /></Field>, { haptics });
  expect(field().props["aria-label"] ?? field().props.accessibilityLabel).toBe("The code");
  await rerender(<Field label="The code" error="That one is too old"><PinInput testID="code" /></Field>);
  expect(haptics.mock.calls).toEqual([["bad"]]);
  expect(field().props.accessibilityHint).toBe("That one is too old");
  expect(said).toHaveBeenCalledWith("That one is too old");
  said.mockRestore();
});

test("a secret is dots, and off it can't be typed in", async () => {
  await draw(<Code mask disabled defaultValue="12" />);
  expect(field().props.secureTextEntry).toBe(true);
  expect(field().props.editable).toBe(false);
  expect(screen.queryByText("1", { includeHiddenElements: true })).toBeNull();
});
