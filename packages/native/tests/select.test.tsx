import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { Field, Row, Select, type SelectOption } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const settle = async () => {
  await pass(500);
  await pass(500);
};
const seats: SelectOption[] = [{ value: "deck", label: "On deck", detail: "With a blanket" }, { value: "bar", label: "Near the bar" }, { value: "cabin", label: "A cabin", disabled: true }];
const harbours: SelectOption[] = ["Aldermouth", "Birkness", "Coldhaven", "Dunnet Steps", "Eastering", "Fallow Bay", "Garrow Head", "Hollin Point", "Inverlay", "Kelder Sound", "Lantern Rock", "Marrow Quay", "Noémie’s Landing", "Oster Light", "Vessary"].map((label) => ({ value: label.slice(0, 3), label }));
const field = () => screen.getByRole("combobox");
const search = () => screen.getByPlaceholderText("Search");
async function open() {
  await hand().press(field());
  await settle();
}

test("it's named by its field, opens from below and says what's chosen", async () => {
  const [change, haptics] = [jest.fn(), jest.fn()];
  await draw(<Field label="Where will you sit?" hint="Until it sails"><Select options={seats} placeholder="Choose a place" onValueChange={change} /></Field>, { haptics });
  expect(field().props["aria-label"] ?? field().props.accessibilityLabel).toBe("Where will you sit?");
  expect(field()).toHaveAccessibilityValue({ text: "Choose a place" });
  await open();
  expect(field()).toBeExpanded();
  expect(screen.queryByPlaceholderText("Search")).toBeNull();
  await hand().press(screen.getByRole("radio", { name: /Near the bar/ }));
  expect(change.mock.calls).toEqual([["bar", seats[1]]]);
  expect(haptics.mock.calls).toEqual([["tap"]]);
  await settle();
  expect(field()).toHaveAccessibilityValue({ text: "Near the bar" });
  expect(screen.queryByRole("radio")).toBeNull();
  // Opened again, it's marked. Chosen again, nothing has changed.
  await open();
  expect(screen.getByRole("radio", { name: /Near the bar/ })).toBeChecked();
  await hand().press(screen.getByRole("radio", { name: /Near the bar/ }));
  expect(change).toHaveBeenCalledTimes(1);
});

test("one that's off can't be chosen, and a field that's off can't be opened", async () => {
  const change = jest.fn();
  const { rerender } = await draw(<Select aria-label="Seat" options={seats} onValueChange={change} />);
  await open();
  await hand().press(screen.getByRole("radio", { name: "A cabin" }));
  await settle();
  expect(change).not.toHaveBeenCalled();
  await rerender(<Select key="off" aria-label="Seat" options={seats} disabled />);
  await settle();
  await open();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(field()).toBeDisabled();
});

test("kept by the app, it's what the app says", async () => {
  const change = jest.fn();
  await draw(<Select aria-label="Seat" options={seats} value="deck" onValueChange={change} />);
  await open();
  await hand().press(screen.getByRole("radio", { name: /Near the bar/ }));
  await settle();
  expect(change).toHaveBeenCalledWith("bar", seats[1]);
  expect(field()).toHaveAccessibilityValue({ text: "On deck" });
});

test("a press on the label opens it, before and after its search has been there", async () => {
  await draw(<Field label="Harbour"><Select options={harbours} /></Field>);
  for (const _ of [1, 2]) {
    await hand().press(screen.getAllByText("Harbour")[0]!);
    await settle();
    expect(search()).toBeTruthy();
    await hand().press(screen.getByRole("button", { name: "Close" }));
    await settle();
    expect(screen.queryByPlaceholderText("Search")).toBeNull();
  }
});

test("a long one is searched by any of its words, accents aside, and says when there's nothing", async () => {
  const say = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const change = jest.fn();
  await draw(<Select aria-label="Harbour" options={harbours} onValueChange={change} />);
  await open();
  await fireEvent.changeText(search(), "landing noemie");
  await settle();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  await fireEvent.changeText(search(), "zzz");
  await settle();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getByText("No matches")).toBeTruthy();
  expect(say).toHaveBeenCalledWith("No matches");
  // With two left the keyboard's key does nothing, and with one it takes that.
  await fireEvent.changeText(search(), "rro");
  await settle();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  await fireEvent(search(), "submitEditing");
  await settle();
  expect(change).not.toHaveBeenCalled();
  await fireEvent.changeText(search(), "quay");
  await settle();
  await fireEvent(search(), "submitEditing");
  await settle();
  expect(change.mock.calls).toEqual([["Mar", harbours[11]]]);
});

test("what's chosen past the last that's drawn is at the top as well, until someone searches", async () => {
  const many = Array.from({ length: 90 }, (_, index) => ({ value: `${index}`, label: `Berth ${index + 1}` }));
  await draw(<Select aria-label="Harbour" options={[...many, ...harbours]} defaultValue="Ves" />);
  await open();
  const all = screen.getAllByRole("radio");
  expect(all).toHaveLength(81);
  expect(all[0]).toHaveTextContent("Vessary");
  expect(all[0]).toBeChecked();
  await fireEvent.changeText(search(), "ves");
  await settle();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
});

test("a choice can be taken back, without opening it", async () => {
  const change = jest.fn();
  await draw(<Select aria-label="Seat" options={seats} defaultValue="bar" clearable onValueChange={change} />);
  await hand().press(screen.getByRole("button", { name: "Clear" }));
  await settle();
  expect(change.mock.calls).toEqual([[null, null]]);
  expect(field()).toHaveAccessibilityValue({ text: "Choose…" });
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
});

test("Return waits for the sole result of the current search", async () => {
  const change = jest.fn();
  const find = (text: string) => new Promise<SelectOption[]>((done) => {
    setTimeout(() => done([{ value: text, label: `Found “${text}”` }]), 400);
  });
  await draw(<Select aria-label="Who" search={find} onValueChange={change} />);
  await open();
  await fireEvent.changeText(search(), "a");
  await settle();
  expect(screen.getByText("Found “a”")).toBeTruthy();
  await fireEvent.changeText(search(), "ad");
  await fireEvent(search(), "submitEditing");
  expect(change).not.toHaveBeenCalled();
  await pass(300);
  await fireEvent(search(), "submitEditing");
  expect(change).not.toHaveBeenCalled();
  expect(field()).toBeExpanded();
  await settle();
  await fireEvent(search(), "submitEditing");
  expect(change.mock.calls).toEqual([["ad", { value: "ad", label: "Found “ad”" }]]);
});

test("asked of a server, an answer that comes too late is dropped, and one that fails says so", async () => {
  jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const waits: Record<string, number> = { "": 100, a: 3000, ad: 100 };
  const signals: AbortSignal[] = [];
  const find = (text: string, signal: AbortSignal) => {
    signals.push(signal);
    return new Promise<SelectOption[]>((done, fail) => setTimeout(() => (text === "x" ? fail(new Error("Nobody there")) : done([{ value: text, label: `Found “${text}”` }])), waits[text] ?? 100));
  };
  await draw(<Select aria-label="Who" search={find} />);
  await hand().press(field());
  await pass(20);
  expect(screen.getByText("Loading…")).toBeTruthy();
  await settle();
  expect(screen.getByText("Found “”")).toBeTruthy();
  await fireEvent.changeText(search(), "a");
  await pass(300);
  await fireEvent.changeText(search(), "ad");
  await settle();
  expect(signals[1]!.aborted).toBe(true);
  await pass(4000);
  expect(screen.getByText("Found “ad”")).toBeTruthy();
  expect(screen.queryByText("Found “a”")).toBeNull();
  await fireEvent.changeText(search(), "x");
  await settle();
  expect(screen.getByText("Couldn’t load this")).toBeTruthy();
  // What was found is still what's chosen once the results have gone.
  await fireEvent.changeText(search(), "ad");
  await settle();
  await hand().press(screen.getByRole("radio"));
  await settle();
  expect(field()).toHaveAccessibilityValue({ text: "Found “ad”" });
});

test("a row can stand in for the field, and has the choice as its value", async () => {
  await draw(<Select title="Home harbour" options={harbours} defaultValue="Bir" trigger={<Row title="Home harbour" chevron="choices" />} />);
  expect(screen.getByText("Birkness")).toBeTruthy();
  await hand().press(screen.getByRole("button", { name: /Home harbour/ }));
  await settle();
  await hand().press(screen.getByRole("radio", { name: "Coldhaven" }));
  await settle();
  expect(screen.getByText("Coldhaven")).toBeTruthy();
  expect(screen.queryByText("Birkness")).toBeNull();
});
